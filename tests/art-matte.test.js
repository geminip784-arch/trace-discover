// Run: node --test tests/art-matte.test.js
// Slice A1: cleaning the cut-out model's guess (tools/art/matte.js), on made-up
// crops: cream paper, an object, and a model alpha that makes the model's usual mistakes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { refineAlpha, decontaminate, alphaBox } from '../tools/art/matte.js';
import { labPlanes, rgbToLab } from '../tools/art/color.js';

const CREAM = [250, 236, 210], BROWN = [120, 70, 40], DARK = [40, 40, 60], SHADOW = [222, 205, 176];
const W = 120, H = 120;

function crop() {
  const rgb = new Uint8Array(W * H * 3);
  for (let i = 0; i < W * H; i++) rgb.set(CREAM, i * 3);
  const alpha = new Float32Array(W * H);
  const inDisc = (x, y, cx, cy, r, ry = r) => ((x - cx) / r) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  const paint = (test, color, a) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (test(x, y)) {
      const i = y * W + x;
      if (color) rgb.set(color, i * 3);
      if (a !== undefined) alpha[i] = a;
    }
  };
  return {
    rgb, alpha,
    disc: (cx, cy, r, color, a, ry) => paint((x, y) => inDisc(x, y, cx, cy, r, ry), color, a),
    rect: (x0, y0, w, h, color, a) => paint((x, y) => x >= x0 && x < x0 + w && y >= y0 && y < y0 + h, color, a),
    run(opts = {}) {
      return refineAlpha({ alpha, lab: labPlanes(rgb, W, H), w: W, h: H, bg: rgbToLab(...CREAM), ...opts });
    },
  };
}
const at = (alpha, x, y) => alpha[y * W + x];

test("a handle's opening that the model left open stays open (mug)", () => {
  const c = crop();
  c.disc(60, 60, 40, BROWN, 1);
  c.disc(60, 60, 18, CREAM, 0);
  const { alpha, report } = c.run();
  assert.equal(at(alpha, 60, 60), 0);
  assert.equal(at(alpha, 60, 30), 1);
  assert.ok(report.gapsCleared > 0);
});

test('cream that the model kept inside a loop is cleared (kettle, key, scissors)', () => {
  const c = crop();
  c.disc(60, 60, 40, BROWN, 1);
  c.disc(60, 60, 18, CREAM, 1);
  const { alpha, report } = c.run();
  assert.equal(at(alpha, 60, 60), 0);
  assert.equal(at(alpha, 60, 30), 1);
  assert.ok(report.trappedCleared > 0);
});

test('a cream opening that reaches the edge of the object is not punched out', () => {
  const c = crop();
  c.disc(60, 60, 40, BROWN, 1);
  c.rect(50, 20, 20, 50, CREAM, 1); // a cream notch from the top edge: open, so not trapped
  const { alpha } = c.run();
  assert.equal(at(alpha, 60, 40), 1);
});

test("a dark opening the model dropped is filled back in (the igloo's door)", () => {
  const c = crop();
  c.disc(60, 60, 40, [235, 240, 250], 1);
  c.disc(60, 70, 14, DARK, 0);
  const { alpha, report } = c.run();
  assert.equal(at(alpha, 60, 70), 1);
  assert.ok(report.gapsFilled > 0);
});

test("a pale dial the model dropped is filled when the watch's hands sit inside it", () => {
  const c = crop();
  c.disc(60, 60, 40, DARK, 1);
  c.disc(60, 60, 30, [248, 238, 214], 0);
  c.rect(58, 40, 4, 22, DARK, 1);
  const { alpha } = c.run();
  assert.equal(at(alpha, 50, 70), 1);
});

test('a soft contact shadow under the object is removed; a white object is kept', () => {
  const c = crop();
  c.disc(60, 96, 50, SHADOW, 0.3, 14);
  c.disc(60, 55, 32, [252, 252, 250], 1); // a white egg on cream
  const { alpha, report } = c.run();
  assert.equal(at(alpha, 60, 55), 1);
  assert.equal(at(alpha, 60, 105), 0);
  assert.equal(at(alpha, 15, 96), 0);
  assert.ok(report.shadowCleared > 0);
});

test("a neighbour's part reaching into the crop is removed", () => {
  const c = crop();
  c.disc(60, 60, 30, BROWN, 1);
  c.rect(0, 0, 14, 40, DARK, 1);
  const { alpha, report } = c.run();
  assert.equal(at(alpha, 5, 20), 0);
  assert.equal(at(alpha, 60, 60), 1);
  assert.ok(report.neighbourParts > 0);
  assert.deepEqual(alphaBox(alpha, W, H), [30, 30, 61, 61]);
});

test('edge pixels lose the cream they were mixed with', () => {
  const rgb = new Uint8Array([0.5 * 229 + 0.5 * 250, 0.5 * 57 + 0.5 * 236, 0.5 * 53 + 0.5 * 210].map(Math.round));
  const out = decontaminate(rgb, new Float32Array([0.5]), 1, 1, CREAM);
  assert.ok(Math.abs(out[0] - 229) <= 2 && Math.abs(out[1] - 57) <= 2 && Math.abs(out[2] - 53) <= 2, `${[...out]}`);
  assert.equal(out[3], 128);
  const none = decontaminate(new Uint8Array(CREAM), new Float32Array([0]), 1, 1, CREAM);
  assert.equal(none[3], 0);
});
