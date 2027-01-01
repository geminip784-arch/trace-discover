// memory-rules.js — pure functions only. No DOM, no storage, no audio.
// Memory's rules (moved out of src/games.js, which passes all of it on): the levels, the deal and
// what a tap does. src/memory.js puts it on screen; src/memory-cards.js says where the cards sit.

import { OBJECTS } from '../data/finds.js';
import { ALSO_CALLED, SAME_SOUND } from '../data/memory-letters.js';
import { shuffle, inScenes } from './finds.js';
import { freshPlay } from './fresh-play.js';
import { shadowsClash } from './match-rules.js';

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
//
// Level 4 has 10 pairs. At level 5 a pair is a picture and the capital letter it
// starts with (layouts' `letters`): the picture's word shows only once its pair is
// found, as the word would give the letter away.

export const MEMORY = {
  levels: [1, 2, 3, 4, 5],
  layouts: {                 // pairs, and the grid they are dealt in
    1: { pairs: 3, rows: 2, cols: 3 },
    2: { pairs: 6, rows: 3, cols: 4 },
    3: { pairs: 8, rows: 4, cols: 4 },
    4: { pairs: 10, rows: 4, cols: 5 },
    5: { pairs: 6, rows: 3, cols: 4, letters: true },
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

const LETTER_OF = new Map(OBJECTS.map((o) => [o.id, o.letter]));
export const memoryLetter = (pic) => LETTER_OF.get(pic);
// Two pictures that cannot be on one letters board: one letter, one sound (C, K and Q; G and J),
// or one a child may well call by a word with the other's letter (a rabbit is a bunny: no B then).
export function lettersClash(a, b) {
  const [la, lb] = [memoryLetter(a), memoryLetter(b)];
  return la === lb || SAME_SOUND.some((s) => s.includes(la) && s.includes(lb))
    || (ALSO_CALLED[a] ?? '').includes(lb) || (ALSO_CALLED[b] ?? '').includes(la);
}

// A board of a level: its pictures (all different, no two look-alikes) and the
// cards, two of each picture, dealt in a shuffled order. card: { slot, pic }; on a
// letters board one card of each two is the picture's letter: { slot, pic, letter }.
// `pairs` (Slice 5S): the level's own, or a phone's (src/phone-layout.js MEMORY_PHONE).
export function memoryBoard(level, rand = Math.random, pool = MEMORY_PICTURES, pairs = MEMORY.layouts[level].pairs) {
  const { letters = false } = MEMORY.layouts[level];
  const pics = [];
  for (const id of shuffle(pool, rand)) {
    if (pics.some((p) => shadowsClash(p, id) || (letters && lettersClash(p, id)))) continue;
    pics.push(id);
    if (pics.length === pairs) break;
  }
  if (pics.length < pairs) throw new Error('not enough pictures');
  const seconds = pics.map((pic) => (letters ? { pic, letter: memoryLetter(pic) } : { pic }));
  const cards = shuffle([...pics.map((pic) => ({ pic })), ...seconds], rand).map((c, slot) => ({ slot, ...c }));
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

// ---- on the board (units): src/memory-cards.js (memoryCardSize, memoryCards, hitMemory) ----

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

// A card's name in the log: its picture, or its letter.
export const memoryCardName = (card) => card.letter ?? card.pic;

// The demo: two cards still face down that are the same (slots), or null.
export function memoryDemoPair(deal, state) {
  if (state.up.length >= 2) return null;
  const down = deal.cards.filter((c) => !state.up.includes(c.slot) && !state.matched.includes(c.slot));
  for (const a of down) {
    const b = down.find((c) => c !== a && c.pic === a.pic);
    if (b) return [a.slot, b.slot];
  }
  return null;
}

// What the "?" shows: { kind, slots }, or null when there is nothing to show now.
//   'pair'   two cards that go together turn over, then turn back (levels 1 to 3; on levels 4 and 5
//            only while she has found none, so it shows how to play and no more than one pair)
//   'peek'   level 4, once she has found a pair: every card still face down peeks
//   'found'  level 5, once she has found a pair: Jugnu points at it again, its letter and then its
//            picture (the idea, never an answer)
export function memoryHint(board, state) {
  const down = showMeMemory(board, state);
  if (!down) return null;
  if (board.level >= 4 && state.matched.length) {
    if (!MEMORY.layouts[board.level].letters) return { kind: 'peek', slots: down };
    const two = state.matched.slice(-2);
    return { kind: 'found', slots: board.cards[two[0]].letter ? two : two.reverse() };
  }
  const pair = memoryDemoPair(board, state);
  return pair && { kind: 'pair', slots: pair };
}
