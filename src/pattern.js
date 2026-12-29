// pattern.js — pure functions only. No DOM, no storage, no audio.
// Finish the pattern: a row of clay pictures with an empty spot (or two); she
// taps the one of three that belongs in it. Eight kinds of pattern over four
// levels (PATTERN.types). src/pattern-game.js puts it on screen,
// src/pattern-art.js draws a thing.
//
// A thing in the row or on a card is { id, art, n?, small? }: id is its name
// (its word, and what the log keeps), art the clay picture under assets/art/.
//   a repeating row changes the object, the color (one thing in several
//   colors) or the size (one thing, big and small);
//   a counting row ('grow', 'twos') has groups: n is how many.
//
// Every round is fair: checkPattern() is the referee. Exactly one way to fill
// the row carries its rule on. And no trick finds the right card without the
// rule: tests/pattern.test.js plays "the one that is not beside the empty spot".

import { shuffle } from './finds.js';
import { freshPlay } from './games.js';

export const PATTERN = {
  rounds: 5,         // five rows make a play; a play earns the level's star
  unlockAfter: 2,    // finished plays of a level that open the next one
  hintAfter: 1,      // wrong taps in a row, then the row shows its rule (never a card)
  choices: 3,
  // Each level's two kinds of pattern, the easier first.
  types: { 1: ['AAB', 'ABB'], 2: ['ABC', 'gap'], 3: ['four', 'two'], 4: ['grow', 'twos'] },
  // Which of its two kinds each row of a play is: the first, a warm-up, is the easier one.
  order: [0, 1, 0, 1, 1],
  // A row that ends in its empty spot: how long it may be, the spot counted in.
  // AAB and ABB: as often the same as the thing beside the spot as not.
  lengths: { AAB: [6, 8], ABB: [6, 7], ABC: [6, 7, 8] },
  // The kinds with an empty spot elsewhere, all `long` places: which turns they
  // may have, and the spots that may be empty. One whole turn is always there to see.
  long: 8,
  gaps: {
    gap: { units: ['AAB', 'ABB', 'ABC'], from: 1, to: 6, empty: 1 },
    four: { units: ['AABB', 'AABC', 'ABBC', 'ABCB'], from: 1, to: 7, empty: 1 },
    two: { units: ['AAB', 'ABB', 'ABC', 'AABB', 'AABC', 'ABBC', 'ABCB'], from: 1, to: 7, empty: 2 },
  },
  ways: ['object', 'color', 'size'], // what changes in a repeating row
};
export const PATTERN_LEVELS = Object.keys(PATTERN.types).map(Number);
export const PATTERN_GAMES = PATTERN_LEVELS.map((l) => `pattern-${l}`);
export const patternLevel = (game) => Number(String(game).split('-')[1]);
export const patternLevelOpen = (level, plays = {}) => level === 1 || (plays[level - 1] ?? 0) >= PATTERN.unlockAfter;

// The things of the object and size rows, by the color they are at a glance:
// two things in one row never share a color, so they are easy to tell apart. The
// card that is in no row shares its color with the right one, so she has to look.
export const PATTERN_THINGS = {
  red: ['apple', 'heart', 'bird', 'car', 'strawberry'],
  yellow: ['banana', 'star', 'moon', 'sun', 'duck', 'bus'],
  blue: ['whale', 'book', 'cup'],
  green: ['frog', 'tree', 'pear'],
  orange: ['carrot', 'fish', 'cat', 'orange'],
  purple: ['octopus', 'button', 'grapes'],
  pink: ['pig', 'jellyfish'],
  brown: ['teddy', 'cookie', 'dog'],
  grey: ['elephant', 'rabbit'],
};
// The things made in four colors (assets/art/variants), and the colors.
export const PATTERN_PAINTED = ['ball', 'balloon', 'cap', 'car', 'crayon', 'cup', 'sock', 'tshirt'];
export const PATTERN_COLORS = ['red', 'blue', 'yellow', 'green'];
// The things of the growing groups: small and simple, easy to count.
export const PATTERN_COUNTED = ['apple', 'star', 'fish', 'heart', 'cookie', 'strawberry', 'duck', 'button', 'frog', 'flower'];
// How far the counting rows go.
export const PATTERN_COUNTS = {
  grow: { step: 1, starts: [1, 2, 3, 4], blanks: [2, 3, 4], length: 5 },
  twos: { step: 2, starts: [2, 4, 6, 8, 10, 12], blanks: [2, 3, 4], length: 5 },
};

const pick = (list, rand) => list[Math.floor(rand() * list.length)];
const object = (id) => ({ id, art: `objects/${id}` });
const painted = (thing, color) => ({ id: `${thing}-${color}`, art: `variants/${thing}-${color}` });
const differentThings = (n, rand) => shuffle(Object.keys(PATTERN_THINGS), rand).slice(0, n).map((color) => object(pick(PATTERN_THINGS[color], rand)));

