// games.js — pure functions only. No DOM, no storage, no audio.
// The rules of the games book (Slices 5D and 5F): the menu's rows, the match sets, where cards sit, the
// release hit-test, the hints, the roads of follow the path, the on-road check,
// completion and the attempt-log entry. match.js and path.js put them on screen.
// Every random choice takes `rand` (Math.random by default) so tests can repeat it.
//
// Slice 5H: every game draws from pools, and a play never repeats the sets of
// the play before it (freshPlay, below; the last play is saved per game).
//
// Layout units: every game is drawn on a board 1280 x 640 units. The board is
// scaled to fit the screen right of the button column (boardFit), so cards,
// lines and traces are all kept in units and stay put when the screen changes.

import { ROOMS, THINGS, OBJECTS } from '../data/finds.js';
import {
  COLORS, ROAD_LAYOUTS, LANES, LETTER_WORDS, SHADOW_THINGS, SHADOW_LOOKALIKES, SHAPES, ANIMALS, FURNITURE, SORT_SETS,
  ODD_THINGS, PAINTS,
} from '../data/games.js';
import { levelLock, glowLevel } from './unlocks.js';
import { musicCorner } from './render.js';
import { shuffle, groupWord, looksAlike, inScenes, makeGroup, makeTenFrames, frameCell, FRAME, CELL } from './finds.js';

// The menu: one row of picture tiles per kind of game, one tile per set. Each
// tile is its own game: it earns its own star and its id goes in the log.
export const GAME_ROWS = [
  { kind: 'match', games: ['numbers', 'colors', 'letters', 'shadows', 'shapes'] },
  { kind: 'path', games: ['path', 'path-rooms'] },
  { kind: 'sort', games: ['sort-colors', 'sort-kinds'] },
  { kind: 'odd', games: ['odd-kinds', 'odd-colors'] },
  { kind: 'missing', games: ['missing-1', 'missing-2', 'missing-3', 'missing-4'] }, // Slice 5H: one tile per level
  { kind: 'memory', games: ['memory-1', 'memory-2', 'memory-3'] }, // Slice 5N: one tile per level
  // Slice 5N's count, then pick the number (played on its own screen, count.js):
  // in Match until Slice H2, now its own cubby on the games shelf (the bears).
  { kind: 'count', games: ['count-1', 'count-2'] },
  // PR E (E5): I spy, the find-the-things scenes as a game: one tile per place
  // (src/rooms.js GALLERY_PLACES order), the clay glasses on top of the shelf.
  { kind: 'ispy', games: ['ispy-kitchen', 'ispy-living', 'ispy-bedroom', 'ispy-study', 'ispy-garden', 'ispy-zoo', 'ispy-sea'] },
];
// The menu has two steps: the games shelf, a cubby per kind of game (GAME_KINDS,
// src/rooms.js CUBBIES; Slice H2), then that kind's sets in one row of tiles.
export const GAME_KINDS = GAME_ROWS.map((r) => r.kind);
export const gamesOf = (kind) => GAME_ROWS.find((r) => r.kind === kind)?.games ?? [];
export const GAMES = GAME_ROWS.flatMap((r) => r.games);
export const COUNT_GAMES = gamesOf('count');
export const MATCH_GAMES = gamesOf('match'); // the draw-a-line sets
export const ISPY_GAMES = gamesOf('ispy'); // PR E (E5)
// An I spy set's place (src/finds.js PLACES id): 'ispy-zoo' -> 'zoo'.
export const ispyPlace = (game) => (ISPY_GAMES.includes(game) ? game.slice(5) : null);
export const kindOf = (game) => GAME_ROWS.find((r) => r.games.includes(game))?.kind ?? null;

// Step 1: how many of a kind's sets she has finished (stars: her saved game ids).
export const kindStars = (kind, stars) => gamesOf(kind).filter((id) => stars.includes(id)).length;

// Step 2: one set's tile. A Missing piece level is locked until she earns it
// (missingLevelOpen, below), and so is a Memory level (Slice 5N,
// memoryLevelOpen) and Count's level 2 (Slice 5R, countLevelOpen).
// rounds: Missing piece's finished rounds per level; boards: Memory's finished
// boards per level; counts: Count's td.count ({ plays, kept }); all: the
// parent's "Unlock all levels" switch for this child (Slice 5R).
// Returns { id, locked, star, pips }: pips is src/unlocks.js levelLock's
// { need, have } on a locked tile, else null. A locked tile's pips hop when
// tapped and the open level before it glows (gameGlow).
function levelOf(id, rounds, boards, counts) {
  const kind = kindOf(id);
  if (kind === 'missing') {
    const level = missingLevel(id);
    return { level, open: missingLevelOpen(level, rounds), have: rounds[level - 1], need: MISSING.unlockAfter };
  }
  if (kind === 'memory') {
    const level = memoryLevel(id);
    return { level, open: memoryLevelOpen(level, boards), have: boards[level - 1], need: MEMORY.unlockAfter };
  }
  if (COUNT_GAMES.includes(id)) {
    const level = countLevel(id);
    return { level, open: countLevelOpen(level, counts), have: counts.plays?.[level - 1], need: COUNT.unlockAfter };
  }
  return null;
}

export function gameTile(id, stars, rounds = {}, boards = {}, { counts = {}, all = false } = {}) {
  const lv = levelOf(id, rounds, boards, counts);
  const pips = lv ? levelLock({ ...lv, all }) : null;
  return { id, locked: pips !== null, star: stars.includes(id), pips };
}

// Slice 5R: the tile to glow when she taps locked tile `id`: the nearest open
// level of the same game before it (same arguments as gameTile). null if none.
export function gameGlow(id, rounds = {}, boards = {}, { counts = {}, all = false } = {}) {
  const lv = levelOf(id, rounds, boards, counts);
  if (!lv) return null;
  const prefix = id.slice(0, id.lastIndexOf('-') + 1);
  const ids = gamesOf(kindOf(id)).filter((g) => g.startsWith(prefix));
  const levels = ids.map((g) => Number(g.slice(prefix.length)));
  const open = (l) => !gameTile(`${prefix}${l}`, [], rounds, boards, { counts, all }).locked;
  const l = glowLevel(levels, open, lv.level);
  return l === null ? null : `${prefix}${l}`;
}

// A menu tile's side in CSS px, for n tiles in one row on a w x h screen. The
// row sits right of the button column (136 px) with 24 px to spare on the
// right and 28 px between tiles. index.html's .gm-tile --t is the same rule.
export const MENU_TILE = { max: 200, min: 140, gap: 28, left: 136, right: 24, spare: 120 };
export const menuTileSize = (w, h, n, m = MENU_TILE) =>
  Math.min(m.max, (w - m.left - m.right - (n - 1) * m.gap) / n, h - m.spare);
// PR E (E5): more than five sets (I spy's seven places) take two rows, the
// first one the longer (4 + 3); the tiles are as big as both rows allow.
export const menuRows = (w, h, n, m = MENU_TILE) => {
  const rows = n > 5 ? 2 : 1;
  const perRow = Math.ceil(n / rows);
  const size = Math.min(menuTileSize(w, h, perRow, m), (h - m.spare - (rows - 1) * m.gap) / rows);
  return { rows, perRow, size };
};


// Slice 5M: Jugnu never makes a move for her. Every set of every game is hers
// from the start; the instruction line and "show me" (below) help instead.
export const SETS_PER_PLAY = 3;   // match games: three sets of 4 make one play
export const PAIRS = 4;
export const RELEASE_MARGIN_PX = 40; // a release this close to a card counts as on it
export const MATCH_HINT_AFTER = 3;   // wrong drops in a row, then the right partner wiggles
export const PATH_HINT_AFTER = 3;    // times off the same road, then Jugnu flies it

const pick = (list, rand) => list[Math.floor(rand() * list.length)];

// ---------------------------------------------------------------------------
// Variety (Slice 5H)

