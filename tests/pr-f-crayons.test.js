// PR F (F3): the box of 12 crayons, in the family's order, in code-made clay;
// two rows of 6 on a narrow phone; every crayon a tap target of at least 44 px.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CRAYONS, clayCrayonSVG } from '../data/drawings.js';
import { crayonLayout, CRAYON_FIT } from '../src/drawing.js';
import { boardFit } from '../src/games.js';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('exactly 12 crayons, in this order', () => {
  assert.deepEqual(CRAYONS.map((c) => [c.id, c.color]), [
    ['black', '#212121'], ['gray', '#9E9E9E'], ['brown', '#795548'], ['red', '#E53935'],
    ['orange', '#FB8C00'], ['yellow', '#FDD835'], ['light-green', '#7CB342'], ['dark-green', '#2E7D32'],
    ['sky-blue', '#4FC3F7'], ['dark-blue', '#1565C0'], ['purple', '#8E24AA'], ['pink', '#EC407A'],
  ]);
});

test('each crayon is clay made in code from the crayon drawing, in its own color (no picture file)', () => {
  for (const c of CRAYONS) {
    const art = clayCrayonSVG(c);
    assert.match(art, /^<svg[^>]*clay-made/, c.id);
    assert.ok(art.includes(`fill="${c.color}"`), `${c.id}: its own color`);
    assert.doesNotMatch(art, /assets\/art\/(?!swatches\/)/, `${c.id}: no new art`);
  }
  assert.match(read('src/paper.js'), /clayCrayonSVG\(c\)/);
});

// The board's scale on a screen (the drawing page's board, src/games.js boardFit).
const scaleOn = (w, h) => boardFit(w, h).s;

test('one row on the tablet and the laptop; two rows of 6 on a narrow phone held sideways', () => {
  for (const [w, h] of [[1280, 800], [1280, 626], [1366, 768]]) assert.equal(crayonLayout(scaleOn(w, h)).rows, 1, `${w}x${h}`);
  for (const [w, h] of [[915, 412], [844, 390], [740, 360]]) {
    const L = crayonLayout(scaleOn(w, h));
    assert.equal(L.rows, 2, `${w}x${h}`);
    const ys = [...new Set(L.slots.slice(0, 12).map((b) => b.y))];
    assert.equal(ys.length, 2);
    for (const y of ys) assert.equal(L.slots.slice(0, 12).filter((b) => b.y === y).length, 6);
  }
});

test('every crayon is at least 44 px wide and tall on screen, and none overlaps another or the button', () => {
  for (const [w, h] of [[1280, 800], [1280, 626], [1024, 600], [915, 412], [844, 390], [740, 360], [667, 375]]) {
    const s = scaleOn(w, h);
    const L = crayonLayout(s);
    for (const b of L.slots) {
      assert.ok(b.w * s >= CRAYON_FIT.minPx && b.h * s >= CRAYON_FIT.minPx, `${w}x${h}: ${(b.w * s).toFixed(0)} x ${(b.h * s).toFixed(0)} px`);
      assert.ok(b.y + b.h <= 640 && b.x + b.w <= 1280, `${w}x${h}: on the board`);
    }
    const boxes = [...L.slots, { x: L.button.x, y: L.button.y, w: L.button.size, h: L.button.size }];
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
      const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
      assert.ok(apart, `${w}x${h}: boxes ${i} and another overlap`);
    }));
    assert.ok(L.top <= Math.min(...L.slots.map((b) => b.y)), 'no line starts on the crayons');
  }
});
