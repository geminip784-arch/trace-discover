// Run: node --test tests/diffmask.test.js
// Slice H2: the difference mask that finds the objects painted into a room (tools/art/diffmask.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  toneFit, applyTone, boxBlur, shiftedDiff, softAlpha, keepLarge, dilate, erode, open, fillHoles,
  objectMask, bounds, agreement, isGreen, boxPx, label, closeShape,
} from '../tools/art/diffmask.js';

// A w x h RGB picture filled with `bg`, with rectangles [x, y, w, h, rgb] painted on.
function picture(w, h, bg, rects = []) {
  const p = new Uint8Array(w * h * 3);
  for (let i = 0; i < w * h; i++) p.set(bg, i * 3);
  for (const [rx, ry, rw, rh, c] of rects) for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) p.set(c, (y * w + x) * 3);
  return p;
}
const count = (m) => m.reduce((t, v) => t + (v ? 1 : 0), 0);

test('toneFit finds the brightness change, even with an object in the way', () => {
  const w = 40, h = 30;
  const empty = new Uint8Array(w * h * 3);
  for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) empty[i * 3 + c] = 60 + ((i * 7 + c * 13) % 120);
  const full = new Uint8Array(w * h * 3);
  for (let i = 0; i < w * h * 3; i++) full[i] = Math.round(0.8 * empty[i] + 10);
  for (let y = 5; y < 12; y++) for (let x = 5; x < 12; x++) full.set([20, 200, 40], (y * w + x) * 3); // the new object
  const tone = toneFit(full, empty, w * h, { sample: 1 });
  for (const [g, o] of tone) {
    assert.ok(Math.abs(g - 0.8) < 0.02, `gain ${g}`);
    assert.ok(Math.abs(o - 10) < 2.5, `offset ${o}`);
  }
  const matched = applyTone(empty, w * h, tone);
  assert.ok(Math.abs(matched[0] - full[0]) < 2);
});

test('boxBlur keeps a flat picture flat and spreads a dot', () => {
  const flat = new Float32Array(5 * 5 * 3).fill(100);
  assert.ok(boxBlur(flat, 5, 5, 1).every((v) => Math.abs(v - 100) < 1e-4));
  const dot = new Float32Array(5 * 5 * 3);
  dot.set([90, 90, 90], (2 * 5 + 2) * 3);
  const out = boxBlur(dot, 5, 5, 1);
  assert.ok(Math.abs(out[(2 * 5 + 2) * 3] - 10) < 1e-4);
  assert.ok(Math.abs(out[(1 * 5 + 1) * 3] - 10) < 1e-4);
  assert.equal(out[0], 0);
});

test('shiftedDiff: a moved edge is not an object, a new object is', () => {
  const w = 60, h = 40;
  // The empty layer has a dark stripe at x 20..24; in the full room it moved 3 px, and a red box was added.
  const empty = picture(w, h, [200, 190, 180], [[20, 0, 5, h, [60, 50, 40]]]);
  const full = picture(w, h, [200, 190, 180], [[23, 0, 5, h, [60, 50, 40]], [40, 10, 10, 10, [200, 30, 30]]]);
  const { diff } = shiftedDiff(full, empty, w, h, { reach: 4, step: 1 });
  assert.ok(diff[20 * w + 26] < 5, 'the moved stripe matches');
  assert.ok(diff[15 * w + 45] > 100, 'the new box does not');
  const plain = shiftedDiff(full, empty, w, h, { reach: 0, step: 1 });
  assert.ok(plain.diff[20 * w + 26] > 100, 'without the shift search the stripe would count');
});

test('shiftedDiff: an evenly darkened patch is a shadow, and softAlpha leaves it out', () => {
  const w = 30, h = 20;
  const empty = picture(w, h, [220, 205, 190]);
  const full = picture(w, h, [220, 205, 190], [[2, 2, 8, 8, [176, 164, 152]], [15, 2, 8, 8, [40, 140, 60]]]);
  const { diff, shadow } = shiftedDiff(full, empty, w, h, { reach: 0, step: 1 });
  assert.equal(shadow[5 * w + 5], 1);
  assert.equal(shadow[5 * w + 18], 0);
  const a = softAlpha(diff, shadow, { lo: 20, hi: 40 });
  assert.equal(a[5 * w + 5], 0);
  assert.equal(a[5 * w + 18], 1);
  assert.equal(a[15 * w + 25], 0);
});

