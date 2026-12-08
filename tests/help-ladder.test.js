// Slice 5U: the help ladder (start dot, dotted letter, then Jugnu's help),
// Jugnu's letter laid over hers, and the longer pause while a letter of her
// name is half written.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ladderLevel, LADDER, HELPER } from '../src/progress.js';
import { modelOverHers } from '../src/copy.js';
import { nameWaitMs } from '../src/name-copy.js';
import { nameOf, placeInSlots } from '../src/name.js';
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

test('a half-written letter of her name waits longer before judging', () => {
  const chars = nameOf('Sara').letters.map(load);
  const letters = placeInSlots(chars); // as her name's pages place it
  const opts = { short: 3000, long: 5000 };
  const placed = (k, n = 9) => letters[k].strokes.slice(0, n).map((s) => s.points);
  const whole = [0, 1, 2, 3].flatMap((k) => placed(k));
  assert.equal(nameWaitMs(whole, letters, opts), 3000, 'whole name: the usual pause');
  assert.equal(nameWaitMs([], letters, opts), 3000);
  // E-like: her name's first letter S is one stroke; use a two-stroke letter where present.
  const multi = chars.findIndex((c) => c.strokes.filter((s) => s.kind === 'line').length > 1);
  assert.ok(multi >= 0, 'a letter of two strokes');
  {
    const half = [...[...Array(multi).keys()].flatMap((k) => placed(k)), ...placed(multi, 1)];
    assert.equal(nameWaitMs(half, letters, opts), 5000, 'a letter half written: the longer pause');
  }
});

test('a passing copy a little small or big gets a kind word, never a diagnosis', async () => {
  const { copyNote, nameCopyNote } = await import('../src/notes.js');
  assert.equal(copyNote({ ok: true, sizeHint: 'too-small' }), 'Well done! Next time, a little bigger.');
  assert.equal(copyNote({ ok: true, sizeHint: 'too-big' }), 'Well done! Next time, a little smaller.');
  assert.equal(copyNote({ ok: true, sizeHint: null }), null);
  assert.equal(copyNote({ ok: true, sizeHint: 'too-big', habits: { usual: false } }), 'Well done! Here is the usual way.');
  assert.equal(nameCopyNote({ ok: true, letters: [{ result: { ok: true } }, { result: { ok: true, sizeHint: 'too-small' } }] }, ['S', 'a']), 'Well done! Next time, a little bigger.');
});
