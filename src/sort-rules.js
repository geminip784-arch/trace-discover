// sort-rules.js — pure functions only. No DOM, no storage, no audio.
// Sort it's rules (moved out of src/games.js). src/sort.js puts them on screen.

import { SORT_SETS } from '../data/games.js';
import {
  SORT_THINGS, SORT_KINDS, SORT_APART, SORT_HOMES, SORT_RULES, SORT_PAINTED, SORT_COLORS,
} from '../data/sort-things.js';
import { shuffle } from './finds.js';
import { freshPlay, hitCard } from './games.js';

// Sort it: drag 6 things into the right basket. Five sets:
//   sort-colors, sort-kinds   two baskets, each with a sample on its front
//   sort-three                three baskets, a kind each; then how animals get about
//   sort-again                the same six things twice: by color, then by kind (or the other way round)
//   sort-rule                 two baskets with no sample: two or three things on the
//                             front of each show what goes in, and she works out the rule
//
// No trick may do the sorting for her (tests/sort.test.js plays them): how many
// go in a basket changes, so the last ones are not given away; and in the sets
// where color is not the rule, "the basket with something of its color" is
// right for two of the six at most.

export const SORT = {
  things: 6,
  splits: { 2: [[2, 4], [3, 3], [4, 2]], 3: [[2, 2, 2], [1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]] }, // how many go in each basket
  seeds: 3,                           // Find the rule: the things shown on a basket's front
  hintAfter: 2,                       // wrong baskets in a row, then every basket shows what it takes
  size: 130,                          // a thing, in units
  row: { y: 140, xs: [240, 424, 608, 792, 976, 1160] }, // the things' places, left to right
  baskets: [{ x: 440, y: 470 }, { x: 900, y: 470 }],    // basket centres (set order: left, right)
  basket: 280,                        // a basket's width and height
  inSize: 80,                         // a thing once it is in a basket
};
// The tablet's board for a set's baskets: two, three, or two bigger ones with things on their front.
export const SORT_THREE = { ...SORT, baskets: [300, 700, 1100].map((x) => ({ x, y: 470 })) };
export const SORT_SEEDS = { ...SORT, row: { ...SORT.row, y: 124 }, baskets: [440, 900].map((x) => ({ x, y: 446 })), basket: 350, slot: { dx: 66, dy: -77 }, inSize: 98 };
// Three baskets with things on their front (levels 2 and 3, src/sort-levels.js).
export const SORT_SEEDS_THREE = { ...SORT_SEEDS, baskets: [250, 640, 1030].map((x) => ({ x, y: 446 })) };
export const sortTable = (board) => (board.baskets.length === 3 ? (board.seeded ? SORT_SEEDS_THREE : SORT_THREE) : board.seeded ? SORT_SEEDS : SORT);

const pick = (list, rand) => list[Math.floor(rand() * list.length)];
export const object = (id) => ({ id, art: `objects/${id}`, ...SORT_THINGS[id] });
export const paint = (thing, color) => ({ id: `${thing}-${color}`, art: `variants/${thing}-${color}`, thing, color });

// The six things in a shuffled order along the row, each with its basket.
export const inRow = (groups, rand) => shuffle(groups.flatMap((g, basket) => g.map((t) => ({ ...t, basket }))), rand).map((t, spot) => ({ ...t, spot }));

// Two baskets: things for each from its pool. thing: { id, basket (0 left, 1
// right), spot (0..5 along the row) }. The samples are never among them.
export function sortBoard(game, rand = Math.random) {
  const baskets = SORT_SETS[game];
  const split = pick(SORT.splits[2], rand);
  const groups = baskets.map((b, i) => shuffle(b.things, rand).slice(0, split[i]).map((id) => ({ id })));
  return { game, baskets: baskets.map((b) => ({ id: b.id, sample: b.sample })), things: inRow(groups, rand) };
}

// How often color alone would do: `shown[i]` is what basket i shows, `things`
// the six. right: only its own basket shows its color; wrong: only another does.
export function colorTrick(shown, things) {
  const has = (i, t) => t.color && shown[i].some((s) => s.color === t.color);
  const only = (t) => shown.map((_, i) => i).filter((i) => has(i, t));
  const one = things.filter((t) => only(t).length === 1);
  return { right: one.filter((t) => only(t)[0] === t.basket).length, wrong: one.filter((t) => only(t)[0] !== t.basket).length };
}
const colorIsNoHelp = (shown, things) => { const c = colorTrick(shown, things); return c.right <= 2 && c.wrong >= 1; };