// n sets (or boards, or rows) for one play, made by make(i). None has the same
// key as a set of the last play (`last`: their keys) or as an earlier set of
// this play. A set is redrawn until it is new; every game's pool holds far
// more sets than a play uses, so this ends at once.
export function freshPlay(make, keyOf, n, last = [], tries = 200) {
  const seen = new Set(last);
  const out = [];
  for (let i = 0; i < n; i++) {
    let item = make(i);
    for (let t = 1; t < tries && seen.has(keyOf(item)); t++) item = make(i);
    if (seen.has(keyOf(item))) throw new Error('no new set');
    seen.add(keyOf(item));
    out.push(item);
  }
  return out;
}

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
// Draw a line to match

// Where the cards sit, in units: two columns of 4. The right cards are wider,
// so a placemat group fits.
export const CARDS = {
  left: { x: 300, w: 230 },
  right: { x: 960, w: 330 },
  h: 136,
  rows: [88, 236, 384, 532],
};

// A shuffled order of 0..n-1 that is not straight across from `other`
// (so no row starts out already matched).
function shuffledApart(n, other, rand) {
  for (let i = 0; i < 20; i++) {
    const order = shuffle([...Array(n).keys()], rand);
    if (!other || order.some((v, k) => v !== other[k])) return order;
  }
  return [...Array(n).keys()].reverse();
}

// Numbers to things: 4 different counts from 1 to 9, each with a different
// kind of thing from one room's pool. pair: { key, left: { digit }, right: { kind, count } }.
export const MAX_COUNT = 9;
export function numbersSet(rand = Math.random, n = PAIRS) {
  const room = pick(Object.values(ROOMS).filter((r) => r.pool.length >= n), rand);
  const kinds = shuffle(room.pool, rand).slice(0, n);
  const counts = shuffle([...Array(MAX_COUNT).keys()].map((i) => i + 1), rand).slice(0, n);
  const pairs = counts.map((n, i) => ({
    key: String(n),
    left: { digit: n, label: String(n) },
    right: { kind: kinds[i], count: n, label: groupWord(kinds[i], n) },
  }));
  return withOrder(pairs, rand);
}

// The placemats of a numbers set all share one scale, so 9 cups are drawn no
// smaller than 1 cup: each mat's viewBox is the size of the set's biggest mat,
// centred on its own. CARD_GAP: the room above a row (no counting numbers here).
export const CARD_GAP = 16;
export function matViewBoxes(sizes) {
  const W = Math.max(...sizes.map((m) => m.W));
  const H = Math.max(...sizes.map((m) => m.H));
  return sizes.map((m) => `${(m.W - W) / 2} ${(m.H - H) / 2} ${W} ${H}`);
}

// Colors to things: 4 of the 7 colors, each with one object from its pool.
export function colorsSet(rand = Math.random, n = PAIRS) {
  const colors = shuffle(Object.keys(COLORS), rand).slice(0, n);
  const pairs = colors.map((c) => {
    const thing = pick(COLORS[c].things, rand);
    return { key: c, left: { color: c, label: c }, right: { color: c, thing, label: thing } };
  });
  return withOrder(pairs, rand);
}

// Both columns shuffled: rows.left[r] / rows.right[r] is the pair shown in row r.
function withOrder(pairs, rand) {
  const left = shuffle([...pairs.keys()], rand);
  return { pairs, rows: { left, right: shuffledApart(pairs.length, left, rand) } };
}

// Letter to picture: 4 letters, each with one of its sound-first find pictures.
// No two pictures that look alike in one set (Slice 5M part 3: apple and tomato).
export function lettersSet(rand = Math.random, n = PAIRS) {
  const letters = shuffle(Object.keys(LETTER_WORDS), rand).slice(0, n);
  const chosen = [];
  const pairs = letters.map((l) => {
    const fine = LETTER_WORDS[l].filter((o) => !chosen.some((c) => looksAlike(c, o)));
    const object = pick(fine.length ? fine : LETTER_WORDS[l], rand);
    chosen.push(object);
    return { key: l, left: { letter: l, label: l }, right: { object, label: object } };
  });
  return withOrder(pairs, rand);
}

// Two shadows that look alike (data/games.js SHADOW_LOOKALIKES).
const lookalikeGroup = (id) => SHADOW_LOOKALIKES.findIndex((g) => g.includes(id));
export const shadowsClash = (a, b) => a === b || looksAlike(a, b) || (lookalikeGroup(a) >= 0 && lookalikeGroup(a) === lookalikeGroup(b));

// Thing to its shadow: 4 different things, no two whose shadows look alike;
// the right column shows their shadows.
export function shadowsSet(rand = Math.random, n = PAIRS) {
  let things;
  do things = shuffle(SHADOW_THINGS, rand).slice(0, n);
  while (things.some((a, i) => things.some((b, k) => k > i && shadowsClash(a, b))));
  const pairs = things.map((t) => ({
    key: t,
    left: { object: t, label: t },
    right: { shadow: t, label: `${t}-shadow` },
  }));
  return withOrder(pairs, rand);
}

// Shape to thing: all 4 shapes, each with one of its two things (Slice 5S: on a
// phone, `n` of them, chosen at random).
export function shapesSet(rand = Math.random, n = PAIRS) {
  const all = Object.keys(SHAPES);
  const shapes = n >= all.length ? all : shuffle(all, rand).slice(0, n);
  const pairs = shapes.map((shape) => {
    const thing = pick(SHAPES[shape].things, rand);
    return { key: shape, left: { shape, label: shape }, right: { thing, label: thing } };
  });
  return withOrder(pairs, rand);
}

const SET_MAKERS = { numbers: numbersSet, colors: colorsSet, letters: lettersSet, shadows: shadowsSet, shapes: shapesSet };
// `n`: pairs in a set (Slice 5S: 3 on a phone, src/phone-layout.js MATCH_PHONE).
export const makeSet = (game, rand = Math.random, n = PAIRS) => SET_MAKERS[game](rand, n);

// What a match set holds, whatever the order of its cards: two sets with the
// same key are the same set.
export const setKey = (set) => set.pairs.map((p) => `${p.left.label}=${p.right.label}`).sort().join('|');

// A match play: SETS_PER_PLAY sets, none from the last play. last: its set keys.
export const matchPlay = (game, last = [], rand = Math.random, n = PAIRS) => freshPlay(() => makeSet(game, rand, n), setKey, SETS_PER_PLAY, last);

// Every card of a set with its box in units: { side, row, pair, x0, y0, x1, y1, anchor }.
// anchor: where its line starts or ends (the inner edge, half way down).
// `C`: where the cards go (CARDS; on a phone, src/phone-layout.js matchLayout).
export function cardsOf(set, C = CARDS) {
  const out = [];
  for (const side of ['left', 'right']) {
    const { x, w } = C[side];
    set.rows[side].forEach((pair, row) => {
      const y = C.rows[row];
      out.push({
        side, row, pair,
        x0: x - w / 2, y0: y - C.h / 2, x1: x + w / 2, y1: y + C.h / 2,
        anchor: [side === 'left' ? x + w / 2 : x - w / 2, y],
      });
    });
  }
  return out;
}

// How far a point is from a card's box (0 inside).
export function distToCard([px, py], c) {
  const dx = Math.max(c.x0 - px, 0, px - c.x1);
  const dy = Math.max(c.y0 - py, 0, py - c.y1);
  return Math.hypot(dx, dy);
}

// The card a release lands on: the nearest card within `margin` units of the
// point (inside a card counts as 0). null when there is none.
export function hitCard(point, cards, margin = 0) {
  let best = null;
  for (const c of cards) {
    const d = distToCard(point, c);
    if (d <= margin && (!best || d < best.d)) best = { c, d };
  }
  return best ? best.c : null;
}

// The release margin in units, for a board drawn at s px per unit.
export const marginUnits = (s, px = RELEASE_MARGIN_PX) => px / s;

// One set being played: which pairs are matched and how many wrong drops in a row.
export const startMatch = () => ({ matched: [], wrongInRow: 0 });

