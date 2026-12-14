// Run: node --test tests/layout-5p.test.js
// Slice 5P, bug 6: her name's tracing rounds (and her name's practice pages)
//      space her letters (src/name.js spaceLetters): no letter's box narrower than
//      LETTER_SPACING.least, so letters never crowd or overlap.
// (Bug 7, the practice page's equal boxes, went with the boxes: the practice
// pages have no boxes. tests/practice-pages.test.js checks their layout.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, read, SCREENS } from './screens-sim.js';
import { LETTER_SPACING, spaceLetters, nameLayout, nameWidth } from '../src/name.js';

test("her name's tracing rounds and practice pages space her letters: no letter's box narrower than the minimum, no letters overlapping", () => {
  assert.doesNotMatch(read('src/name-game.js'), /placeLetters\(/, 'name-game.js: tracing still packs letters box to box');
  // Slice 5Q: spaced on one row (`flat`), then wrapped onto rows on a small screen.
  assert.match(read('src/name-game.js'), /const flat = spaceLetters\(loaded\);/);
  assert.match(read('src/name-game.js'), /wrapName\(flat, nameRows\(/);
  assert.match(read('src/practice-pages.js'), /const flat = isName \? spaceLetters\(loaded\) : placeLetters\(loaded\);/);
  assert.match(read('src/practice-pages.js'), /wrapName\(flat, isName \? nameRows\(/);
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  for (const first of 'MIJLT') {
    for (const a of letters) {
      for (const b of 'ilj') {
        const placed = spaceLetters([first, a, b, 'i'].map(load));
        for (const c of placed) assert.ok(c.width + 1e-9 >= LETTER_SPACING.least, `${first}${a}${b}i: ${c.id} is ${c.width}`);
        // Neighbours' inks never overlap.
        for (let k = 0; k + 1 < placed.length; k++) {
          const xs = (c) => [c.strokes, ...(c.plans ?? []).map((p) => p.strokes)].flat().flatMap((s) => s.points.map((p) => p[0]));
          assert.ok(Math.max(...xs(placed[k])) < Math.min(...xs(placed[k + 1])), `${first}${a}${b}i: ${placed[k].id} and ${placed[k + 1].id} overlap`);
        }
        // And the name still fits on both screens.
        for (const [w, h] of SCREENS) assert.ok(nameLayout(w, h, nameWidth(placed)).unit > 0);
      }
    }
  }
});
