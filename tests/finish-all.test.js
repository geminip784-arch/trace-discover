// Run: node --test tests/finish-all.test.js
// Slice 5P, bug 1: every character, in every one of its stroke plans, finishes
// and moves on: in the single-letter rounds, in her name's rounds, and on the
// practice pages (a letter's and her name's). M in one stroke from the
// bottom (its plan 3) is checked on each by name. Any rescue (src/rescue.js)
// fails the test: the safety net must never be what moves her on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MANIFEST, SCREENS, load, planCount, planStrokes, spaceLetters, herStroke, planTries,
  singleRounds, nameTracing, practicePages,
} from './screens-sim.js';
import { planChar } from '../src/variants.js';
import { startTrace, shownTraceChar, stageForRound } from '../src/progress.js';
import { nameLayout, nameWidth } from '../src/name.js';
import { DEFAULTS, withMinLeeway } from '../src/geometry.js';

const noRescue = (out, what) => assert.deepEqual(out.fired, [], `${what}: rescued ${JSON.stringify(out.fired)}`);
const M = load('M');
const ONE_STROKE = 2; // M's plan 3: one stroke from the bottom left

test('the bug: M finished in its one-stroke plan never leaves "plan 3" for the next letter', () => {
  const i = load('i');
  assert.doesNotThrow(() => planChar(i, ONE_STROKE)); // a plan i does not have is its default plan
  assert.deepEqual(planChar(i, ONE_STROKE).strokes, i.strokes);
  const trace = { ...startTrace(M, 1), following: [{ plan: ONE_STROKE, done: [true] }] };
  // The finished M's trace never decides how the i is drawn.
  assert.deepEqual(shownTraceChar(trace, { ...i, index: 1 }).strokes, i.strokes);
  assert.deepEqual(shownTraceChar(trace, M).strokes, planStrokes(M, ONE_STROKE));
});

test('single-letter rounds: every character finishes rounds 1 and 2 in every plan, with no rescue', () => {
  for (const id of MANIFEST) {
    const char = load(id);
    for (let p = 0; p < planCount(char); p++) {
      const out = singleRounds(char, () => planTries(char, p));
      noRescue(out, `${id} plan ${p + 1}`);
      assert.ok(out.done, `${id} plan ${p + 1}`);
    }
  }
});

test('M in one stroke from the bottom left finishes in the single-letter rounds and on the practice pages (a letter\'s and her name\'s)', () => {
  assert.equal(planStrokes(M, ONE_STROKE).length, 1);
  const tries = planTries(M, ONE_STROKE);
  const single = singleRounds(M, () => tries);
  noRescue(single, 'rounds');
  assert.ok(single.done);
  for (const screen of SCREENS) {
    // Her one-stroke M on page 2 covers the guide too (any order or direction counts there).
    const page = practicePages(['M'], () => tries, { screen, guideStrokes: () => planStrokes(M, ONE_STROKE).map((s) => herStroke(s)) });
    noRescue(page, `practice ${screen}`);
    assert.ok(page.done, `practice pages ${screen}`);
    // Her name's practice pages: a made-up name starting with M (its first letter then i, with fewer plans).
    const named = practicePages(['M', 'i', 'a'], (i, c) => planTries(c, i === 0 ? ONE_STROKE : 0), { screen, name: true });
    noRescue(named, `name practice ${screen}`);
    assert.ok(named.done);
  }
});

// Made-up names: every capital first, then every small letter, each traced in each of its plans.
const NAMES = [
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => [c, 'i', 'a']),
  ...'abcdefghijklmnopqrstuvwxyz'.split('').map((c) => ['M', c, 'i']),
];

test("her name's rounds: every letter in every plan, then the next letter, with no rescue (both rounds)", () => {
  for (const ids of NAMES) {
    const placed = spaceLetters(ids.map(load));
    const [w, h] = SCREENS[0];
    const cfg = withMinLeeway(DEFAULTS, nameLayout(w, h, nameWidth(placed)).unit);
    const most = Math.max(...placed.map((c) => planCount(c)));
    for (let p = 0; p < most; p++) {
      // Letter i in plan p (or its last plan), so every letter meets a neighbour with fewer plans.
      const tries = (round, i) => planTries(placed[i], Math.min(p, planCount(placed[i]) - 1));
      const out = nameTracing(placed, (round) => stageForRound(round, 2), tries, { cfg, rounds: 2 });
      noRescue(out, `${ids.join('')} plan ${p + 1}`);
    }
  }
});

test('practice pages: every character, page 1 traced in every plan, page 2 covered in that plan, finishes with no rescue', () => {
  for (const id of MANIFEST) {
    const char = load(id);
    for (let p = 0; p < planCount(char); p++) {
      const out = practicePages([id], () => planTries(char, p), { guideStrokes: () => planStrokes(char, p).map((s) => herStroke(s)) });
      noRescue(out, `${id} plan ${p + 1}`);
      assert.ok(out.done, `${id} plan ${p + 1}`);
    }
  }
});

test("her name's practice pages: page 1 traced in every plan (letters with fewer plans after it), with no rescue", () => {
  for (const ids of NAMES.slice(0, 26)) { // every capital first
    const most = planCount(load(ids[0]));
    for (let p = 0; p < most; p++) {
      const out = practicePages(ids, (i, c) => planTries(c, i === 0 ? p : 0), { name: true });
      noRescue(out, `${ids.join('')} plan ${p + 1}`);
      assert.ok(out.done, `${ids.join('')} plan ${p + 1}`);
    }
  }
});

test('herStroke: a dot is a tap, a mark a tap at its middle (round 2: the little ṭ drawn)', () => {
  const tte = load('ur-tte');
  const mark = tte.strokes.find((s) => s.kind === 'mark');
  assert.equal(herStroke(mark, 1).length, 1);
  assert.ok(herStroke(mark, 2).length > 1);
});
