// Run: node --test tests/shapes.test.js
// Tracing a circle, a square and a triangle (src/shapes.js), from the Learn room's shape sorter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACE_SHAPES, shapeChar, shapeName, isShape } from '../src/shapes.js';
import { navigate, bookOf, BOARD_ORDER, tuneFor } from '../src/session.js';
import { cornerButtons } from '../src/screen-parts.js';
import { planCandidates, startPlans, advancePlans, scoreMark } from '../src/variants.js';
import { strokeChecked, coverageReach } from '../src/practice.js';
import { DEFAULTS, dist, pathLength } from '../src/geometry.js';
import { linesFor } from '../src/render.js';
import { openFromHome } from './rooms-nav.js';
import { seeded, wobble } from './crude-letters.js';

const reach = coverageReach(200);
const stage = 1;
const score = (c, r, st) => strokeChecked(scoreMark(c, r, st, DEFAULTS), c, r, reach);
// Her strokes one after another, as the rounds take them: true when they finish the shape.
function traced(id, strokes) {
  const char = shapeChar(id);
  let alive = startPlans(char);
  for (const s of strokes) {
    if (!planCandidates(char, alive).some((v) => score(s, v.points, stage).ok)) return false;
    alive = advancePlans(s, char, alive, stage, score);
  }
  return alive.some((p) => p.done.every(Boolean));
}
const points = (id) => shapeChar(id).strokes.map((s) => s.points);
const whole = (id) => (shapeChar(id).plans?.[0].strokes ?? shapeChar(id).strokes)[0].points;
const orders = (n) => (n === 1 ? [[0]] : orders(n - 1).flatMap((o) => Array.from({ length: n }, (_, i) => [...o.slice(0, i), n - 1, ...o.slice(i)])));

test('each shape: closed, from the sky line to the grass, evenly spaced, inside its width, with equal sides', () => {
  assert.deepEqual(TRACE_SHAPES.map(shapeName), ['circle', 'square', 'triangle']);
  for (const id of TRACE_SHAPES) {
    const c = shapeChar(id);
    const all = c.strokes.flatMap((s) => s.points);
    assert.deepEqual(whole(id)[0], whole(id).at(-1), id);
    assert.equal(Math.min(...all.map((p) => p[1])), 0);
    assert.equal(Math.max(...all.map((p) => p[1])), 1);
    assert.ok(all.every((p) => p[0] >= 0.079 && p[0] <= c.width - 0.079), id);
    for (const s of c.strokes) for (let i = 1; i < s.points.length; i++) assert.ok(dist(s.points[i - 1], s.points[i]) <= 1 / 23 + 0.002, id);
    // In one go it is the same shape as side by side.
    assert.ok(Math.abs(pathLength(whole(id)) - points(id).reduce((a, p) => a + pathLength(p), 0)) < 0.01, id);
  }
  for (const [id, n] of [['shape-square', 4], ['shape-triangle', 3]]) {
    const lengths = points(id).map(pathLength);
    assert.equal(lengths.length, n);
    assert.ok(Math.max(...lengths) - Math.min(...lengths) < 0.02, id);
  }
});

test('a child\'s wobbly trace finishes a shape: side by side in any order, any side the other way, or all in one go', () => {
  const rnd = seeded(5);
  const shaky = (pts) => wobble([pts], 0.03, rnd)[0];
  for (const id of TRACE_SHAPES) {
    const parts = points(id);
    for (const order of orders(parts.length)) {
      assert.ok(traced(id, order.map((k) => shaky(parts[k]))), `${id} ${order}`);
      assert.ok(traced(id, order.map((k, i) => shaky(i % 2 ? parts[k] : [...parts[k]].reverse()))), `${id} ${order}, some the other way`);
    }
    assert.ok(traced(id, [shaky(whole(id))]), `${id} in one go`);
    assert.ok(traced(id, [shaky([...whole(id)].reverse())]), `${id} in one go, the other way`);
  }
});

test('a scribble, a half shape, a side left out or another shape does not finish it', () => {
  for (const id of TRACE_SHAPES) {
    const [x, y] = whole(id)[0];
    assert.equal(traced(id, [Array.from({ length: 90 }, (_, k) => [x + 0.15 * Math.sin(k * 1.9), y + 0.15 * Math.cos(k * 2.3)])]), false, id);
    assert.equal(traced(id, [whole(id).slice(0, Math.floor(whole(id).length / 2))]), false, id);
    for (const other of TRACE_SHAPES) if (other !== id) assert.equal(traced(id, [whole(other)]), false, `${id} drawn as ${other}`);
  }
  for (const id of ['shape-square', 'shape-triangle']) assert.equal(traced(id, points(id).slice(1)), false, id);
});

test('the shape sorter opens a page of three shapes and the matching game; each leads back to it', () => {
  const page = openFromHome('shapes');
  assert.deepEqual(page, { screen: 'shapes' });
  assert.deepEqual(cornerButtons(page), { home: true, back: true, music: true, switch: false, showme: false });
  assert.equal(tuneFor('shapes'), 'board');
  for (const id of TRACE_SHAPES) {
    const write = navigate(page, { type: 'openShape', id });
    assert.deepEqual(write, { screen: 'write', char: id, book: 'shapes' });
    assert.deepEqual(navigate(write, { type: 'letterDone' }), page);
    assert.deepEqual(navigate(write, { type: 'home' }), { screen: 'shelf' });
    assert.equal(bookOf(id), 'shapes');
  }
  assert.equal(navigate(page, { type: 'openShape', id: 'A' }), page);
  const match = navigate(page, { type: 'openShapeMatch' });
  assert.deepEqual(match, { screen: 'play', game: 'shapes', from: 'shapes' });
  assert.deepEqual(navigate(match, { type: 'back' }), page);
  assert.deepEqual(navigate(match, { type: 'gameDone' }), page);
  assert.deepEqual(navigate(page, { type: 'back' }), { screen: 'room', room: 'learn' });
  // From the games shelf, the same set still goes back to the shelf's menu.
  assert.deepEqual(navigate({ screen: 'play', game: 'shapes' }, { type: 'back' }), { screen: 'games', kind: 'match' });
});

test('a shape is no letter: no writing lines, on no board, never up for review', () => {
  for (const id of TRACE_SHAPES) {
    assert.deepEqual(linesFor(shapeChar(id)), []);
    assert.ok(isShape(id) && !BOARD_ORDER.includes(id));
  }
  assert.equal(isShape('O'), false);
  assert.equal(shapeChar('O'), null);
});