// Draws boards until one is fair (make() may also give null: this one will not do).
function draw(make, what) {
  for (let i = 0; i < 2000; i++) {
    const board = make();
    if (board) return board;
  }
  throw new Error(`no fair ${what}`);
}
const having = (by, value) => Object.keys(SORT_THINGS).filter((id) => SORT_THINGS[id][by] === value);

// A basket for each of `values` (two or three) of the field `by` ('kind' or 'home'), each with a sample
// on its front; or, with `seeds`, no sign: that many things, and she works out the rule.
export function threeBoard(by, values, rand = Math.random, { game = 'sort-three', seeds: n = 0 } = {}) {
  return draw(() => {
    const split = pick(SORT.splits[values.length], rand);
    const pools = values.map((v) => shuffle(having(by, v), rand).map(object));
    if (pools.some((p, i) => p.length < split[i] + Math.max(1, n))) return null;
    if (n) {
      const seeds = pools.map((p) => p.splice(0, n));
      const things = inRow(pools.map((p, i) => p.slice(0, split[i])), rand);
      const board = { game, by, seeded: true, baskets: values.map((id, i) => ({ id, seeds: seeds[i] })), things };
      return otherRule(board) || !colorIsNoHelp(seeds, things) ? null : board;
    }
    const samples = pools.map((p) => p.pop());
    const things = inRow(pools.map((p, i) => p.slice(0, split[i])), rand);
    if (!colorIsNoHelp(samples.map((s) => [s]), things)) return null;
    return { game, by, baskets: values.map((id, i) => ({ id, sample: samples[i].id, art: samples[i].art })), things };
  }, `baskets for ${values}`);
}
// Its three boards: three kinds, three more, then sky, water and land.
export function threeKinds(rand) {
  return draw(() => {
    const kinds = shuffle(SORT_KINDS, rand);
    const halves = [kinds.slice(0, 3), kinds.slice(3)];
    return halves.some((h) => SORT_APART.every((k) => h.includes(k))) ? null : halves;
  }, 'kinds');
}

// Sort it again: six things that differ in color and in kind. `colors` 2: three
// things in two colors each; 3: six of the nine, uneven both ways.
export function againThings(colors, rand = Math.random) {
  const things = shuffle(SORT_PAINTED, rand).slice(0, 3);
  const paints = shuffle(SORT_COLORS, rand);
  const all = things.flatMap((t) => paints.slice(0, colors).map((c) => paint(t, c)));
  const six = draw(() => {
    const some = shuffle(all, rand).slice(0, SORT.things);
    const counts = [things.map((t) => some.filter((s) => s.thing === t).length), paints.slice(0, colors).map((c) => some.filter((s) => s.color === c).length)];
    if (counts.flat().includes(0)) return null;
    return colors === 2 || counts.every((c) => new Set(c).size > 1) ? some : null;
  }, 'six things');
  return { things, paints: paints.slice(0, colors), spare: paints[3], six };
}
// The same six sorted by 'color' or by 'thing'. A basket for a thing shows it in a color that is not on the board.
export function againBoard({ things, paints, spare, six }, by, again = false) {
  const values = by === 'color' ? paints : things;
  return {
    game: 'sort-again', by, again,
    baskets: values.map((v) => (by === 'color' ? { id: v, paint: v } : { id: v, sample: `${v}-${spare}`, art: `variants/${v}-${spare}` })),
    things: six.map((t, spot) => ({ ...t, spot, basket: values.indexOf(t[by]) })),
  };
}

