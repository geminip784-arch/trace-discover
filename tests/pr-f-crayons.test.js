// PR F (F3): the box of 12 crayons, in the family's order, in code-made clay.
// PR I: the crayon rows gave way to the crayon box (tests/pr-i.test.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CRAYONS, clayCrayonSVG } from '../data/drawings.js';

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
