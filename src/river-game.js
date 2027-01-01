// river-game.js — Cross the river, on screen (rules: src/river.js).
// Stepping stones lie in a clay river. The first ones are lit and show the
// rule; she draws a line from stone to stone (or taps them), one of three each
// step. Right: the stone lights with a note and her line stays. Wrong: that stone
// bobs, no sound, and she tries again; after 3 the right one wiggles. At the far
// side the animal hops over all her stones to its home. Three boards make a play.

import { RIVER_BOARDS, RIVER_CROSSERS, riverPlay, riverKey, riverLayout, startRiver, touchStone, stoneAt } from './river.js';
import { gameLogEntry, showMeLogEntry } from './games.js';
import { PAINTS } from '../data/games.js';
import { roadBoard, pictureOf } from './road-board.js';
import { replay } from './match.js';
import { riverNote } from './notes.js';
import { labelItem } from './howto-view.js';
import { trackSinglePointer } from './input.js';
import { nextGameLevel } from './game-levels.js';
import { logAttempt, readLastPlay, saveLastPlay, readGameLevel, saveGameLevel } from './storage.js';
import { chime, letterChime, countTone } from './audio.js';

const HOP_MS = 260;
const NEXT_MS = 900;
const DONE_MS = 1600;
const HINT_DELAY_MS = 650;
const DEMO_MS = 1100;