// She lifted her finger after dragging from card `from`; `to` is the card the
// release landed on, or null. Returns { state, ok, hint, done }:
//   ok    she joined `from` to its partner on the other side
//   hint  after MATCH_HINT_AFTER wrong drops in a row: the pair whose partner
//         card should wiggle once (the partner of `from`); otherwise null
//   done  all 4 pairs are matched (`pairs`: 3 on a phone)
export function dropCard(state, from, to, pairs = PAIRS) {
  if (state.matched.includes(from.pair)) return { state, ok: false, hint: null, done: false };
  const ok = !!to && to.side !== from.side && to.pair === from.pair;
  if (ok) {
    const matched = [...state.matched, from.pair];
    return { state: { matched, wrongInRow: 0 }, ok, hint: null, done: matched.length === pairs };
  }
  const wrongInRow = state.wrongInRow + 1;
  const hint = wrongInRow >= MATCH_HINT_AFTER ? from.pair : null;
  return { state: { ...state, wrongInRow: hint === null ? wrongInRow : 0 }, ok, hint, done: false };
}

// The card that wiggles for a hint: the partner, on the other side from `from`.
export const partnerCard = (cards, from) => cards.find((c) => c.pair === from.pair && c.side !== from.side);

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
// Sort it: drag 6 things into the right one of two baskets. Two boards make a play.

export const SORT = {
  boards: 2,
  perBasket: 3,
  hintAfter: 3,                       // wrong baskets in a row, then the right basket wiggles
  size: 130,                          // a thing, in units
  row: { y: 140, xs: [240, 424, 608, 792, 976, 1160] }, // the things' places, left to right
  baskets: [{ x: 440, y: 470 }, { x: 900, y: 470 }],    // basket centres (set order: left, right)
  basket: 280,                        // a basket's width and height
  inSize: 84,                         // a thing once it is in a basket
};

// A board: 3 things for each basket from its pool, in a shuffled order along
// the row. thing: { id, basket (0 left, 1 right), spot (0..5 along the row) }.
// The samples on the baskets are never among them.
export function sortBoard(game, rand = Math.random) {
  const baskets = SORT_SETS[game];
  const picked = baskets.flatMap((b, i) => shuffle(b.things, rand).slice(0, SORT.perBasket).map((id) => ({ id, basket: i })));
  const order = shuffle(picked, rand);
  return { game, baskets: baskets.map((b) => ({ id: b.id, sample: b.sample })), things: order.map((t, spot) => ({ ...t, spot })) };
}

// A board's key: the six things, whatever their places.
export const sortKey = (b) => b.things.map((t) => t.id).sort().join('|');
// A play of Sort it: SORT.boards boards, none from the last play.
export const sortPlay = (game, last = [], rand = Math.random) => freshPlay(() => sortBoard(game, rand), sortKey, SORT.boards, last);

// Where a thing waits (its centre), and each basket's box, in units.
// `G`: SORT, or on a phone src/phone-layout.js sortLayout (Slice 5S: its own
// `spots`, one per thing, and baskets `{ w, h }` rather than square).
const basketSize = (G) => (typeof G.basket === 'number' ? { w: G.basket, h: G.basket } : G.basket);
export const thingHome = (t, G = SORT) => (G.spots ? G.spots[t.spot] : [G.row.xs[t.spot], G.row.y]);
export const basketBoxes = (G = SORT) => G.baskets.map(({ x, y }, i) => {
  const { w, h } = basketSize(G);
  return { basket: i, x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 };
});

// The basket a release lands on (within `margin` units), or null.
export const hitBasket = (point, margin = 0, G = SORT) => hitCard(point, basketBoxes(G), margin)?.basket ?? null;

// The thing under her finger: the nearest waiting thing within `margin` units of its box.
export function hitThing(point, things, placed, margin = 0, G = SORT) {
  const boxes = things.filter((t) => !placed.includes(t.spot)).map((t) => {
    const [x, y] = thingHome(t, G);
    const h = G.size / 2;
    return { t, x0: x - h, y0: y - h, x1: x + h, y1: y + h };
  });
  return hitCard(point, boxes, margin)?.t ?? null;
}

// Where the k-th thing in a basket sits: along its rim.
export const basketSlot = (basket, k, G = SORT) => (G.slot
  ? [G.baskets[basket].x + (k - 1) * G.slot.dx, G.baskets[basket].y + G.slot.dy]
  : [G.baskets[basket].x + (k - 1) * 70, G.baskets[basket].y - 50]);

// One board being played. dropThing: she let go of `thing` over basket `to`
// (0 or 1), or away from both (null). Returns { state, ok, counted, hint, done }:
//   ok       the right basket: the thing stays in it
//   counted  a wrong basket (letting go away from both is not a try)
//   hint     after SORT.hintAfter wrong baskets in a row: the basket that
//            should wiggle once (the right one for this thing); otherwise null
//   done     all 6 are in their baskets
export const startSort = () => ({ placed: [], wrongInRow: 0 });
export function dropThing(state, thing, to) {
  if (state.placed.includes(thing.spot) || to === null) return { state, ok: false, counted: false, hint: null, done: false };
  if (to === thing.basket) {
    const placed = [...state.placed, thing.spot];
    return { state: { placed, wrongInRow: 0 }, ok: true, counted: false, hint: null, done: placed.length === 2 * SORT.perBasket };
  }
  const wrongInRow = state.wrongInRow + 1;
  const hint = wrongInRow >= SORT.hintAfter ? thing.basket : null;
  return { state: { ...state, wrongInRow: hint === null ? wrongInRow : 0 }, ok: false, counted: true, hint, done: false };
}

// ---------------------------------------------------------------------------
// Odd one out: a row of four pictures, three alike and one different. She taps
// the different one. Five rows make a play.
//
// Every thing has a kind and a color (data/games.js ODD_THINGS). A row is
// fair when exactly one picture stands alone, and only for the row's reason:
//   by kind   three things of one kind (all different objects); the odd one is
//             of another kind, and color singles nothing out
//   by color  three things of one color, each of a different kind; the odd one
//             is the twin of one of them in another color, so it differs only
//             in color and kind singles nothing out
// Slice 5M part 4: kind rows draw from the Twemoji things (rows: 'kind'), color
// rows from our painted things (rows: 'color'); a row never mixes the two.
// singledOut() is the referee: rows are drawn at random until it agrees.

export const ODD = {
  rows: 5,
  hintAfter: 3,                      // wrong taps in a row, then the odd one wiggles
  card: 220,                         // a card's width and height, in units
  xs: [250, 510, 770, 1030],         // the four places, left to right
  y: 380,                            // Slice 5M: lower, to leave room for the rule picture
  dots: { y: 78, xs: [540, 590, 640, 690, 740] }, // the progress dots
  // Slice 5M: the rule picture above the row (its centre and size), and the
  // gold band that joins the three alike cards to it.
  rule: { x: 640, y: 160, size: 104 },
  band: { y: 238, gap: 6, hop: 70, rise: 48 }, // gap: drops stop this short of a card; hop/rise: the arch over the odd card
  kindRowKinds: ['fruit', 'toy', 'animal', 'clothes'],
  colorRowKinds: ['toy', 'clothes', 'kitchen', 'school'], // the painted things' kinds
  // The first row of a play, a warm-up: the easiest of its kind.
  easy: { kinds: { alike: 'fruit', odd: 'toy' }, colors: { alike: 'red', odd: 'blue' } },
};

// Every picture that stands alone in a row: three share a value, one does not.
// Returns [{ index, by }] with by 'kind' or 'color'.
export function singledOut(items) {
  const out = [];
  for (const by of ['kind', 'color']) {
    const counts = {};
    for (const t of items) counts[t[by]] = (counts[t[by]] ?? 0) + 1;
    const values = Object.keys(counts);
    if (values.length === 2 && Object.values(counts).sort().join() === '1,3') {
      out.push({ index: items.findIndex((t) => counts[t[by]] === 1), by });
    }
  }
  return out;
}

// A row is fair: exactly one picture stands alone, the odd one, for the row's reason.
export const fairRow = (row) => {
  const s = singledOut(row.items);
  return s.length === 1 && s[0].index === row.odd && s[0].by === row.by;
};

const KIND_POOL = Object.values(ODD_THINGS).filter((t) => t.rows === 'kind');
const COLOR_POOL = Object.values(ODD_THINGS).filter((t) => t.rows === 'color');

