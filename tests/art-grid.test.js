// Run: node --test tests/art-grid.test.js
// Slice A1: finding the objects on a sheet (tools/art/grid.js), on made-up
// sheets drawn here: cream paper, white gutters, coloured objects, soft shadows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectObjects, nameObjects, readingOrder, groupRegions } from '../tools/art/grid.js';

const CREAM = [250, 236, 210], WHITE = [255, 255, 255], SHADOW = [226, 212, 188];

function sheet(w, h) {
  const data = new Uint8Array(w * h * 3);
  for (let i = 0; i < w * h; i++) data.set(CREAM, i * 3);
  const px = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) data.set(c, (y * w + x) * 3); };
  return {
    img: { data, width: w, height: h, channels: 3 },
    rect(x0, y0, rw, rh, c) { for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) px(x, y, c); },
    disc(cx, cy, r, c, ry = r) { for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - r; x <= cx + r; x++) if (((x - cx) / r) ** 2 + ((y - cy) / ry) ** 2 <= 1) px(x, y, c); },
  };
}

// A sheet whose rows hold the given numbers of cells, with white gutters and
// one object (plus a soft shadow) in the middle of each cell.
function gridSheet(rows, { w = 600, h = 360, colors } = {}) {
  const s = sheet(w, h);
  const bandH = h / rows.length;
  let k = 0;
  rows.forEach((cols, r) => {
    const y0 = Math.round(r * bandH);
    if (r > 0) s.rect(0, y0 - 2, w, 4, WHITE);
    const cw = w / cols;
    for (let c = 0; c < cols; c++) {
      const x0 = Math.round(c * cw);
      if (c > 0) s.rect(x0 - 2, y0, 4, Math.round(bandH), WHITE);
      const cx = Math.round(x0 + cw / 2), cy = Math.round(y0 + bandH / 2);
      s.disc(cx, cy + Math.round(bandH * 0.3), Math.round(cw * 0.25), SHADOW, 4);
      s.disc(cx, cy, Math.round(Math.min(cw, bandH) * 0.25), colors?.[k] ?? [200 - k * 10, 60 + k * 12, 80]);
      k++;
    }
  });
  return s;
}

test('a 3x3 grid gives 9 objects, read top row first, left to right', () => {
  const { img } = gridSheet([3, 3, 3]);
  const r = detectObjects(img);
  assert.equal(r.gutters, true);
  assert.equal(r.objects.length, 9);
  for (let i = 1; i < 9; i++) {
    const a = r.objects[i - 1].box, b = r.objects[i].box;
    if (i % 3) assert.ok(b[0] > a[0], `object ${i + 1} is right of object ${i}`);
    else assert.ok(b[1] > a[1], `object ${i + 1} starts the next row`);
  }
});

test('rows can hold different numbers of cells (B23 is 3/4/2): never equal thirds', () => {
  const { img } = gridSheet([3, 4, 2]);
  const r = detectObjects(img);
  assert.equal(r.objects.length, 9);
  assert.deepEqual(r.objects.map((o) => o.row), [0, 0, 0, 1, 1, 1, 1, 2, 2]);
  // The 4th object sits in a quarter-width cell, not in a third.
  assert.ok(r.objects[3].cell.w < 600 / 3.5);
  assert.ok(r.objects[7].cell.w > 600 / 2.5);
});

test('a known extra object is dropped by its number; any other count fails loudly', () => {
  const { img } = gridSheet([3, 4, 3]);
  const r = detectObjects(img);
  assert.equal(r.objects.length, 10);
  const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
  const named = nameObjects('test', r.objects, { names, extra: [6] });
  assert.deepEqual(named.map((o) => o.name), names);
  assert.equal(named[6].index, 7, 'the name after the extra takes the next object');
  assert.throws(() => nameObjects('test', r.objects, { names }), /found 10 objects, expected 9/);
  assert.throws(() => nameObjects('test', r.objects.slice(0, 8), { names }), /found 8 objects, expected 9/);
});

test('an object in several pieces in one cell (a kite and its ribbons) is one object', () => {
  const s = gridSheet([3, 3, 3]);
  // Two loose ribbons near the first cell's object.
  s.rect(140, 70, 6, 14, [40, 140, 220]);
  s.rect(150, 90, 6, 14, [230, 200, 30]);
  const r = detectObjects(s.img);
  assert.equal(r.objects.length, 9);
  assert.ok(r.objects[0].pieces >= 2);
  assert.ok(r.objects[0].box[0] + r.objects[0].box[2] >= 156, 'the box takes in the ribbons');
});

test('white objects on cream are found; soft shadows alone are not objects', () => {
  // Clay objects are shaded: a white egg has a grey-white shadow side.
  const s = gridSheet([3, 3, 3], { colors: Array(9).fill(WHITE) });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) s.disc(100 + c * 200 + 12, 60 + r * 120 + 8, 10, [205, 205, 215]);
  // An empty extra shadow in the middle cell's corner: too faint to count.
  s.disc(250, 30, 20, SHADOW, 5);
  const r = detectObjects(s.img);
  assert.equal(r.objects.length, 9);
});

test('a sheet without gutters keeps big regions apart even when their boxes overlap, and joins small pieces', () => {
  const s = sheet(800, 300);
  const colors = [[90, 70, 180], [100, 80, 190], [80, 60, 170], [95, 75, 185], [85, 65, 175]];
  colors.forEach((c, i) => {
    s.disc(80 + i * 160, 140, 62, c, 90);
    s.disc(80 + i * 160, 255, 50, SHADOW, 6); // floor shadow, dropped
  });
  // A wing tip of pose 4 reaching over pose 5's box, without touching it.
  s.rect(560 + 60, 70, 40, 10, colors[3]);
  // A small loose piece beside pose 1 (a glow spark).
  s.disc(150, 222, 14, [255, 220, 60]);
  const r = detectObjects(s.img);
  assert.equal(r.gutters, false);
  assert.equal(r.objects.length, 5);
  assert.ok(r.objects[0].box[0] + r.objects[0].box[2] >= 150, 'the small piece joins the nearest pose');
});

test('a single picture gives one object around everything on it', () => {
  const s = sheet(400, 300);
  s.rect(100, 80, 120, 100, [200, 150, 90]);
  s.disc(260, 140, 30, [120, 170, 230]);
  const r = detectObjects(s.img, { single: true });
  assert.equal(r.objects.length, 1);
  assert.ok(r.objects[0].box[2] >= 185);
});

test('reading order and grouping helpers', () => {
  const items = [[200, 10, 50, 50], [10, 12, 50, 50], [100, 120, 50, 50], [10, 118, 50, 50]].map((box) => ({ box }));
  assert.deepEqual(readingOrder(items).map((o) => o.box[0] + o.box[1]), [22, 210, 128, 220]);
  const groups = groupRegions([{ box: [0, 0, 100, 100], area: 8000 }, { box: [300, 0, 100, 100], area: 8000 }, { box: [110, 50, 10, 10], area: 80 }]);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].box[2], 120);
});
