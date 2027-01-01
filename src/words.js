// words.js — pure functions only. No DOM, no storage, no audio.
// Short words to trace, from the flip books' page (the Learn room's toy blocks). She picks a picture and
// traces its word letter by letter in her name's two rounds (src/name-game.js), then the picture comes up.
// A word is never due for review, and its star is saved with the games' stars.

import { FLIP_ART } from '../data/flip-words.js';

export const WORDS_BOOK = 'words';

// Six a page, the words she meets most first. Each is a thing she can name from its picture in
// data/flip-words.js. A new page is one line here.
export const WORD_PAGES = [
  ['cat', 'dog', 'sun', 'hat', 'bus', 'cup'],
  ['bed', 'pig', 'hen', 'box', 'van', 'bag'],
  ['fox', 'bug', 'net', 'jam', 'jet', 'pot'],
  ['map', 'pen', 'fan', 'pin', 'nut', 'rug'],
  ['bat', 'log', 'hut', 'zip', 'top', 'web'],
  ['jug', 'wig', 'cap', 'tap', 'bin', 'mat'],
  ['rat', 'cub', 'pan', 'mop', 'bun', 'lid'],
  ['ram', 'can', 'dot', 'tub', 'bib', 'fig'],
];
const WORDS = WORD_PAGES.flat();

export const wordId = (word) => `word-${word}`;
const BY_ID = new Map(WORDS.map((w) => [wordId(w), w]));
export const isWord = (id) => BY_ID.has(id);
export const wordOf = (id) => BY_ID.get(id) ?? null; // 'cat'
export const lettersOf = (id) => [...(wordOf(id) ?? '')]; // the characters to trace: small letters
export const wordArt = (word) => `assets/art/${FLIP_ART[word]}.webp`;
export const wordPart = (id) => WORD_PAGES.findIndex((page) => page.includes(wordOf(id)));

// The word that suits her now (it glows): one with no star yet, with the most letters she already has a star
// for, the first in the list when several have as many. null once every word has its star.
// stars: her letters' stars; done: her games' stars.
export function wordSuggested(stars = [], done = []) {
  const known = (w) => new Set([...w].filter((l) => stars.includes(l))).size / new Set(w).size;
  const left = WORDS.filter((w) => !done.includes(wordId(w)));
  return left.reduce((best, w) => (best === null || known(w) > known(best) ? w : best), null);
}
// The page to show: the state's own, or the one with the word that suits her.
export function wordsPart(state, stars, done) {
  if (WORD_PAGES[state.part]) return state.part;
  const next = wordSuggested(stars, done);
  return next ? wordPart(wordId(next)) : 0;
}

// The screens: the next state, or null when the event is not one of its own.
export function wordsNavigate(state, event) {
  if (state.screen === 'flip') return event.type === 'openWords' ? { screen: WORDS_BOOK } : null;
  if (state.screen === WORDS_BOOK) {
    if (event.type === 'openWord' && isWord(event.id)) return { screen: 'write', char: event.id, book: WORDS_BOOK };
    if (event.type === 'wordsPage' && WORD_PAGES[event.part]) return { screen: WORDS_BOOK, part: event.part };
    return event.type === 'back' ? { screen: 'flip' } : null;
  }
  // Back to the word's own page, its star on it.
  if (state.book === WORDS_BOOK && event.type === 'letterDone') return { screen: WORDS_BOOK, part: wordPart(state.char) };
  return null;
}