// One painted variant per object at most, so no two pictures in a kind row are the same object.
function distinctObjects(list, n, rand) {
  const out = [];
  for (const t of shuffle(list, rand)) {
    if (out.some((o) => o.object === t.object)) continue;
    out.push(t);
    if (out.length === n) break;
  }
  return out.length === n ? out : null;
}

// Places the odd one among the alike in a random place of the four.
function placed(by, alike, odd, rand) {
  const at = Math.floor(rand() * 4);
  const items = [...shuffle(alike, rand)];
  items.splice(at, 0, odd);
  return { by, items, odd: at };
}

// A kind row. easy: three fruit and a toy (very different).
// The row's kind is picked once, before any retry, so every kind turns up as
// often as the others (Slice 5H).
export function kindRow(rand = Math.random, easy = false) {
  const kind = easy ? ODD.easy.kinds.alike : pick(ODD.kindRowKinds, rand);
  for (let tries = 0; tries < 200; tries++) {
    const alike = distinctObjects(KIND_POOL.filter((t) => t.kind === kind), 3, rand);
    if (!alike) continue;
    const oddKinds = easy ? [ODD.easy.kinds.odd] : ODD.kindRowKinds.filter((k) => k !== kind);
    const colors = alike.map((t) => t.color);
    const odds = KIND_POOL.filter((t) => oddKinds.includes(t.kind) && colors.includes(t.color));
    if (!odds.length) continue;
    const row = placed('kind', alike, pick(odds, rand), rand);
    if (fairRow(row)) return row;
  }
  throw new Error('no fair kind row');
}

// A color row. easy: three red things and a blue twin.
// The row's color is picked once, before any retry (as in kindRow).
export function colorRow(rand = Math.random, easy = false) {
  const colors = Object.keys(PAINTS);
  const color = easy ? ODD.easy.colors.alike : pick(colors, rand);
  for (let tries = 0; tries < 200; tries++) {
    const kinds = shuffle(ODD.colorRowKinds, rand).slice(0, 3);
    const alike = kinds.map((k) => {
      const of = COLOR_POOL.filter((t) => t.kind === k && t.color === color);
      return of.length ? pick(of, rand) : null;
    });
    if (alike.includes(null)) continue;
    const twins = alike.filter((t) => t.painted);
    if (!twins.length) continue;
    const twin = pick(twins, rand);
    const oddColor = easy ? ODD.easy.colors.odd : pick(colors.filter((c) => c !== color), rand);
    const row = placed('color', alike, ODD_THINGS[`${twin.object}-${oddColor}`], rand);
    if (fairRow(row)) return row;
  }
  throw new Error('no fair color row');
}

// A row's key: its four pictures, whatever their places.
export const oddKey = (row) => row.items.map((t) => t.id).sort().join('|');

// A play: five rows, the first the easiest (a warm-up), none from the last play.
export function oddPlay(game, rand = Math.random, last = []) {
  const make = game === 'odd-colors' ? colorRow : kindRow;
  return freshPlay((i) => make(rand, i === 0), oddKey, ODD.rows, last);
}

// One row being played. tapOdd: she tapped place `index` (0..3). Returns
// { state, ok, hint, done }: hint is the odd one's place after ODD.hintAfter
// wrong taps in a row (it wiggles once), otherwise null; done once she found it.
export const startOdd = () => ({ wrongInRow: 0, found: false });
export function tapOdd(state, row, index) {
  if (state.found) return { state, ok: false, hint: null, done: true };
  if (index === row.odd) return { state: { wrongInRow: 0, found: true }, ok: true, hint: null, done: true };
  const wrongInRow = state.wrongInRow + 1;
  const hint = wrongInRow >= ODD.hintAfter ? row.odd : null;
  return { state: { wrongInRow: hint === null ? wrongInRow : 0, found: false }, ok: false, hint, done: false };
}

// Slice 5M: a row's rule, which names its instruction line (src/notes.js
// ODD_NOTES) and its rule picture (data/games.js oddRuleArt): 'color' for a
// color row, else the kind the three alike share (fruit, toy, animal, clothes).
export const oddRule = (row) => (row.by === 'color' ? 'color' : row.items.find((_, i) => i !== row.odd).kind);
// The color a color row's rule picture is painted (the three alike's), else null.
export const oddRuleColor = (row) => (row.by === 'color' ? row.items.find((_, i) => i !== row.odd).color : null);
// Every rule a row can have.
export const ODD_RULES = ['color', ...ODD.kindRowKinds];
// The places of the three that match, left to right.
export const oddAlike = (row) => ODD.xs.map((_, i) => i).filter((i) => i !== row.odd);

// The rule picture's box, in units.
export const oddRuleBox = (r = ODD.rule) => ({ x0: r.x - r.size / 2, y0: r.y - r.size / 2, x1: r.x + r.size / 2, y1: r.y + r.size / 2 });
// The gold band (Slice 5M): a line across above the row, a drop down to each
// of the three alike cards (none to the odd one) and a stem up to the rule
// picture. When the odd card lies between two of them, the line hops over it
// in a small arch, so it plainly leaves that one out.
// Returns { d, drops: [{ place, x }], span: [left, right], hop: x of the arch or null } in units.
// `O`: ODD, or on a phone src/phone-layout.js oddLayout (Slice 5S).
export function oddBand(row, O = ODD) {
  const { y, gap, hop: h, rise } = O.band;
  const cardTop = O.y - O.card / 2;
  const drops = oddAlike(row).map((place) => ({ place, x: O.xs[place] }));
  const xs = [...drops.map((p) => p.x), O.rule.x];
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const ox = O.xs[row.odd];
  const hop = ox > left && ox < right ? ox : null;
  const across = hop === null ? `M${left} ${y} H${right}`
    : `M${left} ${y} H${hop - h} Q${hop} ${y - rise} ${hop + h} ${y} H${right}`;
  const d = [
    across,
    ...drops.map((p) => `M${p.x} ${y} V${cardTop - gap}`),
    `M${O.rule.x} ${oddRuleBox(O.rule).y1 + gap} V${y}`,
  ].join(' ');
  return { d, drops, span: [left, right], hop };
}

// The place a tap lands on: inside a card, or within `margin` units of it.
export const oddCards = (O = ODD) => O.xs.map((x, i) => ({ place: i, x0: x - O.card / 2, y0: O.y - O.card / 2, x1: x + O.card / 2, y1: O.y + O.card / 2 }));
export const hitOdd = (point, margin = 0, O = ODD) => hitCard(point, oddCards(O), margin)?.place ?? null;

// ---------------------------------------------------------------------------
// Missing piece (Slice 5H): three shapes, each with a gap; she drags the piece
// that fits from a row below. A piece fits one gap only: the same part of the
// same shape, in the same color (or, at level 4, cut from the same picture).
//
// Geometry: a shape is a polygon in its own box, 0..1 each way (a circle is a
// 48-gon). A part (the piece cut out) is that polygon clipped to a quarter, a
// half or a corner. On the board a shape's box is MISSING.size units square.
//
// Outlines are compared by shape, ignoring size and place (sameForm): a
// rectangle missing its top half leaves a hole shaped much like a square. In a
// round, the only pieces whose outline matches a gap's are its right piece and
// (levels 1, 3 and 4) that piece's twin in another color, put there on purpose;
// at level 2 (one color) only the right piece. checkRound() is the referee:
// rounds are drawn at random until it agrees.

export const MISSING = {
  levels: [1, 2, 3, 4],
  roundsPerPlay: 3,     // three rounds make a play; a play earns the level's star
  unlockAfter: 3,       // finished rounds of a level that open the next one
  hintAfter: 3,         // wrong tries in a row, then the right piece wiggles
  size: 200,            // a shape's box, in units
  shapeXs: [330, 640, 950],
  shapeTop: 50,
  tray: {               // where the pieces wait: one row of 6, or two rows of 4 (level 3)
    one: { ys: [470], step: 165, scale: 0.7, box: [150, 140] },
    two: { ys: [400, 535], step: 190, scale: 0.62, box: [170, 130] },
    least: 100,         // a small piece (a corner) is never drawn smaller than this, nor above its own size
  },
  formTol: 0.15,        // outlines this close (Hausdorff, after scaling to size 1) look alike
  shapes: ['circle', 'square', 'triangle', 'rectangle'],
};
export const MISSING_GAMES = MISSING.levels.map((l) => `missing-${l}`);
export const missingLevel = (game) => Number(game.split('-')[1]);

