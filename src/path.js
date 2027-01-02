// path.js — follow the path, on screen (Slices 5D and 5F). games.js holds the
// roads and decides whether her finger is on one; this file draws the board and
// plays it. Set 1 ('path'): three animals on the left, their homes on the right.
// Set 2 ('path-rooms'): three pieces of furniture and their rooms. Three wide
// roads that cross, the later road drawn over the earlier with its outline, like a bridge.
// Her trace glows while she stays on the road. Leaving it fades the trace and
// the animal wiggles (no sound); after 3 times off the same road, Jugnu flies
// it once. Reaching the home, the animal hops in with a chime. Everything is in
// board units (1280 x 640). Every arrival and every time off the road goes into
// the attempt log as a "game" entry.
// Slice 5H: set 1 picks 3 of 8 animals, never the same three as her last play;
// a plain tap on a traveller makes it wiggle (not a try, not logged).
// Slice 5M: Jugnu never takes a traveller home for her; every road is hers.

import {
  PATH, pathBoard, pathPlay, pathKey, isPlainTap, startsAtAnimal, startTrace, stepTrace, startMisses, missRoad, boardDone,
  gameLogEntry, showMePath, showMeLogEntry,
} from './games.js';
import { ANIMALS, HOMES, FURNITURE, ROOM_HOME, clayRoomArt, clayArt } from '../data/games.js';
import { mountBoard, svgEl, replay, JUGNU_IMG } from './match.js';
import { pathLayout } from './phone-layout.js';
import { trackSinglePointer } from './input.js';
import { labelItem } from './howto-view.js';
import { nextGameLevel } from './game-levels.js';
import { logAttempt, readLastPlay, saveLastPlay, readGameLevel, saveGameLevel } from './storage.js';
import { chime, letterChime } from './audio.js';

const ANIMAL_SIZE = 120;  // units
const TARGET = 88;        // px on screen: a child's smallest touch target
const HOME_SIZE = 150;
const FADE_MS = 450;      // a trace fades
const HOP_MS = 750;       // the animal hops into its home
const DEMO_MS = 3000;     // Jugnu flies a road
const JUGNU_SIZE = 110;
const DONE_MS = 1800;     // every animal home: a glow, then back to the menu

const d = (pts) => `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')}`;

