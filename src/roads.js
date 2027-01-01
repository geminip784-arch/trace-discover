// roads.js — pure functions only. No DOM, no storage, no audio.
// The one-road games on the Follow the path page (src/roads-game.js puts them on screen):
//   road-hops   a bouncing road (hills, waves, zigzags), the strokes of m, n, u and v
//   road-loops  a looping road (loops over and under, a spiral in), the strokes of e, l, o and c
//   road-food   a road that forks in three: only one ends at what the animal eats
// A play is three boards, each harder, never one of the last play's travellers.
// Her place on a road is how far along it she is, so where a loop crosses itself
// she cannot jump to the other arm, and she may lift her finger and go on from there.

import { freshPlay } from './games.js';
import { shuffle } from './finds.js';

export const ROAD_GAMES = ['road-food', 'road-hops', 'road-loops'];
export const ROAD_BOARDS = 3;
export const ROAD_HINT_AFTER = 3; // times off the road (or at a wrong food), then a hint

// Who travels, and where to. Hoppers and walkers bounce; the fliers and the swimmers loop.
export const HOPPERS = {
  rabbit: 'carrot', frog: 'pond', dog: 'kennel', horse: 'barn', cow: 'barn', duck: 'pond', cat: 'sofa', goat: 'tree',
};
export const LOOPERS = {
  bee: 'hive', bird: 'nest', butterfly: 'flower', parrot: 'tree', fish: 'bowl', spider: 'web', whale: 'ball', jellyfish: 'star',
};
// What each animal eats, and foods it plainly does not (a food it might also
// take, such as an apple for the rabbit, never stands beside the right one).
// The bear eats nearly everything, so only things that are no food stand by his honey.
export const EATS = {
  rabbit: { food: 'carrot', not: ['fish', 'honey', 'egg'] },
  bee: { food: 'flower', not: ['fish', 'nut', 'carrot'] },
  butterfly: { food: 'flower', not: ['fish', 'nut', 'egg'] },
  horse: { food: 'apple', not: ['fish', 'honey', 'egg'] },
  giraffe: { food: 'tree', not: ['fish', 'honey', 'egg'] },
  elephant: { food: 'banana', not: ['fish', 'honey', 'egg'] },
  parrot: { food: 'nut', not: ['fish', 'milk', 'honey'] },
  bear: { food: 'honey', not: [] },
};
export const NOT_FOOD = ['umbrella', 'ball', 'book', 'hat', 'kite', 'clock', 'key', 'drum', 'car', 'chair'];
// How many of the two wrong ends are real foods, board by board.
export const WRONG_FOODS = [0, 1, 2];

// The roads of each board, from easy to hard: one of these, `n` hops or loops.
export const ROAD_SHAPES = {
  'road-hops': [
    [{ shape: 'hills', n: 3 }, { shape: 'waves', n: 2 }],
    [{ shape: 'zigzag', n: 4 }, { shape: 'waves', n: 3 }, { shape: 'bowls', n: 4 }],
    [{ shape: 'grow', n: 5 }, { shape: 'hills', n: 5 }, { shape: 'zigzag', n: 5 }],
  ],
  'road-loops': [
    [{ shape: 'loops', n: 2 }],
    [{ shape: 'under', n: 2 }, { shape: 'loops', n: 3 }],
    [{ shape: 'spiral', n: 2 }, { shape: 'under', n: 3 }],
  ],
};