const circlePoly = (n = 48) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * 2 * Math.PI;
  return [0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)];
});
export const SHAPE_POLYS = {
  circle: circlePoly(),
  square: [[0, 0], [1, 0], [1, 1], [0, 1]],
  rectangle: [[0.22, 0], [0.78, 0], [0.78, 1], [0.22, 1]],
  triangle: [[0.5, 0.04], [0.98, 0.92], [0.02, 0.92]],
  card: [[0, 0], [1, 0], [1, 1], [0, 1]], // level 4: a picture on a square card
};

export function bbox(poly) {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

// Sutherland-Hodgman: `poly` clipped to the convex polygon `clip` (any winding).
export function clipPoly(poly, clip) {
  const area = clip.reduce((a, p, i) => { const q = clip[(i + 1) % clip.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0);
  const sgn = Math.sign(area);
  let out = poly;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i];
    const b = clip[(i + 1) % clip.length];
    const inside = (p) => sgn * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) >= -1e-12;
    const cross = (p, q) => {
      const d = (q[0] - p[0]) * (b[1] - a[1]) - (q[1] - p[1]) * (b[0] - a[0]);
      const t = ((a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0])) / d;
      return [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])];
    };
    const input = out;
    out = [];
    for (let k = 0; k < input.length; k++) {
      const p = input[k];
      const q = input[(k + 1) % input.length];
      if (inside(q)) {
        if (!inside(p)) out.push(cross(p, q));
        out.push(q);
      } else if (inside(p)) out.push(cross(p, q));
    }
  }
  return out;
}

const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const BIG = 2;
// The regions a part is cut with, around the middle of the shape's box.
function regions(b) {
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  return {
    'q-tl': box(-BIG, -BIG, cx, cy), 'q-tr': box(cx, -BIG, BIG, cy), 'q-bl': box(-BIG, cy, cx, BIG), 'q-br': box(cx, cy, BIG, BIG),
    'h-l': box(-BIG, -BIG, cx, BIG), 'h-r': box(cx, -BIG, BIG, BIG), 'h-t': box(-BIG, -BIG, BIG, cy), 'h-b': box(-BIG, cy, BIG, BIG),
  };
}
// A corner: the triangle at a vertex, its two sides `leg` long along the edges.
function cornerAt(poly, i, leg) {
  const v = poly[i];
  const towards = (p) => { const d = Math.hypot(p[0] - v[0], p[1] - v[1]); return [v[0] + ((p[0] - v[0]) / d) * leg, v[1] + ((p[1] - v[1]) / d) * leg]; };
  return [towards(poly[(i + poly.length - 1) % poly.length]), v, towards(poly[(i + 1) % poly.length])];
}
const CORNERS = {
  square: { 'c-tl': 0, 'c-tr': 1, 'c-br': 2, 'c-bl': 3 },
  rectangle: { 'c-tl': 0, 'c-tr': 1, 'c-br': 2, 'c-bl': 3 },
  card: { 'c-tl': 0, 'c-tr': 1, 'c-br': 2, 'c-bl': 3 },
  triangle: { 'c-t': 0, 'c-br': 1, 'c-bl': 2 },
};
// Which parts each shape can lose: quarters (not a triangle), halves, corners (not a circle).
export const PARTS = {
  circle: ['q-tl', 'q-tr', 'q-bl', 'q-br', 'h-l', 'h-r', 'h-t', 'h-b'],
  square: ['q-tl', 'q-tr', 'q-bl', 'q-br', 'h-l', 'h-r', 'h-t', 'h-b', 'c-tl', 'c-tr', 'c-br', 'c-bl'],
  rectangle: ['q-tl', 'q-tr', 'q-bl', 'q-br', 'h-l', 'h-r', 'h-t', 'h-b', 'c-tl', 'c-tr', 'c-br', 'c-bl'],
  triangle: ['h-l', 'h-r', 'h-t', 'h-b', 'c-t', 'c-br', 'c-bl'],
  card: ['q-tl', 'q-tr', 'q-bl', 'q-br', 'h-l', 'h-r', 'h-t', 'h-b', 'c-tl', 'c-tr', 'c-br', 'c-bl'],
};
export const partKind = (part) => ({ q: 'quarter', h: 'half', c: 'corner' }[part[0]]);

const partCache = new Map();
// A part's polygon, in its shape's box (0..1).
export function partPoly(shape, part) {
  const key = `${shape}:${part}`;
  if (!partCache.has(key)) {
    const poly = SHAPE_POLYS[shape];
    let out;
    if (part[0] === 'c') {
      const i = CORNERS[shape][part];
      // A picture card's corner reaches well in, so its piece holds part of the picture.
      const legs = { triangle: 0.42, card: 0.8 };
      const leg = legs[shape] ?? 0.45 * Math.min(bbox(poly).x1 - bbox(poly).x0, bbox(poly).y1 - bbox(poly).y0);
      out = cornerAt(poly, i, leg);
    } else {
      out = clipPoly(poly, regions(bbox(poly))[part]);
    }
    partCache.set(key, out);
  }
  return partCache.get(key);
}

// An outline's form: its boundary scaled so its longer side is 1, its box at
// the origin, and resampled to n points evenly along it.
function formPoints(poly, n = 96) {
  const b = bbox(poly);
  const k = 1 / Math.max(b.x1 - b.x0, b.y1 - b.y0);
  const pts = poly.map(([x, y]) => [(x - b.x0) * k, (y - b.y0) * k]);
  const segs = pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
  const lens = segs.map(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]));
  const total = lens.reduce((a, l) => a + l, 0);
  const out = [];
  let seg = 0;
  let run = 0;
  for (let i = 0; i < n; i++) {
    const at = (i / n) * total;
    while (run + lens[seg] < at && seg < segs.length - 1) { run += lens[seg]; seg += 1; }
    const t = lens[seg] ? (at - run) / lens[seg] : 0;
    const [p, q] = segs[seg];
    out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
  }
  return out;
}
const formCache = new Map();
const formOf = (shape, part) => {
  const key = `${shape}:${part}`;
  if (!formCache.has(key)) formCache.set(key, formPoints(partPoly(shape, part)));
  return formCache.get(key);
};
// How unlike two outlines are, ignoring size and place: the farthest any point
// of one is from the other (0: the same shape).
export function formDistance(a, b) {
  const far = (p, q) => Math.max(...p.map(([x, y]) => Math.min(...q.map(([u, v]) => Math.hypot(x - u, y - v)))));
  return Math.max(far(a, b), far(b, a));
}
const sameCache = new Map();
// Two parts whose outlines look the same, whatever their size.
export function sameForm(a, b) {
  const key = [`${a.shape}:${a.part}`, `${b.shape}:${b.part}`].sort().join('|');
  if (!sameCache.has(key)) sameCache.set(key, formDistance(formOf(a.shape, a.part), formOf(b.shape, b.part)) < MISSING.formTol);
  return sameCache.get(key);
}

// Two gaps in one shape (level 3): two quarters (a circle), two corners (a
// triangle), or either (a square or a rectangle).
function twoParts(shape, rand) {
  const kind = { circle: 'q', triangle: 'c' }[shape] ?? pick(['q', 'c'], rand);
  return shuffle(PARTS[shape].filter((p) => p[0] === kind), rand).slice(0, 2);
}

