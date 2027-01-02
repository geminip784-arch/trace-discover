// roads-game.js — Hops, Loops and What does it eat, on screen (rules: src/roads.js).
// One animal, one road. It goes along under her finger and leaves a glowing
// trail. Off the road, or when she lifts her finger, it waits where it is and she
// goes on from there: nothing she traced is taken back. In What does it eat the
// road forks; a wrong end brings the animal back to the fork, without a sound.
// After 3 slips Jugnu flies the road (or the right food wiggles). Three boards make a play.

import {
  ROAD_BOARDS, ROAD_HINT_AFTER, SPIRAL_HOME, roadPlay, roadKey, roadLayout, roadLines, startRoad, roadFar, moveRoad, backToFork, pointAlong,
} from './roads.js';
import { gameLogEntry, showMeLogEntry } from './games.js';
import { roadBoard, pictureOf, ease } from './road-board.js';
import { svgEl, replay } from './match.js';
import { roadNote } from './notes.js';
import { labelItem } from './howto-view.js';
import { trackSinglePointer } from './input.js';
import { nextGameLevel } from './game-levels.js';
import { logAttempt, readLastPlay, saveLastPlay, readGameLevel, saveGameLevel } from './storage.js';
import { chime, letterChime } from './audio.js';

const HOP_MS = 550;
const BACK_MS = 700;
const NEXT_MS = 1100;
const DONE_MS = 1600;
const DEMO_MS_PER_UNIT = 1.9;

const d = (pts) => (pts.length ? `M${(pts.length === 1 ? [pts[0], pts[0]] : pts).map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')}` : '');

