// Run: node --test tests/art-patch.test.js
// The small repairs to a cut-out (tools/art/patch.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labPlanes } from '../tools/art/color.js';
import { patchCutout } from '../tools/art/patch.js';

// A picture from letters: p paper, r red (the object the model found), b blue (dropped), s the paper's shadow, w white clay.
const COLORS = { p: [245, 235, 215], r: [190, 40, 40], b: [60, 120, 190], s: [205, 192, 168], w: [243, 241, 236] };
function picture(rows, kept) {
  const h = rows.length, w = rows[0].length, cells = [...rows.join('')];
  const rgb = Uint8Array.from(cells.flatMap((c) => COLORS[c]));
  const rgba = Uint8ClampedArray.from(cells.flatMap((c, i) => [...COLORS[c], kept(c, i) ? 255 : 0]));
  const lab = labPlanes(rgb, w, h, 3);
  return { rgba, rgb, lab, w, h, bg: [lab.L[0], lab.a[0], lab.b[0]], box: [0, 0, w, h] };
}
const shown = (rgba, w) => Array.from({ length: rgba.length / 4 / w }, (_, y) => Array.from({ length: w }, (_, x) => (rgba[(y * w + x) * 4 + 3] ? '#' : '.')).join(''));

test('grow adds the coloured part that was dropped, not the shadow', () => {
  const pic = picture(['ppppppp', 'prrbbsp', 'prrbbsp', 'ppppppp'], (c) => c === 'r');
  assert.deepEqual(shown(patchCutout(pic, { grow: true }), 7), ['.......', '.####..', '.####..', '.......']);
});

test('open clears the paper inside a loop and leaves the loop', () => {
  const pic = picture(['ppppppp', 'prrrrrp', 'prsssrp', 'prrrrrp', 'ppppppp'], (c, i) => c === 'r' || c === 's');
  assert.deepEqual(shown(patchCutout(pic, { open: [[0.5, 0.45]] }), 7), ['.......', '.#####.', '.#...#.', '.#####.', '.......']);
});

test('biggest keeps one piece', () => {
  const pic = picture(['rprrr', 'pprrr'], (c) => c === 'r');
  assert.deepEqual(shown(patchCutout(pic, { biggest: true }), 5), ['..###', '..###']);
});

test('white adds the white clay the model missed and clears the shaded paper it kept', () => {
  const big = (row) => [...row].map((c) => c.repeat(8)).join('');
  const rows = ['ppppppp', 'pwwwssp', 'pwwwssp', 'ppppppp'].flatMap((row) => Array(8).fill(big(row)));
  const pic = picture(rows, (c) => c === 's');
  const at = shown(patchCutout(pic, { white: true }), 56);
  assert.deepEqual([at[4], at[12]].map((row) => [4, 12, 20, 28, 36, 44, 52].map((x) => row[x]).join('')), ['.......', '.###...']);
});

test('clear wipes a box, and fill closes a small hole but not the paper round it', () => {
  const pic = picture(['ppppp', 'prrrp', 'prrrp', 'ppppp'], (c) => c === 'r');
  assert.deepEqual(shown(patchCutout(pic, { clear: [[0.6, 0, 1, 1]] }), 5), ['.....', '.##..', '.##..', '.....']);
  const wide = picture(Array.from({ length: 50 }, (_, y) => Array.from({ length: 50 }, (_, x) => (x > 4 && x < 45 && y > 4 && y < 45 ? 'r' : 'p')).join('')), (c, i) => c === 'r' && i !== 20 * 50 + 20);
  const filled = patchCutout(wide, { fill: true });
  assert.deepEqual([filled[(20 * 50 + 20) * 4 + 3], filled[3]], [255, 0]);
});
