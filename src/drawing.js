// drawing.js — pure functions only. No DOM, no storage, no audio.
// The rules of the Drawing book (Slice 5E): the pictures of each level, where
// they sit on the board, reaching dots in order, closing a shape, Jugnu's idle
// hint, the level unlocks, the rainbow crayon and the "draw" attempt-log entry.
// dots.js and paper.js put them on screen. Coordinates are board units (the
// 1280 x 640 board of src/games.js), so everything she draws survives a resize.

import { PICTURES, LEVEL_PICTURES, PAIRS } from '../data/drawings.js';
import { levelLock, glowLevel } from './unlocks.js';

export const LEVELS = [1, 2, 3];
export const DOT_REACH_PX = 40;   // her finger this close to the next dot reaches it, at most
// Where dots stand close together (a phone, or a small picture) the reach is this
// share of the way to the nearer of a dot's two neighbours, so a dot is never
// reached from the dot before it (the family test, December 2026: the lines cut
// across the dots). Never under DOT_REACH_MIN px (or half the way, if
// that is less), so a finger can still hit it.
export const DOT_REACH_SHARE = 0.45;
export const DOT_REACH_MIN = 12;
export const UNLOCK_AFTER = 3;    // finished pictures of a level that open the next one
export const LEVEL1_DOTS = [6, 8];
export const MAX_DOTS = 14;       // levels 2 and 3, each thing

// Jugnu's hint: after 8 s without reaching a dot, then every 15 s, at most 3
// times for the same dot. Reaching a dot starts the count again.
export const HINT_FIRST_MS = 8000;
export const HINT_EVERY_MS = 15000;
export const HINT_MAX = 3;

// ---- the pictures ----

// The menu's pictures for a level: { id, things } (level 3: two things).
export function levelPictures(level) {
  if (level === 3) return PAIRS.map((p) => ({ id: p.id, things: [...p.things] }));
  return LEVEL_PICTURES[level].map((id) => ({ id, things: [id] }));
}

export const pictureId = (level, id) => `L${level}:${id}`;
export const findPicture = (level, id) => levelPictures(level).find((p) => p.id === id) ?? null;

// A thing's dots, in the order she joins them.
export const dotsFor = (thing) => PICTURES[thing].dots;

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

// The reach of dot `i` (units), for a board drawn at s px per unit.
export function dotReach(dots, i, s) {
  const n = dots.length;
  const gap = Math.min(dist(dots[i], dots[(i + 1) % n]), dist(dots[i], dots[(i + n - 1) % n])) * s;
  return reachUnits(s, Math.min(DOT_REACH_PX, Math.max(Math.min(DOT_REACH_MIN, gap / 2), gap * DOT_REACH_SHARE)));
}
// The points of her finger's way from a to b, `step` apart (b last), so a quick
// line that passes over a dot between two touch points still reaches it.
export function wayBetween(a, b, step) {
  const n = Math.max(1, Math.ceil(dist(a, b) / step));
  return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n]);
}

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
// stars: the finished pictures' ids ('L1:house', 'L3:castle-dragon', ...).
// start: the levels up to this one are open from the first day, for her age (src/ages.js).
export function levelOpen(level, stars, start = 1) {
  if (level <= Math.max(1, start)) return true;
  const before = stars.filter((s) => s.startsWith(`L${level - 1}:`)).length;
  return before >= UNLOCK_AFTER && levelOpen(level - 1, stars, start);
}

// Slice 5R: a level row's lock (src/unlocks.js levelLock): null when open, or
// when every level is open for this child (all); else the pips { need, have }
// each of its tiles wears: the finished pictures of the level before.
export const levelLockOf = (level, stars, all = false, start = 1) => levelLock({
  open: levelOpen(level, stars, start),
  have: stars.filter((s) => s.startsWith(`L${level - 1}:`)).length,
  need: UNLOCK_AFTER,
  all,
});
// Slice 5R: the level to glow when she taps a locked tile: the nearest open level before it.
export const levelGlow = (level, stars, all = false, start = 1) => glowLevel(LEVELS, (l) => !levelLockOf(l, stars, all, start), level);

// ---- the rainbow crayon: its color changes as the line grows ----
export const rainbowColor = (length) => `hsl(${Math.round((length * 0.6) % 360)}, 90%, 58%)`;

// ---- the attempt log: one "draw" entry each time she reaches a dot ----
//   picture: the menu's picture ('house', 'castle-dragon'); thing: what she is
//   drawing (differs only on level 3); level; dot: the number on the dot she
//   reached (1 when she closes the shape); ms: since the picture opened;
//   helped: Jugnu flew to this dot before she reached it.
export function drawLogEntry({ picture, thing, level, dot, ms, helped, now = new Date() }) {
  return { type: 'draw', time: now.toISOString(), picture, thing, level, dot, ms: Math.max(0, Math.round(ms)), helped: helped === true };
}