// ---- find the rule ----
// The referee: no other rule may tell the fronts apart and then sort a thing
// differently. A field tells them apart when all of one front share a value that
// none of the others has.
const FIELDS = ['color', 'kind', 'size', 'home', 'shape', 'eat', 'thing'];
export function otherRule(board) {
  for (const by of FIELDS) {
    if (by === board.by) continue;
    for (const i of board.baskets.keys()) {
      const own = board.baskets[i].seeds;
      const other = board.baskets.filter((_, k) => k !== i).flatMap((b) => b.seeds);
      const v = own[0][by];
      if (v === undefined || v === null || !own.every((s) => s[by] === v) || other.some((s) => s[by] === v)) continue;
      if (board.things.some((t) => (t[by] === v) !== (t.basket === i))) return by;
    }
  }
  return null;
}
export function ruleBoard(rule, rand = Math.random) {
  return draw(() => {
    const values = shuffle(rule.values ?? shuffle(SORT_COLORS, rand).slice(0, 2), rand);
    const split = pick(SORT.splits[2], rand);
    const n = rule.seeds ?? SORT.seeds;
    const pools = rule.of === 'painted'
      ? values.map((c) => shuffle(SORT_PAINTED, rand).map((t) => paint(t, c)))
      : values.map((v) => shuffle(having(rule.by, v), rand).map(object));
    if (pools.some((p, i) => p.length < n + split[i])) return null;
    const seeds = pools.map((p) => p.slice(0, n));
    const things = inRow(pools.map((p, i) => p.slice(n, n + split[i])), rand);
    const board = { game: 'sort-rule', by: rule.by, seeded: true, baskets: values.map((id, i) => ({ id, seeds: seeds[i] })), things };
    if (otherRule(board) || (rule.by !== 'color' && !colorIsNoHelp(seeds, things))) return null;
    return board;
  }, `rule ${rule.by}`);
}

// A board's key: the six things, whatever their places (and, where the baskets change, what they ask).
export const sortKey = (b) => `${b.by ? `${b.by}:` : ''}${b.things.map((t) => t.id).sort().join('|')}`;

// A play: its boards, none from the last play. Two for the first two sets,
// three for Three baskets and Find the rule (each harder), and two times two
// for Sort it again.
export function sortPlay(game, last = [], rand = Math.random) {
  if (game === 'sort-three') {
    const boards = threeKinds(rand).map((h) => ['kind', h]).concat([['home', shuffle(SORT_HOMES, rand)]]);
    return freshPlay((i) => threeBoard(...boards[i], rand), sortKey, boards.length, last);
  }
  if (game === 'sort-rule') {
    const hard = shuffle(SORT_RULES.harder, rand);
    const rules = [pick(SORT_RULES.easy, rand), hard[0], hard.find((r) => r.by !== hard[0].by)];
    return freshPlay((i) => ruleBoard(rules[i], rand), sortKey, rules.length, last);
  }
  if (game === 'sort-again') {
    const rounds = [[2, 'color', 'thing'], [3, 'thing', 'color']];
    return freshPlay((i) => {
      const [colors, first, then] = rounds[i];
      const set = againThings(colors, rand);
      return { things: set.six, by: first, boards: [againBoard(set, first), againBoard(set, then, true)] };
    }, sortKey, rounds.length, last).flatMap((r) => r.boards);
  }
  return freshPlay(() => sortBoard(game, rand), sortKey, 2, last);
}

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

// Where the k-th thing in a basket sits, along its rim; n: how many the basket takes.
export function basketSlot(basket, k, G = SORT, n = 3) {
  const { dx, dy } = G.slot ?? { dx: 53, dy: -62 };
  const step = n > 3 ? (2 * dx) / (n - 1) : dx; // four stand closer
  return [G.baskets[basket].x + (k - (n - 1) / 2) * step, G.baskets[basket].y + dy];
}

// One board being played. dropThing: she let go of `thing` over basket `to`
// (0, 1 or 2), or away from them all (null). Returns { state, ok, counted, hint, done }:
//   ok       the right basket: the thing stays in it
//   counted  a wrong basket (letting go away from them is not a try)
//   hint     after SORT.hintAfter wrong baskets in a row: every basket should
//            show what it takes (it never says which one is right)
//   done     all 6 are in their baskets
export const startSort = () => ({ placed: [], wrongInRow: 0 });
export function dropThing(state, thing, to) {
  if (state.placed.includes(thing.spot) || to === null) return { state, ok: false, counted: false, hint: false, done: false };
  if (to === thing.basket) {
    const placed = [...state.placed, thing.spot];
    return { state: { placed, wrongInRow: 0 }, ok: true, counted: false, hint: false, done: placed.length === SORT.things };
  }
  const wrongInRow = state.wrongInRow + 1;
  const hint = wrongInRow >= SORT.hintAfter;
  return { state: { ...state, wrongInRow: hint ? 0 : wrongInRow }, ok: false, counted: true, hint, done: false };
}

// Show me: the leftmost thing still waiting, the one Jugnu lifts.
export const showMeSort = (board, state) => [...board.things].sort((a, b) => a.spot - b.spot).find((t) => !state.placed.includes(t.spot)) ?? null;
