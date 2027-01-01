// gone.js — pure functions only. No DOM, no storage, no audio.
// What's missing?: a few clay things stand in a row and she looks at them. A cloth
// comes down over the row, and when it goes up again one thing is gone (level 4:
// two). She taps, out of three cards, what went away. src/gone-game.js puts it on
// screen. Four levels:
//   1  three things, one goes, its place stays empty; the cards are nothing alike
//   2  five things, one goes, its place stays empty; the cards are of one kind (three animals)
//   3  six things, one goes, and the others change places: no empty place to help her
//   4  seven things, two go, and the others change places; two of the three cards are right
// The level is each child's own: up after a play with at most one slip, down after many.
//
// Only remembering wins: a wrong card shows a thing that was never in the row (one that
// still stands there could be crossed out by looking), and it could just as well have
// been the one that went: which of the cards was in the row is drawn by chance.
// A hint brings the whole row back for a moment, never pointing at a card.

import { SORT_THINGS } from '../data/sort-things.js';
import { URDU_LOOKALIKES } from '../data/finds.js';
import { shuffle } from './finds.js';
import { shadowsClash } from './match-rules.js';

export const GONE_GAME = 'gone';
export const GONE = {
  levels: 4, rounds: 5, choices: 3, upAt: 1, downAt: 5,
  // things: how many stand in the row; gone: how many go; alike: the cards are of one kind; move: the others change places.
  row: {
    1: { things: 3, gone: 1, alike: false, move: false },
    2: { things: 5, gone: 1, alike: true, move: false },
    3: { things: 6, gone: 1, alike: true, move: true },
    4: { things: 7, gone: 2, alike: true, move: true },
  },
  lookMs: 900,      // how long she looks, for each thing in the row
  againMs: 550,     // the same, when a hint brings the row back
};

// ---- the things ----
// Fruit and other food are one kind here; the odds and ends have none, so they never fill the cards.
const kindOf = (id) => { const { kind } = SORT_THINGS[id]; return kind === 'fruit' ? 'food' : kind === 'other' ? null : kind; };
const colorOf = (id) => SORT_THINGS[id].color;
export const GONE_THINGS = Object.keys(SORT_THINGS);
export const GONE_KINDS = [...new Set(GONE_THINGS.map(kindOf).filter(Boolean))];
export const goneKind = kindOf;
// Things she could take for each other, or that go by one name, are never in one round.
const ALIKE = [...URDU_LOOKALIKES, ['ant', 'spider'], ['chick', 'bird', 'parrot'], ['plum', 'orange', 'ball'], ['crayon', 'pencil'], ['cookie', 'button'], ['bee', 'butterfly'], ['cup', 'jug', 'kettle'], ['lion', 'tiger'], ['dog', 'bear', 'teddy'], ['door', 'window', 'fridge']];
export const goneClash = (a, b) => a === b || shadowsClash(a, b) || ALIKE.some((g) => g.includes(a) && g.includes(b));
const fits = (id, others) => others.every((o) => !goneClash(id, o));

// `n` things from `pool` that can stand together with `others`, or null.
function take(pool, n, others, rand, also = () => true) {
  const out = [];
  for (const id of shuffle(pool, rand)) {
    if (out.length === n) break;
    if (fits(id, [...others, ...out]) && out.every((o) => also(id, o))) out.push(id);
  }
  return out.length === n ? out : null;
}

// ---- a play ----
// A round: { level, row: the things in order, gone: those that go, in the row's order,
// after: what stands in each place once the cloth is up (null: an empty place; on a level
// whose things move, a shorter row), cards: the three, rights: the cards that are right }.
function round(level, cards, rest, rand) {
  const { gone: n, move } = GONE.row[level];
  const away = shuffle(cards, rand).slice(0, n);
  const row = shuffle([...away, ...rest], rand);
  const gone = row.filter((id) => away.includes(id));
  const left = row.filter((id) => !away.includes(id));
  let after = row.map((id) => (away.includes(id) ? null : id));
  if (move) do after = shuffle(left, rand); while (after.filter((id, i) => id === left[i]).length > 1);
  return { level, row, gone, after, cards: [...cards], rights: gone.map((id) => cards.indexOf(id)) };
}

// Every thing is new in every round of a play, so nothing from an earlier row confuses her.
function tryPlay(level, rand) {
  const { things, gone, alike } = GONE.row[level];
  const restOf = things - gone;
  let pool = GONE_THINGS;
  const use = (ids) => { pool = pool.filter((id) => !ids.includes(id)); };
  const sets = [];
  for (const kind of shuffle(GONE_KINDS, rand).slice(0, GONE.rounds)) {
    // Level 1: the cards and the row all differ in kind and in color.
    const differ = (a, b) => (kindOf(a) ?? a) !== (kindOf(b) ?? b) && (colorOf(a) ?? a) !== (colorOf(b) ?? b);
    const cards = alike ? take(pool.filter((id) => kindOf(id) === kind), GONE.choices, [], rand) : take(pool, GONE.choices + restOf, [], rand, differ);
    if (!cards) return null;
    use(cards);
    sets.push(alike ? { cards } : { cards: cards.slice(0, GONE.choices), rest: cards.slice(GONE.choices) });
  }
  for (const s of sets) {
    s.rest ??= take(pool, restOf, s.cards, rand);
    if (!s.rest) return null;
    use(s.rest);
  }
  return sets.map((s) => round(level, s.cards, s.rest, rand));
}

export const goneKey = (r) => [...r.gone].sort().join('|');
// last: the keys of her last play: what went away then does not go again at once.
export function gonePlay(level, last = [], rand = Math.random) {
  for (let t = 0; t < 2000; t++) {
    const rounds = tryPlay(level, rand);
    if (rounds && !rounds.some((r) => last.includes(goneKey(r)))) return rounds;
  }
  throw new Error('no new play');
}

// She tapped card `index`; found: the cards she has found. Returns { ok, found, done }.
export function tapGone(r, found, index) {
  const ok = r.rights.includes(index) && !found.includes(index);
  const next = ok ? [...found, index] : found;
  return { ok, found: next, done: next.length === r.rights.length };
}

// ---- the level ----
export const goneLevel = (raw) => (Number.isInteger(raw) && raw >= 1 && raw <= GONE.levels ? raw : 1);
export const nextGoneLevel = (level, slips) => (slips >= GONE.downAt ? Math.max(1, level - 1) : slips <= GONE.upAt ? Math.min(GONE.levels, level + 1) : level);

// ---- the grown-up's line ----
export const goneLookNote = ({ gone }) => (gone.length > 1 ? 'Look well and name them: two will go away' : 'Look well and name them: one will go away');
export const goneNote = ({ gone }, found = 0) => (gone.length === 1 ? 'Which one went away?' : found ? 'And which other one went away?' : 'Which two went away?');
export const GONE_AGAIN = 'Look at them all again';
