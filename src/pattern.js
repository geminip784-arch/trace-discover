// pattern.js — pure functions only. No DOM, no storage, no audio.
// Finish the pattern: a row of clay pictures with one empty spot; she taps the
// one of three that belongs in it. Eight kinds of pattern over four levels
// (PATTERN.types). src/pattern-game.js puts it on screen, src/pattern-art.js
// draws a thing.
//
// A thing in the row or on a card is { id, art, n?, small? }: id is its name
// (its word, and what the log keeps), art the clay picture under assets/art/.
//   a repeating row changes the object, the color (one thing in several
//   colors) or the size (one thing, big and small);
//   a counting row ('grow', 'twos') has groups: n is how many.
//
// Every round is fair: checkPattern() is the referee. Exactly one of the three
// choices carries the row's rule on, and it is the right one.

import { shuffle } from './finds.js';
import { freshPlay } from './games.js';

export const PATTERN = {
  rounds: 5,         // five rows make a play; a play earns the level's star
  unlockAfter: 2,    // finished plays of a level that open the next one
  hintAfter: 3,      // wrong taps in a row, then the right card wiggles
  choices: 3,
  // Each level's two kinds of pattern, the easier first.
  types: { 1: ['AB', 'AAB'], 2: ['ABB', 'ABC'], 3: ['AABB', 'gap'], 4: ['grow', 'twos'] },
  // Which of its two kinds each row of a play is: the first, a warm-up, is the easier one.
  order: [0, 0, 1, 0, 1],
  // How long a row may be, its empty spot counted in. Never shorter than one
  // whole turn of the rule and the start of the next, so the rule can be seen.
  lengths: { AB: [5, 6], AAB: [6, 7], ABB: [6, 7], ABC: [6, 7], AABB: [7, 8] },
  ways: ['object', 'color', 'size'], // what changes in a repeating row
};
export const PATTERN_LEVELS = Object.keys(PATTERN.types).map(Number);
export const PATTERN_GAMES = PATTERN_LEVELS.map((l) => `pattern-${l}`);
export const patternLevel = (game) => Number(String(game).split('-')[1]);
export const patternLevelOpen = (level, plays = {}) => level === 1 || (plays[level - 1] ?? 0) >= PATTERN.unlockAfter;

// The things of the object and size rows, by the color they are at a glance:
// two things in one round never share a color, so they are easy to tell apart.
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
  grow: { step: 1, starts: [1, 2, 3, 4], blanks: [3, 4], length: 5 },
  twos: { step: 2, starts: [2, 4, 6, 8, 10, 12], blanks: [3, 4], length: 5 },
};

const pick = (list, rand) => list[Math.floor(rand() * list.length)];
const object = (id) => ({ id, art: `objects/${id}` });
const painted = (thing, color) => ({ id: `${thing}-${color}`, art: `variants/${thing}-${color}` });
const differentThings = (n, rand) => shuffle(Object.keys(PATTERN_THINGS), rand).slice(0, n).map((color) => object(pick(PATTERN_THINGS[color], rand)));

// Three things to choose from, all different in the one way this row changes
// (the first ones make the row; what is left over is the choice that is in no row).
function threeThings(way, rand) {
  if (way === 'color') {
    const thing = pick(PATTERN_PAINTED, rand);
    return shuffle(PATTERN_COLORS, rand).slice(0, 3).map((color) => painted(thing, color));
  }
  const things = differentThings(way === 'size' ? 2 : 3, rand);
  if (way === 'object') return things;
  const [a, b] = things;
  const sizes = shuffle([{ ...a, id: `big-${a.id}` }, { ...a, id: `small-${a.id}`, small: true }], rand);
  return [...sizes, { ...b, id: `big-${b.id}` }];
}

// One row whose rule repeats. type: 'AB'... or 'gap' (any of them, the empty
// spot in the middle, once the rule has been seen whole).
function repeatRound(type, way, rand) {
  const gap = type === 'gap';
  const unit = gap ? pick(Object.keys(PATTERN.lengths), rand) : type;
  const use = way === 'size' && unit === 'ABC' ? 'object' : way; // three in turn needs three things
  const things = threeThings(use, rand);
  const length = gap ? Math.max(...PATTERN.lengths[unit]) : pick(PATTERN.lengths[unit], rand);
  const row = Array.from({ length }, (_, i) => things['ABC'.indexOf(unit[i % unit.length])]);
  const from = unit.length;
  const blank = gap ? from + Math.floor(rand() * (length - 1 - from)) : length - 1;
  return { type, unit, way: use, row, blank, choices: shuffle(things, rand) };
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
  return { type, step, way: 'count', row, blank, choices: shuffle([row[blank], ...others.map(thing)], rand) };
}

export const isCounting = (type) => type in PATTERN_COUNTS;

// One round of a kind. way: what changes in a repeating row.
export function patternRound(type, way = 'object', rand = Math.random) {
  const round = isCounting(type) ? countRound(type, rand) : repeatRound(type, way, rand);
  round.right = round.choices.findIndex((c) => c.id === round.row[round.blank].id);
  return round;
}

// ---- the referee ----
// The shortest run that, repeated, makes the whole row (its length if none does).
export function turnOf(ids) {
  for (let p = 1; p < ids.length; p++) if (ids.every((id, i) => i < p || id === ids[i - p])) return p;
  return ids.length;
}
// Whether choice `index` in the empty spot carries the row's rule on.
export function fitsPattern(round, index) {
  const row = round.row.map((t, i) => (i === round.blank ? round.choices[index] : t));
  if (isCounting(round.type)) return row.every((t, i) => i === 0 || t.n - row[i - 1].n === round.step);
  return turnOf(row.map((t) => t.id)) <= round.unit.length;
}
export function checkPattern(round) {
  const ids = round.choices.map((c) => c.id);
  if (ids.length !== PATTERN.choices || new Set(ids).size !== ids.length) return false;
  const fits = ids.map((_, i) => i).filter((i) => fitsPattern(round, i));
  return fits.length === 1 && fits[0] === round.right;
}

// ---- a play ----
// What makes two rounds the same: the row and its empty spot (not the cards' order).
export const patternKey = (r) => `${r.type}:${r.row.map((t) => t.id).join(',')}:${r.row[0].art ?? ''}:${r.blank}`;

// The five rounds of a play: none the same as another, or as one of her last
// play (`last`: their keys). Object, color and size take turns, in a new order each play.
export function patternPlay(level, last = [], rand = Math.random) {
  const types = PATTERN.types[level];
  const ways = shuffle(PATTERN.ways, rand);
  return freshPlay((i) => patternRound(types[PATTERN.order[i]], ways[i % ways.length], rand), patternKey, PATTERN.rounds, last);
}

// ---- playing a round ----
// tapPattern: she tapped card `index`. Returns { state, ok, hint }: hint is the
// right card after PATTERN.hintAfter wrong taps in a row, else null.
export const startPattern = () => ({ wrongInRow: 0, found: false });
export function tapPattern(state, round, index) {
  if (state.found) return { state, ok: false, hint: null };
  if (index === round.right) return { state: { wrongInRow: 0, found: true }, ok: true, hint: null };
  const wrongInRow = state.wrongInRow + 1;
  const hint = wrongInRow >= PATTERN.hintAfter ? round.right : null;
  return { state: { wrongInRow: hint === null ? wrongInRow : 0, found: false }, ok: false, hint };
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