const colorOf = (id) => Object.keys(PATTERN_THINGS).find((c) => PATTERN_THINGS[c].includes(id));
const sized = (t, small) => ({ ...t, id: `${small ? 'small' : 'big'}-${t.id}`, ...(small ? { small } : {}) });
// Another thing of the same color.
const lookalike = (id, rand) => object(pick(PATTERN_THINGS[colorOf(id)].filter((t) => t !== id), rand));

// The things of a row: `n` (2 or 3) that differ in the one way this row changes.
// Three of a size row: a thing big and small, and another as big.
function rowThings(way, n, rand) {
  if (way === 'color') {
    const thing = pick(PATTERN_PAINTED, rand);
    return shuffle(PATTERN_COLORS, rand).slice(0, n).map((color) => painted(thing, color));
  }
  if (way === 'object') return differentThings(n, rand);
  const [a, b] = differentThings(2, rand);
  return shuffle([sized(a, false), sized(a, true), sized(b, false)].slice(0, n), rand);
}
// The third card of a row of two things: like the right one, but not it.
function decoy(way, right, rand) {
  if (way === 'color') {
    const [thing, color] = right.id.split('-');
    return painted(pick(PATTERN_PAINTED.filter((t) => t !== thing), rand), color);
  }
  if (way === 'object') return lookalike(right.id, rand);
  return sized(lookalike(right.id.slice(right.id.indexOf('-') + 1), rand), Boolean(right.small));
}

// Where the row's turns are: [first place, last place] each, the last one maybe
// cut off by the end of the row. A counting row has none.
export function patternTurns({ unit, row }) {
  if (!unit) return [];
  return Array.from({ length: Math.ceil(row.length / unit.length) }, (_, k) => [k * unit.length, Math.min(row.length, (k + 1) * unit.length) - 1]);
}
// Whether one whole turn stands in the row with no empty spot in it.
export const wholeTurn = (round) => patternTurns(round).some(([a, b]) => b - a + 1 === round.unit.length && !round.blanks.some((i) => i >= a && i <= b));

// One row whose rule repeats: its empty spot at the end (a unit's own type), or
// one or two of them elsewhere (PATTERN.gaps).
function repeatRound(type, way, rand) {
  const gaps = PATTERN.gaps[type];
  const unit = gaps ? pick(gaps.units, rand) : type;
  const kinds = new Set(unit).size;
  const things = rowThings(way, kinds, rand);
  const length = gaps ? PATTERN.long : pick(PATTERN.lengths[unit], rand);
  const row = Array.from({ length }, (_, i) => things['ABC'.indexOf(unit[i % unit.length])]);
  let blanks = [length - 1];
  if (gaps) {
    const spots = Array.from({ length: gaps.to - gaps.from + 1 }, (_, i) => gaps.from + i);
    do blanks = shuffle(spots, rand).slice(0, gaps.empty).sort((a, b) => a - b); while (!wholeTurn({ unit, row, blanks }));
  }
  const cards = kinds === 2 ? [...things, decoy(way, row[blanks[0]], rand)] : things;
  return { type, unit, way, row, blanks, choices: shuffle(cards, rand) };
}

// One counting row: groups that grow by one, or the numbers in twos.
function countRound(type, rand) {
  const { step, starts, blanks, length } = PATTERN_COUNTS[type];
  const art = type === 'grow' ? `objects/${pick(PATTERN_COUNTED, rand)}` : null;
  const start = pick(starts, rand);
  const thing = (n) => ({ id: String(n), art, n });
  const row = Array.from({ length }, (_, i) => thing(start + i * step));
  const blank = pick(blanks, rand);
  const right = row[blank].n;
  // The others are near it: one or a whole step before or after.
  const near = [...new Set([right - 1, right + 1, right - step, right + step, right + step + 1])].filter((n) => n > 0);
  const others = shuffle(near, rand).slice(0, PATTERN.choices - 1);
  return { type, step, way: 'count', row, blanks: [blank], choices: shuffle([row[blank], ...others.map(thing)], rand) };
}

export const isCounting = (type) => type in PATTERN_COUNTS;

// One round of a kind. way: what changes in a repeating row. blanks: its empty
// spots, left to right, the order she fills them in; rights: the card of each.
export function patternRound(type, way = 'object', rand = Math.random) {
  const round = isCounting(type) ? countRound(type, rand) : repeatRound(type, way, rand);
  round.rights = round.blanks.map((b) => round.choices.findIndex((c) => c.id === round.row[b].id));
  return round;
}

