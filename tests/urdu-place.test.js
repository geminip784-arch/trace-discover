// Run: node --test tests/urdu-place.test.js
// Slice 5T (revised after review): where an Urdu letter stands, and how big.
// - The tall letters (ا آ ل ط ظ) reach the alif line, about twice a bowl
//   letter: ا's row is 595 px on the 1280 x 800 tablet (270 before), ط's stem
//   the same, ل's as tall as its bowl allows. ا and آ fill their row.
// - Every other letter keeps the 5T size (a row of 270 px, 209 px at 1280 x 626).
// - Every letter's highest point sits just under the home button, its lines
//   and tails below; none starts from the middle of the screen.
// - No Urdu letter is drawn bigger than the Urdu frame's unit (urduFrame), so
//   her pen, ink, start dots, Jugnu and the tolerances (in line units) are
//   never bigger than today's. Smaller only where the room needs it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  writingLayout, urduFrame, urduExtent, urduPlacement, URDU_PLACE, URDU_ALIF_TOP, BUTTONS_RIGHT, letterToPx, linesFor, roundLightsBox,
} from '../src/render.js';
import { practiceLayout } from '../src/practice.js';
import { URDU } from '../src/session.js';

const load = (id) => JSON.parse(readFileSync(new URL(`../data/chars/${id}.json`, import.meta.url), 'utf8'));
const C = Object.fromEntries(URDU.map(({ id }) => [id, load(id)]));
const SCREENS = [[1280, 800], [1280, 626]];
const near = (a, b, eps = 0.5) => Math.abs(a - b) <= eps;

test('every Urdu letter, rounds 1 and 2: today\'s size, its highest point just under the home button, all of it on the screen', () => {
  for (const [w, h] of SCREENS) {
    const frame = urduFrame(w, h).unit;
    for (const [id, c] of Object.entries(C)) {
      const { layout, offset } = writingLayout(w, h, c);
      assert.ok(near(layout.unit, frame, 1e-9), `${id} ${w}x${h}: the 5T size (${layout.unit} against ${frame})`);
      const [y0, y1] = urduExtent(c);
      const high = layout.top + y0 * layout.unit;
      const low = layout.top + y1 * layout.unit;
      // Just under home; only a letter that would not fit starts higher, never above the round lights.
      if (id === 'ur-ghain') assert.ok(high >= URDU_PLACE.topMin - 1e-9 && high < URDU_PLACE.top, `${id}: a little higher (${high})`);
      else assert.ok(near(high, URDU_PLACE.top), `${id} ${w}x${h}: starts at ${high}`);
      assert.ok(low <= h - URDU_PLACE.bottom + 1e-9, `${id} ${w}x${h}: off the bottom (${low})`);
      // Right of the buttons and inside the screen.
      const px = letterToPx(layout, offset);
      const xs = Object.values(c.strokes).flatMap((s) => s.points.map((p) => px(p)[0]));
      assert.ok(Math.min(...xs) >= BUTTONS_RIGHT && Math.max(...xs) <= w, `${id}: across the screen`);
      // The same placement every time it is asked for (rounds 1 and 2 are identical).
      assert.deepEqual(writingLayout(w, h, c).layout, layout);
    }
  }
});

test('the tall letters: ا and آ fill a row about twice a bowl letter\'s; ط ظ reach the same height; ل as high as its bowl allows', () => {
  const rowPx = (id, w, h) => { const { layout } = writingLayout(w, h, C[id]); return (1 - linesFor(C[id])[0].y) * layout.unit; };
  const stemPx = (id, w, h) => { const { layout } = writingLayout(w, h, C[id]); return (1 - urduExtent(C[id])[0]) * layout.unit; };
  assert.ok(near(rowPx('ur-alif', 1280, 800), 595, 1), `ا ${rowPx('ur-alif', 1280, 800)}`);
  assert.ok(rowPx('ur-alif', 1280, 800) <= 600);
  assert.ok(near(rowPx('ur-alif', 1280, 626), 460, 1));
  assert.equal(rowPx('ur-alif-madd', 1280, 800), rowPx('ur-alif', 1280, 800));
  assert.ok(rowPx('ur-alif', 1280, 800) >= 2 * rowPx('ur-be', 1280, 800), 'about twice ب');
  assert.ok(near(rowPx('ur-be', 1280, 800), 270, 1) && near(rowPx('ur-be', 1280, 626), 209, 1), 'bowl letters keep the 5T row');
  for (const id of ['ur-toe', 'ur-zoe']) assert.ok(near(stemPx(id, 1280, 800), 595, 1), id);
  assert.ok(stemPx('ur-lam', 1280, 800) > 400 && stemPx('ur-lam', 1280, 626) > 300, 'ل tall, its bowl still on the screen');
  assert.equal(URDU_ALIF_TOP, -0.1);
});

test('review copies beside the model card: the same rules, smaller only for a letter too wide for the card', () => {
  for (const [w, h] of SCREENS) {
    const frame = urduFrame(w, h).unit;
    for (const [id, c] of Object.entries(C)) {
      const { layout, card } = writingLayout(w, h, c, true);
      assert.ok(layout.unit <= frame + 1e-9, id);
      const [y0, y1] = urduExtent(c);
      assert.ok(layout.top + y0 * layout.unit >= URDU_PLACE.topMin - 1e-9 && layout.top + y1 * layout.unit <= h - URDU_PLACE.bottom + 1e-9, `${id} ${w}x${h}`);
      assert.ok(card.y >= URDU_PLACE.topMin - 1e-9 && card.y + card.h <= h - URDU_PLACE.bottom + 1e-9, `${id} ${w}x${h}: the card on the screen`);
    }
  }
});

test('Urdu practice pages: each box holds its letter\'s own height, never bigger than today\'s size, the top row below the lights', () => {
  for (const [w, h] of SCREENS) {
    const frame = urduFrame(w, h).unit;
    const lights = roundLightsBox(w);
    for (const [id, c] of Object.entries(C)) {
      const L = practiceLayout(w, h, c, undefined, { rtl: true });
      assert.ok(L.unit <= frame + 1e-9, id);
      assert.deepEqual(L.span, urduExtent(c));
      for (const [k, sp] of L.spaces.entries()) {
        const rowTop = L.top + sp.row * L.rowStep * L.unit;
        assert.ok(rowTop + L.span[0] * L.unit >= 0 && rowTop + L.span[1] * L.unit <= h + 1e-6, `${id} box ${k + 1}`);
      }
      if (L.rows === 2) assert.ok(L.top + L.span[0] * L.unit >= lights.y1, id);
    }
  }
});

test('urduPlacement: a letter that does not fit starts higher, then (only then) is made smaller', () => {
  assert.deepEqual(urduPlacement(800, [0.5, 1], 400), { unit: 400, top: URDU_PLACE.top - 200 });
  const higher = urduPlacement(800, [0, 1.3], 541);
  assert.equal(higher.unit, 541);
  assert.ok(higher.top < URDU_PLACE.top && higher.top >= URDU_PLACE.topMin);
  const smaller = urduPlacement(626, [0, 1.6], 418);
  assert.ok(smaller.unit < 418 && near(smaller.top, URDU_PLACE.topMin));
});
