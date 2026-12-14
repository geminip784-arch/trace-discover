// Run: node --test tests/fuzz-rounds.test.js
// Slice 5P, bug 4: random strokes across every character, on every tracing
// screen (single-letter rounds, her name's rounds, the practice pages' page 1,
// a letter's and her name's): no round ever gets stuck. Good strokes in any plan,
// shaky ones, ones traced the other way, scribbles, taps and half strokes, in a
// fixed random order (a seed), so a failure can be run again. A round finishes
// because her strokes count or because Jugnu helps after 3 misses (never on the
// practice pages: there only her strokes finish it); any rescue
// (src/rescue.js) fails the test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MANIFEST, SCREENS, load, planCount, planStrokes, spaceLetters, herStroke,
  singleRounds, nameTracing, practicePages,
} from './screens-sim.js';
import { stageForRound } from '../src/progress.js';
import { nameLayout, nameWidth } from '../src/name.js';
import { DEFAULTS, withMinLeeway } from '../src/geometry.js';

// A small seeded random number generator (mulberry32).
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Her k-th try: drawn from what she might do, near the letter (letter units).
function randomTries(char, rnd) {
  const plans = Array.from({ length: planCount(char) }, (_, p) => planStrokes(char, p));
  const xs = char.strokes.flatMap((s) => s.points.map((p) => p[0]));
  const x0 = Math.min(...xs) - 0.2;
  const x1 = Math.max(...xs) + 0.2;
  const shake = (pts, a) => pts.map(([x, y], i) => [x + a * Math.sin(i * 0.9 + rnd() * 6), y + a * Math.cos(i * 0.7 + rnd() * 6)]);
  return (k, t) => {
    const plan = plans[Math.floor(rnd() * plans.length)];
    const next = t.progress.current < plan.length ? plan[Math.min(t.progress.current, plan.length - 1)] : plan[plan.length - 1];
    const good = herStroke(next, t.progress.stage);
    const r = rnd();
    if (r < 0.35) return good;
    if (r < 0.5) return shake(good.length > 1 ? good : [good[0], good[0]], 0.02 + rnd() * 0.12);
    if (r < 0.6) return [...good].reverse();
    if (r < 0.7) return good.slice(0, Math.max(1, Math.ceil(good.length / 2)));
    if (r < 0.8) return [[x0 + rnd() * (x1 - x0), rnd() * 1.4]]; // a tap anywhere
    // A scribble.
    const n = 4 + Math.floor(rnd() * 20);
    let p = [x0 + rnd() * (x1 - x0), rnd() * 1.4];
    return Array.from({ length: n }, () => (p = [p[0] + (rnd() - 0.5) * 0.3, p[1] + (rnd() - 0.5) * 0.3]));
  };
}

const noRescue = (out, what) => assert.deepEqual(out.fired, [], `${what}: rescued ${JSON.stringify(out.fired)}`);
const SEEDS = [1, 7, 42];

test('fuzz: single-letter rounds, every character, random strokes: never stuck, never rescued', () => {
  for (const seed of SEEDS) {
    const rnd = seeded(seed);
    for (const id of MANIFEST) {
      const char = load(id);
      const out = singleRounds(char, () => randomTries(char, rnd));
      noRescue(out, `seed ${seed} ${id}`);
      assert.ok(out.done, `seed ${seed} ${id}`);
    }
  }
});

test('fuzz: practice pages page 1, every character, both screens: never stuck, never rescued', () => {
  for (const seed of SEEDS) {
    const rnd = seeded(seed * 31);
    for (const id of MANIFEST) {
      const char = load(id);
      const screen = SCREENS[seed % 2];
      const out = practicePages([id], () => randomTries(char, rnd), { screen });
      noRescue(out, `seed ${seed} ${id}`);
      assert.ok(out.done, `seed ${seed} ${id}`);
    }
  }
});

test("fuzz: her name's rounds and her name's practice pages, made-up names: never stuck, never rescued", () => {
  const rnd = seeded(2026);
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  for (let n = 0; n < 40; n++) {
    const len = 2 + Math.floor(rnd() * 6);
    const ids = Array.from({ length: len }, (_, i) => (i === 0 ? letters[Math.floor(rnd() * 26)].toUpperCase() : letters[Math.floor(rnd() * 26)]));
    const placed = spaceLetters(ids.map(load));
    const cfg = withMinLeeway(DEFAULTS, nameLayout(...SCREENS[n % 2], nameWidth(placed)).unit);
    const out = nameTracing(placed, (round) => stageForRound(round, 2), (round, i) => randomTries(placed[i], rnd), { cfg, rounds: 2 });
    noRescue(out, ids.join(''));
    if (n % 4 === 0) noRescue(practicePages(ids, (i, c) => randomTries(c, rnd), { name: true }), `${ids.join('')} practice`);
  }
});
