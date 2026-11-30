// Slice 10E part 2: an Urdu letter's picture word on the tracing page, beside
// the letter once she has finished it (src/render.js wordPictureSpot). It is
// placed from the letter's own ink box, never from the guide lines; on the side
// away from the first start dot (the right only for ج چ ح خ ط ظ م, and then
// raised high, out from under her right hand); in a review, under the model card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  writingLayout, inkBoxPx, cardInkBoxPx, pictureSide, wordPictureSpot, WORD_PICTURE, BUTTONS_RIGHT, roundLightsBox, letterToPx,
} from '../src/render.js';
import { URDU_OBJECTS } from '../data/finds.js';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const DIR = new URL('../data/chars/', import.meta.url);
const URDU_CHARS = readdirSync(DIR).filter((f) => f.startsWith('ur-')).map((f) => JSON.parse(readFileSync(new URL(f, DIR), 'utf8')));
const SCREENS = [[1280, 800], [1280, 626]];
const apart = (a, b) => a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0;
const boxOf = (s) => ({ x0: s.x, x1: s.x + s.w, y0: s.y, y1: s.y + s.h });

test('the right side only for the 7 letters that start in their left third: ج چ ح خ ط ظ م', () => {
  const right = URDU_CHARS.filter((c) => pictureSide(c) === 'right').map((c) => c.letter).sort();
  assert.deepEqual(right, ['ج', 'چ', 'ح', 'خ', 'ط', 'ظ', 'م'].sort());
  // ا is one upright line: its start is its middle, so the left.
  assert.equal(pictureSide(URDU_CHARS.find((c) => c.id === 'ur-alif')), 'left');
});

test('every Urdu letter with a word: its picture fits on both tablet screens, clear of its ink, the buttons and the screen edges', () => {
  const withWord = new Set(URDU_OBJECTS.map((o) => o.letter));
  for (const [w, h] of SCREENS) {
    for (const c of URDU_CHARS.filter((x) => withWord.has(x.id))) {
      const { layout, offset } = writingLayout(w, h, c, false);
      const ink = inkBoxPx(c, layout, offset);
      const side = pictureSide(c);
      const s = wordPictureSpot({ box: ink, side, width: w, height: h });
      const label = `${c.id} ${w}x${h}`;
      assert.ok(s, label);
      const pic = boxOf(s);
      assert.ok(apart(pic, ink), `${label}: clear of the letter`);
      assert.ok(pic.x0 >= BUTTONS_RIGHT && pic.x1 <= w && pic.y0 >= 0 && pic.y1 <= h, `${label}: on screen, right of the buttons`);
      assert.ok(s.h >= 200 && s.h <= WORD_PICTURE.height, `${label}: big enough to name (${Math.round(s.h)} px)`);
      if (side === 'left') assert.ok(pic.x1 <= ink.x0, `${label}: left of the letter`);
      else {
        assert.ok(pic.x0 >= ink.x1, `${label}: right of the letter`);
        // Raised high: its top level with the top of the letter, under the round lights.
        assert.ok(apart(pic, roundLightsBox(w)), `${label}: clear of the round lights`);
        assert.ok(Math.abs(pic.y0 - Math.max(ink.y0, roundLightsBox(w).y1 + WORD_PICTURE.belowLights)) < 1, `${label}: raised to the letter's top`);
      }
    }
  }
});

test('a review: the picture stands under the model card\'s letter, clear of it, of her writing room and of the screen edges', () => {
  for (const [w, h] of SCREENS) {
    for (const c of URDU_CHARS) {
      const { layout, offset, card } = writingLayout(w, h, c, true);
      const cardInk = cardInkBoxPx(c, card);
      const s = wordPictureSpot({ box: cardInk, side: 'below', width: w, height: h });
      const label = `${c.id} ${w}x${h}`;
      assert.ok(s, label);
      const pic = boxOf(s);
      assert.ok(pic.y0 >= cardInk.y1 && pic.x1 <= w && pic.y1 <= h, `${label}: under the card's letter, on screen`);
      assert.ok(s.h >= WORD_PICTURE.minHeight, label);
      assert.ok(cardInk.x0 >= card.x && cardInk.x1 <= card.x + card.w, `${label}: the card's ink box is on the card`);
      // Clear of the main letter (where she copied it).
      assert.ok(apart(pic, inkBoxPx(c, layout, offset)), `${label}: clear of her writing`);
    }
  }
});

test('the place comes from the letter\'s ink box, not the guide lines: move the lines, keep the ink, the picture keeps its place', () => {
  const c = URDU_CHARS.find((x) => x.id === 'ur-be');
  const { layout, offset } = writingLayout(1280, 800, c, false);
  const ink = inkBoxPx(c, layout, offset);
  // The box holds every point of every stroke (body and dot).
  const toPx = letterToPx(layout, offset);
  for (const s of c.strokes) for (const p of s.points) {
    const [x, y] = toPx(p);
    assert.ok(x > ink.x0 && x < ink.x1 && y > ink.y0 && y < ink.y1);
  }
  const a = wordPictureSpot({ box: ink, side: 'left', width: 1280, height: 800 });
  const b = wordPictureSpot({ box: { ...ink }, side: 'left', width: 1280, height: 800 });
  assert.deepEqual(a, b);
  // No guide-line value goes in: the function takes only the box, the side and the screen.
  assert.doesNotMatch(read('src/render.js').match(/export function wordPictureSpot[\s\S]*?\n}\n/)[0], /layout\.top|LINES|TAIL_LINE/);
});

test('no picture rather than a picture on the letter: too little room gives null', () => {
  const box = { x0: 200, x1: 1180, y0: 100, y1: 500 };
  assert.equal(wordPictureSpot({ box, side: 'left', width: 1280, height: 800 }), null);
  assert.equal(wordPictureSpot({ box, side: 'right', width: 1280, height: 800 }), null);
});

test('the game shows it once she finishes the letter, keeps it, and in a review only after a copy that counts', () => {
  const game = read('src/game.js');
  assert.match(game, /const wordPicture = URDU_OBJECTS\.find\(\(o\) => o\.letter === char\.id\) \?\? null;/);
  // A round's last stroke: endRound shows it before anything else.
  assert.match(game, /rescue\.arm\('round-end', \(\) => nextRound\(r\)\);\n    showPicture\(\);/);
  // A review: only inside `if (result.ok)`.
  assert.match(game, /if \(result\.ok\) \{\n[^}]*rescue\.arm\('copy-passed'[^\n]*\n      showPicture\(\);/);
  // Back for round 2: already there.
  assert.match(game, /if \(!review && rp\.round > 0\) showPicture\(\);/);
  // It never takes taps and has no text.
  const page = read('index.html');
  assert.match(page, /<div id="wordpic" aria-hidden="true" hidden><\/div>/);
  assert.match(page, /#wordpic \{\n      position: absolute;\n      pointer-events: none;/);
  assert.doesNotMatch(game.match(/function showPicture[\s\S]*?\n  }\n/)[0], /textContent|\.word\b/);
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
