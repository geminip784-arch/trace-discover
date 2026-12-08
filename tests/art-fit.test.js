// Run: node --test tests/art-fit.test.js
// Slice A1: file formats, names, sizes and boxes for the art pipeline (tools/art/fit.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sniffFormat, baseName, webpSize, padBox, scaleBox, fitLong, QUALITY_STEPS } from '../tools/art/fit.js';

const bytes = (...parts) => Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)));

test('formats come from the first bytes, never the name', () => {
  assert.equal(sniffFormat(bytes([0xff, 0xd8, 0xff, 0xe0])), 'jpeg');
  assert.equal(sniffFormat(bytes([0x89], 'PNG', [13, 10, 26, 10])), 'png');
  assert.equal(sniffFormat(bytes('RIFF', [0, 0, 0, 0], 'WEBP')), 'webp');
  assert.equal(sniffFormat(bytes('GIF89a')), 'gif');
  assert.equal(sniffFormat(bytes('hello')), 'unknown');
});

test('names drop every image extension', () => {
  assert.equal(baseName('grid-b17.png.jpg'), 'grid-b17');
  assert.equal(baseName('scene-zoo.jpeg'), 'scene-zoo');
  assert.equal(baseName('logo.webp'), 'logo');
});

test('WebP sizes are read from each kind of header', () => {
  const head = (tag, rest) => bytes('RIFF', [0, 0, 0, 0], 'WEBP', tag, [0, 0, 0, 0], rest);
  // VP8X: flags (alpha bit), 3 reserved, width-1 and height-1 in 24 bits.
  assert.deepEqual(webpSize(head('VP8X', [0x10, 0, 0, 0, 399 & 255, 399 >> 8, 0, 299 & 255, 299 >> 8, 0])), { width: 400, height: 300, alpha: true });
  // VP8L: signature 0x2f, then 14-bit width-1 and height-1.
  const w = 399, h = 299, bits = w | (h << 14);
  assert.deepEqual(webpSize(head('VP8L', [0x2f, bits & 255, (bits >> 8) & 255, (bits >> 16) & 255, (bits >> 24) & 255])), { width: 400, height: 300, alpha: true });
  // VP8: frame tag, start code, then 14-bit width and height.
  assert.deepEqual(webpSize(head('VP8 ', [0, 0, 0, 0x9d, 0x01, 0x2a, 400 & 255, 400 >> 8, 300 & 255, 300 >> 8])), { width: 400, height: 300, alpha: false });
  assert.equal(webpSize(bytes([0xff, 0xd8, 0xff])), null);
});

test('boxes are padded inside their limit, scaled outward, and never upscaled', () => {
  assert.deepEqual(padBox([10, 10, 100, 50], 0.1, [0, 0, 1000, 1000]), [0, 0, 120, 70]);
  assert.deepEqual(padBox([900, 900, 100, 100], 0.1, [0, 0, 1000, 1000]), [890, 890, 110, 110]);
  assert.deepEqual(scaleBox([3, 3, 5, 5], 2.5), [7, 7, 13, 13]);
  assert.deepEqual(fitLong(1000, 500, 400), { width: 400, height: 200, scale: 0.4 });
  assert.deepEqual(fitLong(200, 100, 400), { width: 200, height: 100, scale: 1 });
});

test('quality steps only go down', () => {
  for (let i = 1; i < QUALITY_STEPS.length; i++) {
    assert.ok(QUALITY_STEPS[i][0] < QUALITY_STEPS[i - 1][0] && QUALITY_STEPS[i][1] < QUALITY_STEPS[i - 1][1]);
  }
});
