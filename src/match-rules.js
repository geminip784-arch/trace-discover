// match-rules.js — pure functions only. No DOM, no storage, no audio.
// Draw a line to match: the sets, where the cards sit, the release hit-test and the
// hints. src/match.js puts them on screen; src/games.js passes all of it on.

import { ROOMS } from '../data/finds.js';
import { COLORS, LETTER_WORDS, SHADOW_THINGS, SHADOW_LOOKALIKES, SHAPES } from '../data/games.js';
import { shuffle, groupWord, looksAlike } from './finds.js';
import { freshPlay } from './fresh-play.js';

export const SETS_PER_PLAY = 3;   // match games: three sets of 4 make one play
export const PAIRS = 4;
export const RELEASE_MARGIN_PX = 40; // a release this close to a card counts as on it
export const MATCH_HINT_AFTER = 3;   // wrong drops in a row, then the right partner wiggles

const pick = (list, rand) => list[Math.floor(rand() * list.length)];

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
export function withOrder(pairs, rand) {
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

// Match: the first pair, top to bottom on the left, she has not matched yet.
export const showMeMatch = (set, state) => set.rows.left.find((pair) => !state.matched.includes(pair)) ?? null;
