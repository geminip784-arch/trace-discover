// Run: node --test tests/name-spacing.test.js
// Her name's letter spacing (Slice 5O part 3, kept when the boxes went): no
// letter's box narrower than LETTER_SPACING.least, the letter centred in it,
// so narrow letters (i, l, I, 1, j, t) never crowd their neighbours. Nothing
// is drawn round a letter and nothing is judged by it any more (the boxes, the
// "slots", went with the name's copy round). Every name here is made up.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { nameOf, placeLetters, spaceLetters, nameWidth, LETTER_SPACING } from '../src/name.js';
import { charFile } from '../src/session.js';

const cache = new Map();
const load = (id) => {
  if (!cache.has(id)) cache.set(id, JSON.parse(readFileSync(new URL(`../data/chars/${charFile(id)}.json`, import.meta.url), 'utf8')));
  return cache.get(id);
};
const ALL = [...'abcdefghijklmnopqrstuvwxyz', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '1'];
const box = (c) => ({ x0: c.x, x1: c.x + c.width });

test('the least width is about half a small letter such as a, with a little room each side (as before)', () => {
  assert.ok(Math.abs(LETTER_SPACING.least - (load('a').width / 2 + 2 * 0.03)) < 0.01);
});

test('every letter\'s box meets the least width: every letter (and 1), alone and in names', () => {
  for (const id of ALL) {
    const [c] = spaceLetters([load(id)]);
    assert.ok(c.width >= LETTER_SPACING.least - 1e-9, `${id}: ${c.width.toFixed(3)}`);
  }
  for (const raw of ['Lily', 'Mia', 'Isabella', 'Jill', 'Tilt', 'Ali', 'Sara', 'Muhammad']) {
    for (const c of spaceLetters(nameOf(raw).letters.map(load))) {
      assert.ok(c.width >= LETTER_SPACING.least - 1e-9, `${raw} ${c.id}: ${c.width.toFixed(3)}`);
    }
  }
});

test('the narrow letters (i, l, I, 1, j, t) get at least the least width, the letter centred in its box', () => {
  for (const id of ['i', 'l', 'I', '1', 'j', 't']) {
    const [c] = spaceLetters([load(id)]);
    const b = box(c);
    assert.ok(b.x1 - b.x0 >= LETTER_SPACING.least - 1e-9, id);
    const xs = c.strokes.flatMap((st) => st.points.map((p) => p[0]));
    const ink = (Math.min(...xs) + Math.max(...xs)) / 2;
    const own = load(id);
    const ownXs = own.strokes.flatMap((st) => st.points.map((p) => p[0]));
    const ownMid = (Math.min(...ownXs) + Math.max(...ownXs)) / 2;
    // The letter keeps its place within its own box, moved to the middle of the wider one.
    assert.ok(Math.abs((ink - (b.x0 + b.x1) / 2) - (ownMid - own.width / 2)) < 1e-9, `${id} centred`);
  }
});

test('the letters after a narrow letter move along to make room; wide letters keep their own width', () => {
  const chars = nameOf('Lily').letters.map(load);
  const plain = placeLetters(chars).map(box);
  const wide = spaceLetters(chars).map(box);
  assert.ok(wide[1].x1 - wide[1].x0 > plain[1].x1 - plain[1].x0, 'the i is wider');
  assert.ok(wide[2].x0 > plain[2].x0 && wide[3].x0 > plain[3].x0, 'the l and the y move right');
  assert.ok(Math.abs((wide[0].x1 - wide[0].x0) - (plain[0].x1 - plain[0].x0)) < 1e-9, 'the L keeps its width');
  for (let k = 1; k < wide.length; k++) assert.ok(wide[k].x0 >= wide[k - 1].x1 - 1e-9, 'never overlapping');
  assert.ok(nameWidth(spaceLetters(chars)) > nameWidth(chars));
  // A name with no narrow letter is placed exactly as before.
  const sara = nameOf('Sara').letters.map(load);
  assert.deepEqual(spaceLetters(sara).map((c) => c.x), placeLetters(sara).map((c) => c.x));
});

test('no box code is left: nothing in src/ draws, judges or lays out letter boxes or practice spaces', () => {
  for (const f of readdirSync(new URL('../src/', import.meta.url)).filter((x) => x.endsWith('.js'))) {
    const s = readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(s, /nameSlots|NAME_SLOTS|slotLook|drawNameSlots|slotGlow|drawPracticeSpaces|SPACES_LOOK|practiceLayout|judgeOnRows|unwrapStrokes|scoreName|scoreNameScreen|judgeSpace|toSpace\(/, f);
  }
  for (const gone of ['practice-game.js', 'name-practice-game.js', 'name-copy.js']) {
    assert.throws(() => readFileSync(new URL(`../src/${gone}`, import.meta.url)), gone);
  }
});
