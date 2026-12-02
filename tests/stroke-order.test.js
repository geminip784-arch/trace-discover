// Run: node --test tests/stroke-order.test.js
// data/stroke-order.js: a default stroke list for every capital and digit,
// matching the characters already recorded in data/chars/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STROKE_ORDER, FAMILIES } from '../data/stroke-order.js';
import { CHAR_IDS } from '../src/recording.js';
import { charFile, URDU } from '../src/session.js';

const dir = new URL('../data/chars/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('index.json', dir), 'utf8'));

test('every A to Z, 0 to 9, a to z, 10 to 20 and Urdu letter has a stroke list', () => {
  for (const id of CHAR_IDS) assert.ok(STROKE_ORDER[id], id);
  for (const { id } of URDU) assert.ok(STROKE_ORDER[id], id);
  // A to Z, 0 to 9, a to z (Slice 9A), 10 to 20 (Slice 9B), the 39 Urdu letters (Slice 10B)
  assert.equal(Object.keys(STROKE_ORDER).length, 73 + 39);
});

test('each entry has a family, a width and strokes with words and a rough path', () => {
  for (const [id, c] of Object.entries(STROKE_ORDER)) {
    assert.ok(FAMILIES.includes(c.family), `${id} family ${c.family}`);
    // Two digits (Slice 9B): up to 1.5. Urdu (Slice 10B): up to 1.6 (ص ض are the widest).
    assert.ok(c.width > 0 && c.width <= (id.startsWith('ur-') ? 1.6 : id.length === 2 ? 1.5 : 1.2), `${id} width`);
    assert.ok(c.strokes.length >= 1, id);
    for (const [k, s] of c.strokes.entries()) {
      assert.equal(typeof s.say, 'string', `${id} stroke ${k + 1}`);
      assert.ok(s.say.length > 0);
      // A dot (i, j, the Urdu dots) has a one-point path.
      assert.ok(s.path.length >= 2 || ((/^[ij]$/.test(id) || id.startsWith('ur-')) && s.path.length === 1), `${id} stroke ${k + 1} path`);
      for (const [x, y] of s.path) {
        assert.ok(Number.isFinite(x) && Number.isFinite(y), `${id} stroke ${k + 1}`);
        assert.ok(x >= -0.05 && x <= c.width + 0.05, `${id} stroke ${k + 1} x ${x}`);
        // 1.5: the tail line; Slice 5T: Urdu's tall letters reach the alif line (-0.1).
        assert.ok(y >= (id.startsWith('ur-') ? -0.15 : -0.05) && y <= 1.55, `${id} stroke ${k + 1} y ${y}`);
      }
    }
  }
});

test('the characters already recorded match the guide: stroke count and family', () => {
  for (const id of manifest) {
    const c = JSON.parse(readFileSync(new URL(`${charFile(id)}.json`, dir), 'utf8'));
    assert.equal(c.strokes.length, STROKE_ORDER[id].strokes.length, `${id} strokes`);
    assert.equal(c.family, STROKE_ORDER[id].family, `${id} family`);
  }
});

test('each recorded stroke starts near where the guide says it starts', () => {
  for (const id of manifest) {
    const c = JSON.parse(readFileSync(new URL(`${charFile(id)}.json`, dir), 'utf8'));
    c.strokes.forEach((s, k) => {
      const [gx, gy] = STROKE_ORDER[id].strokes[k].path[0];
      const [rx, ry] = s.points[0];
      assert.ok(Math.hypot(gx - rx, gy - ry) < 0.1, `${id} stroke ${k + 1}`);
    });
  }
});
