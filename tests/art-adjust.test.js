// Run: node --test tests/art-adjust.test.js
// Slice A2: the pipeline's per-picture fixes and measurements (tools/art/adjust.js). Pure, no packages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  outputName, measureBoard, centreBox, liftTable, applyTable, meanLuma, liftFor, addContactShadow, medianColor, splitColumns,
} from '../tools/art/adjust.js';

test('raw names lose only their picture extensions; story names keep A.S', () => {
  assert.equal(outputName('room-learn.png.jpg'), 'room-learn');
  assert.equal(outputName('inside-explore.jpg'), 'inside-explore');
  assert.equal(outputName('story-Prophet_Nuh_A.S-flood.jpg'), 'story-Prophet_Nuh_A.S-flood');
  assert.equal(outputName('story-Prophet_Sulayman_A.S-ants.jpg'), 'story-Prophet_Sulayman_A.S-ants');
});

// A synthetic board: cream wall, an orange frame 100..300 x 50..200 (12 px thick), a green face inside.
function board({ chalk = true } = {}) {
  const w = 400, h = 260;
  const rgb = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c = [235, 222, 200];
    if (x >= 100 && x < 300 && y >= 50 && y < 200) c = [210, 150, 70];
    if (x >= 112 && x < 288 && y >= 62 && y < 188) c = chalk ? [60, 92, 68] : [232, 211, 165];
    rgb.set(c, (y * w + x) * 3);
  }
  return { rgb, w, h };
}
const isGreen = (r, g) => g > r + 12 && g < 175;
const isOrange = (r, g, b) => r > 110 && r - b > 100;

test('measureBoard finds the writing surface inside the frame, and the frame', () => {
  const { rgb, w, h } = board();
  const m = measureBoard(rgb, w, h, { seed: [200, 120], isSurface: isGreen, isFrame: isOrange, inset: 0 });
  assert.deepEqual(m.surface, [112, 62, 176, 126]);
  assert.deepEqual(m.frame, [100, 50, 200, 150]);
  // The inset keeps clear of the frame's shadow.
  const inset = measureBoard(rgb, w, h, { seed: [200, 120], isSurface: isGreen, isFrame: isOrange, inset: 0.05 });
  assert.ok(inset.surface[0] > 112 && inset.surface[2] < 176);
});

test('measureBoard: a cream face on a cream wall stops at the rim; an unwalked side takes the side thickness', () => {
  const { rgb, w, h } = board({ chalk: false });
  const cream = (r, g, b) => r > 195 && g > 170 && b > 115 && r - b < 98;
  const m = measureBoard(rgb, w, h, { seed: [200, 120], isSurface: cream, isFrame: isOrange, inset: 0, frameSides: ['top', 'left', 'right'] });
  assert.deepEqual(m.surface, [112, 62, 176, 126]);
  assert.deepEqual(m.frame, [100, 50, 200, 150]);
  assert.throws(() => measureBoard(rgb, w, h, { seed: [5, 5], isSurface: isGreen, isFrame: isOrange }), /seed/);
});

test('measureBoard keeps clear of things lying on the surface near its edge (the chalk on the ledge)', () => {
  const { rgb, w, h } = board();
  for (let y = 176; y < 188; y++) for (let x = 114; x < 130; x++) rgb.set([240, 240, 240], (y * w + x) * 3);
  for (let y = 176; y < 188; y++) for (let x = 270; x < 286; x++) rgb.set([240, 240, 240], (y * w + x) * 3);
  const narrow = measureBoard(rgb, w, h, { seed: [200, 120], isSurface: isGreen, isFrame: isOrange, inset: 0 });
  const wide = measureBoard(rgb, w, h, { seed: [200, 120], isSurface: isGreen, isFrame: isOrange, inset: 0, span: 0.9 });
  assert.equal(narrow.surface[1] + narrow.surface[3], 188); // the narrow walk misses them
  assert.equal(wide.surface[1] + wide.surface[3], 176);     // the wide one stops above them
});

test('centreBox keeps the middle share, same centre', () => {
  assert.deepEqual(centreBox([100, 200, 500, 400], 0.8), [150, 240, 400, 320]);
});

test('the lift: 1 changes nothing, more brightens, whites and blacks stay put; liftFor finds the match', () => {
  const same = liftTable(1);
  for (let i = 0; i < 256; i++) assert.equal(same[i], i);
  const t = liftTable(1.6);
  assert.equal(t[0], 0); assert.equal(t[255], 255);
  for (let i = 1; i < 255; i++) assert.ok(t[i] >= i);
  const grey = new Uint8Array(30).fill(100);
  assert.ok(meanLuma(applyTable(grey, t)) > meanLuma(grey));
  const lift = liftFor((l) => meanLuma(applyTable(grey, liftTable(l))), 150);
  assert.ok(Math.abs(meanLuma(applyTable(grey, liftTable(lift))) - 150) < 1.5);
  assert.equal(liftFor(() => 200, 150), 1); // already bright enough: no lift
});

test('a contact shadow goes under the feet, grows the picture down, and never changes the object', () => {
  const w = 200, h = 200;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 20; y < 180; y++) for (let x = 50; x < 150; x++) rgba.set([200, 150, 80, 255], (y * w + x) * 4);
  const out = addContactShadow(rgba, w, h);
  assert.ok(out.h > h);
  for (let y = 20; y < 180; y++) for (let x = 50; x < 150; x++) assert.deepEqual([...out.rgba.slice((y * w + x) * 4, (y * w + x) * 4 + 4)], [200, 150, 80, 255]);
  const under = out.rgba[(181 * w + 100) * 4 + 3];
  assert.ok(under > 0 && under < 255, 'soft shadow below the feet');
  assert.equal(out.rgba[(2 * w + 20) * 4 + 3], 0, 'nothing above the object');
});

test('medianColor is the median of the box', () => {
  const rgb = new Uint8Array(4 * 3 * 3);
  for (let i = 0; i < 12; i++) rgb.set(i === 0 ? [0, 0, 0] : [230, 216, 200], i * 3);
  assert.equal(medianColor(rgb, 4, [0, 0, 4, 3]), '#e6d8c8');
});

test('splitColumns cuts a row of touching poses at its emptiest columns', () => {
  const w = 100, h = 20;
  const mask = new Uint8Array(w * h);
  // Three poses 0..30, 35..65, 70..100, joined by thin tails on row 10.
  for (const [a, b] of [[2, 30], [35, 65], [70, 98]]) for (let y = 2; y < 18; y++) for (let x = a; x < b; x++) mask[y * w + x] = 1;
  for (let x = 30; x < 70; x++) mask[10 * w + x] = 1;
  const boxes = splitColumns(mask, w, h, 3);
  assert.equal(boxes.length, 3);
  assert.ok(boxes[0][0] <= 2 && boxes[0][0] + boxes[0][2] <= 35);
  assert.ok(boxes[1][0] >= 30 && boxes[1][0] + boxes[1][2] <= 70);
  assert.ok(boxes[2][0] >= 65 && boxes[2][0] + boxes[2][2] >= 97);
});
