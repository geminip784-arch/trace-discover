// drawing.js — pure functions only. No DOM, no storage, no audio.
// The rules of the Drawing book (Slice 5E): the pictures of each level, where
// they sit on the board, reaching dots in order, closing a shape, Jugnu's idle
// hint, the level unlocks, the rainbow crayon and the "draw" attempt-log entry.
// dots.js and paper.js put them on screen. Coordinates are board units (the
// 1280 x 640 board of src/games.js), so everything she draws survives a resize.

import { PICTURES, LEVEL_PICTURES, PAIRS } from '../data/drawings.js';
import { levelLock, glowLevel } from './unlocks.js';

export const LEVELS = [1, 2, 3];
export const DOT_REACH_PX = 40;   // her finger this close to the next dot reaches it
export const UNLOCK_AFTER = 3;    // finished pictures of a level that open the next one
export const LEVEL1_DOTS = [6, 8];
export const MAX_DOTS = 10;

// Jugnu's hint: after 8 s without reaching a dot, then every 15 s, at most 3
// times for the same dot. Reaching a dot starts the count again.
export const HINT_FIRST_MS = 8000;
export const HINT_EVERY_MS = 15000;
export const HINT_MAX = 3;

// ---- the pictures ----

// The menu's pictures for a level: { id, things } (level 3: two things).
export function levelPictures(level) {
  if (level === 3) return PAIRS.map((p) => ({ id: p.id, things: [...p.things] }));
  return LEVEL_PICTURES.map((id) => ({ id, things: [id] }));
}

export const pictureId = (level, id) => `L${level}:${id}`;
export const findPicture = (level, id) => levelPictures(level).find((p) => p.id === id) ?? null;

// Which dots a thing uses at a level: level 1 its own, levels 2 and 3 the level 2 dots.
export const dotsFor = (thing, level) => PICTURES[thing].dots[level === 1 ? 1 : 2];

// Where each thing sits on the board: { x, y, size } in units (the thing's
// 100 x 100 box scaled to size). One thing sits in the middle; two sit side by side.
export const BOXES = {
  one: [{ x: 400, y: 24, size: 480 }],
  two: [{ x: 150, y: 88, size: 420 }, { x: 710, y: 88, size: 420 }],
};
export const boxesFor = (things) => (things.length === 1 ? BOXES.one : BOXES.two);

// A thing's dots in board units, inside its box.
export const placeDots = (dots, box) => dots.map(([x, y]) => [box.x + (x / 100) * box.size, box.y + (y / 100) * box.size]);

// ---- reaching dots in order ----

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const EPS = 1e-9; // exactly 40 px counts, whatever the rounding

// The reach in units, for a board drawn at s px per unit.
export const reachUnits = (s, px = DOT_REACH_PX) => px / s;

// Drawing one closed shape of n dots. at: the dot she has reached last (0 is
// dot 1, where she starts); segments: how many of its n lines are drawn.
export const startDots = (n) => ({ n, at: 0, segments: 0, done: false });

// The dot she draws to next (after the last dot, dot 1 again: the shape closes).
export const nextDot = (state) => (state.at + 1) % state.n;

// A line may only start at the dot she has reached.
export const startsAtDot = (point, dots, state, reach) => !state.done && dist(point, dots[state.at]) <= reach + EPS;

// Her finger moved to `point`. Returns { state, reached, done }: reached is the
// index of the dot she just reached (only ever the next one, never a later dot),
// or null; done once the last line has joined back to dot 1.
export function stepDots(state, point, dots, reach) {
  if (state.done) return { state, reached: null, done: true };
  const next = nextDot(state);
  if (dist(point, dots[next]) > reach + EPS) return { state, reached: null, done: false };
  const segments = state.segments + 1;
  const done = segments === state.n;
  return { state: { ...state, at: next, segments, done }, reached: next, done };
}

// ---- Jugnu's idle hint ----

// When the next hint is due, in ms without progress, after `given` hints for
// this dot. Infinity once 3 have been given.
export const hintAt = (given) => (given >= HINT_MAX ? Infinity : HINT_FIRST_MS + given * HINT_EVERY_MS);

