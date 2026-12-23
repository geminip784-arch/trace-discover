// maze.js — pure functions only. No DOM, no storage, no audio.
// The mazes of the jungle adventure ("Find the lost duck", src/quest-game.js):
// how big a maze is on her screen, a new one every time, what waits in it, and
// how the hero follows her finger. src/maze-view.js draws and plays it.
//
// A maze is `cols` x `rows` squares, numbered along the rows from the top left.
// Every square can be reached from every other (makeMaze joins them all), so a
// maze always has a way through. tests/maze.test.js makes thousands to check.
// Every random choice takes `rand` (Math.random by default).

import { shuffle } from './finds.js';

// The three levels, on a tablet. A small screen gets fewer squares (mazeLayout):
// a square is never under MIN_CELL px on screen, so a finger always fits.
export const MAZE_LEVELS = [
  { cols: 7, rows: 4 },
  { cols: 10, rows: 5 },
  { cols: 14, rows: 7 },
];
export const MIN_CELL = 56;
const SMALLEST = { cols: 4, rows: 3 };

export const MAZE = {
  branch: 0.25,       // how often a path starts from an older square: more side paths
  gateSaves: 2,       // steps the gate saves at least
  tries: 30,          // mazes made, the one with the longest search kept
  reach: 2,           // squares ahead of the hero her finger may be
  light: 1.75,        // how far he sees in the dark, in squares
  dragonLight: 3,     // with Dragon's warm light
  hintSteps: 4,       // the squares Jugnu shows
  waitMs: 20000,      // no move for this long: Jugnu shows the next turn
  lostMs: 75000,      // or moving this long without getting any closer
};

const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
export const colOf = (m, c) => c % m.cols;
export const rowOf = (m, c) => Math.floor(c / m.cols);
export const isOpen = (m, a, b) => m.open.has(key(a, b));

// The squares beside c (up to 4), walls or not.
export function beside(m, c) {
  const x = colOf(m, c), y = rowOf(m, c);
  return [x > 0 && c - 1, x < m.cols - 1 && c + 1, y > 0 && c - m.cols, y < m.rows - 1 && c + m.cols].filter((n) => n !== false);
}
export const exits = (m, c) => beside(m, c).filter((n) => isOpen(m, c, n));

// A maze: squares joined one by one until all are, so there is one way between any two.
export function makeMaze(cols, rows, rand = Math.random) {
  const m = { cols, rows, open: new Set() };
  const first = Math.floor(rand() * cols * rows);
  const seen = new Set([first]);
  const active = [first];
  while (active.length) {
    const i = rand() < MAZE.branch ? Math.floor(rand() * active.length) : active.length - 1;
    const next = beside(m, active[i]).filter((n) => !seen.has(n));
    if (!next.length) { active.splice(i, 1); continue; }
    const to = next[Math.floor(rand() * next.length)];
    m.open.add(key(active[i], to));
    seen.add(to);
    active.push(to);
  }
  return m;
}
// The same maze with the wall between a and b open too (the gate Tortoise holds).
export const withOpen = (m, a, b) => ({ ...m, open: new Set([...m.open, key(a, b)]) });

// Steps from `from` to every square (Infinity: no way).
export function distances(m, from) {
  const d = new Array(m.cols * m.rows).fill(Infinity);
  d[from] = 0;
  const queue = [from];
  for (let i = 0; i < queue.length; i++) for (const n of exits(m, queue[i])) if (d[n] === Infinity) { d[n] = d[queue[i]] + 1; queue.push(n); }
  return d;
}
// The shortest way, both ends included; null when there is none.
export function wayTo(m, from, to) {
  const d = distances(m, to);
  if (d[from] === Infinity) return null;
  const way = [from];
  while (way.at(-1) !== to) way.push(exits(m, way.at(-1)).find((n) => d[n] === d[way.at(-1)] - 1));
  return way;
}

// ---- what waits in the mazes ----

const column = (m, x) => Array.from({ length: m.rows }, (_, y) => y * m.cols + x);
const pick = (list, rand) => list[Math.floor(rand() * list.length)];

