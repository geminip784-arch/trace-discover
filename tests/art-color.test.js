// Run: node --test tests/art-color.test.js
// Slice A1: colours for the art pipeline (tools/art/color.js): OKLab, and the
// colour variants' recolouring to exactly the app's four colours.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rgbToOklab, oklabToRgb, rgbToOklch, oklchToRgb, okDistance, hexToRgb, rgbToHex, normalizeVariant } from '../tools/art/color.js';
import { VARIANT_COLORS, VARIANT_TOLERANCE } from '../data/art-assets.js';

test('OKLab and OKLCH go there and back', () => {
  for (const rgb of [[0, 0, 0], [255, 255, 255], [229, 57, 53], [66, 165, 245], [253, 216, 53], [67, 160, 71], [12, 200, 90]]) {
    assert.deepEqual(oklabToRgb(...rgbToOklab(...rgb)), rgb);
    assert.deepEqual(oklchToRgb(...rgbToOklch(...rgb)), rgb);
  }
  assert.equal(rgbToHex(hexToRgb('#E53935')), '#E53935');
  assert.equal(okDistance([10, 20, 30], [10, 20, 30]), 0);
});

// A shaded clay ball in one colour, with a white stripe and a dark wheel.
function ball(base) {
  const w = 60, h = 60, data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4, d = Math.hypot(x - 30, y - 30);
    if (d > 28) continue;
    let c = base.map((v) => v * (1.1 - d / 80));
    if (y >= 28 && y < 32) c = [250, 250, 250];
    if (d < 5) c = [30, 30, 30];
    data.set([...c.map(Math.round), 255], o);
  }
  return { data, w, h };
}

for (const [name, hex] of Object.entries(VARIANT_COLORS)) {
  test(`a ${name} variant's body becomes ${hex}; its white stripe and dark wheel stay`, () => {
    const b = ball([150, 40, 90]); // a crimson-pink body, far from every target
    const res = normalizeVariant(b.data, b.w, b.h, hex);
    assert.ok(res.after.distance <= VARIANT_TOLERANCE, `${name}: ${res.after.hex} is ${res.after.distance.toFixed(2)} from ${hex}`);
    const px = (x, y) => [...res.data.slice((y * b.w + x) * 4, (y * b.w + x) * 4 + 4)];
    assert.deepEqual(px(10, 29), [250, 250, 250, 255]);
    assert.deepEqual(px(30, 30), [30, 30, 30, 255]);
    assert.equal(px(0, 0)[3], 0);
  });
}