// The round's pieces, in a shuffled order along the tray.
//   right piece: one per gap (right: the gap's index)
//   levels 1, 3, 4: a twin of each right piece in the next shape's paint
//     (decoyOf: the gap whose outline it has), so every gap has a piece of
//     its outline in another paint, and one of its paint with another outline
//   level 2: one paint; three pieces of other outlines than every gap's
function piecesFor(level, shapes, gaps, rand) {
  const right = gaps.map((g, i) => ({ shape: g.shape, part: g.part, paint: g.paint, right: i, decoyOf: -1 }));
  let decoys;
  if (level === 2) {
    const paint = shapes[0].paint;
    const options = shuffle(shapes.flatMap((sh) => PARTS[sh.shape].map((part) => ({ shape: sh.shape, part }))), rand)
      .filter((c) => !gaps.some((g) => sameForm(c, g)));
    decoys = [];
    for (const c of options) {
      if (decoys.some((d) => sameForm(d, c))) continue;
      decoys.push({ ...c, paint, right: -1, decoyOf: -1 });
      if (decoys.length === gaps.length) break; // one per gap (3 on the tablet)
    }
  } else {
    decoys = gaps.map((g, i) => {
      const next = shapes[(g.shapeIdx + 1) % shapes.length];
      return { shape: g.shape, part: g.part, paint: next.paint, right: -1, decoyOf: i };
    });
  }
  return shuffle([...right, ...decoys], rand).map((p, slot) => ({ ...p, slot }));
}

// A piece fits a gap: the same part of the same shape, in the same paint.
export const fits = (piece, gap) => piece.shape === gap.shape && piece.part === gap.part && piece.paint === gap.paint;

// The referee. Returns a list of what is wrong with a round (empty: fair).
export function checkRound(round) {
  const problems = [];
  const { gaps, pieces, level } = round;
  for (const [i, g] of gaps.entries()) {
    const fitting = pieces.filter((p) => fits(p, g));
    if (fitting.length !== 1 || fitting[0].right !== i) problems.push(`gap ${i}: ${fitting.length} pieces fit`);
    // Only its right piece, and its twin in another paint, have its outline.
    const lookAlike = pieces.filter((p) => sameForm(p, g));
    const allowed = pieces.filter((p) => p.right === i || p.decoyOf === i);
    if (lookAlike.length !== allowed.length || lookAlike.some((p) => !allowed.includes(p))) problems.push(`gap ${i}: another piece has its outline`);
    if (level !== 2) {
      if (!pieces.some((p) => sameForm(p, g) && p.paint !== g.paint)) problems.push(`gap ${i}: no piece of its outline in another paint`);
      if (!pieces.some((p) => p.paint === g.paint && !sameForm(p, g))) problems.push(`gap ${i}: no piece of its paint with another outline`);
    }
  }
  for (const [i, a] of gaps.entries()) {
    for (const b of gaps.slice(i + 1)) if (sameForm(a, b)) problems.push('two gaps share an outline');
  }
  return problems;
}

// One round of a level. rand: the random source; colors: the paint names
// (data/games.js COLORS); pictures: level 4's { id: color }; cuts: level 4's
// { id: { cuts } } (data/missing-cuts.js), the parts of each picture's card
// that hold enough of the picture. Every level 4 piece, twins included, is one
// of its picture's cuts.
export const pieceAllowed = (p, cuts) => p.shape !== 'card' || cuts[p.paint].cuts.includes(p.part);
// Slice 5S: `shapes`: how many shapes a round has (3; 2 on a phone, src/phone-layout.js MISSING_PHONE).
export function missingRound(level, { rand = Math.random, colors, pictures, cuts, shapes: count = 3 } = {}) {
  for (let tries = 0; tries < 500; tries++) {
    let shapes;
    if (level === 4) {
      const byColor = {};
      for (const [id, c] of Object.entries(pictures)) (byColor[c] ??= []).push(id);
      shapes = shuffle(Object.keys(byColor), rand).slice(0, count).map((c) => ({ shape: 'card', paint: pick(byColor[c], rand) }));
    } else {
      const paints = level === 2 ? Array(count).fill(pick(colors, rand)) : shuffle(colors, rand).slice(0, count);
      shapes = shuffle(MISSING.shapes, rand).slice(0, count).map((shape, i) => ({ shape, paint: paints[i] }));
    }
    const double = level === 3 ? Math.floor(rand() * count) : -1;
    const partsOf = (sh) => (sh.shape === 'card' ? cuts[sh.paint].cuts : PARTS[sh.shape]);
    shapes.forEach((sh, i) => { sh.parts = i === double ? twoParts(sh.shape, rand) : [pick(partsOf(sh), rand)]; });
    const gaps = shapes.flatMap((sh, shapeIdx) => sh.parts.map((part) => ({ shape: sh.shape, part, paint: sh.paint, shapeIdx })));
    const round = { level, shapes, gaps, pieces: piecesFor(level, shapes, gaps, rand) };
    if (level === 4 && !round.pieces.every((p) => pieceAllowed(p, cuts))) continue;
    if (round.pieces.length === 2 * gaps.length && checkRound(round).length === 0) return round;
  }
  throw new Error('no fair round');
}

// What a round holds, whatever the places: two rounds with one key are the same round.
export const roundKey = (round) => round.shapes.map((sh) => `${sh.paint}-${sh.shape}-${sh.parts.join('+')}`).sort().join('|');

// A play: MISSING.roundsPerPlay rounds, none the same as one of her last play.
export const missingPlay = (level, last = [], opts = {}) => freshPlay(() => missingRound(level, opts), roundKey, MISSING.roundsPerPlay, last);

// A level opens after MISSING.unlockAfter finished rounds of the level before.
// rounds: { [level]: finished rounds }.
export function missingLevelOpen(level, rounds) {
  if (level <= 1) return true;
  return (rounds[level - 1] ?? 0) >= MISSING.unlockAfter && missingLevelOpen(level - 1, rounds);
}

// ---- on the board (units) ----

// `G` (Slice 5S): MISSING, or on a phone src/phone-layout.js missingLayout
// (its own shape size, shape places and a tray grid).
// Where each shape's box sits: { x0, y0 } (its top left).
export const shapeBoxes = (round, G = MISSING) => round.shapes.map((_, i) => (G.shapeXY
  ? { x0: G.shapeXY[i][0], y0: G.shapeXY[i][1] }
  : { x0: G.shapeXs[i] - G.size / 2, y0: G.shapeTop }));

// A gap's or piece's place: the centre of its part's box, on the board.
export function partCentre(round, gapIdx, G = MISSING) {
  const g = round.gaps[gapIdx];
  const b = bbox(partPoly(g.shape, g.part));
  const sb = shapeBoxes(round, G)[g.shapeIdx];
  return [sb.x0 + ((b.x0 + b.x1) / 2) * G.size, sb.y0 + ((b.y0 + b.y1) / 2) * G.size];
}
// A gap's box on the board, for the drop.
export function gapBox(round, gapIdx, G = MISSING) {
  const g = round.gaps[gapIdx];
  const b = bbox(partPoly(g.shape, g.part));
  const sb = shapeBoxes(round, G)[g.shapeIdx];
  const S = G.size;
  return { gap: gapIdx, x0: sb.x0 + b.x0 * S, y0: sb.y0 + b.y0 * S, x1: sb.x0 + b.x1 * S, y1: sb.y0 + b.y1 * S };
}

export const trayOf = (round, G = MISSING) => (G.tray.grid ? { ...G.tray, box: [G.tray.box, G.tray.box] } : round.pieces.length > 6 ? G.tray.two : G.tray.one);
// How big a piece is drawn in the tray: the tray's scale, but a small piece
// keeps up to its own size so it stays easy to see. On a phone: as big as fits
// inside its box.
export function pieceTrayScale(round, piece, G = MISSING) {
  const b = bbox(partPoly(piece.shape, piece.part));
  const longest = Math.max(b.x1 - b.x0, b.y1 - b.y0) * G.size;
  if (G.tray.grid) return Math.min(1, (G.tray.box - 12) / longest);
  return Math.min(1, Math.max(trayOf(round, G).scale, G.tray.least / longest));
}