// A maze with a start on one side and the end as deep in the other half as it goes.
function longMaze({ cols, rows }, side, rand) {
  let best = null;
  for (let i = 0; i < MAZE.tries; i++) {
    const maze = makeMaze(cols, rows, rand);
    const start = pick(column(maze, side === 'left' ? 0 : cols - 1), rand);
    const d = distances(maze, start);
    const far = d.map((_, c) => c).filter((c) => (side === 'left' ? colOf(maze, c) >= cols / 2 : colOf(maze, c) < cols / 2));
    const end = far.reduce((a, c) => (d[c] > d[a] ? c : a));
    if (!best || d[end] > best.length) best = { maze, start, end, length: d[end] };
  }
  return best;
}

// The dark jungle: { maze, start, goal (the duck), tortoise }. The tortoise is
// stuck about halfway along the way to the duck.
export function searchMaze(size, rand = Math.random) {
  const { maze, start, end } = longMaze(size, 'left', rand);
  const way = wayTo(maze, start, end);
  const at = Math.round((way.length - 1) * (0.4 + 0.2 * rand()));
  return { maze, start, goal: end, tortoise: way[at], letters: [], gate: null };
}

// How long the walk is that visits these squares in this order.
export const walk = (m, stops) => stops.slice(1).reduce((n, c, i) => n + distances(m, stops[i])[c], 0);

// The way home: { maze, start, goal (the pond), letters: [{ ch, cell }], gate }.
// The letters are met in order; from level 2 some wait a little way off the path.
// gate: { a, b, open }: the wall whose opening saves the most steps. Tortoise
// holds it open if she helped (helped); closed, it is a wall like any other.
export function homeMaze(size, word, opts = {}) {
  let best = null;
  for (let i = 0; i < MAZE.tries && !(best?.gate.saved >= MAZE.gateSaves); i++) {
    const h = oneHomeMaze(size, word, opts);
    if (!best || h.gate.saved > best.gate.saved) best = h;
  }
  return best;
}
function oneHomeMaze(size, word, { helped = false, off = 0, rand = Math.random }) {
  const { maze, start, end } = longMaze(size, 'right', rand);
  const way = wayTo(maze, start, end);
  const taken = new Set([start, end]);
  const letters = [...word].map((ch, i) => {
    const on = Math.round(((i + 1) * (way.length - 1)) / (word.length + 1));
    const free = (c) => !taken.has(c);
    const d = distances(maze, way[on]);
    const near = shuffle(d.map((_, c) => c).filter((c) => free(c) && !way.includes(c) && d[c] > 0 && d[c] <= off), rand);
    // On the path at its own place, or a step or two beside it; the nearest free square if that is taken.
    const cell = near[0] ?? d.map((_, c) => c).filter(free).sort((a, b) => d[a] - d[b])[0];
    taken.add(cell);
    return { ch, cell };
  });
  const gate = bestGate(maze, [start, ...letters.map((l) => l.cell), end]);
  gate.open = helped === true;
  return { maze: gate.open ? withOpen(maze, gate.a, gate.b) : maze, start, goal: end, tortoise: null, letters, gate };
}

// The wall that saves the most steps on the walk through `stops` when it opens.
export function bestGate(m, stops) {
  const ds = stops.map((c) => distances(m, c));
  let best = null;
  for (let a = 0; a < m.cols * m.rows; a++) for (const b of beside(m, a)) {
    if (b < a || isOpen(m, a, b)) continue;
    let saved = 0;
    for (let i = 0; i + 1 < stops.length; i++) {
      const now = ds[i][stops[i + 1]];
      saved += now - Math.min(now, ds[i][a] + 1 + ds[i + 1][b], ds[i][b] + 1 + ds[i + 1][a]);
    }
    if (!best || saved > best.saved) best = { a, b, saved };
  }
  return best;
}

// The square she is looking for now: the next letter, or the goal when all are found.
export const targetOf = (spec, found) => spec.letters[found]?.cell ?? spec.goal;

// ---- following her finger ----