test('softAlpha ramps from lo to hi', () => {
  const a = softAlpha(Float32Array.from([10, 30, 50, 90]), new Uint8Array(4), { lo: 30, hi: 70 });
  assert.deepEqual([...a], [0, 0, 0.5, 1]);
});

test('mask clean-up: small bits go, thin slivers go, holes fill', () => {
  const w = 30, h = 30;
  const m = new Uint8Array(w * h);
  for (let y = 5; y < 20; y++) for (let x = 5; x < 20; x++) m[y * w + x] = 1; // a body
  for (let y = 9; y < 12; y++) for (let x = 9; x < 12; x++) m[y * w + x] = 0;  // a hole
  for (let y = 5; y < 20; y++) m[y * w + 21] = 1; // a 1 px sliver next to it
  m[27 * w + 27] = 1; // a speck
  assert.equal(label(m, w, h).sizes.length - 1, 3);
  assert.equal(count(keepLarge(m, w, h, 5)), count(m) - 1);
  const opened = open(m, w, h, 1);
  assert.equal(opened[10 * w + 21], 0);
  assert.equal(opened[15 * w + 15], 1);
  assert.equal(fillHoles(m, w, h)[10 * w + 10], 1);
  assert.equal(count(dilate(m, w, h, 0)), count(m));
  assert.ok(count(erode(m, w, h, 1)) < count(m));
  const clean = objectMask(Float32Array.from(m), w, h, { open: 1, minShare: 0.01 });
  assert.equal(clean[10 * w + 10], 1);
  assert.equal(clean[10 * w + 21], 0);
  assert.equal(clean[27 * w + 27], 0);
});

test('bounds, boxPx, agreement and the bush colour', () => {
  const m = new Uint8Array(10 * 10);
  m[3 * 10 + 4] = 1; m[6 * 10 + 7] = 1;
  assert.deepEqual(bounds(m, 10, 10), [4, 3, 4, 4]);
  assert.equal(bounds(new Uint8Array(4), 2, 2), null);
  assert.deepEqual(boxPx([0.1, 0.2, 0.5, 1], 100, 50), [10, 10, 50, 50]);
  assert.equal(agreement(Float32Array.from([1, 1, 0, 0]), Float32Array.from([1, 0, 0, 0])), 0.5);
  assert.equal(isGreen(90, 160, 80), true);  // a bush
  assert.equal(isGreen(120, 170, 220), false); // the blue wall
  assert.equal(isGreen(230, 215, 180), false); // cream clay
});

test('closeShape fills a tap shape\'s holes and small gaps, keeps its edges, and never removes a cell', () => {
  const cols = 12, rows = 10;
  const on = new Uint8Array(cols * rows);
  // A ring (a hole in the middle) touching the top and left edges, and a stand
  // under it with a 2-cell gap, as on the globe.
  for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) on[y * cols + x] = y === 0 || y === 5 || x === 0 || x === 7 ? 1 : 0;
  on[8 * cols + 3] = on[9 * cols + 3] = on[9 * cols + 4] = 1;
  const out = closeShape(on, cols, rows, 2);
  for (let i = 0; i < on.length; i++) if (on[i]) assert.equal(out[i], 1, `cell ${i} kept`);
  for (let y = 1; y < 5; y++) for (let x = 1; x < 7; x++) assert.equal(out[y * cols + x], 1, `hole ${x},${y} filled`);
  assert.equal(out[6 * cols + 3] && out[7 * cols + 3], 1, 'the gap to the stand is joined');
  assert.equal(out[0], 1); // the corner at the grid's edge stays
  assert.equal(out[2 * cols + 11], 0); // far from the shape: still empty
});