// One idle clock per dot: tick(ms) adds time (only while she is not paused);
// it returns true when Jugnu should fly now. reached() starts it again.
export const startIdle = () => ({ ms: 0, given: 0 });
export function tickIdle(idle, ms) {
  const next = { ...idle, ms: idle.ms + ms };
  if (next.ms >= hintAt(idle.given)) return { idle: { ...next, given: idle.given + 1 }, hint: true };
  return { idle: next, hint: false };
}
export const reachedIdle = () => startIdle();

// ---- the levels and the stars ----

// A level is open when 3 pictures of the level before it are finished.
// stars: the finished pictures' ids ('L1:house', 'L3:car-building', ...).
export function levelOpen(level, stars) {
  if (level <= 1) return true;
  const before = stars.filter((s) => s.startsWith(`L${level - 1}:`)).length;
  return before >= UNLOCK_AFTER && levelOpen(level - 1, stars);
}

// Slice 5R: a level row's lock (src/unlocks.js levelLock): null when open, or
// when every level is open for this child (all); else the pips { need, have }
// each of its tiles wears: the finished pictures of the level before.
export const levelLockOf = (level, stars, all = false) => levelLock({
  open: levelOpen(level, stars),
  have: stars.filter((s) => s.startsWith(`L${level - 1}:`)).length,
  need: UNLOCK_AFTER,
  all,
});
// Slice 5R: the level to glow when she taps a locked tile: the nearest open level before it.
export const levelGlow = (level, stars, all = false) => glowLevel(LEVELS, (l) => !levelLockOf(l, stars, all), level);

// ---- the rainbow crayon: its color changes as the line grows ----
export const rainbowColor = (length) => `hsl(${Math.round((length * 0.6) % 360)}, 90%, 58%)`;

// ---- the attempt log: one "draw" entry each time she reaches a dot ----
//   picture: the menu's picture ('house', 'car-building'); thing: what she is
//   drawing (differs only on level 3); level; dot: the number on the dot she
//   reached (1 when she closes the shape); ms: since the picture opened;
//   helped: Jugnu flew to this dot before she reached it.
export function drawLogEntry({ picture, thing, level, dot, ms, helped, now = new Date() }) {
  return { type: 'draw', time: now.toISOString(), picture, thing, level, dot, ms: Math.max(0, Math.round(ms)), helped: helped === true };
}

