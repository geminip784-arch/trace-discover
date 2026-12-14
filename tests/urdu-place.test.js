// Run: node --test tests/urdu-place.test.js
// Slice 5T: Urdu on ruled paper, after a Pakistani calligraphy school's sheet.
// - One scale and one baseline for every Urdu letter, on every screen: the blue
//   line is the top of the tall letters (ا آ ل ط ظ ک گ, the alif's height), the
//   green line the baseline. No per-letter fitting.
// - The scale is the largest at which the whole alphabet fits, from a margin
//   under the home button to the deepest tail above the bottom edge: ا 454 px
//   and ب's body 204 px on the 1280 x 800 tablet.
// - What she touches (ink, track, start dots, Jugnu, tolerances) stays at
//   today's size on the tracing rounds: the pen (computeLayout's unit, as the
//   tablet drew Urdu before), with the tolerances by withPen.
// - A review copy or a practice box is smaller only where its room needs it, on the same proportions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  writingLayout, urduFrame, urduLayout, URDU_EXTENT, URDU_PLACE, URDU_LINES, BUTTONS_RIGHT, letterToPx, linesFor, roundLightsBox, computeLayout, penOf,
} from '../src/render.js';
import { nameCopyLayout, placeLetters, wrapName, fitFor, NAME_CARD } from '../src/name.js';
import { withPen, DEFAULTS } from '../src/geometry.js';
import { planCount, planStrokes } from '../src/variants.js';
import { URDU } from '../src/session.js';

const load = (id) => JSON.parse(readFileSync(new URL(`../data/chars/${id}.json`, import.meta.url), 'utf8'));
const C = Object.fromEntries(URDU.map(({ id }) => [id, load(id)]));
const SCREENS = [[1280, 800], [1280, 626]];
const near = (a, b, eps = 0.5) => Math.abs(a - b) <= eps;
const ys = (c) => Array.from({ length: planCount(c) }, (_, p) => planStrokes(c, p)).flat().flatMap((s) => s.points.map((q) => q[1]));

test('URDU_EXTENT is the whole alphabet\'s height: from the blue line (0) to the deepest tail', () => {
  const all = Object.values(C).flatMap(ys);
  assert.ok(near(Math.min(...all), URDU_EXTENT.top, 0.005), `top ${Math.min(...all)}`);
  assert.ok(near(Math.max(...all), URDU_EXTENT.bottom, 0.005), `bottom ${Math.max(...all)}`);
  assert.deepEqual(URDU_LINES.map((l) => l.y), [0, 1]);
});

test('every Urdu letter, rounds 1 and 2: one scale, one baseline, all of it on the screen, clear of the buttons', () => {
  for (const [w, h] of SCREENS) {
    const f = urduFrame(w, h);
    const baseline = f.top + f.unit;
    for (const [id, c] of Object.entries(C)) {
      const { layout, offset } = writingLayout(w, h, c);
      assert.ok(near(layout.unit, f.unit, 1e-9), `${id} ${w}x${h}: the one scale (${layout.unit} against ${f.unit})`);
      assert.ok(near(layout.top + layout.unit, baseline, 1e-6), `${id}: the one baseline`);
      assert.deepEqual(linesFor(c), URDU_LINES);
      const px = letterToPx(layout, offset);
      const pts = Array.from({ length: planCount(c) }, (_, p) => planStrokes(c, p)).flat().flatMap((s) => s.points.map(px));
      assert.ok(Math.min(...pts.map((q) => q[1])) >= URDU_PLACE.top - 1e-6, `${id}: under the home button`);
      assert.ok(Math.max(...pts.map((q) => q[1])) <= h - URDU_PLACE.bottom + 1e-6, `${id}: above the bottom edge`);
      assert.ok(Math.min(...pts.map((q) => q[0])) >= BUTTONS_RIGHT && Math.max(...pts.map((q) => q[0])) <= w, `${id}: across the screen`);
      assert.deepEqual(writingLayout(w, h, c).layout, layout, 'rounds 1 and 2 are identical');
    }
  }
});

test('the sizes on the tablet: ا 454 px, ب\'s body 204 px (about half) on 1280 x 800', () => {
  const unit = writingLayout(1280, 800, C['ur-alif']).layout.unit;
  assert.ok(near(unit, 454, 1), `ا ${unit}`);
  const beTop = Math.min(...C['ur-be'].strokes[0].points.map((q) => q[1]));
  assert.ok(near((1 - beTop) * unit, 204, 3), `ب ${(1 - beTop) * unit}`);
  assert.ok(near(writingLayout(1280, 626, C['ur-alif']).layout.unit, 332, 1));
  // The top of the tall letters a comfortable margin under the home button (16 + 96, its shadow and 16 more).
  assert.equal(URDU_PLACE.top, 135);
});

test('her pen stays at today\'s size on the tracing rounds; the tolerances follow it', () => {
  for (const [w, h] of SCREENS) {
    const { layout } = writingLayout(w, h, C['ur-be']);
    assert.equal(penOf(layout), computeLayout(w, h).unit);
    const cfg = withPen(DEFAULTS, layout.unit, penOf(layout));
    for (const k of [1, 2, 3]) {
      assert.ok(near(cfg.stages[k].tolerance * layout.unit, DEFAULTS.stages[k].tolerance * penOf(layout), 1e-6), `stage ${k} tolerance in px`);
    }
  }
  assert.deepEqual(DEFAULTS.stages[1], { startRadius: 0.18, tolerance: 0.20, dotRadius: 0.16 }, 'DEFAULTS unchanged');
  assert.equal(withPen(DEFAULTS, 400, 400), DEFAULTS);
});

test('review copies beside the model card: the same proportions and baseline, smaller only for a letter too wide for the card', () => {
  for (const [w, h] of SCREENS) {
    const f = urduFrame(w, h);
    for (const [id, c] of Object.entries(C)) {
      const { layout, card } = writingLayout(w, h, c, true);
      assert.ok(layout.unit <= f.unit + 1e-9, id);
      assert.ok(near(layout.top + layout.unit, f.top + f.unit, 1e-6), `${id}: the same baseline`);
      assert.ok(card.y >= 0 && card.y + card.h <= h, `${id} ${w}x${h}: the card on the screen`);
    }
  }
});

test('Urdu practice page 3: the whole letter on the screen, never bigger than the one scale, below the lights', () => {
  for (const [w, h] of SCREENS) {
    const f = urduFrame(w, h);
    const lights = roundLightsBox(w);
    for (const [id, c] of Object.entries(C)) {
      const flat = placeLetters([c]);
      const L = nameCopyLayout(w, h, wrapName(flat, 1).width, fitFor(h), NAME_CARD, 1);
      assert.ok(L.unit <= f.unit + 1e-9, id);
      const top = L.top + URDU_EXTENT.top * L.unit;
      assert.ok(top >= 0 && L.top + URDU_EXTENT.bottom * L.unit <= h + 1e-6, `${id} ${w}x${h}`);
      const xs = c.strokes.flatMap((st) => st.points).map(([x]) => L.originX + (L.offset + x) * L.unit);
      assert.ok(Math.max(...xs) <= lights.x0 || top >= lights.y1, `${id}: clear of the lights`);
    }
  }
});

test('urduLayout: a smaller letter stands on the same baseline', () => {
  const big = urduLayout(1280, 800);
  const small = urduLayout(1280, 800, 300);
  assert.equal(small.unit, 300);
  assert.ok(near(small.top + small.unit, big.top + big.unit, 1e-9));
});
