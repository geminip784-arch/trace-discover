// odd-rules.js — pure functions only. No DOM, no storage, no audio.
// Odd one out's rules (moved out of src/games.js). src/odd.js puts them on screen.

import { ODD_THINGS, PAINTS } from '../data/games.js';
import { shuffle } from './finds.js';
import { freshPlay, hitCard } from './games.js';

const pick = (list, rand) => list[Math.floor(rand() * list.length)];

// Odd one out: a row of four pictures, three alike and one different. She taps
// the different one. Five rows make a play. Four sets: by kind and by color
// (here), a different number and a small difference (at the end).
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
  hintAfter: 1,                      // wrong taps in a row, then the row shows what to look at (never which card)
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

// ---- a different number, and a small difference ----
// Every picture that stands alone in one of `dims` (a card's fields): three
// cards share a value, one does not. Returns [{ index, by }], as singledOut.
export function aloneIn(items, dims) {
  return dims.flatMap((by) => {
    const values = items.map((t) => String(t[by]));
    const index = values.findIndex((v) => values.filter((w) => w === v).length === 1);
    return index >= 0 && new Set(values).size === 2 && values.filter((v) => v === values[index]).length === 1 ? [{ index, by }] : [];
  });
}
const alone = (row, dims, by) => {
  const s = aloneIn(row.items, dims);
  return s.length === 1 && s[0].index === row.odd && s[0].by === by;
};

// A different number: four cards of things, three with as many, one with one
// more or one less (the warm-up: two). Each card has its own thing, in its own
// color, its own lines and its own size, so only counting tells: not the shape
// of the group, nor how full the card is.
export const ODD_COUNT = {
  // Each row of a play: how many the three have, and how far off the odd one is.
  rows: [{ of: [3, 4], off: 2 }, { of: [3, 4], off: 1 }, { of: [3, 4, 5], off: 1 }, { of: [4, 5, 6], off: 1 }, { of: [5, 6], off: 1 }],
  things: {
    apple: ['food', 'red'], cookie: ['food', 'brown'], carrot: ['food', 'orange'], grapes: ['food', 'purple'],
    duck: ['animal', 'yellow'], fish: ['animal', 'orange'], frog: ['animal', 'green'], whale: ['animal', 'blue'],
    star: ['other', 'yellow'], heart: ['other', 'red'], button: ['other', 'purple'], flower: ['other', 'white'],
  },
  // How a group may stand: things per line.
  lines: {
    1: [[1]], 2: [[2], [1, 1]], 3: [[3], [1, 2], [2, 1]], 4: [[2, 2], [1, 3], [3, 1], [1, 2, 1]],
    5: [[2, 3], [3, 2], [1, 3, 1], [2, 1, 2]], 6: [[3, 3], [2, 2, 2], [1, 2, 3], [3, 2, 1]], 7: [[2, 3, 2], [3, 1, 3], [3, 2, 2], [2, 2, 3]],
    8: [[3, 2, 3], [3, 3, 2], [2, 3, 3]], 9: [[3, 3, 3]], // levels 2 and 3
  },
  sizes: [25, 28, 31, 33], // a thing's size on its card (100 x 100), one card each, in any order
};
export function countRow(rand = Math.random, { of, off } = ODD_COUNT.rows[1]) {
  const names = Object.keys(ODD_COUNT.things);
  const n = pick(of, rand);
  const other = n + (rand() < 0.5 ? -off : off);
  for (let tries = 0; tries < 500; tries++) {
    const at = Math.floor(rand() * 4);
    const sizes = shuffle(ODD_COUNT.sizes, rand);
    const lines = shuffle(ODD_COUNT.lines[n], rand);
    let k = 0;
    const items = shuffle(names, rand).slice(0, 4).map((thing, i) => {
      const count = i === at ? other : n;
      const [kind, color] = ODD_COUNT.things[thing];
      return { id: `${thing}-${count}`, art: `objects/${thing}`, kind, color, n: count, lines: i === at ? pick(ODD_COUNT.lines[other], rand) : lines[k++ % lines.length], size: sizes[i] };
    });
    const row = { by: 'count', items, odd: at };
    if (new Set(items.map((t) => t.color)).size === 4 && alone(row, ['n', 'kind', 'color'], 'n')) return row;
  }
  throw new Error('no fair count row');
}