// Levels 2 and 3: each play's three boards. Level 1: ROAD_SHAPES, and WRONG_FOODS.
const HARD_HOPS = [{ shape: 'shrink', n: 5 }, { shape: 'waves', n: 4 }, { shape: 'turnabout', n: 4 }, { shape: 'steps', n: 5 }];
export const ROAD_LEVELS = {
  2: {
    'road-hops': [ROAD_SHAPES['road-hops'][1], ROAD_SHAPES['road-hops'][2], HARD_HOPS.slice(0, 2)],
    'road-loops': [ROAD_SHAPES['road-loops'][1], [{ shape: 'spiral', n: 2 }], [{ shape: 'under', n: 3 }, { shape: 'loops', n: 4 }]],
    'road-food': [1, 2, 2],
  },
  3: {
    'road-hops': [ROAD_SHAPES['road-hops'][2], HARD_HOPS.slice(0, 2), HARD_HOPS.slice(2)],
    'road-loops': [[{ shape: 'under', n: 3 }, { shape: 'loops', n: 4 }], [{ shape: 'spiral', n: 3 }], [{ shape: 'under', n: 4 }, { shape: 'loops', n: 5 }]],
  },
};
// Level 3 of What does it eat, the other way round: a food, who eats it, and animals that plainly do not.
export const EATERS = {
  honey: { who: 'bear', not: ['horse', 'rabbit', 'giraffe', 'elephant', 'parrot'] },
  fish: { who: 'cat', not: ['rabbit', 'bee', 'horse', 'giraffe', 'elephant', 'butterfly', 'cow'] },
  nut: { who: 'parrot', not: ['bee', 'butterfly', 'spider', 'cat'] },
  carrot: { who: 'rabbit', not: ['bee', 'butterfly', 'spider', 'lion'] },
  banana: { who: 'elephant', not: ['whale', 'spider', 'lion', 'cat'] },
  apple: { who: 'horse', not: ['whale', 'spider', 'lion', 'cat'] },
  flower: { who: 'bee', not: ['whale', 'spider', 'lion', 'cat'] },
};

const pick = (list, rand) => list[Math.floor(rand() * list.length)];

// One play: its three boards. last: the last play's keys (roadKey).
export function roadPlay(game, last = [], rand = Math.random, level = 1) {
  return freshPlay((i) => {
    if (game === 'road-food' && level === 3) {
      const who = pick(Object.keys(EATERS), rand);
      const ends = shuffle([EATERS[who].who, ...shuffle(EATERS[who].not, rand).slice(0, 2)], rand);
      return { who, eater: true, ends, right: ends.indexOf(EATERS[who].who), shape: 'fork', bend: pick([-1, 0, 1], rand) };
    }
    if (game === 'road-food') {
      const real = (ROAD_LEVELS[level]?.[game] ?? WRONG_FOODS)[i];
      const who = pick(Object.keys(EATS).filter((a) => EATS[a].not.length >= real), rand);
      const wrong = [...shuffle(EATS[who].not, rand).slice(0, real), ...shuffle(NOT_FOOD, rand).slice(0, 2 - real)];
      const ends = shuffle([EATS[who].food, ...wrong], rand);
      return { who, ends, right: ends.indexOf(EATS[who].food), shape: 'fork', bend: pick([-1, 0, 1], rand) };
    }
    const pairs = game === 'road-loops' ? LOOPERS : HOPPERS;
    const who = pick(Object.keys(pairs), rand);
    return { who, ends: [pairs[who]], right: 0, ...pick((ROAD_LEVELS[level] ?? ROAD_SHAPES)[game][i], rand) };
  }, roadKey, ROAD_BOARDS, last);
}
export const roadKey = (board) => board.who;

// ---------------------------------------------------------------------------
// Where the road runs, in board units. L: { x0, y0, x1, y1 } the room for its
// middle line, `width` of the road, `tolerance` (how wide her finger may stray), `animal` and `home` sizes.
export const ROADS = {
  tablet: { x0: 130, y0: 90, x1: 1150, y1: 490, animal: 130, home: 140, width: { hops: 76, loops: 64, food: 84 }, minTolerance: 92, jugnu: 110 },
  minPx: 88, // the traveller on a small tablet
};
export function roadLayout(game, { phone = null, s = 1 } = {}, R = ROADS) {
  const kind = game.slice('road-'.length);
  if (!phone) {
    const animal = Math.max(R.tablet.animal, Math.ceil((R.minPx + 2) / s));
    return { ...R.tablet, animal, width: R.tablet.width[kind], tolerance: R.tablet.minTolerance };
  }
  // A phone: the road inside the free room, left of the music corner.
  const animal = Math.min(96, Math.max(64, phone.h / 3 - 4));
  const width = Math.min(44, Math.max(28, phone.h * 0.13));
  const pad = animal / 2;
  return {
    x0: pad, y0: kind === 'food' ? pad : width / 2 + 6, x1: phone.corner.x0 - pad - 4, y1: phone.h - pad,
    animal, home: animal, width, tolerance: 58, jugnu: 0.8 * animal,
  };
}

