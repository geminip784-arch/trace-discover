// odd-rules.js — pure functions only. No DOM, no storage, no audio.
// Odd one out's rules (moved out of src/games.js). src/odd.js puts them on screen.

import { ODD_THINGS, PAINTS } from '../data/games.js';
import { shuffle } from './finds.js';
import { freshPlay, hitCard } from './games.js';

const pick = (list, rand) => list[Math.floor(rand() * list.length)];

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

// Odd one out: the different card, until she has found it.
export const showMeOdd = (row, state) => (state.found ? null : row.odd);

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
