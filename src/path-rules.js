// path-rules.js — pure functions only. No DOM, no storage, no audio.
// Follow the path's rules (moved out of src/games.js, which exports them too): the crossing
// roads, the on-road check and completion. src/path.js puts them on screen.

import { ROAD_LAYOUTS, LANES, ANIMALS, FURNITURE } from '../data/games.js';
import { shuffle } from './finds.js';
import { freshPlay } from './fresh-play.js';

export const PATH_HINT_AFTER = 3;    // times off the same road, then Jugnu flies it
const pick = (list, rand) => list[Math.floor(rand() * list.length)];

export const PATH = {
  animals: Object.keys(ANIMALS), // set 1: three of these 8 on each board
  furniture: Object.keys(FURNITURE), // set 2: three of these on each board
  rows: [LANES[0], LANES[2], LANES[4]], // the animals' and homes' rows
  animalX: 150,
  homeX: 1130,
  width: 84,       // the road, in units
  reach: 80,       // a trace starts within this of the animal
  homeReach: 70,   // ... and arrives within this of the home end
};

// The homes' rows: never straight across from their animal, so every road crosses another.
export const HOME_ORDERS = [[1, 2, 0], [2, 0, 1]];

// Catmull-Rom through `pts`, a point about every `gap` units: a smooth road.
function smooth(pts, gap = 10) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const steps = Math.max(2, Math.ceil(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) / gap));
    const p0 = pts[Math.max(0, i - 1)];
    const [p1, p2] = [pts[i], pts[i + 1]];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export function polylineLength(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return len;
}

// The centre line of one road, in units, through its knots [t, lane].
// `p`: PATH, or on a phone src/phone-layout.js pathLayout (its own `lanes`).
export function roadLine(knots, p = PATH) {
  const lanes = p.lanes ?? LANES;
  return smooth(knots.map(([t, lane]) => [p.animalX + t * (p.homeX - p.animalX), lanes[lane]]));
}

// What travels the roads: three of the eight animals ('path'), or three of the
// four pieces of furniture ('path-rooms'), in a shuffled order.
export const pathThings = (game, rand = Math.random) => shuffle(game === 'path-rooms' ? PATH.furniture : PATH.animals, rand).slice(0, 3);
// A board's key: which three travel, whatever their order.
export const pathKey = (things) => [...things].sort().join('|');
// A play of follow the path: one board's three travellers, not the last play's three.
export const pathPlay = (game, last = [], rand = Math.random) => freshPlay(() => pathThings(game, rand), pathKey, 1, last)[0];

// Levels 2 and 3: more tangled roads, made new for each board. The roads are a braid: at each of `turns`
// places two neighbors change rows, so they cross there and nowhere else, and never share a row.
export const PATH_TURNS = { 2: 4, 3: 6 };
export function braid(turns, homes, rand = Math.random) {
  for (;;) {
    const swaps = Array.from({ length: turns }, () => (rand() < 0.5 ? 0 : 1)); // the upper two rows, or the lower two
    if (swaps.some((s, i) => i > 1 && s === swaps[i - 1] && s === swaps[i - 2])) continue; // not one long plait of two
    const at = [[0], [1], [2]]; // each road's row, before and after every turn
    for (const s of swaps) for (const rows of at) { const r = rows.at(-1); rows.push(r === s ? s + 1 : r === s + 1 ? s : r); }
    if (!at.every((rows, i) => rows.at(-1) === homes[i])) continue;
    // Every turn is clear of the animals and the homes at the ends.
    const [x0, step] = [0.06, 0.8 / turns];
    return at.map((rows) => {
      const knots = [[0, 2 * rows[0]]];
      for (let i = 0; i < turns; i++) {
        const way = rows[i + 1] - rows[i];
        if (!way) continue;
        // On past the middle row in one sweep: one knot there, not two.
        if (i && rows[i] - rows[i - 1] === way) knots[knots.length - 1] = [x0 + step * i, 2 * rows[i]];
        else knots.push([x0 + step * (i + 0.08), 2 * rows[i]]);
        knots.push([x0 + step * (i + 0.92), 2 * rows[i + 1]]);
      }
      return [...knots, [1, 2 * rows.at(-1)]];
    });
  }
}

// A board at level 1: one of the hand-designed layouts, with the homes in a shuffled order.
// road: { animal, from, to (rows), points, length }; animal is whatever travels it.
export function pathBoard(rand = Math.random, layout = Math.floor(rand() * ROAD_LAYOUTS.length), things = PATH.animals.slice(0, 3), p = PATH, level = 1) {
  const homes = pick(HOME_ORDERS, rand);
  const knots = level > 1 ? braid(PATH_TURNS[level], homes, rand) : ROAD_LAYOUTS[layout][homes.join('')];
  const roads = things.map((animal, from) => {
    const points = roadLine(knots[from], p);
    return { animal, from, to: homes[from], points, length: polylineLength(points) };
  });
  return { layout, homes, roads };
}

// The nearest point of a polyline: { dist, at (arc length there) }.
export function nearestOnLine([px, py], pts) {
  let best = { dist: Infinity, at: 0 };
  let run = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const seg = Math.hypot(bx - ax, by - ay);
    const t = seg > 0 ? Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / (seg * seg))) : 0;
    const d = Math.hypot(px - (ax + t * (bx - ax)), py - (ay + t * (by - ay)));
    if (d < best.dist) best = { dist: d, at: run + t * seg };
    run += seg;
  }
  return best;
}

// On the road: no farther than half the road's width from its centre line.
export const onRoad = (point, road, width = PATH.width) => nearestOnLine(point, road.points).dist <= width / 2;

// A trace may only start at the animal.
export const startsAtAnimal = (point, road, reach = PATH.reach) => Math.hypot(point[0] - road.points[0][0], point[1] - road.points[0][1]) <= reach;

// Tracing one road. stepTrace returns { state, on, done }: on is false the
// moment she leaves the road; done once she reaches the home end along it.
// Progress only counts a step at a time: jumping far ahead along the road (a
// shortcut across a bend) does not move it on.
export const startTrace = () => ({ best: 0 });
// `homeReach`: PATH.homeReach (a phone's own: src/phone-layout.js pathLayout).
export function stepTrace(state, point, road, width = PATH.width, homeReach = PATH.homeReach) {
  const near = nearestOnLine(point, road.points);
  if (near.dist > width / 2) return { state, on: false, done: false };
  const best = near.at > state.best && near.at - state.best <= 1.5 * width ? near.at : state.best;
  return { state: { best }, on: true, done: best >= road.length - homeReach };
}

// She left `animal`'s road: count it. demo: Jugnu should fly that road now
// (every PATH_HINT_AFTER times off the same road).
export const startMisses = () => ({});
export function missRoad(misses, animal) {
  const n = (misses[animal] ?? 0) + 1;
  const demo = n >= PATH_HINT_AFTER;
  return { misses: { ...misses, [animal]: demo ? 0 : n }, demo };
}

// The board is done when every animal is home.
export const boardDone = (home, things) => things.every((a) => home.includes(a));

// Show me: what Jugnu flies.
// Follow the path: the first road whose traveller is not home yet.
export const showMePath = (roads, home) => roads.find((r) => !home.includes(r.animal)) ?? null;
