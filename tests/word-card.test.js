// Run: node --test tests/word-card.test.js
// The family test (December 2026): the word of a picture, with HER letter colored
// wherever it is in the word (گاڑی for ڑ, fox for X), on the tapped picture and on
// the card at the end; and a tap never wipes the word (src/scene.js fitWord).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { letterIn, joinedParts, clipOf, cardSize, CARD_FIT } from '../src/word-card.js';
import { objectsFor } from '../src/finds.js';
import { glyphOf, URDU } from '../src/session.js';
import { clipById } from '../data/voice-script.js';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', ...URDU.map((t) => t.id)];

test('her letter is found in every one of its words, and the three parts make the word again', () => {
  for (const id of LETTERS) {
    for (const o of objectsFor(id)) {
      const p = letterIn(o.word, id);
      assert.equal(p.before + p.hit + p.after, o.word, `${id} ${o.word}`);
      assert.equal(p.hit.toLowerCase(), glyphOf(id).toLowerCase(), `${id} in ${o.word}`);
    }
  }
  assert.deepEqual(letterIn('گاڑی', 'ur-rre'), { before: 'گا', hit: 'ڑ', after: 'ی' });
  assert.deepEqual(letterIn('گھوڑا', 'ur-do-chashmi-he'), { before: 'گ', hit: 'ھ', after: 'وڑا' });
  assert.deepEqual(letterIn('چائے', 'ur-bari-ye'), { before: 'چائ', hit: 'ے', after: '' });
  assert.deepEqual(letterIn('وین', 'ur-wao'), { before: '', hit: 'و', after: 'ین' });
  assert.deepEqual(letterIn('fox', 'X'), { before: 'fo', hit: 'x', after: '' });
  assert.deepEqual(letterIn('egg', 'B'), { before: 'egg', hit: '', after: '' }, 'not there: nothing colored');
});

test('colored apart, joined Urdu letters stay joined; letters that never join, and English, are left alone', () => {
  const J = '\u200D';
  assert.deepEqual(joinedParts(letterIn('گھوڑا', 'ur-do-chashmi-he')), { before: `گ${J}`, hit: `${J}ھ${J}`, after: `${J}وڑا` });
  assert.deepEqual(joinedParts(letterIn('گاڑی', 'ur-rre')), { before: 'گا', hit: 'ڑ', after: 'ی' });
  assert.deepEqual(joinedParts(letterIn('بکری', 'ur-be')), { before: '', hit: `ب${J}`, after: `${J}کری` });
  assert.deepEqual(joinedParts(letterIn('ball', 'B')), { before: '', hit: 'b', after: 'all' });
});

test('every word on the card names its recording, for when the voices are made', () => {
  for (const id of LETTERS) for (const o of objectsFor(id)) assert.equal(clipById(clipOf(o))?.words, o.word, `${id} ${o.word}`);
});

test('scene.js: a tap sets the word and fits it from its own copy, never from the label\'s text; the letter searched is her own', () => {
  const src = read('src/scene.js');
  assert.doesNotMatch(src, /dataset\.word|charAt\(0\)/);
  assert.match(src, /setWord\(it, char, color\);\s*it\.label\.classList\.add\('show'\);\s*it\.el\.classList\.add\('found'/);
  assert.match(src, /const paint = \(text\) => wordInto\(label, text, shows\.letter, shows\.color\);/);
});

test('the card fits between the button columns on every screen', () => {
  for (const [w, h] of [[1280, 800], [1280, 626], [1024, 768], [932, 430], [852, 277], [592, 280]]) {
    for (const ratio of [1, 1.8, 2.4]) {
      const c = cardSize(w, h, ratio);
      assert.ok(c * ratio <= w - 2 * CARD_FIT.side && c <= h * CARD_FIT.high && c >= 100, `${w}x${h} ${ratio}: ${c}`);
    }
  }
});