// Where a piece waits in the tray (its centre).
export function pieceHome(round, piece, G = MISSING) {
  if (G.tray.grid) {
    const { cols, box, gap, x0, y0 } = G.tray;
    return [x0 + box / 2 + (piece.slot % cols) * (box + gap), y0 + box / 2 + Math.floor(piece.slot / cols) * (box + gap)];
  }
  const t = trayOf(round, G);
  const perRow = Math.ceil(round.pieces.length / t.ys.length);
  const row = Math.floor(piece.slot / perRow);
  const col = piece.slot % perRow;
  return [640 + (col - (perRow - 1) / 2) * t.step, t.ys[row]];
}

// The gap a released piece lands on: its centre on or within `margin` units of
// an open gap's box (the nearest). null when none.
export function hitGap(point, round, filled, margin = 0, G = MISSING) {
  const boxes = round.gaps.map((_, i) => gapBox(round, i, G)).filter((b) => !filled.includes(b.gap));
  return hitCard(point, boxes, margin)?.gap ?? null;
}

// The piece under her finger: the nearest waiting piece whose tray box she touched.
export function hitPiece(point, round, placed, margin = 0, G = MISSING) {
  const [w, h] = trayOf(round, G).box;
  const boxes = round.pieces.filter((p) => !placed.includes(p.slot)).map((p) => {
    const [x, y] = pieceHome(round, p, G);
    return { p, x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 };
  });
  return hitCard(point, boxes, margin)?.p ?? null;
}

// One round being played. dropPiece: she let go of `piece` over gap `to`, or
// away from every gap (null). Returns { state, ok, counted, hint, done }:
//   ok       the piece fits: it snaps in
//   counted  a wrong gap (letting go away from every gap is not a try)
//   hint     after MISSING.hintAfter wrong tries in a row: the slot of the
//            right piece for the gap she last tried (it wiggles); otherwise null
//   done     every gap is filled
export const startMissing = () => ({ filled: [], placed: [], wrongInRow: 0 });
export function dropPiece(state, round, piece, to) {
  if (state.placed.includes(piece.slot) || to === null || state.filled.includes(to)) {
    return { state, ok: false, counted: false, hint: null, done: false };
  }
  if (fits(piece, round.gaps[to])) {
    const filled = [...state.filled, to];
    return {
      state: { filled, placed: [...state.placed, piece.slot], wrongInRow: 0 },
      ok: true, counted: false, hint: null, done: filled.length === round.gaps.length,
    };
  }
  const wrongInRow = state.wrongInRow + 1;
  const hint = wrongInRow >= MISSING.hintAfter ? round.pieces.find((p) => p.right === to).slot : null;
  return { state: { ...state, wrongInRow: hint === null ? wrongInRow : 0 }, ok: false, counted: true, hint, done: false };
}

// The log's names: 'red-circle-q-tl' (paint, shape or picture, part).
export const pieceLabel = (p) => `${p.paint}-${p.shape}-${p.part}`;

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

// ---- on the board (units) ----

// A card's side for a level: as big as fits its grid in the card area, never above maxCard.
export function memoryCardSize(level, m = MEMORY) {
  const { rows, cols } = m.layouts[level];
  const h = m.area.y1 - m.area.y0;
  return Math.min(m.maxCard, (h - (rows - 1) * m.gap) / rows, (BOARD.w - 80 - (cols - 1) * m.gap) / cols);
}

// Every card's box, in slot order (row by row, left to right), centred on the board.
export function memoryCards(level) {
  const { rows, cols } = MEMORY.layouts[level];
  const c = memoryCardSize(level);
  const w = cols * c + (cols - 1) * MEMORY.gap;
  const h = rows * c + (rows - 1) * MEMORY.gap;
  const x0 = (BOARD.w - w) / 2;
  const y0 = MEMORY.area.y0 + (MEMORY.area.y1 - MEMORY.area.y0 - h) / 2;
  return [...Array(rows * cols).keys()].map((slot) => {
    const x = x0 + (slot % cols) * (c + MEMORY.gap);
    const y = y0 + Math.floor(slot / cols) * (c + MEMORY.gap);
    return { slot, x0: x, y0: y, x1: x + c, y1: y + c };
  });
}

// The card a tap lands on: inside a card (a tap in a gap between cards is nothing).
// `cards`: the boxes (memoryCards, or on a phone src/phone-layout.js memoryLayout's slots).
export const hitMemory = (point, level, cards = memoryCards(level)) => hitCard(point, cards, 0)?.slot ?? null;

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
// Count, then pick the number (Slice 5N): a group of things, which she counts
// by tapping each one (its number shows as she goes); then three big number
// tiles, at least 2 apart, and she taps the one that says how many. Level 1:
// 1 to 10, counted one by one (10 is two rows of five). Level 2: 11 to 20 in
// ten-frames, counting on as in the count scenes (src/finds.js tapTens): one
// tap counts the full frame as ten. 3 groups make a play; a star per level.
// The counting numbers stay on the things while she picks.
// Slice 5R: level 2 opens after 2 finished plays of level 1 (td.count), except
// for a child who had already played level 2 before Slice 5R: it stays open.

export const COUNT = {
  levels: [1, 2],
  unlockAfter: 2,                             // finished plays of a level that open the next one (Slice 5R)
  ranges: { 1: [1, 10], 2: [11, 20] },
  groupsPerPlay: 3,
  apart: 2,                                   // the three numbers, at least this far apart
  hintAfter: 3,                               // wrong number tiles in a row, then the right one wiggles
  kinds: Object.keys(THINGS),                 // what she counts (the count scenes' things)
  area: { x0: 40, y0: 50, x1: 1240, y1: 400 }, // where the group stands, in units (room above for the "10")
  maxScale: 2,                                // the group is never drawn above twice its size
  tiles: { y: 520, xs: [400, 640, 880], size: 180 }, // the number tiles (centres and side)
  minThingPx: 88,                             // every thing she taps, at least this on her tablet
};
export const countLevel = (game) => Number(game.split('-')[1]);

// Slice 5R: a Count level is open after COUNT.unlockAfter finished plays of the
// one before, or when it is kept open (she had played it before Slice 5R).
// counts: { plays: { [level]: finished plays }, kept: [levels] } (td.count).
export function countLevelOpen(level, { plays = {}, kept = [] } = {}) {
  if (level <= 1 || kept.includes(level)) return true;
  return (plays[level - 1] ?? 0) >= COUNT.unlockAfter && countLevelOpen(level - 1, { plays, kept });
}

// Slice 5R: td.count from her play before Slice 5R, the first time it is read.
// A finished play is a right number tile on the last group (the attempt log's
// "game" entry with set = COUNT.groupsPerPlay and ok); a level's star means at
// least one. A level she had played at all (a log entry, its star, or its last
// play saved) is kept open. attempts: td.attempts; stars: td.games;
// lastPlays: { [game]: td.lastPlay's keys for it }.
export function countPlaysFrom({ attempts = [], stars = [], lastPlays = {} } = {}) {
  const plays = {};
  const kept = [];
  for (const level of COUNT.levels) {
    const game = `count-${level}`;
    const mine = attempts.filter((e) => e && e.type === 'game' && e.game === game);
    const done = mine.filter((e) => e.set === COUNT.groupsPerPlay && e.ok === true).length;
    const n = Math.max(done, stars.includes(game) ? 1 : 0);
    if (n) plays[level] = n;
    if (level > 1 && (mine.length || stars.includes(game) || (lastPlays[game] ?? []).length)) kept.push(level);
  }
  return { plays, kept };
}

// The group's picture for a level: rows of five (level 1, 10 included), or
// ten-frames (level 2). { svg, W, H } in its own units.
export const countArt = (level, kind, n) => (level === 1 ? makeGroup(kind, n) : makeTenFrames(kind, n));

// Where the group stands: its scale and top-left corner on the board, centred in COUNT.area.
export function countFit(W, H, a = COUNT.area) {
  const scale = Math.min(COUNT.maxScale, (a.x1 - a.x0) / W, (a.y1 - a.y0) / H);
  return { scale, x: a.x0 + (a.x1 - a.x0 - W * scale) / 2, y: a.y0 + (a.y1 - a.y0 - H * scale) / 2 };
}