// game: 'path' (animals) or 'path-rooms' (furniture). onDone(): every one is
// home. Returns { stop, pause, resume }.
export function playPath(view, { game = 'path', onDone = () => {}, rand = Math.random }) {
  view.innerHTML = JUGNU_IMG;
  const buddy = view.querySelector('.buddy');
  const board = mountBoard(view, { phone: true });
  // Slice 5S: on a phone, lanes, travellers and roads sized for its screen (src/phone-layout.js).
  const L = board.phone ? pathLayout(board.phone) : null;
  // PR I: on a small tablet the board is scaled under 0.74 (1024 x 600: 0.675): the
  // travellers grow so they stay 88 px on screen. The tablet and the iPads keep ANIMAL_SIZE.
  const animalSize = L ? L.animal : Math.max(ANIMAL_SIZE, Math.ceil((TARGET + 2) / board.s));
  const homeSize = L ? L.home : HOME_SIZE;
  const roomHome = L ? { w: ROOM_HOME.w * (L.home / HOME_SIZE), h: ROOM_HOME.h * (L.home / HOME_SIZE) } : ROOM_HOME;
  // A room is wider than a home: on a phone its column moves left by the difference, clear of music.
  const P = L ? { ...PATH, ...L, homeX: L.homeX - (game === 'path-rooms' ? (roomHome.w - homeSize) / 2 : 0) } : PATH;
  const jugnuSize = L ? L.jugnu : JUGNU_SIZE;
  const tolerance = L ? L.tolerance : PATH.width; // how far from the road's middle her trace may go, times 2
  const things = pathPlay(game, readLastPlay(game), rand);
  saveLastPlay(game, [pathKey(things)]);
  const level = readGameLevel(game); // her own in this set (src/game-levels.js)
  const { roads } = pathBoard(rand, undefined, things, P, level);
  const rooms = game === 'path-rooms';
  const artOf = (t) => clayArt(t, 120, { shadow: true }) ?? (rooms ? FURNITURE[t].art : ANIMALS[t].art); // PR D: clay
  const homeOf = (t) => (rooms ? clayRoomArt(FURNITURE[t].home) /* PR E (E2): a crop of the room painting */ : clayArt(ANIMALS[t].home, 140, { shadow: true }) ?? HOMES[ANIMALS[t].home]);

  const opened = performance.now();
  let alive = true;
  let paused = false;
  let trace = null;     // { road, state, pts }
  let demoing = false;  // Jugnu is flying a road (a hint or show me): touches wait
  let misses = startMisses();
  let slips = 0;        // times off a road, and taps on the "?"
  const home = [];      // animals that are home
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms);
    timers.add(t);
  };
  const log = (road, ok) => logAttempt(gameLogEntry({ game, road, ok, ms: performance.now() - opened }));

  // An animation that holds still while the game is paused. f goes 0..1.
  function tween(ms, onFrame) {
    return new Promise((resolve) => {
      let t = 0;
      let last = null;
      const step = (now) => {
        if (!alive) return resolve(false);
        if (last === null) last = now;
        if (!paused) t += now - last;
        last = now;
        const f = Math.min(1, t / ms);
        onFrame(f);
        if (f < 1) requestAnimationFrame(step);
        else resolve(true);
      };
      requestAnimationFrame(step);
    });
  }

  // ---- the roads: drawn in order, so each later road crosses over the earlier ones ----
  const roadsG = svgEl('g', { class: 'gm-roads' }, board.svg);
  for (const r of roads) {
    const g = svgEl('g', { class: 'gm-road' }, roadsG);
    const line = d(r.points);
    svgEl('path', { class: 'gm-road-edge', d: line, 'stroke-width': P.width + (L ? 6 : 12) }, g);
    svgEl('path', { class: 'gm-road-top', d: line, 'stroke-width': P.width }, g);
    svgEl('path', { class: 'gm-road-mid', d: line }, g);
    r.g = g;
  }
  const traceEl = svgEl('path', { class: 'gm-trace', d: '' }, board.svg);

  // ---- the animals and their homes ----
  const place = (el, [x, y], w, h = w) => Object.assign(el.style, {
    left: `${x - w / 2}px`, top: `${y - h / 2}px`, width: `${w}px`, height: `${h}px`,
  });
  for (const r of roads) {
    const h = document.createElement('div');
    h.className = rooms ? 'gm-home gm-room' : 'gm-home';
    h.innerHTML = homeOf(r.animal);
    labelItem(h, rooms ? FURNITURE[r.animal].home : ANIMALS[r.animal].home); // PR F (F2)
    const end = r.points[r.points.length - 1];
    if (rooms) place(h, [end[0] + (L ? 0 : 10), end[1]], roomHome.w, roomHome.h);
    else place(h, end, homeSize);
    board.el.appendChild(h);
    r.homeEl = h;
    const a = document.createElement('div');
    a.className = 'gm-animal';
    a.setAttribute('role', 'button');
    a.innerHTML = artOf(r.animal);
    labelItem(a, r.animal); // PR F (F2)
    place(a, r.points[0], animalSize);
    board.el.appendChild(a);
    r.el = a;
  }

  let framePending = false;
  const drawTrace = () => {
    framePending = false;
    traceEl.setAttribute('d', trace && trace.pts.length ? d(trace.pts.length === 1 ? [trace.pts[0], trace.pts[0]] : trace.pts) : '');
  };
  const requestDraw = () => {
    if (!framePending) {
      framePending = true;
      requestAnimationFrame(drawTrace);
    }
  };

  // Her trace fades away (she left the road, or let go before the home).
  function fadeTrace() {
    if (!trace) return;
    const ghost = traceEl.cloneNode();
    ghost.setAttribute('class', 'gm-trace gm-fading');
    board.svg.appendChild(ghost);
    later(() => ghost.remove(), FADE_MS);
    trace = null;
    drawTrace();
  }

  function leftRoad(r) {
    log(r.animal, false);
    slips += 1;
    fadeTrace();
    replay(r.el, 'wig');
    const m = missRoad(misses, r.animal);
    misses = m.misses;
    if (m.demo) later(() => demo(r), 600);
  }

  // Jugnu flies the road once, from the animal to its home. Resolves when he arrives.
  async function demo(r) {
    demoing = true;
    const j = document.createElement('img');
    j.className = 'gm-jugnu';
    j.src = 'assets/jugnu.svg';
    j.alt = '';
    board.el.appendChild(j);
    buddy.classList.add('away');
    const trail = svgEl('path', { class: 'gm-trail', d: d(r.points), pathLength: 1, 'stroke-dasharray': '0 2' }, board.svg);
    const at = (f) => {
      const i = Math.min(r.points.length - 1, Math.round(f * (r.points.length - 1)));
      return r.points[i];
    };
    await tween(DEMO_MS, (f) => {
      const e = f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2;
      place(j, at(e), jugnuSize);
      trail.setAttribute('stroke-dasharray', `${e} 2`);
    });
    if (!alive) return false;
    j.classList.add('gm-fading');
    trail.classList.add('gm-fading');
    later(() => { j.remove(); trail.remove(); buddy.classList.remove('away'); demoing = false; }, FADE_MS);
    return true;
  }

  // Home: she traced it; the traveller hops in with a chime (logged).
  async function arrive(r) {
    log(r.animal, true);
    home.push(r.animal);
    trace = null;
    drawTrace();
    r.g.classList.add('gm-done');
    chime();
    const [x0, y0] = r.points[0];
    const [x1, y1] = r.points[r.points.length - 1];
    await tween(HOP_MS, (f) => {
      const x = x0 + (x1 - x0) * f;
      const y = y0 + (y1 - y0) * f - Math.sin(Math.PI * f) * 160;
      place(r.el, [x, y], animalSize * (1 - 0.35 * f));
    });
    if (!alive) return;
    r.el.classList.add('gm-home-in');
    r.homeEl.classList.add('gm-lit');
    if (boardDone(home, things)) {
      saveGameLevel(game, nextGameLevel(game, level, slips, things.length));
      board.el.classList.add('gm-glow');
      letterChime();
      later(onDone, DONE_MS);
    }
  }

  const stopTracking = trackSinglePointer(board.el, {
    onStart: (p) => {
      if (paused || demoing || trace) return;
      const u = board.toUnits(p);
      const r = roads.find((road) => !home.includes(road.animal) && startsAtAnimal(u, road, P.reach));
      if (!r) return;
      trace = { road: r, state: startTrace(), pts: [u], moved: 0 };
      requestDraw();
    },
    onMove: (points) => {
      if (!trace) return;
      for (const p of points) {
        const u = board.toUnits(p);
        const r = trace.road;
        trace.moved = Math.max(trace.moved, Math.hypot(u[0] - trace.pts[0][0], u[1] - trace.pts[0][1]));
        const step = stepTrace(trace.state, u, r, tolerance, P.homeReach);
        if (!step.on) return leftRoad(r);
        trace.state = step.state;
        trace.pts.push(u);
        if (step.done) return arrive(r);
      }
      requestDraw();
    },
    onEnd: () => {
      // A tap on a traveller, not a trace: it wiggles. Not a try, not logged.
      if (trace && isPlainTap(trace.moved, board.s)) replay(trace.road.el, 'wig');
      fadeTrace();
    },
  });

  // A trace she was drawing is dropped, not logged (the tablet turned upright).
  const dropTrace = () => {
    trace = null;
    drawTrace();
  };
  board.onResize = dropTrace;

  // Show me (Slice 5J part 2): Jugnu flies the first road whose traveller is not
  // home yet; his trail fades. Nothing moves home; the log gets a help entry.
  async function showMe() {
    if (paused || demoing || trace) return false;
    const r = showMePath(roads, home);
    if (!r) return false;
    slips += 1;
    logAttempt(showMeLogEntry({ game, ms: performance.now() - opened }));
    return demo(r);
  }

  return {
    showMe,
    pause() { paused = true; dropTrace(); },
    resume() { paused = false; },
    stop() {
      if (!alive) return;
      alive = false;
      for (const t of timers) clearTimeout(t);
      timers.clear();
      stopTracking();
      board.stop();
    },
  };
}
