// games.js — pure functions only. No DOM, no storage, no audio.
// The rules of the games book (Slices 5D and 5F; its menu: src/game-menu.js): the roads of follow the path,
// the on-road check, completion and the attempt-log entry. path.js puts them on screen.
// Match's rules: src/match-rules.js.
// Every random choice takes `rand` (Math.random by default) so tests can repeat it.
//
// Slice 5H: every game draws from pools, and a play never repeats the sets of
// the play before it (src/fresh-play.js; the last play is saved per game).
//
// Layout units: every game is drawn on a board 1280 x 640 units. The board is
// scaled to fit the screen right of the button column (boardFit), so cards,
// lines and traces are all kept in units and stay put when the screen changes.

import { THINGS, OBJECTS } from '../data/finds.js';
import { ROAD_LAYOUTS, LANES, ANIMALS, FURNITURE } from '../data/games.js';
import { GAME_ROWS, GAME_KINDS, gamesOf, GAMES, MATCH_GAMES, ISPY_GAMES, ispyPlace, kindOf } from './game-list.js';
import { musicCorner } from './render.js';
import { shuffle, inScenes } from './finds.js';
import { freshPlay } from './fresh-play.js';
import { shadowsClash, hitCard } from './match-rules.js';

// The menu's rows, and which kind a game is: src/game-list.js.
export { GAME_ROWS, GAME_KINDS, gamesOf, GAMES, MATCH_GAMES, ISPY_GAMES, ispyPlace, kindOf };

// Slice 5M: Jugnu never makes a move for her. Every set of every game is hers
// from the start; the instruction line and "show me" (below) help instead.
export const PATH_HINT_AFTER = 3;    // times off the same road, then Jugnu flies it

const pick = (list, rand) => list[Math.floor(rand() * list.length)];

// Variety (Slice 5H), and the match games' rules: each in a module of its own.
export { freshPlay };
export * from './match-rules.js';

// A plain tap: her finger went down and came up without dragging. The card
// wiggles and nothing else happens: it is not a try and it is not logged.
// moved: the farthest her finger got from where it went down, in units.
export const TAP_SLOP_PX = 12;
export const isPlainTap = (moved, s, px = TAP_SLOP_PX) => moved * s <= px;

// ---------------------------------------------------------------------------
// The board on screen (CSS px)

export const BOARD = { w: 1280, h: 640, left: 136, right: 24, top: 16, bottom: 16 };

// The board fits the space right of the buttons, centred: s px per unit.
// Slice 5Q: on a short screen (a phone held sideways) music sits in the top-right
// corner (src/render.js MUSIC_CORNER). A board that would reach under it moves
// down, out of its way, when there is room below; otherwise it is made narrower
// so it ends left of the corner.
export function boardFit(w, h, b = BOARD) {
  const s = Math.min((w - b.left - b.right) / b.w, (h - b.top - b.bottom) / b.h);
  const fit = { s, left: b.left + (w - b.left - b.right - b.w * s) / 2, top: b.top + (h - b.top - b.bottom - b.h * s) / 2 };
  const corner = musicCorner(w, h);
  if (!corner || fit.left + b.w * s <= corner.x0 || fit.top >= corner.y1) return fit;
  const low = h - Math.min(b.bottom, 8) - b.h * s; // a short screen: the board may sit 8 px from the bottom
  if (low >= corner.y1) return { ...fit, top: low };
  const narrow = Math.min((corner.x0 - b.left) / b.w, (h - b.top - b.bottom) / b.h);
  return { s: narrow, left: b.left + (corner.x0 - b.left - b.w * narrow) / 2, top: b.top + (h - b.top - b.bottom - b.h * narrow) / 2 };
}

// ---------------------------------------------------------------------------
// Follow the path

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