// ---- PR F (F3): the box of 12 crayons ----
// The crayon row in board units (1280 x 640), for a board shown at `scale`
// (CSS px per unit). One row of 12 crayons, the eraser, then the button; where
// a crayon in that row would be narrower than CRAYON_FIT.oneRowPx on screen (a
// narrow phone), two rows of 6 with bigger slots, the eraser and the button
// beside them. Every crayon's tap box stays at least CRAYON_FIT.minPx (44) wide
// and tall. Returns { rows, top (units: no line starts below it), slots: 13
// boxes { x, y, w, h } (the 12 crayons, then the eraser), button: { x, y, size } }.
// PR G: on a short screen (a phone held sideways) every tap box is at least the
// short screen's smallest target (src/rooms.js SHORT_SIZES.object, 64 px): pass it as `minPx`.
export const CRAYON_FIT = { oneRowPx: 56, minPx: 44 };
// PR G: a short screen's crayon box: square slots of at least minPx on screen, in
// as few rows as the board's width takes (the 12 crayons, the eraser, then the
// button, in reading order), `gap` units apart, at the board's foot.
export const CRAYON_GRID = { gap: 4, edge: 4, foot: 6 };
function crayonGrid(scale, n, minPx, boardH, c = CRAYON_GRID) {
  const w = Math.max(TWO_ROWS.w, Math.ceil((minPx + 2) / scale));
  const all = n + 2;
  const fits = (per) => per * w + (per - 1) * c.gap <= 1280 - 2 * c.edge;
  let rows = 2;
  while (rows < all && !fits(Math.ceil(all / rows))) rows++;
  const per = Math.ceil(all / rows);
  const x0 = (1280 - (per * w + (per - 1) * c.gap)) / 2;
  const y0 = boardH - c.foot - rows * w - (rows - 1) * c.gap;
  const at = (i) => ({ x: x0 + (i % per) * (w + c.gap), y: y0 + Math.floor(i / per) * (w + c.gap), w, h: w });
  const b = at(n + 1);
  return { rows, top: y0 - 6, slots: Array.from({ length: n + 1 }, (_, i) => at(i)), button: { x: b.x, y: b.y, size: w } };
}
const ONE_ROW = { x: 110, y: 514, w: 72, h: 116, gap: 4 };
const TWO_ROWS = { x: 120, w: 100, max: 128, gap: 8, bottom: 634 };
// PR G: `boardH` (units) is the board's height: a short screen's drawing board
// can be taller than 640 (src/phone-layout.js tallBoardH), the crayons at its foot.
export function crayonLayout(scale = 1, n = 12, minPx = CRAYON_FIT.minPx, boardH = 640) {
  if (ONE_ROW.w * scale >= Math.max(CRAYON_FIT.oneRowPx, minPx)) {
    const { x, y, w, h, gap } = ONE_ROW;
    const slots = Array.from({ length: n + 1 }, (_, i) => ({ x: x + i * (w + gap), y, w, h }));
    return { rows: 1, top: y - 6, slots, button: { x: x + (n + 1) * (w + gap) + 10, y: y + 2, size: h - 4 } };
  }
  if (minPx > CRAYON_FIT.minPx) return crayonGrid(scale, n, minPx, boardH);
  // Two rows: square slots, bigger on a smaller board so each stays 44 px or more on screen.
  const { x, gap, bottom } = TWO_ROWS;
  const w = Math.min(TWO_ROWS.max, Math.max(TWO_ROWS.w, Math.ceil((minPx + 2) / scale)));
  const ys = [bottom - 2 * w - gap, bottom - w];
  const per = Math.ceil(n / 2);
  const slots = Array.from({ length: n }, (_, i) => ({ x: x + (i % per) * (w + gap), y: ys[Math.floor(i / per)], w, h: w }));
  const right = x + per * (w + gap) + 12;
  slots.push({ x: right, y: ys[1], w, h: w }); // the eraser, at the end of the second row
  const bx = right + w + 16;
  const size = Math.min(140, 1270 - bx);
  return { rows: 2, top: ys[0] - 6, slots, button: { x: bx, y: ys[0] + (2 * w + gap - size) / 2, size } };
}

// ---- PR H: the crayons on a very short screen, and the picture above them ----
// Where the crayons need DRAWER_ROWS rows or more (a small phone in a browser
// tab, about 592 x 280), they wait in a drawer: one button in the right button
// column, showing her crayon, opens the box at the board's foot; picking a
// crayon closes it. The paper or the picture keeps the whole board.
export const DRAWER_ROWS = 3;
export const useDrawer = (layout) => layout.rows >= DRAWER_ROWS;

// PR H: a dot-to-dot picture on a short screen's tall board ends above the
// crayons (`top`, units, crayonLayout's top): its boxes (boxesFor) and, at
// level 3, its scene (sky and grass, to 628 units) are scaled as one by k <= 1
// about the board's middle and its top edge, `gap` units clear of the crayons.
// Returns { k, boxes, transform } (transform: the same move, for an SVG group).
export const PICTURE_FIT = { edge: 12, gap: 6, scene: 628, mid: 640 };
export function fitPicture(boxes, top, { scene = false } = {}, f = PICTURE_FIT) {
  const bottom = scene ? f.scene : Math.max(...boxes.map((b) => b.y + b.size));
  const k = Math.min(1, (top - f.gap - f.edge) / (bottom - f.edge));
  const at = (x, y) => [f.mid + (x - f.mid) * k, f.edge + (y - f.edge) * k];
  return {
    k,
    boxes: boxes.map((b) => { const [x, y] = at(b.x, b.y); return { x, y, size: b.size * k }; }),
    transform: `translate(${f.mid * (1 - k)} ${f.edge * (1 - k)}) scale(${k})`,
  };
}