// ---- the referee ----
// The shortest run that, repeated, makes the whole row (its length if none does).
export function turnOf(ids) {
  for (let p = 1; p < ids.length; p++) if (ids.every((id, i) => i < p || id === ids[i - p])) return p;
  return ids.length;
}
// Whether the cards `picks`, one for each empty spot, carry the row's rule on.
export function fitsPattern(round, picks) {
  const row = [...round.row];
  round.blanks.forEach((b, k) => { row[b] = round.choices[picks[k]]; });
  if (isCounting(round.type)) return row.every((t, i) => i === 0 || t.n - row[i - 1].n === round.step);
  return turnOf(row.map((t) => t.id)) <= round.unit.length;
}
export function checkPattern(round) {
  const ids = round.choices.map((c) => c.id);
  if (ids.length !== PATTERN.choices || new Set(ids).size !== ids.length) return false;
  const all = round.blanks.reduce((ways) => ways.flatMap((w) => ids.map((_, i) => [...w, i])), [[]]);
  const fits = all.filter((picks) => fitsPattern(round, picks));
  return fits.length === 1 && String(fits[0]) === String(round.rights);
}

// ---- a play ----
// What makes two rounds the same: the row and its empty spots (not the cards' order).
export const patternKey = (r) => `${r.type}:${r.row.map((t) => t.id).join(',')}:${r.row[0].art ?? ''}:${r.blanks}`;

// The five rounds of a play: none the same as another, or as one of her last
// play (`last`: their keys). Object, color and size take turns, in a new order each play.
export function patternPlay(level, last = [], rand = Math.random) {
  const types = PATTERN.types[level];
  const ways = shuffle(PATTERN.ways, rand);
  return freshPlay((i) => patternRound(types[PATTERN.order[i]], ways[i % ways.length], rand), patternKey, PATTERN.rounds, last);
}

// ---- playing a round ----
// tapPattern: she tapped card `index` for the first spot still empty (state.at
// counts the filled ones). Returns { state, ok, hint }: hint says that the row
// should show its rule now, after PATTERN.hintAfter wrong taps in a row. It
// never says which card is right.
export const startPattern = () => ({ at: 0, wrongInRow: 0, found: false });
export function tapPattern(state, round, index) {
  if (state.found) return { state, ok: false, hint: false };
  if (index === round.rights[state.at]) {
    const at = state.at + 1;
    return { state: { at, wrongInRow: 0, found: at === round.blanks.length }, ok: true, hint: false };
  }
  const wrongInRow = state.wrongInRow + 1;
  const hint = wrongInRow >= PATTERN.hintAfter;
  return { state: { ...state, wrongInRow: hint ? 0 : wrongInRow }, ok: false, hint };
}

// The note each place of the row sounds: the same thing, the same note, so the
// rule can be heard too; a counting row climbs.
export const patternNotes = (round) => {
  if (isCounting(round.type)) return round.row.map((_, i) => i);
  const ids = [...new Set(round.row.map((t) => t.id))];
  return round.row.map((t) => ids.indexOf(t.id) * 3);
};

// ---- where things sit ----
// The tablet's board (1280 x 640 units, src/games.js BOARD); a phone's:
// src/phone-layout.js patternLayout. Both give the same fields: the row's
// centre line y, a thing's size, the gap between two, the plank they stand on
// (its height), the cards (size, centres, y), the dots and Jugnu's size.
export const PATTERN_BOARD = { x: 640, width: 1190, maxSize: 164, gap: 12, pad: 28, y: 226, plank: 208, card: 212, cardGap: 56, cardY: 490, dotsY: 78, jugnu: 110 };
export function patternBoard(n, b = PATTERN_BOARD) {
  const size = Math.min(b.maxSize, (b.width - 2 * b.pad - (n - 1) * b.gap) / n);
  return {
    x: b.x, y: b.y, size, gap: b.gap, pad: b.pad, plank: b.plank,
    card: b.card, cardY: b.cardY, xs: [-1, 0, 1].map((k) => b.x + k * (b.card + b.cardGap)),
    dots: { y: b.dotsY, xs: [-2, -1, 0, 1, 2].map((k) => b.x + k * 50), r: 14 },
    jugnu: b.jugnu,
  };
}
const boxAt = (x, y, w, h = w) => ({ x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 });
// The row's places, its plank and the three cards, in board units.
export function patternBoxes(n, L) {
  const width = n * L.size + (n - 1) * L.gap;
  const left = L.x - width / 2 + L.size / 2;
  return {
    row: Array.from({ length: n }, (_, i) => boxAt(left + i * (L.size + L.gap), L.y, L.size)),
    plank: boxAt(L.x, L.y, width + 2 * L.pad, L.plank),
    cards: L.xs.map((x) => boxAt(x, L.cardY, L.card)),
  };
}
