// flip.js — pure functions only. No DOM, no storage, no audio.
// The flip books (words: data/flip-words.js; on screen: src/flip-game.js). A book has an ending that
// never changes and a first page that flips. Two steps, both always open:
//   flip-1, first sound: she sees a picture, flips to the letter it starts with, then taps the tick.
//   flip-2, read it: the book shows a word, and she picks its picture from three with the same ending.
// Flipping alone wins nothing: the book opens on an empty page, no page says it is the right one, and
// the tick waits until she has flipped. A wrong word is a real word too: its picture comes up beside
// the asked one and the part they share glows, which shows the pattern and never the answer.

import { FLIP_BOOKS, FLIP_ALIKE, FLIP_EARLY } from '../data/flip-words.js';

export const FLIP_LEVELS = ['flip-1', 'flip-2'];
export const FLIP = {
  rounds: 5,
  choices: 3,
  easyChoices: 2, // the first rounds of a child who is new, and any round after `fewerAfter` misses
  easyRounds: 2,
  fewerAfter: 3,
  good: 4,        // right on the first try, on `goodDays` different days: step 2 is suggested
  goodDays: 2,    // (all five in one play suggest it at once)
};
export const isFlip = (game) => FLIP_LEVELS.includes(game);
export const flipLevel = (game) => FLIP_LEVELS.indexOf(game) + 1;

// Every word: { word, letter, end, art }.
export const FLIP_WORDS = FLIP_BOOKS.flatMap(({ end, pages }) => Object.entries(pages).map(([letter, art]) => ({ word: letter + end, letter, end, art })));
export const flipWord = (word) => FLIP_WORDS.find((w) => w.word === word) ?? null;

// The recordings a word needs (data/voice-script.js), in the order they are said: its first letter's
// sound, its ending, the whole word. Nothing plays yet: a grown-up says them.
export const flipClips = ({ word, letter, end }) => [`sound-${letter}`, `flip-end-${end}`, `flip-word-${word}`];

const alike = (a, b) => FLIP_ALIKE.some((pair) => pair.includes(a) && pair.includes(b));
export function shuffled(list, rand) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// One round for a word: { word, letter, end, art, pages }. pages: `n` words of its book, itself among
// them, in a random order, no two of them starting with letters that are alike.
export function flipRound(target, n, rand = Math.random) {
  const pages = [target];
  for (const w of shuffled(FLIP_WORDS.filter((o) => o.end === target.end && o.word !== target.word), rand)) {
    if (pages.length < n && !pages.some((p) => alike(p.letter, w.letter))) pages.push(w);
  }
  return { ...target, pages: shuffled(pages, rand) };
}

// A play: five different words, none twice in a row from one book, and none from the play before
// (last: its words). isNew: her first rounds have two pages, and letters she meets early.
export function flipPlay(level, { last = [], isNew = false } = {}, rand = Math.random) {
  const rounds = [];
  for (let k = 0; k < FLIP.rounds; k++) {
    const easy = isNew && k < FLIP.easyRounds;
    const fresh = FLIP_WORDS.filter((w) => !last.includes(w.word) && !rounds.some((r) => r.word === w.word) && (!easy || FLIP_EARLY.includes(w.letter)));
    const other = fresh.filter((w) => w.end !== rounds.at(-1)?.end);
    const [target] = shuffled(other.length ? other : fresh, rand);
    rounds.push(flipRound(target, easy && level === 1 ? FLIP.easyChoices : FLIP.choices, rand));
  }
  return rounds;
}

// ---- one round, tap by tap. at: the word her book shows (null: the empty first page); made: the
// wrong word she checked or picked last; off: the pictures she has tried (step 2). ----
export const startFlip = (round) => ({ pages: round.pages.map((p) => p.word), at: null, made: null, misses: 0, off: [], won: false });

export function flipPage(state) {
  if (state.won) return state;
  const i = state.pages.indexOf(state.at);
  return { ...state, at: state.pages[(i + 1) % state.pages.length], made: null };
}
// The tick: she has flipped to a word she has not checked yet.
export const canCheck = (state) => !state.won && state.at !== null && state.made === null;
export function checkFlip(state, round) {
  if (!canCheck(state)) return state;
  if (state.at === round.word) return { ...state, won: true };
  const misses = state.misses + 1;
  // After three misses, two pages are left: the right one and the one she is on. She still flips and decides.
  const pages = misses >= FLIP.fewerAfter ? state.pages.filter((w) => w === round.word || w === state.at) : state.pages;
  return { ...state, misses, pages, made: state.at };
}
export function pickPicture(state, round, word) {
  if (state.won || state.off.includes(word) || !state.pages.includes(word)) return state;
  if (word === round.word) return { ...state, won: true, made: null };
  return { ...state, misses: state.misses + 1, made: word, off: [...state.off, word] };
}

// ---- which step to suggest. saved: { days: the days she did well, ready }. ----
export const flipSaved = (v) => ({
  days: Array.isArray(v?.days) ? v.days.filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).slice(-FLIP.goodDays) : [],
  ready: v?.ready === true,
});
// After a finished play of step 1. first: how many of its rounds were right on the first try.
export function flipAfterPlay(saved, { level, first, day }) {
  if (level !== 1 || first < FLIP.good || saved.ready) return saved;
  const days = saved.days.includes(day) ? saved.days : [...saved.days, day];
  return { days, ready: first === FLIP.rounds || days.length >= FLIP.goodDays };
}
export const flipIsNew = (saved) => !saved.ready && saved.days.length === 0;
export const flipSuggested = (saved) => (saved.ready ? 'flip-2' : 'flip-1');