// game: 'road-food', 'road-hops' or 'road-loops'. onNote(text): the board's line.
// Returns { showMe, stop, pause, resume }.
export function playRoads(view, { game, onDone = () => {}, onNote = () => {}, rand = Math.random }) {
  const stage = roadBoard(view, { boards: ROAD_BOARDS, onDone });
  const { board, tween, place, add, line, fly } = stage;
  const L = roadLayout(game, { phone: board.phone, s: board.s });
  const rules = { tolerance: L.tolerance, homeReach: 0.5 * L.animal };
  const level = readGameLevel(game); // her own in this set (src/game-levels.js)
  const boards = roadPlay(game, readLastPlay(game), rand, level);
  saveLastPlay(game, boards.map(roadKey));

  const opened = performance.now();
  let no = 0;
  let now = null;       // this board
  let roads = null;     // its roads
  let state = null;
  let finger = null;    // where her finger was, while she traces
  let joined = false;   // ... and it has reached the road since it came down
  let slips = 0;        // on this board, up to the next hint
  let allSlips = 0;     // in the play, with taps on the "?": they move her level
  let busy = true;      // something moves by itself: touches wait
  let who = null;
  let homes = [];
  let trailEl = null;
  let framePending = false;
  const log = (ok, to) => logAttempt(gameLogEntry({ game, set: no, road: now.who, to, ok, ms: performance.now() - opened }));

  function nextBoard() {
    stage.clear();
    now = boards[no];
    no += 1;
    roads = roadLines(now, L);
    state = startRoad(roads.lines);
    slips = 0;
    const g = svgEl('g', { class: 'gm-road' });
    board.svg.prepend(g);
    // The edges first, then the tops, so the forks (and a loop's crossing) open into one road.
    const edge = board.phone ? 6 : 12;
    for (const [cls, w] of [['gm-road-edge', L.width + edge], ['gm-road-top', L.width], ['gm-road-mid', null]]) {
      for (const r of roads.lines) svgEl('path', { class: cls, d: d(r.points), ...(w ? { 'stroke-width': w } : {}) }, g);
    }
    now.g = g;
    trailEl = line('gm-trace');
    homes = now.ends.map((id, i) => {
      const el = add('gm-home rd-home', roads.homes[i], L.home * (now.shape === 'spiral' ? SPIRAL_HOME : 1), pictureOf(id));
      return labelItem(el, id);
    });
    who = labelItem(add('gm-animal', state.point, L.animal, pictureOf(now.who)), now.who);
    who.setAttribute('role', 'button');
    onNote(roadNote(game, now.who, now.eater));
    busy = false;
  }

  const draw = () => {
    framePending = false;
    trailEl.setAttribute('d', d(state.trail.map((t) => t.p)));
    place(who, state.point, L.animal);
  };
  const requestDraw = () => {
    if (!framePending) { framePending = true; requestAnimationFrame(draw); }
  };

  async function slip() {
    finger = null;
    log(false);
    replay(who, 'wig');
    slips += 1;
    allSlips += 1;
    if (slips < ROAD_HINT_AFTER || now.ends.length > 1) return;
    slips = 0;
    busy = true;
    if ((await tween(600)) && (await demo())) busy = false;
  }

  // A food it does not eat: the animal shakes its head and walks back to the fork.
  async function wrongEnd(i) {
    busy = true;
    finger = null;
    log(false, now.ends[i]);
    allSlips += 1;
    replay(who, 'wig');
    replay(homes[i], 'wig');
    if (!(await tween(600))) return;
    const from = roads.lines[i].length;
    state = backToFork(state, roads.lines, roads.fork);
    trailEl.setAttribute('d', d(state.trail.map((t) => t.p)));
    if (!(await tween(BACK_MS, (f) => place(who, pointAlong(roads.lines[i], from + (roads.fork - from) * ease(f)), L.animal)))) return;
    slips += 1;
    if (slips >= ROAD_HINT_AFTER - 1) { slips = 0; replay(homes[now.right], 'wig'); } // two wrong ends: only the right one is left
    busy = false;
  }

  async function arrive(i) {
    busy = true;
    finger = null;
    log(true, now.ends[i]);
    chime();
    now.g.classList.add('gm-done');
    const [x0, y0] = state.point;
    const [x1, y1] = roads.homes[i];
    if (!(await tween(HOP_MS, (f) => place(who, [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f - Math.sin(Math.PI * f) * 0.5 * L.animal], L.animal * (1 - 0.25 * f))))) return;
    who.classList.add('gm-home-in');
    homes[i].classList.add('gm-lit');
    stage.dots[no - 1].classList.add('on');
    if (!(await tween(NEXT_MS))) return;
    if (no < ROAD_BOARDS) { now.g.remove(); return nextBoard(); }
    saveGameLevel(game, nextGameLevel(game, level, allSlips, ROAD_BOARDS));
    letterChime();
    stage.finish(DONE_MS);
  }

  // Jugnu flies on from where the animal waits, to the road's end (in What does it eat: to the fork, then each food).
  async function demo() {
    const far = roadFar(state);
    const trail = line('gm-trail', { pathLength: 1, 'stroke-dasharray': '0 2' });
    let ok = true;
    if (now.ends.length > 1) {
      const start = Math.min(far, roads.fork);
      ok = await fly((f) => pointAlong(roads.lines[1], start + (roads.fork - start) * f), 900, L.jugnu);
      for (let i = 0; ok && i < homes.length; i++) {
        replay(homes[i], 'rd-look');
        ok = await tween(500);
      }
    } else {
      const r = roads.lines[0];
      const from = far >= r.length - 1 ? 0 : far;
      const pts = r.points.filter((_, i) => r.at[i] >= from);
      trail.setAttribute('d', d(pts));
      ok = await fly((f) => pointAlong(r, from + (r.length - from) * f), Math.max(1500, (r.length - from) * DEMO_MS_PER_UNIT), L.jugnu,
        (f) => trail.setAttribute('stroke-dasharray', `${f} 2`));
    }
    stage.drop(trail);
    return ok;
  }

  async function showMe() {
    if (busy || finger || !stage.ready()) return false;
    busy = true;
    allSlips += 1;
    logAttempt(showMeLogEntry({ game, set: no, ms: performance.now() - opened }));
    const ok = await demo();
    if (ok) busy = false;
    return ok;
  }

  const away = ([x, y]) => Math.hypot(x - state.point[0], y - state.point[1]);
  const stopTracking = trackSinglePointer(board.el, {
    onStart: (p) => {
      if (busy || finger || !stage.ready()) return;
      const u = board.toUnits(p);
      if (away(u) > 0.65 * L.animal) return;
      finger = u;
      joined = false;
    },
    onMove: (points) => {
      for (const p of points) {
        if (!finger) return;
        const to = board.toUnits(p);
        const r = moveRoad(state, joined ? finger : null, to, roads.lines, rules);
        // She may touch the animal at its edge: until her finger is on the road, it is not off it.
        if (!r.on && !joined && away(to) <= L.animal) continue;
        joined ||= r.on;
        state = r.state;
        requestDraw();
        if (!r.on) { slip(); return; }
        if (r.end !== null) {
          if (r.end === now.right) arrive(r.end); else wrongEnd(r.end);
          return;
        }
        finger = to;
      }
    },
    onEnd: () => { finger = null; },
  });
  board.onResize = () => { finger = null; };

  nextBoard();
  return {
    showMe,
    pause() { finger = null; stage.pause(); },
    resume: stage.resume,
    stop() { if (stage.stop()) stopTracking(); },
  };
}
