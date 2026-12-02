// Slice 5T: one letter-and-word activity, not two. The picture word beside the
// letter on the tracing page (Slice 10E part 2) is gone; the find scene after
// the letter (src/scene.js) shows the big letter with the pictures she finds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('no picture beside the letter: no picture word in the tracing game, the page or the layout code', () => {
  const game = read('src/game.js');
  assert.doesNotMatch(game, /wordPicture|showPicture|placePicture|URDU_OBJECTS/);
  assert.doesNotMatch(read('index.html'), /wordpic/);
  assert.doesNotMatch(read('src/render.js'), /export function wordPictureSpot|export const WORD_PICTURE/);
});

test('?review=1 is test-only, like ?today=: honoured only with ?debug=1, and then everything saves to the test keys', () => {
  const screens = read('src/screens.js');
  assert.match(screens, /const debugReview = debugOn && params\.get\('review'\) === '1';/);
  assert.match(screens, /if \(debugToday \|\| debugReview\) useStore\(testStore\(globalThis\.localStorage\)\);/);
  assert.match(screens, /review: debugReview,/);
  // No other reading of the review parameter anywhere in the app.
  for (const f of readdirSync(new URL('../src/', import.meta.url))) {
    const text = read(`src/${f}`);
    const uses = text.match(/params\.get\('review'\)/g) ?? [];
    assert.equal(uses.length, f === 'screens.js' ? 1 : 0, f);
  }
});
