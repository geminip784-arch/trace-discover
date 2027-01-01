// Run: node --test tests/words.test.js
// The words to trace: every word can be traced and has a picture that ships, the page that opens suits her,
// and every screen leads on and back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { WORD_PAGES, wordId, isWord, wordOf, lettersOf, wordArt, wordPart, wordSuggested, wordsPart } from '../src/words.js';
import { navigate, startScreen, bookOf, charFile, canLoad, tuneFor, REVIEW_ORDER } from '../src/session.js';
import { cornerButtons } from '../src/screen-parts.js';
import { nameLogEntry, spaceLetters, nameFits, nameWidth } from '../src/name.js';

const words = WORD_PAGES.flat();
const manifest = JSON.parse(readFileSync(new URL('../data/chars/index.json', import.meta.url)));
const ids = Array.isArray(manifest) ? manifest : manifest.chars;

test('every word is there once, six a page, three small letters, with a picture', () => {
  assert.equal(new Set(words).size, words.length);
  for (const page of WORD_PAGES) assert.equal(page.length, 6);
  for (const w of words) {
    assert.match(w, /^[a-z]{3}$/);
    assert.ok(existsSync(new URL(`../${wordArt(w)}`, import.meta.url)), w);
    assert.ok(lettersOf(wordId(w)).every((l) => canLoad(l, ids)), w);
    assert.equal(wordOf(wordId(w)), w);
  }
  assert.equal(isWord('cat'), false);
  assert.equal(isWord('word-xyz'), false);
});

test('every word fits on the lines at full size', () => {
  for (const w of words) {
    const chars = [...w].map((l) => JSON.parse(readFileSync(new URL(`../data/chars/${charFile(l)}.json`, import.meta.url))));
    assert.ok(nameFits(nameWidth(spaceLetters(chars))), w);
  }
});

test('the word that glows: the most letters she has a star for, never one she has done', () => {
  assert.equal(wordSuggested(), 'cat');
  assert.equal(wordSuggested(['f', 'o', 'x']), 'fox');
  assert.equal(wordSuggested(['C', 'A', 'T', 'P', 'I', 'G']), 'cat'); // big letters are not these letters
  assert.equal(wordSuggested(['f', 'o', 'x'], ['word-fox']), 'box');  // two of its three
  assert.equal(wordSuggested([], words.map(wordId)), null);
  assert.equal(wordsPart({ screen: 'words' }, ['f', 'o', 'x'], []), 2);
  assert.equal(wordsPart({ screen: 'words', part: 4 }, ['f', 'o', 'x'], []), 4);
  assert.equal(wordsPart({ screen: 'words', part: 99 }, [], words.map(wordId)), 0);
});

test('from the flip books to a word, its page again, and back', () => {
  let s = navigate({ screen: 'flip' }, { type: 'openWords' });
  assert.deepEqual(s, { screen: 'words' });
  assert.deepEqual(navigate(s, { type: 'wordsPage', part: 3 }), { screen: 'words', part: 3 });
  assert.equal(navigate(s, { type: 'wordsPage', part: 99 }), s);
  assert.equal(navigate(s, { type: 'openWord', id: 'word-xyz' }), s);
  const w = navigate(s, { type: 'openWord', id: 'word-fox' });
  assert.deepEqual(w, { screen: 'write', char: 'word-fox', book: 'words' });
  assert.deepEqual(navigate(w, { type: 'letterDone' }), { screen: 'words', part: wordPart('word-fox') });
  assert.deepEqual(navigate(w, { type: 'home' }), { screen: 'shelf' });
  assert.deepEqual(navigate(s, { type: 'back' }), { screen: 'flip' });
  assert.deepEqual(startScreen({ today: '2027-01-01', char: 'word-cat' }), { screen: 'write', char: 'word-cat', book: 'words' });
  assert.equal(cornerButtons(s).back, true);
  assert.equal(tuneFor('words'), 'board');
});

test('a word is never up for review, and its log entry says which word', () => {
  assert.equal(bookOf('word-cat'), 'words');
  assert.ok(!REVIEW_ORDER.some(isWord));
  const letters = [{ letter: 'c', ok: true }];
  const e = nameLogEntry({ id: 'word-cat', round: 1, stage: 1, letters });
  assert.deepEqual([e.type, e.char], ['word', 'word-cat']);
  const n = nameLogEntry({ round: 1, stage: 1, letters });
  assert.equal(n.type, 'name');
  assert.ok(!('char' in n));
});