// Her finger is on square `to`, the hero on `at`: the squares he walks, or null
// when he stays. He follows round a corner (MAZE.reach squares) or along a
// straight path, and never through a wall.
export function follow(m, at, to) {
  if (at === to) return null;
  const way = wayTo(m, at, to);
  if (!way) return null;
  const straight = way.every((c) => colOf(m, c) === colOf(m, at)) || way.every((c) => rowOf(m, c) === rowOf(m, at));
  return way.length - 1 <= MAZE.reach || straight ? way.slice(1) : null;
}
// The squares Rabbit can hop to from here: right behind a wall.
export const hops = (m, at) => beside(m, at).filter((n) => !isOpen(m, at, n));

// What shines in the dark by itself, so she knows where to go: the goal on
// levels 1 and 2; every letter on level 1, then only the next one.
export function shining(spec, level, found) {
  const letters = level === 1 ? spec.letters.slice(found) : spec.letters.slice(found, found + 1);
  return [...letters.map((l) => l.cell), ...(level < 3 || spec.letters.length ? [spec.goal] : [])];
}

// ---- how big it is on her screen ----

// The board's room (`w` x `h` units; `s` px a unit; `corner`: a phone's music
// corner, else null): the maze on the left, a strip on the right for the friend
// and what she looks for. { cols, rows, cell, x, y, strip: { x, y, w, h } }.
export function mazeLayout({ w, h, s = 1, corner = null }, level) {
  const edge = corner ? 4 : 14;
  const stripW = corner ? Math.max(84, w - corner.x0) : 190;
  const W = w - stripW - 2 * edge - (corner ? 6 : 14);
  const H = h - 2 * edge;
  let { cols, rows } = MAZE_LEVELS[level - 1];
  const min = MIN_CELL / s;
  cols = Math.max(SMALLEST.cols, Math.min(cols, Math.floor(W / min)));
  rows = Math.max(SMALLEST.rows, Math.min(rows, Math.floor(H / min)));
  const cell = Math.min(W / cols, H / rows);
  const y0 = corner ? Math.max(0, corner.y1) : 0;
  return {
    cols, rows, cell,
    x: edge + (W - cell * cols) / 2, y: edge + (H - cell * rows) / 2,
    strip: { x: w - stripW, y: y0, w: stripW, h: h - y0 },
  };
}
export const centerOf = (L, c) => [L.x + (c % L.cols + 0.5) * L.cell, L.y + (Math.floor(c / L.cols) + 0.5) * L.cell];
// The square under a point, or null outside the maze (half a square's margin counts).
export function cellAt(L, [x, y]) {
  const fx = (x - L.x) / L.cell, fy = (y - L.y) / L.cell;
  if (fx < -0.5 || fy < -0.5 || fx > L.cols + 0.5 || fy > L.rows + 0.5) return null;
  const cx = Math.min(L.cols - 1, Math.max(0, Math.floor(fx)));
  const cy = Math.min(L.rows - 1, Math.max(0, Math.floor(fy)));
  return cy * L.cols + cx;
}

// The closed walls as lines, [[x1, y1, x2, y2], ...] in units, the outside too.
// `skip`: a wall drawn another way (the gate), as [a, b].
export function wallLines(m, L, skip = null) {
  const out = [];
  const at = (x, y) => [L.x + x * L.cell, L.y + y * L.cell];
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    const c = y * m.cols + x;
    if (x < m.cols - 1 && !isOpen(m, c, c + 1) && !(skip && key(...skip) === key(c, c + 1))) out.push([...at(x + 1, y), ...at(x + 1, y + 1)]);
    if (y < m.rows - 1 && !isOpen(m, c, c + m.cols) && !(skip && key(...skip) === key(c, c + m.cols))) out.push([...at(x, y + 1), ...at(x + 1, y + 1)]);
  }
  out.push([...at(0, 0), ...at(m.cols, 0)], [...at(m.cols, 0), ...at(m.cols, m.rows)], [...at(m.cols, m.rows), ...at(0, m.rows)], [...at(0, m.rows), ...at(0, 0)]);
  return out;
}