const TAU = 2 * Math.PI;
const sample = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
// As many hops or loops as the road's width leaves room for.
const fits = (n, span, width) => Math.max(1, Math.min(n, Math.floor(span / (2.6 * width))));

const SHAPES = {
  hills: (L, n) => sample(n * 40, (t) => [t, 1 - Math.abs(Math.sin(Math.PI * n * t)) ** 0.8]),
  bowls: (L, n) => sample(n * 40, (t) => [t, Math.abs(Math.sin(Math.PI * n * t)) ** 0.8]),
  grow: (L, n) => sample(n * 40, (t) => [t, 1 - (0.35 + 0.65 * Math.min(1, Math.floor(t * n + 1e-9) / Math.max(1, n - 1))) * Math.abs(Math.sin(Math.PI * n * t)) ** 0.8]),
  // Levels 2 and 3: hops that get smaller; hills that turn into zigzags halfway; a zigzag of low and high hops.
  shrink: (L, n) => SHAPES.grow(L, n).map(([x, y]) => [1 - x, y]).reverse(),
  turnabout: (L, n) => [...SHAPES.hills(L, n / 2).map(([x, y]) => [x / 2, y]), ...SHAPES.zigzag(L, n / 2).slice(1).map(([x, y]) => [0.5 + x / 2, y])],
  steps: (L, n) => SHAPES.zigzag(L, n).map(([x, y]) => [x, 1 - (1 - y) * (Math.min(n - 1, Math.floor(x * n)) % 2 ? 0.45 : 1)]),
  waves: (L, n) => sample(n * 60, (t) => [t, 0.5 - 0.5 * Math.sin(TAU * n * t)]),
  zigzag: (L, n) => sample(n * 40, (t) => { const u = (t * n) % 1; return [t, t === 1 ? 1 : Math.abs(2 * u - 1)]; }),
};

// Loops along the road: anticlockwise, as she writes e and l; `under` hangs them below.
function loops(L, n, under) {
  const a = (L.x1 - L.x0) / (TAU * n);
  const b = 3.1 * a;
  const h = (L.y1 - L.y0) / 2;
  return sample(n * 80, (t) => {
    const k = TAU * n * t;
    const up = h * (1 - Math.cos(k));
    return [L.x0 + a * k + b * Math.sin(k), under ? L.y0 + up : L.y1 - up];
  });
}
export const SPIRAL_HOME = 0.7; // the home in a spiral's middle is smaller, for one more half turn
// A spiral in, anticlockwise from the right, as she writes c and o; it ends at the home in the middle.
function spiral(L, n) {
  const cx = (L.x0 + L.x1) / 2;
  const cy = (L.y0 + L.y1) / 2;
  const ry = (L.y1 - L.y0) / 2;
  const rx = Math.min((L.x1 - L.x0) / 2, 1.7 * ry);
  const end = Math.min(0.75, (0.62 * L.home * SPIRAL_HOME) / ry);
  const turns = Math.max(1, Math.min(n, Math.floor((2 * (1 - end) * ry) / (1.3 * L.width)) / 2)); // whole or half turns, as many as fit
  return sample(turns * 120, (t) => {
    const r = 1 - (1 - end) * t;
    return [cx + rx * r * Math.cos(TAU * turns * t), cy - ry * r * Math.sin(TAU * turns * t)];
  });
}
const bezier = (p, q) => {
  const m = (p[0] + q[0]) / 2;
  return sample(50, (t) => {
    const u = 1 - t;
    return [u ** 3 * p[0] + 3 * u * u * t * m + 3 * u * t * t * m + t ** 3 * q[0], (u ** 3 + 3 * u * u * t) * p[1] + (3 * u * t * t + t ** 3) * q[1]];
  });
};

export function withLength(points) {
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  return { points, at, length: at[at.length - 1] };
}

