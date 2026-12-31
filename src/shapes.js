// shapes.js — pure functions only. No DOM, no storage, no audio.
// Tracing a circle, a square and a triangle (the Learn room's shape sorter). A shape is
// made here as a character (the format of data/chars/), so it is traced in the letters' own two
// rounds (src/game.js). It is no letter: it stands on the bare blackboard with no writing lines, it is
// never due for review, and its star is saved with the games' stars.

export const SHAPES_BOOK = 'shapes';
export const TRACE_SHAPES = ['shape-circle', 'shape-square', 'shape-triangle'];
export const isShape = (id) => TRACE_SHAPES.includes(id);
export const shapeName = (id) => id.slice('shape-'.length); // 'circle': the word under it, and its clay picture

const STEP = 1 / 23; // line units between two points, as in the letters' files
const MARGIN = 0.08; // the left edge, as the letters'
const round3 = (v) => Math.round(v * 1000) / 1000;

// Straight lines through the corners, evenly spaced, every corner kept exactly.
export function sides(...corners) {
  const out = [corners[0]];
  for (let i = 1; i < corners.length; i++) {
    const [a, b] = [corners[i - 1], corners[i]];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP);
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out.map((p) => p.map(round3));
}
// A whole circle from its top, the way she writes O.
function ring(cx, cy, r) {
  const n = Math.ceil((2 * Math.PI * r) / STEP);
  return Array.from({ length: n + 1 }, (_, k) => {
    const a = -Math.PI / 2 - (2 * Math.PI * k) / n;
    return [round3(cx + r * Math.cos(a)), round3(cy + r * Math.sin(a))];
  });
}
const line = (part, points) => ({ kind: 'line', part, points });
const shape = (id, width, strokes, more = {}) => ({ id, script: 'shape', direction: 'ltr', width, ...more, strokes });

const L = MARGIN, R = MARGIN + 1;           // the square's sides
const T = 1.16, TOP = [MARGIN + T / 2, 0];  // the triangle's base (all sides nearly equal) and its top corner

// A square's or a triangle's sides are drawn as the letters' sticks are, down and across, but in any order;
// or the whole shape in one go, all the way round.
const CHARS = {
  'shape-circle': shape('shape-circle', 1 + 2 * MARGIN, [line('circle', ring(MARGIN + 0.5, 0.5, 0.5))]),
  'shape-square': shape('shape-square', 1 + 2 * MARGIN, [
    line('left side', sides([L, 0], [L, 1])),
    line('bottom side', sides([L, 1], [R, 1])),
    line('top side', sides([L, 0], [R, 0])),
    line('right side', sides([R, 0], [R, 1])),
  ], { anyOrder: [[0, 1, 2, 3]], plans: [{ strokes: [line('square', sides([L, 0], [L, 1], [R, 1], [R, 0], [L, 0]))] }] }),
  'shape-triangle': shape('shape-triangle', T + 2 * MARGIN, [
    line('left side', sides(TOP, [L, 1])),
    line('bottom side', sides([L, 1], [L + T, 1])),
    line('right side', sides(TOP, [L + T, 1])),
  ], { anyOrder: [[0, 1, 2]], plans: [{ strokes: [line('triangle', sides(TOP, [L, 1], [L + T, 1], TOP))] }] }),
};
export const shapeChar = (id) => CHARS[id] ?? null;

// The screens: the shape sorter's page (three shapes and Match's shapes set) and what its tiles open.
// The next state, or null when the event is not one of its own.
export function shapesNavigate(state, event) {
  const menu = { screen: SHAPES_BOOK };
  if (state.screen === SHAPES_BOOK) {
    if (event.type === 'openShape' && isShape(event.id)) return { screen: 'write', char: event.id, book: SHAPES_BOOK };
    if (event.type === 'openShapeMatch') return { screen: 'play', game: 'shapes', from: SHAPES_BOOK };
    return null;
  }
  if (state.book === SHAPES_BOOK && event.type === 'letterDone') return menu;
  if (state.screen === 'play' && state.from === SHAPES_BOOK && ['back', 'gameDone'].includes(event.type)) return menu;
  return null;
}
