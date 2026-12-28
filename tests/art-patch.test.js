// Run: node --test tests/art-patch.test.js
// The three small repairs to a cut-out (tools/art/patch.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labPlanes } from '../tools/art/color.js';
import { patchCutout } from '../tools/art/patch.js';

// A picture from letters: p paper, r red (the object the model found), b blue (dropped), s the paper's shadow.
const COLORS = { p: [245, 235, 215], r: [190, 40, 40], b: [60, 120, 190], s: [205, 192, 168] };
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