// A small difference: four cards that are the same but for one thing.
//   way     one faces the other way: four of the same, or (ways) four different ones
//   size    one is small among big ones, or big among small ones, each in its own color
//   paint   each animal has a ball; one ball has another color
//   order   two things side by side; on one card they stand the other way round
// Every one of these pictures faces left as it is made.
export const ODD_SMALL = {
  first: ['way', 'size'],            // a play's first two rows, in any order
  then: ['ways', 'paint', 'order'],  // and its last three
  animals: ['fish', 'duck', 'whale', 'bird', 'horse', 'cow', 'elephant', 'goat', 'zebra', 'alligator'],
  wheels: ['car', 'bus', 'van'],
  painted: ['ball', 'balloon', 'cap', 'car', 'crayon', 'cup', 'sock', 'tshirt'],
  pairs: ['apple', 'star', 'heart', 'cookie', 'button', 'flower', 'pear', 'sun', 'plum', 'clock'],
};
// The fields that can set a card apart, and the one each kind of row uses.
const LOOKS = ['thing', 'color', 'flip', 'small', 'with', 'order'];
const LOOK_OF = { way: 'flip', ways: 'flip', size: 'small', paint: 'with', order: 'order' };
export const ODD_SMALL_TYPES = Object.keys(LOOK_OF);
export function smallRow(type, rand = Math.random) {
  const S = ODD_SMALL;
  const at = Math.floor(rand() * 4);
  const coin = rand() < 0.5;
  const is = (i) => (i === at) !== coin; // the odd card one way, the three the other
  const card = (more) => ({ thing: null, color: null, flip: false, small: false, with: null, order: null, ...more });
  const name = (t) => [t.thing, t.color, t.flip && 'turned', t.small && 'small', t.with, t.order].filter(Boolean).join('-');
  let make;
  if (type === 'way') {
    const thing = pick([...S.animals, ...S.wheels], rand);
    make = (i) => card({ thing, art: `objects/${thing}`, flip: is(i) });
  } else if (type === 'ways') {
    const four = shuffle([...shuffle(S.animals, rand).slice(0, 2), ...shuffle(S.wheels, rand).slice(0, 2)], rand);
    make = (i) => card({ thing: four[i], art: `objects/${four[i]}`, flip: is(i) });
  } else if (type === 'size') {
    const thing = pick(S.painted, rand);
    const colors = shuffle(Object.keys(PAINTS), rand);
    make = (i) => card({ thing, color: colors[i], art: `variants/${thing}-${colors[i]}`, small: is(i) });
  } else if (type === 'paint') {
    const thing = pick(S.animals, rand);
    const [a, b] = shuffle(Object.keys(PAINTS), rand);
    make = (i) => card({ thing, art: `objects/${thing}`, with: i === at ? b : a });
  } else {
    const two = shuffle(S.pairs, rand).slice(0, 2);
    make = (i) => { const order = is(i) ? two : [...two].reverse(); return card({ thing: [...two].sort().join('+'), arts: order.map((t) => `objects/${t}`), order: order.join('>') }); };
  }
  const items = [0, 1, 2, 3].map(make).map((t) => ({ ...t, id: name(t) }));
  const row = { by: 'small', type, items, odd: at };
  if (!alone(row, LOOKS, LOOK_OF[type])) throw new Error(`no fair ${type} row`);
  return row;
}

// A row's key: its four pictures, whatever their places.
export const oddKey = (row) => row.items.map((t) => t.id).sort().join('|');

// A play: five rows, the first the easiest (a warm-up), none from the last play.
export function oddPlay(game, rand = Math.random, last = []) {
  const small = [...shuffle(ODD_SMALL.first, rand), ...shuffle(ODD_SMALL.then, rand)];
  const make = {
    'odd-kinds': (i) => kindRow(rand, i === 0),
    'odd-colors': (i) => colorRow(rand, i === 0),
    'odd-count': (i) => countRow(rand, ODD_COUNT.rows[i]),
    'odd-small': (i) => smallRow(small[i], rand),
  }[game];
  return freshPlay(make, oddKey, ODD.rows, last);
}

// One row being played. tapOdd: she tapped place `index` (0..3). Returns
// { state, ok, hint, done }: hint says that the row should show what to look at
// (after ODD.hintAfter wrong taps in a row), never which card; done once she found it.
export const startOdd = () => ({ wrongInRow: 0, found: false });
export function tapOdd(state, row, index) {
  if (state.found) return { state, ok: false, hint: false, done: true };
  if (index === row.odd) return { state: { wrongInRow: 0, found: true }, ok: true, hint: false, done: true };
  const wrongInRow = state.wrongInRow + 1;
  const hint = wrongInRow >= ODD.hintAfter;
  return { state: { wrongInRow: hint ? 0 : wrongInRow, found: false }, ok: false, hint, done: false };
}

// Slice 5M: a row's rule, which names its instruction line (src/notes.js
// ODD_NOTES) and its rule picture (data/games.js oddRuleArt): 'color' for a
// color row, else the kind the three alike share (fruit, toy, animal, clothes).
export const oddRule = (row) => {
  if (row.rule) return row.rule; // levels 2 and 3 (src/odd-levels.js) name their own
  if (row.by === 'count' || row.by === 'color') return row.by;
  if (row.by === 'small') return row.type === 'ways' ? 'way' : row.type;
  return row.items.find((_, i) => i !== row.odd).kind;
};
// In the two newer sets, and from level 2 on, the rule is hers to find: its picture comes only with a hint, or once she has the card.
export const oddRuleHidden = (row) => ['count', 'small', 'close'].includes(row.by);
// The color a color row's rule picture is painted (the three alike's), else null.
export const oddRuleColor = (row) => (row.by === 'color' ? row.items.find((_, i) => i !== row.odd).color : null);
// Every rule a row of the first two sets can have, and of the newer two.
export const ODD_RULES = ['color', ...ODD.kindRowKinds];
export const ODD_LOOK_RULES = ['count', 'way', 'size', 'paint', 'order'];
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

// Jugnu's demonstration ("show me") and the hint after a wrong tap: the four
// cards in turn, left to right, all alike: a card lifts, or its things hop one
// by one (a different number). oddShowMs: how long that takes.
export const ODD_SHOW = { cardMs: 520, thingMs: 230, restMs: 260 };
export const oddBeats = (row, place) => (row.by === 'count' ? row.items[place].n : 0);
export const oddShowMs = (row, d = ODD_SHOW) => row.items.reduce((ms, _, i) => ms + (oddBeats(row, i) ? oddBeats(row, i) * d.thingMs + d.restMs : d.cardMs), 0);