// A board's roads: { lines: one per end, fork: how far along they part (0: one road), homes: [x, y] per end }.
export function roadLines(board, L) {
  if (board.shape === 'fork') {
    const mid = (L.y0 + L.y1) / 2;
    const forkX = L.x0 + 0.36 * (L.x1 - L.x0);
    const trunk = sample(40, (t) => [L.x0 + t * (forkX - L.x0), mid + (board.bend * (L.y1 - L.y0) * 0.22 * (1 - Math.cos(TAU * t))) / 2]);
    const homes = [L.y0, mid, L.y1].map((y) => [L.x1, y]);
    return { lines: homes.map((h) => withLength([...trunk, ...bezier([forkX, mid], h).slice(1)])), fork: withLength(trunk).length, homes };
  }
  let points;
  if (board.shape === 'loops' || board.shape === 'under') points = loops(L, fits(board.n, L.x1 - L.x0, L.width), board.shape === 'under');
  else if (board.shape === 'spiral') points = spiral(L, board.n);
  else {
    const n = board.shape === 'turnabout' ? 2 * Math.max(1, Math.floor(fits(board.n, L.x1 - L.x0, L.width) / 2)) : fits(board.n, L.x1 - L.x0, L.width);
    points = SHAPES[board.shape](L, n).map(([x, y]) => [L.x0 + x * (L.x1 - L.x0), L.y0 + y * (L.y1 - L.y0)]);
  }
  const end = points[points.length - 1];
  return { lines: [withLength(points)], fork: 0, homes: [board.shape === 'spiral' ? [(L.x0 + L.x1) / 2, (L.y0 + L.y1) / 2] : end] };
}

export function pointAlong(line, s) {
  const i = line.at.findIndex((a) => a >= s);
  if (i < 0) return line.points[line.points.length - 1];
  if (i === 0) return line.points[0];
  const f = (s - line.at[i - 1]) / (line.at[i] - line.at[i - 1] || 1);
  const [p, q] = [line.points[i - 1], line.points[i]];
  return [p[0] + f * (q[0] - p[0]), p[1] + f * (q[1] - p[1])];
}

// The nearest place on a line, looking only from `lo` to `hi` along it.
export function nearestWithin(line, [px, py], lo, hi) {
  let best = { dist: Infinity, at: lo };
  for (let i = 1; i < line.points.length; i++) {
    if (line.at[i] < lo || line.at[i - 1] > hi) continue;
    const [ax, ay] = line.points[i - 1];
    const [bx, by] = line.points[i];
    const seg = line.at[i] - line.at[i - 1];
    const t = seg > 0 ? Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / (seg * seg))) : 0;
    const dist = Math.hypot(px - (ax + t * (bx - ax)), py - (ay + t * (by - ay)));
    if (dist < best.dist) best = { dist, at: line.at[i - 1] + t * seg };
  }
  return best;
}

// ---------------------------------------------------------------------------
// Her way along: how far she is on each line, and the points she drew.
export const startRoad = (lines) => ({ at: lines.map(() => 0), trail: [], point: lines[0].points[0] });
export const roadFar = (state) => Math.max(...state.at);

// Her finger moved to `to` (from `from`; null when it has just come down).
// Returns { state, on, end }: on false the moment she leaves the road, with the
// state as it was on it; end: the index of the road's end she reached, or null.
const STEP = 24; // a fast finger is followed in steps this long, so it cannot jump a bend
export function moveRoad(state, from, to, lines, { tolerance, homeReach }) {
  const [x0, y0] = from ?? to;
  const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - x0, to[1] - y0) / STEP));
  let s = state;
  for (let k = 1; k <= steps; k++) {
    const p = [x0 + ((to[0] - x0) * k) / steps, y0 + ((to[1] - y0) * k) / steps];
    let on = false;
    const at = s.at.map((a, i) => {
      const near = nearestWithin(lines[i], p, a - 1.2 * tolerance, a + 1.2 * tolerance);
      if (near.dist > tolerance / 2) return a;
      on = true;
      return near.at;
    });
    if (!on) return { state: s, on: false, end: null };
    s = { at, trail: [...s.trail, { p, far: Math.max(...at) }], point: p };
    const end = at.findIndex((a, i) => a >= lines[i].length - homeReach);
    if (end >= 0) return { state: s, on: true, end };
  }
  return { state: s, on: true, end: null };
}

// A wrong end: back to where the roads part, with what she drew up to there kept.
export function backToFork(state, lines, fork) {
  const cut = state.trail.findIndex((t) => t.far > fork);
  const trail = cut < 0 ? state.trail : state.trail.slice(0, cut);
  return { at: lines.map(() => fork), trail, point: pointAlong(lines[0], fork) };
}