// A board: one of the hand-designed layouts, with the homes in a shuffled order.
// road: { animal, from, to (rows), points, length }; animal is whatever travels it.
export function pathBoard(rand = Math.random, layout = Math.floor(rand() * ROAD_LAYOUTS.length), things = PATH.animals.slice(0, 3), p = PATH) {
  const homes = pick(HOME_ORDERS, rand);
  const roads = things.map((animal, from) => {
    const points = roadLine(ROAD_LAYOUTS[layout][homes.join('')][from], p);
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

// ---------------------------------------------------------------------------
// Missing piece's rules: src/missing-rules.js.
export * from './missing-rules.js';

// ---------------------------------------------------------------------------
// Memory (Slice 5N): cards face down; she turns two. A pair that matches glows
// with a chime and stays face up; two that do not turn back after about 1.2
// seconds, with no sound, and taps wait until they have. One board makes a
// play and earns the level's star; a level opens after 2 finished boards of
// the one before (td.memory; Slice 5R, was 3), like Missing piece.
//
// The pictures come from the find library (the pictures find scenes use, so
// not ice cream or eraser), never two from one look-alike group (data/finds.js
// LOOKALIKES and data/games.js SHADOW_LOOKALIKES: shadowsClash), and a board
// never holds the same set of pictures as her last board of that level.

export const MEMORY = {
  levels: [1, 2, 3],
  layouts: {                 // pairs, and the grid they are dealt in
    1: { pairs: 3, rows: 2, cols: 3 },
    2: { pairs: 6, rows: 3, cols: 4 },
    3: { pairs: 8, rows: 4, cols: 4 },
  },
  unlockAfter: 2,            // finished boards of a level that open the next one (Slice 5R: was 3)
  mismatchMs: 1200,          // two that do not match stay face up this long
  peekMs: 1500,              // show me: every face-down card peeks this long
  area: { y0: 28, y1: 624 }, // where the cards go, top to bottom, in units (below the instruction line)
  gap: 12,                   // between cards, in units
  maxCard: 210,              // the biggest card side, in units (level 1)
  minCardPx: 120,            // every card at least this on her tablet (tests check)
};
export const MEMORY_GAMES = MEMORY.levels.map((l) => `memory-${l}`);
export const memoryLevel = (game) => Number(game.split('-')[1]);

// Every picture a Memory card can show: the find library's scene pictures.
export const MEMORY_PICTURES = OBJECTS.filter(inScenes).map((o) => o.id);

// A board of a level: its pictures (all different, no two look-alikes) and the
// cards, two of each picture, dealt in a shuffled order. card: { slot, pic }.
// `pairs` (Slice 5S): the level's own, or a phone's (src/phone-layout.js MEMORY_PHONE).
export function memoryBoard(level, rand = Math.random, pool = MEMORY_PICTURES, pairs = MEMORY.layouts[level].pairs) {
  const pics = [];
  for (const id of shuffle(pool, rand)) {
    if (pics.some((p) => shadowsClash(p, id))) continue;
    pics.push(id);
    if (pics.length === pairs) break;
  }
  if (pics.length < pairs) throw new Error('not enough pictures');
  const cards = shuffle([...pics, ...pics], rand).map((pic, slot) => ({ slot, pic }));
  return { level, pics, cards };
}

// A board's key: its pictures, whatever their places.
export const memoryKey = (board) => [...board.pics].sort().join('|');
// A play: one board, not the same set of pictures as her last board of this level.
export const memoryPlay = (level, last = [], rand = Math.random, pairs = MEMORY.layouts[level].pairs) => freshPlay(() => memoryBoard(level, rand, MEMORY_PICTURES, pairs), memoryKey, 1, last)[0];

// A level opens after MEMORY.unlockAfter finished boards of the level before.
// boards: { [level]: finished boards }.
export function memoryLevelOpen(level, boards) {
  if (level <= 1) return true;
  return (boards[level - 1] ?? 0) >= MEMORY.unlockAfter && memoryLevelOpen(level - 1, boards);
}

// ---- on the board (units): src/memory-cards.js (memoryCardSize, memoryCards, hitMemory) ----

// One board being played: up (the one or two face-up cards not matched yet)
// and matched (every card of a found pair).
export const startMemory = () => ({ up: [], matched: [] });

// She tapped the card in `slot`. Returns { state, turned, pair, done }:
//   turned  the card turns face up (false: it was face up already, or two
//           cards that do not match are still showing: taps wait)
//   pair    when this is the second card: { a, b, ok } (the two slots; ok when
//           they match), otherwise null
//   done    every pair is found
// Two that do not match stay in `up` until hideMismatch().
export function flipCard(state, board, slot) {
  const none = { state, turned: false, pair: null, done: false };
  if (!board.cards[slot] || state.up.length >= 2 || state.up.includes(slot) || state.matched.includes(slot)) return none;
  const up = [...state.up, slot];
  if (up.length === 1) return { state: { ...state, up }, turned: true, pair: null, done: false };
  const [a, b] = up;
  const ok = board.cards[a].pic === board.cards[b].pic;
  if (!ok) return { state: { ...state, up }, turned: true, pair: { a, b, ok }, done: false };
  const matched = [...state.matched, a, b];
  return { state: { up: [], matched }, turned: true, pair: { a, b, ok }, done: matched.length === board.cards.length };
}

// The two that did not match turn face down again.
export const hideMismatch = (state) => (state.up.length === 2 ? { ...state, up: [] } : state);

// Show me: the cards that peek (every card face down now), or null when there
// is nothing to show, or while two that do not match are still showing.
export function showMeMemory(board, state) {
  if (state.up.length >= 2) return null;
  const down = board.cards.map((c) => c.slot).filter((s) => !state.up.includes(s) && !state.matched.includes(s));
  return down.length ? down : null;
}

// ---------------------------------------------------------------------------
// The attempt log: one "game" entry per release. Stroke and find entries keep their format.
//   match games: game, set (1..3), from, to (the cards' labels; to is null when
//                she let go away from every card), ok, ms
//   odd one out: game 'odd-kinds' or 'odd-colors', set (row 1..5), from (the
//                picture she tapped, e.g. 'cup-blue'), ok, ms
//   sort it:     game 'sort-colors' or 'sort-kinds', set (board 1..2), from (the
//                thing), to (the basket's id, or null away from both), ok, ms
//   follow the path: game 'path' or 'path-rooms', road (the animal or the
//                furniture), ok (home reached) or not (left the road), ms.
//   memory:      game 'memory-1' to 'memory-3', set 1 (one board), from and to
//                (the two pictures she turned, in order), ok (a pair), ms.
//                One entry per two cards turned; the first card alone is not logged.
//   the Numbers page: game 'num-feed' and so on (src/numbers.js), set (round 1..5),
//                from (the number she gave or tapped), to (the right one), ok, ms.
//   ms: since the game opened. Jugnu's "show me" is logged as help (below), never as hers.
export function gameLogEntry({ game, set, from, to, road, ok, ms, now = new Date() }) {
  const entry = { type: 'game', time: now.toISOString(), game };
  if (set !== undefined) entry.set = set;
  if (from !== undefined) entry.from = from;
  if (to !== undefined) entry.to = to;
  if (road !== undefined) entry.road = road;
  entry.ok = ok === true;
  entry.ms = Math.max(0, Math.round(ms));
  return entry;
}

export const thingArt = (kind) => THINGS[kind]?.art ?? '';

// ---------------------------------------------------------------------------
// Show me (Slice 5J part 2)
//
// A picture-only button in the left column replays Jugnu's demonstration on
// the current set without making the move for her: a dragged piece slides
// back, and in Odd one out Jugnu points at the different card but she still
// taps it. These pick what he shows. Each only reads the game's state, never
// changes it, and returns null when there is nothing left to show.

// Follow the path: the first road whose traveller is not home yet.
export const showMePath = (roads, home) => roads.find((r) => !home.includes(r.animal)) ?? null;

// A "show me" goes in the attempt log as help (type 'game-help'), never as one
// of her moves: it has no answer (no ok, from or to) and is never a try.
export function showMeLogEntry({ game, set, ms, now = new Date() }) {
  const entry = { type: 'game-help', help: 'show-me', time: now.toISOString(), game };
  if (set !== undefined) entry.set = set;
  entry.ms = Math.max(0, Math.round(ms));
  return entry;
}
