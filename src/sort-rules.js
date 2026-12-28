// sort-rules.js — pure functions only. No DOM, no storage, no audio.
// Sort it's rules (moved out of src/games.js). src/sort.js puts them on screen.

import { SORT_SETS } from '../data/games.js';
import { shuffle } from './finds.js';
import { freshPlay, hitCard } from './games.js';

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

// Sort it: the leftmost thing still on the shelf.
export const showMeSort = (board, state) => [...board.things].sort((a, b) => a.spot - b.spot).find((t) => !state.placed.includes(t.spot)) ?? null;
