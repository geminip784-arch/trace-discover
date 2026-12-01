// Run: node --test tests/layout-5p.test.js
// Slice 5P, bugs 6 and 7.
//   6: her name's tracing rounds (and her name practice page's screen 1) use the
//      same letter slots as the copy screens: no slot narrower than
//      NAME_SLOTS.minWidth, so letters never crowd or overlap.
//   7: the practice page's three boxes are equal, sized to the letter's real ink
//      plus a margin, never narrower than PRACTICE.minBox (twice the copy
//      screens' narrowest slot), with the letter centred: English left to
//      right, Urdu right to left. Narrow letters (ا آ l i 1 j) get roomy boxes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, read, MANIFEST, SCREENS } from './screens-sim.js';
import { PRACTICE, practiceLayout, inkSpan, boxWidth } from '../src/practice.js';
import { NAME_SLOTS, placeInSlots, nameSlots, nameLayout, nameWidth } from '../src/name.js';
import { COPY_ROOM } from '../src/render.js';

const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

test('practice boxes: equal, never under the minimum, the ink centred, for every English and Urdu character', () => {
  assert.ok(PRACTICE.minBox >= NAME_SLOTS.minWidth + 2 * NAME_SLOTS.inset, 'at least the copy screens\' slot');
  for (const [w, h] of SCREENS) {
    for (const id of MANIFEST) {
      const char = load(id);
      const rtl = char.direction === 'rtl';
      const L = practiceLayout(w, h, char, undefined, { rtl });
      const ink = inkSpan(char);
      const widths = L.spaces.map((s) => s.x1 - s.x0);
      for (const bw of widths) assert.ok(near(bw, widths[0]), `${id}: boxes not equal ${widths}`);
      assert.ok(near(widths[0], boxWidth(ink) * L.unit), id);
      assert.ok(widths[0] + 1e-6 >= PRACTICE.minBox * L.unit, `${id}: box under the minimum`);
      assert.ok(widths[0] + 1e-6 >= (COPY_ROOM.size * (ink[1] - ink[0])) * L.unit, `${id}: a passing copy would not fit`);
      // The letter's ink is centred in each box (Slice 5T: 4 boxes, perhaps on 2 rows).
      assert.equal(L.spaces.length, 4);
      for (let k = 0; k < L.spaces.length; k++) {
        const mid = L.originX + (L.offset + L.shifts[k][0] + (ink[0] + ink[1]) / 2) * L.unit;
        assert.ok(near(mid, (L.spaces[k].x0 + L.spaces[k].x1) / 2, 1e-4), `${id} box ${k + 1}: not centred`);
        assert.ok(near(L.shifts[k][1], L.spaces[k].row * L.rowStep), `${id} box ${k + 1}: its row`);
      }
      // Urdu runs right to left: the guided box on the right of its row.
      if (rtl) assert.ok(L.spaces[0].x0 > L.spaces[1].x0, id);
      else assert.ok(L.spaces[0].x0 < L.spaces[1].x0, id);
    }
  }
});

test('narrow letters (ا آ l i 1 j) get roomy boxes: the minimum, not their thin ink', () => {
  for (const id of ['ur-alif', 'ur-alif-madd', 'l', 'i', '1', 'j']) {
    const char = load(id);
    const [w, h] = SCREENS[0];
    const L = practiceLayout(w, h, char, undefined, { rtl: char.direction === 'rtl' });
    const bw = L.spaces[0].x1 - L.spaces[0].x0;
    assert.ok(bw >= PRACTICE.minBox * L.unit - 1e-6, `${id}: ${bw.toFixed(0)} px`);
    assert.ok(bw >= 120, `${id}: a roomy box on her tablet (${bw.toFixed(0)} px)`);
  }
  // A thin ا gets the minimum; a wide letter its own width.
  assert.equal(boxWidth(inkSpan(load('ur-alif'))), PRACTICE.minBox);
  assert.ok(boxWidth(inkSpan(load('M'))) > PRACTICE.minBox);
});

test('the boxes are drawn as equal outlined boxes, the one she is on washed gold', () => {
  const src = read('src/render.js');
  const fn = src.slice(src.indexOf('export function drawPracticeSpaces'), src.indexOf('// Her ink. Every point is stored'));
  assert.match(fn, /spaces\.forEach\(\(sp, k\) =>/);
  assert.match(fn, /width: sp\.x1 - sp\.x0 - gap/);
  assert.match(fn, /k === active/);
});

test("her name's tracing rounds use the copy screens' slots: no slot narrower than the minimum, no letters overlapping", () => {
  for (const file of ['src/name-game.js', 'src/name-practice-game.js']) {
    const src = read(file);
    assert.doesNotMatch(src, /placeLetters\(/, `${file}: tracing still packs letters box to box`);
  }
  // Slice 5Q: placed in slots on one row (`flat`), then wrapped onto rows on a small screen.
  for (const file of ['src/name-game.js', 'src/name-practice-game.js']) {
    assert.match(read(file), /const flat = placeInSlots\(loaded\);/);
    assert.match(read(file), /wrapName\(flat, nameRows\(/);
  }
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  for (const first of 'MIJLT') {
    for (const a of letters) {
      for (const b of 'ilj') {
        const placed = placeInSlots([first, a, b, 'i'].map(load));
        const slots = nameSlots(placed);
        for (const s of slots) assert.ok(s.x1 - s.x0 + 1e-9 >= NAME_SLOTS.minWidth, `${first}${a}${b}i: slot ${s.id}`);
        // Each letter's ink stays inside its own slot box, so neighbours never overlap.
        for (let k = 0; k + 1 < placed.length; k++) {
          const xs = (c) => [c.strokes, ...(c.plans ?? []).map((p) => p.strokes)].flat().flatMap((s) => s.points.map((p) => p[0]));
          assert.ok(Math.max(...xs(placed[k])) < Math.min(...xs(placed[k + 1])), `${first}${a}${b}i: ${placed[k].id} and ${placed[k + 1].id} overlap`);
        }
        // And the name still fits on both screens.
        for (const [w, h] of SCREENS) assert.ok(nameLayout(w, h, nameWidth(placed)).unit > 0);
      }
    }
  }
});