// ---- PR I: the crayon box ----
// The crayons wait in a box: a round clay button at the top of the right
// button column shows her crayon (or the eraser); a tap opens the box, a clay
// panel over the paper's top-right corner, left of the button column, with the
// 12 crayons standing upright in their order (CRAYONS in data/drawings.js),
// every one the same size, in a grid. Each crayon's tap box is at least `minPx`
// wide (88 on a taller screen, 64 on a short one: src/rooms.js minTarget) and
// `tall` times that tall, so an upright crayon fills it; where 2 rows (6 x 2)
// do not fit the room (`room`: the paper's px, w x h, the panel may cover), 3
// rows (4 x 3), then 4 (3 x 4), then 6 (2 x 6). `gap` between boxes, `pad`
// round them inside the panel. Returns { cols, rows, cell: { w, h }, w, h,
// slots: [{ x, y }] (each box's top-left inside the panel, in reading order) }.
export const CRAYON_BOX = { gap: 6, pad: 12, tall: 1.3, shapes: [[6, 2], [4, 3], [3, 4], [2, 6]] };
export function crayonBox(room, minPx, n = 12, c = CRAYON_BOX) {
  const size = (cols, rows, k) => ({ w: cols * minPx + (cols - 1) * c.gap + 2 * c.pad, h: rows * Math.round(minPx * k) + (rows - 1) * c.gap + 2 * c.pad });
  const fits = ([cols, rows], k) => { const b = size(cols, rows, k); return cols * rows >= n && b.w <= room.w && b.h <= room.h; };
  // Upright crayons where they fit; square boxes (still minPx) before more rows.
  const pick = c.shapes.find((g) => fits(g, c.tall)) ? [c.shapes.find((g) => fits(g, c.tall)), c.tall]
    : c.shapes.find((g) => fits(g, 1)) ? [c.shapes.find((g) => fits(g, 1)), 1]
      : [c.shapes[c.shapes.length - 1], 1];
  const [[cols, rows], k] = pick;
  const cell = { w: minPx, h: Math.round(minPx * k) };
  const slots = Array.from({ length: n }, (_, i) => ({ x: c.pad + (i % cols) * (cell.w + c.gap), y: c.pad + Math.floor(i / cols) * (cell.h + c.gap) }));
  return { cols, rows, cell, ...size(cols, rows, k), slots };
}

// ---- PR I: a dot-to-dot picture on the paper ----
// The paper is 1280 units wide and as tall as its shape on this screen gives
// (`h` units: src/paper-board.js). A picture was drawn for 1280 x 640: its
// things (boxesFor) and, at level 3, its scene (sky and grass, to 628 units)
// are scaled as one by k <= 1 about the paper's middle so the whole picture
// fits its height, `edge` units from the top and bottom, and centred top to
// bottom. Returns { k, boxes, transform } (transform: the same move, for an SVG group).
export const PICTURE_FIT = { edge: 12, scene: 628, mid: 640 };
export function fitPicture(boxes, h, { scene = false } = {}, f = PICTURE_FIT) {
  const bottom = scene ? f.scene : Math.max(...boxes.map((b) => b.y + b.size));
  const k = Math.min(1, (h - 2 * f.edge) / (bottom - f.edge));
  const ty = h / 2 - ((f.edge + bottom) * k) / 2; // the picture's [edge, bottom] centred in [0, h]
  const at = (x, y) => [f.mid + (x - f.mid) * k, y * k + ty];
  return {
    k,
    boxes: boxes.map((b) => { const [x, y] = at(b.x, b.y); return { x, y, size: b.size * k }; }),
    transform: `translate(${f.mid * (1 - k)} ${ty}) scale(${k})`,
  };
}

// ---- a dot-to-dot picture on a phone ----
// On a short screen (a phone held sideways) she sees the thing she is drawing
// from nearer: `rect` ({ x, y, w, h } in units: its dots, or its colored picture)
// fills the paper (1280 x `h` units), `edge` units clear all round for the dots
// and the ring that shows the next one. Nothing in the picture moves: only the
// view. Returns { x, y, z }: the unit at the paper's top-left corner and how many
// times bigger everything is.
export const NEAR_EDGE = 38;
export function nearView(rect, h, edge = NEAR_EDGE) {
  const w = 2 * PICTURE_FIT.mid;
  const z = Math.min(w / (rect.w + 2 * edge), h / (rect.h + 2 * edge));
  return { x: rect.x + rect.w / 2 - w / z / 2, y: rect.y + rect.h / 2 - h / z / 2, z };
}

// The rectangle round some points.
export function boundsOf(points) {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
