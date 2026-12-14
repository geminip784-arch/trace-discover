// Slice 5U: the help ladder (start dot, dotted letter, then Jugnu's help),
// and Jugnu's letter laid over hers (a letter's copy round in reviews).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ladderLevel, LADDER, HELPER } from '../src/progress.js';
import { modelOverHers } from '../src/copy.js';
import { charFile } from '../src/session.js';

const load = (id) => JSON.parse(readFileSync(new URL(`../data/chars/${charFile(id)}.json`, import.meta.url)));

test('the ladder: no help, then the start dots, then the dotted letter', () => {
  assert.deepEqual(LADDER, [3, 2, 1]);
  assert.equal(ladderLevel(0), 3);
  assert.equal(ladderLevel(1), 2);
  assert.equal(ladderLevel(2), 1);
  assert.equal(ladderLevel(5), 1);
});

test('in a review the ladder never gives less help than her helper level', () => {
  assert.equal(ladderLevel(0, 1), 1);
  assert.equal(ladderLevel(0, 2), 2);
  assert.equal(ladderLevel(1, 2), 2);
  assert.equal(ladderLevel(2, 2), 1);
  assert.equal(ladderLevel(0, HELPER.top), 3);
});

test("Jugnu's letter is laid over hers, near her ink", () => {
  const L = load('L');
  // Her L: bigger and to the right of the model.
  const hers = L.strokes.map((s) => s.points.map(([x, y]) => [x * 1.2 + 0.4, y * 1.1 - 0.05]));
  const over = modelOverHers(hers, L);
  assert.ok(over, 'laid over');
  assert.equal(over.length, L.strokes.filter((s) => s.kind === 'line').length);
  const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.12;
  over.forEach((pts, i) => {
    assert.ok(near(pts[0], hers[i][0]), `stroke ${i} starts on hers`);
    assert.ok(near(pts.at(-1), hers[i].at(-1)), `stroke ${i} ends on hers`);
  });
});

test('nothing to lay over: no letter', () => {
  assert.equal(modelOverHers([], load('L')), null);
});

test('a passing copy a little small or big gets a kind word, never a diagnosis', async () => {
  const { copyNote } = await import('../src/notes.js');
  assert.equal(copyNote({ ok: true, sizeHint: 'too-small' }), 'Well done! Next time, a little bigger.');
  assert.equal(copyNote({ ok: true, sizeHint: 'too-big' }), 'Well done! Next time, a little smaller.');
  assert.equal(copyNote({ ok: true, sizeHint: null }), null);
  assert.equal(copyNote({ ok: true, sizeHint: 'too-big', habits: { usual: false } }), 'Well done! Here is the usual way.');
});