// Every thing's box (by item) and each ten-frame's box (level 2), in the group's
// own units, as makeGroup and makeTenFrames draw them (gapY 32).
const GAP_Y = 32;
export function countBoxes(level, n) {
  const fw = FRAME.cols * CELL + 20;
  const things = [...Array(n).keys()].map((i) => {
    if (level === 1) {
      const x = 10 + (i % 5) * CELL;
      const y = GAP_Y + Math.floor(i / 5) * (CELL + GAP_Y);
      return { item: i, x0: x, y0: y, x1: x + CELL, y1: y + CELL };
    }
    const { frame, row, col } = frameCell(i);
    const x = frame * (fw + FRAME.gap) + 10 + col * CELL;
    const y = GAP_Y + row * (CELL + GAP_Y);
    return { item: i, x0: x, y0: y, x1: x + CELL, y1: y + CELL };
  });
  const H = FRAME.rows * (CELL + GAP_Y) + 22;
  const frames = level === 1 ? [] : [0, 1].map((f) => ({ frame: f, x0: f * (fw + FRAME.gap), y0: GAP_Y - 14, x1: f * (fw + FRAME.gap) + fw, y1: H - 6 }));
  return { things, frames };
}

// On the board: the same boxes, scaled and placed by countFit.
export function countBoardBoxes(level, n) {
  const { W, H } = countArt(level, COUNT.kinds[0], n);
  const fit = countFit(W, H);
  const place = (b) => ({ ...b, x0: fit.x + b.x0 * fit.scale, y0: fit.y + b.y0 * fit.scale, x1: fit.x + b.x1 * fit.scale, y1: fit.y + b.y1 * fit.scale });
  const { things, frames } = countBoxes(level, n);
  return { fit, W, H, things: things.map(place), frames: frames.map(place) };
}

// What a tap while counting lands on: { item } (a thing) or { frame } (a full
// ten-frame, level 2, away from its things), or null. tapTens decides what counts.
export function hitCount(point, level, n) {
  const { things, frames } = countBoardBoxes(level, n);
  const thing = hitCard(point, things, 0);
  if (thing) return { item: thing.item };
  const tens = Math.floor(n / 10);
  const frame = hitCard(point, frames.filter((f) => f.frame < tens), 0);
  return frame ? { frame: frame.frame } : null;
}

// The two other numbers for n: from the level's range, all three at least
// COUNT.apart from each other. Every allowed pair is equally likely. Returns
// the three numbers in a shuffled order.
export function countChoices(n, level, rand = Math.random) {
  const [lo, hi] = COUNT.ranges[level];
  const pairs = [];
  for (let a = lo; a <= hi; a++) {
    for (let b = a + COUNT.apart; b <= hi; b++) {
      if (Math.abs(a - n) >= COUNT.apart && Math.abs(b - n) >= COUNT.apart) pairs.push([a, b]);
    }
  }
  return shuffle([n, ...pick(pairs, rand)], rand);
}

// One group: { level, n, kind, choices, right (the index of n in choices) }.
export function countRound(level, rand = Math.random, { n = null, kind = null } = {}) {
  const [lo, hi] = COUNT.ranges[level];
  const count = n ?? lo + Math.floor(rand() * (hi - lo + 1));
  const choices = countChoices(count, level, rand);
  return { level, n: count, kind: kind ?? pick(COUNT.kinds, rand), choices, right: choices.indexOf(count) };
}
export const countKey = (round) => `${round.kind}-${round.n}`;

// A play: COUNT.groupsPerPlay groups, each a different number and a different
// kind of thing, none the same as a group of her last play (last: their keys).
export function countPlay(level, last = [], rand = Math.random, tries = 500) {
  const out = [];
  for (let i = 0; i < COUNT.groupsPerPlay; i++) {
    let r = countRound(level, rand);
    for (let t = 1; t < tries && (last.includes(countKey(r)) || out.some((o) => o.n === r.n || o.kind === r.kind)); t++) r = countRound(level, rand);
    if (last.includes(countKey(r)) || out.some((o) => o.n === r.n || o.kind === r.kind)) throw new Error('no new group');
    out.push(r);
  }
  return out;
}

// The number tiles' boxes, left to right.
export const countTiles = (t = COUNT.tiles) => t.xs.map((x, index) => ({ index, x0: x - t.size / 2, y0: t.y - t.size / 2, x1: x + t.size / 2, y1: t.y + t.size / 2 }));
export const hitCountTile = (point, margin = 0) => hitCard(point, countTiles(), margin)?.index ?? null;

// Picking the number. pickNumber: she tapped tile `index` (0..2). Returns
// { state, ok, hint, done }: hint is the right tile's index after
// COUNT.hintAfter wrong taps in a row (it wiggles once), otherwise null.
export const startPick = () => ({ wrongInRow: 0, found: false });
export function pickNumber(state, round, index) {
  if (state.found) return { state, ok: false, hint: null, done: true };
  if (index === round.right) return { state: { wrongInRow: 0, found: true }, ok: true, hint: null, done: true };
  const wrongInRow = state.wrongInRow + 1;
  const hint = wrongInRow >= COUNT.hintAfter ? round.right : null;
  return { state: { wrongInRow: hint === null ? wrongInRow : 0, found: false }, ok: false, hint, done: false };
}

// Show me: while she counts, the things she has not counted breathe a moment
// ('count'; level 2, before the ten: the full frame pulses), and she still
// taps them; once the tiles are out, Jugnu points at the right one ('point')
// and she taps it herself. null when the group is done.
export function showMeCount(phase, round, pickState) {
  if (phase === 'count') return { kind: 'count' };
  if (phase === 'pick' && !pickState.found) return { kind: 'point', index: round.right };
  return null;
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
//   count, then pick: game 'count-1' or 'count-2', set (group 1..3), from (the
//                number on the tile she tapped), to (how many there are), ok, ms.
//                Counting taps are not logged.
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

// Match: the first pair, top to bottom on the left, she has not matched yet.
export const showMeMatch = (set, state) => set.rows.left.find((pair) => !state.matched.includes(pair)) ?? null;
// Follow the path: the first road whose traveller is not home yet.
export const showMePath = (roads, home) => roads.find((r) => !home.includes(r.animal)) ?? null;
// Sort it: the leftmost thing still on the shelf.
export const showMeSort = (board, state) => [...board.things].sort((a, b) => a.spot - b.spot).find((t) => !state.placed.includes(t.spot)) ?? null;
// Missing piece: the right piece for the first gap still empty.
export function showMeMissing(round, state) {
  const gap = round.gaps.findIndex((_, i) => !state.filled.includes(i));
  if (gap < 0) return null;
  return round.pieces.find((p) => p.right === gap && !state.placed.includes(p.slot)) ?? null;
}
// Odd one out: the different card, until she has found it.
export const showMeOdd = (row, state) => (state.found ? null : row.odd);

// A "show me" goes in the attempt log as help (type 'game-help'), never as one
// of her moves: it has no answer (no ok, from or to) and is never a try.
export function showMeLogEntry({ game, set, ms, now = new Date() }) {
  const entry = { type: 'game-help', help: 'show-me', time: now.toISOString(), game };
  if (set !== undefined) entry.set = set;
  entry.ms = Math.max(0, Math.round(ms));
  return entry;
}

// Odd one out's demonstration ("show me"), about 5 seconds. Slice 5M: Jugnu
// hops onto the three cards that match (each lifts a little while he looks),
// the gold band joins them to the rule picture, he pauses, then flies to the
// different one and points at it. She taps it herself.
export const ODD_DEMO = { hopMs: 800, ringMs: 900, pauseMs: 500, flyMs: 1200 };
export const oddDemoMs = (alike = ODD.xs.length - 1, d = ODD_DEMO) => alike * d.hopMs + d.ringMs + d.pauseMs + d.flyMs;
// The demonstration's steps, in order:
// [{ kind: 'look', place } x3 (the alike), { kind: 'ring' }, { kind: 'pause' }, { kind: 'go', place: odd }].
export const oddDemoSteps = (row) => [
  ...oddAlike(row).map((place) => ({ kind: 'look', place })),
  { kind: 'ring' }, { kind: 'pause' }, { kind: 'go', place: row.odd },
];