// game: 'river-numbers', 'river-letters' or 'river-colors'. onNote(text): the board's line.
// Returns { showMe, stop, pause, resume }.
export function playRiver(view, { game, onDone = () => {}, onNote = () => {}, rand = Math.random }) {
  const stage = roadBoard(view, { boards: RIVER_BOARDS, onDone });
  const { board, tween, place, add, line, fly } = stage;
  const level = readGameLevel(game); // her own in this set (src/game-levels.js)
  const boards = riverPlay(game, readLastPlay(game), rand, level);
  saveLastPlay(game, boards.map(riverKey));
  const colors = game === 'river-colors';

  const opened = performance.now();
  let no = 0;
  let now = null;
  let L = null;
  let state = null;
  let steps = 0;       // steps in the play so far (a small screen has fewer on a board)
  let slips = 0;       // wrong stones, and taps on the "?"
  let way = [];        // the middles of the lit stones
  let columns = [];    // the stones she chooses from, a column a step
  let who = null;
  let homeEl = null;
  let wayEl = null;
  let liveEl = null;
  let drawing = false; // her finger is down
  let over = null;     // the stone under it, so one visit counts once
  let busy = true;

  function stone(at, size, value, cls = '') {
    const el = add(`rv-stone${cls}`, at, size, colors ? '' : `<span>${value}</span>`);
    el.style.setProperty('--d', `${size}px`);
    if (colors) { el.classList.add('rv-paint'); el.style.setProperty('--c', PAINTS[value].paint); }
    return el;
  }

  function nextBoard() {
    stage.clear();
    now = boards[no];
    no += 1;
    state = startRiver();
    L = riverLayout({ given: now.given.length, steps: now.steps.length }, { phone: board.phone, s: board.s });
    steps += L.n;
    const r = L.river;
    add('rv-river', [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2], r.x1 - r.x0, '', r.y1 - r.y0);
    wayEl = line('gm-trace rv-way');
    liveEl = line('gm-trace rv-way rv-live');
    way = [...L.given];
    now.given.forEach((v, i) => stone(L.given[i], L.small, v, ' rv-on'));
    columns = L.columns.map((col, k) => col.map((at, i) => {
      const el = stone(at, L.stone, now.steps[k].stones[i]);
      el.setAttribute('role', 'button');
      return el;
    }));
    homeEl = labelItem(add('gm-home rd-home', L.home.at, L.home.size, pictureOf(RIVER_CROSSERS[now.who])), RIVER_CROSSERS[now.who]);
    who = labelItem(add('gm-animal', L.who.at, L.who.size, pictureOf(now.who)), now.who);
    drawWay();
    ask();
    onNote(riverNote(game, now.type));
    busy = false;
  }
  // The three stones she chooses from now stand out a little; the ones to come wait.
  function ask() {
    columns.forEach((col, k) => col.forEach((el) => el.classList.toggle('rv-next', k === state.step)));
  }
  const path = (pts) => (pts.length ? `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')}` : '');
  const drawWay = () => wayEl.setAttribute('d', path(way));
  const drawLive = (u) => liveEl.setAttribute('d', u ? path([way[way.length - 1], u]) : '');

  async function touch(index) {
    const step = state.step;
    const values = now.steps[step];
    const r = touchStone(state, now, index);
    state = r.state;
    logAttempt(gameLogEntry({ game, set: no, from: String(values.stones[index]), to: String(values.stones[values.right]), ok: r.ok, ms: performance.now() - opened }));
    if (!r.ok) {
      slips += 1;
      replay(columns[step][index], 'rv-bob');
      if (r.hint === null) return;
      if ((await tween(HINT_DELAY_MS)) && state.step === step && !busy) replay(columns[step][r.hint], 'wig');
      return;
    }
    columns[step][index].classList.add('rv-on');
    way.push(L.columns[step][index]);
    countTone(step);
    drawWay();
    ask();
    if (state.step === L.n) cross();
  }

  // Over: the animal hops along every lit stone to its home.
  async function cross() {
    busy = true;
    drawing = false;
    drawLive(null);
    who.classList.remove('has-word');
    let here = L.who.at;
    const size = Math.min(L.who.size, L.stone);
    const stops = [...way.map(([x, y]) => [x, y - 0.25 * L.stone]), L.home.at];
    if (!(await tween(350))) return;
    for (const [i, to] of stops.entries()) {
      const from = here;
      if (!(await tween(HOP_MS, (f) => place(who, [from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f - Math.sin(Math.PI * f) * 0.3 * L.stone], size)))) return;
      here = to;
      if (i < stops.length - 1) countTone(i);
    }
    chime();
    who.classList.add('gm-home-in');
    homeEl.classList.add('gm-lit');
    stage.dots[no - 1].classList.add('on');
    if (!(await tween(NEXT_MS))) return;
    if (no < RIVER_BOARDS) return nextBoard();
    saveGameLevel(game, nextGameLevel(game, level, slips, steps));
    letterChime();
    stage.finish(DONE_MS);
  }

  // Show me: Jugnu flies along the lit stones and on to the next right one, which glows; the move is hers.
  async function showMe() {
    if (busy || drawing || !stage.ready()) return false;
    busy = true;
    slips += 1;
    logAttempt(showMeLogEntry({ game, set: no, ms: performance.now() - opened }));
    const step = state.step;
    const right = now.steps[step].right;
    const stops = [...way.slice(-3), L.columns[step][right]].map(([x, y]) => [x, y - 0.2 * L.stone]);
    const at = (f) => {
      const k = Math.min(stops.length - 2, Math.floor(f * (stops.length - 1)));
      const g = f * (stops.length - 1) - k;
      return [stops[k][0] + (stops[k + 1][0] - stops[k][0]) * g, stops[k][1] + (stops[k + 1][1] - stops[k][1]) * g];
    };
    let ok = await fly(at, DEMO_MS * 2, L.jugnu);
    if (ok) {
      replay(columns[step][right], 'rd-look');
      ok = await tween(700);
    }
    if (ok) busy = false;
    return ok;
  }

  // reach: a tap counts on the whole stone; a passing finger only near its middle,
  // so crossing a corner of a wrong stone on the way is not a choice.
  function visit(u, reach) {
    if (busy || state.step >= L.n) return;
    const i = stoneAt(u, L.columns[state.step], reach * L.stone);
    const key = i === null ? null : `${state.step}/${i}`;
    if (key !== null && key !== over) touch(i);
    over = key;
  }
  const lift = () => { drawing = false; over = null; if (liveEl) drawLive(null); };
  const stopTracking = trackSinglePointer(board.el, {
    onStart: (p) => {
      if (busy || !stage.ready()) return;
      drawing = true;
      over = null;
      const u = board.toUnits(p);
      visit(u, 0.56);
    },
    onMove: (points) => {
      if (!drawing) return;
      let u = null;
      for (const p of points) { u = board.toUnits(p); visit(u, 0.36); }
      if (u && drawing) drawLive(u);
    },
    onEnd: lift,
  });
  board.onResize = lift;

  nextBoard();
  return {
    showMe,
    pause() { lift(); stage.pause(); },
    resume: stage.resume,
    stop() { if (stage.stop()) stopTracking(); },
  };
}
