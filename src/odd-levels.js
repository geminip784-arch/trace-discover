// odd-levels.js — pure functions only. No DOM, no storage, no audio.
// Odd one out's three levels, in each of its four sets (level 1: src/odd-rules.js oddPlay). Four cards
// and five rows at every level. From level 2 on the rule's picture waits in every set: it is hers to find.
//               level 2                              level 3
//   odd-kinds   kinds that are close                 where they live, how big they really are, round or with corners
//   odd-colors  near colors: three red, one pink     light or dark, each card another color
//   odd-count   4 to 7 things, always one off        5 to 9 things, always one off
//   odd-small   the three smaller differences        the same on four different things, or three in a line
// When the level moves: src/game-levels.js. Every row has one reason only (closeRow, tests/odd-levels.test.js).

import { PAINTS } from '../data/games.js';
import { SHADES, SHADE_THINGS } from '../data/match-levels.js';
import { SORT_THINGS, CLOSE_TWO, PLAIN_COLORS, NEAR_COLORS } from '../data/sort-things.js';
import { shuffle } from './finds.js';
import { freshPlay } from './fresh-play.js';
import { ODD, ODD_SMALL, oddPlay, oddKey, aloneIn, countRow, smallRow } from './odd-rules.js';

const pick = (list, rand) => list[Math.floor(rand() * list.length)];
const thing = (id) => ({ id, art: `objects/${id}`, ...SORT_THINGS[id] });
const having = (by, value) => Object.keys(SORT_THINGS).filter((id) => SORT_THINGS[id][by] === value);

// What a child could see in these four: what they are and their color; for animals also where they
// live and their size; and the shape, where every one of them has a plain one.
export const seenIn = (items) => ['kind', 'color', 'eat', ...(items.every((t) => t.kind === 'animals') ? ['home', 'size'] : []), ...(items.every((t) => t.shape) ? ['shape'] : [])];
const onlyBy = (items, odd, field, fields) => { const s = aloneIn(items, fields); return s.length === 1 && s[0].index === odd && s[0].by === field; };

// Three from one list and one from another, told apart by `field` and by nothing else.
function closeRow(rule, field, alike, others, rand) {
  for (let i = 0; i < 2000; i++) {
    const odd = Math.floor(rand() * 4);
    const items = shuffle(alike, rand).slice(0, 3).map(thing);
    items.splice(odd, 0, thing(pick(others, rand)));
    // Fruit or other food, clothes or toys: what it is for says the same as what it is.
    if (onlyBy(items, odd, field, seenIn(items))) return { by: 'close', rule, items, odd };
  }
  throw new Error(`no fair ${rule} row`);
}

// The rules only these levels have; each has its line (src/notes.js ODD_LOOKS) and its picture (src/odd-art.js).
export const ODD_LEVEL_RULES = ['kind', 'home', 'real', 'shape', 'hue', 'tone'];

const KINDS = [...CLOSE_TWO, ['fruit', 'food']];
export function closeKindRow(rand = Math.random, pair = pick(KINDS, rand)) {
  const [a, b] = shuffle(pair, rand);
  return closeRow('kind', 'kind', having('kind', a), having('kind', b), rand);
}
export function homeRow(rand = Math.random) {
  const [a, b] = pick([['sky', 'land'], ['water', 'land'], ['land', 'sky'], ['land', 'water']], rand);
  return closeRow('home', 'home', having('home', a), having('home', b), rand);
}
export function realSizeRow(rand = Math.random) {
  const [a, b] = shuffle(['big', 'small'], rand);
  return closeRow('real', 'size', having('size', a), having('size', b), rand);
}
export function shapeRow(rand = Math.random) {
  const [a, b] = shuffle(['round', 'corners'], rand);
  return closeRow('shape', 'shape', having('shape', a), having('shape', b), rand);
}
export function nearColorRow(rand = Math.random) {
  const [a, b] = pick(NEAR_COLORS, rand);
  return closeRow('hue', 'color', PLAIN_COLORS[a], PLAIN_COLORS[b], rand);
}
// Four things in four colors: three light and one dark, or the other way round.
export function toneRow(rand = Math.random) {
  const odd = Math.floor(rand() * 4);
  const [most, one] = shuffle(['light', 'dark'], rand);
  const things = shuffle(Object.keys(SHADE_THINGS), rand);
  const items = shuffle(Object.keys(SHADES), rand).map((color, i) => {
    const tone = i === odd ? one : most;
    return { id: `${tone}-${color}-${things[i]}`, thing: things[i], color, tone };
  });
  return { by: 'close', rule: 'tone', items, odd };
}

// A small difference on things that differ themselves, so the card cannot be matched as a whole.
//   paints  four animals, each with a ball; one ball has another color
//   sizes   four things; one is small among big ones, or big among small ones
//   orders  three things in a line; on one card two of them have changed places
export const SMALL_HARD = { paints: 'paint', sizes: 'size', orders: 'order' };
export function smallHardRow(type, rand = Math.random) {
  const odd = Math.floor(rand() * 4);
  let make;
  if (type === 'paints') {
    const four = shuffle(ODD_SMALL.animals, rand);
    const [a, b] = shuffle(Object.keys(PAINTS), rand);
    make = (i) => ({ thing: four[i], art: `objects/${four[i]}`, with: i === odd ? b : a, id: `${four[i]}-${i === odd ? b : a}` });
  } else if (type === 'sizes') {
    const four = shuffle(ODD_SMALL.pairs, rand);
    const coin = rand() < 0.5;
    make = (i) => { const small = (i === odd) !== coin; return { thing: four[i], art: `objects/${four[i]}`, small, id: `${four[i]}${small ? '-small' : ''}` }; };
  } else {
    const line = shuffle(ODD_SMALL.pairs, rand).slice(0, 3);
    const other = rand() < 0.5 ? [line[1], line[0], line[2]] : [line[0], line[2], line[1]];
    make = (i) => { const order = i === odd ? other : line; return { thing: line.join('+'), arts: order.map((t) => `objects/${t}`), order: order.join('>'), id: order.join('>') }; };
  }
  return { by: 'small', type, rule: SMALL_HARD[type], items: [0, 1, 2, 3].map(make), odd };
}

// How many the three have on each row of a play; the odd one always has one more or one less.
export const COUNT_LEVELS = { 2: [[4, 5], [4, 5, 6], [5, 6], [5, 6], [6]], 3: [[5, 6], [6, 7], [6, 7], [7, 8], [7, 8]] };

const five = (types, rand) => shuffle([...types, ...shuffle(types, rand)].slice(0, ODD.rows), rand); // each type at least once
const ROWS = {
  'odd-kinds': {
    2: (rand) => { const pairs = shuffle(KINDS, rand); return (i) => closeKindRow(rand, pairs[i]); },
    3: (rand) => { const rows = five([homeRow, realSizeRow, shapeRow], rand); return (i) => rows[i](rand); },
  },
  'odd-colors': { 2: (rand) => () => nearColorRow(rand), 3: (rand) => () => toneRow(rand) },
  'odd-count': { 2: (rand) => (i) => countRow(rand, { of: COUNT_LEVELS[2][i], off: 1 }), 3: (rand) => (i) => countRow(rand, { of: COUNT_LEVELS[3][i], off: 1 }) },
  'odd-small': {
    2: (rand) => { const types = five(ODD_SMALL.then, rand); return (i) => smallRow(types[i], rand); },
    3: (rand) => { const types = five(Object.keys(SMALL_HARD), rand); return (i) => smallHardRow(types[i], rand); },
  },
};

// A play at a level: five rows, none from the last play.
export const oddLevelPlay = (game, level, last = [], rand = Math.random) => (level === 1 ? oddPlay(game, rand, last) : freshPlay(ROWS[game][level](rand), oddKey, ODD.rows, last));
