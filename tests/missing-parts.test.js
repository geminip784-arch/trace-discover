// Run: node --test tests/missing-parts.test.js
// Slice 5T, bug 1: a copy that leaves out any stroke, dot or mark never counts.
// On the A practice page a Λ (an A with no bar) passed: a wobbly slant's ink at
// the bar's height was given to the bar, and both ends covered 67% of it.
// For every character with more than one stroke (capitals, lowercase, digits,
// 10 to 20 and Urdu), in every allowed plan, written by child-like wobbly hands:
// each single stroke left out fails, and the complete copy passes.
// The same judge (src/copy.js scoreCopy) marks practice pages, review copies and
// each letter of a name copy (src/name-copy.js), so this covers all three.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scoreCopy, compareIds, copyShow, partOnHers, refBox, DIRECTION, COPY_MATCH } from '../src/copy.js';
import { copyNote } from '../src/notes.js';
import { planCount, planStrokes } from '../src/variants.js';
import { nearestOnPath } from '../src/geometry.js';
import { charFile } from '../src/session.js';

const load = (id) => JSON.parse(readFileSync(new URL(`../data/chars/${charFile(id)}.json`, import.meta.url), 'utf8'));
const ALL = JSON.parse(readFileSync(new URL('../data/chars/index.json', import.meta.url), 'utf8'));
const CHARS = Object.fromEntries(ALL.map((id) => [id, load(id)]));
const othersOf = (id) => compareIds(id).filter((i) => i !== id).map((i) => CHARS[i]).filter(Boolean);
const judge = (id, strokes) => scoreCopy(strokes, CHARS[id], { others: othersOf(id) });

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// A child's hand: each stroke sits a little off its place (up to `shift`),
// drifts slowly off its line (up to `amp`) and shakes a little. A dot is a tap
// (one point) a little off its place.
const HANDS = [{ amp: 0.03, shift: 0.02 }, { amp: 0.04, shift: 0.015 }];
function childStrokes(strokes, hand, rnd) {
  return strokes.map((s) => {
    const dx = (rnd() - 0.5) * 2 * hand.shift;
    const dy = (rnd() - 0.5) * 2 * hand.shift;
    if (s.kind === 'dot') return [[s.points[0][0] + dx, s.points[0][1] + dy]];
    const phase = rnd() * 6;
    let along = 0;
    return s.points.map(([x, y], i) => {
      if (i > 0) along += Math.hypot(x - s.points[i - 1][0], y - s.points[i - 1][1]);
      return [
        x + dx + hand.amp * Math.sin(along * 9 + phase) + 0.008 * (rnd() - 0.5),
        y + dy + hand.amp * Math.cos(along * 7 + phase) + 0.008 * (rnd() - 0.5),
      ];
    });
  });
}

// A stroke the others draw back over almost whole (n's stick, when the arch
// runs up it again): leaving it out changes nothing anyone can see.
function drawnOver(strokes, k) {
  const s = strokes[k];
  if (s.kind !== 'line') return false;
  const rest = strokes.filter((x, j) => j !== k && x.kind === 'line').map((x) => x.points);
  if (rest.length === 0) return false;
  const near = s.points.filter((p) => rest.some((r) => nearestOnPath(p, r).distance <= 0.04)).length;
  return near / s.points.length >= 0.9;
}

// One known, measured exception (Slice 5T; 6 to 15 in 50 hands at wobble 0.02 to 0.04):
// u without its stick. The cup's own curve runs within a child's wobble of the
// stick's short tail, so a u written as a cup cannot be told from a whole u.
// Closing it would refuse real crude K, E and M copies (tests/crude.test.js).
// Written up in docs/ideas.md.
const KNOWN_LEAKS = [/^u plan \d+ without stick/,
  // Slice 5U: a 1 written as a plain stick is accepted (approved), alone and in 10 to 19.
  /^1\d? plan \d+ without flag/];
// Complete copies the judge already refused before Slice 5T at this wobble
// (B in one stroke: the same crude B as tests/crude.test.js KNOWN_FAIL).
// ء in two strokes at the heaviest wobble: 10 in 100 refused, before Slice 5T too (docs/ideas.md).
const KNOWN_REFUSED = [/^B plan 2 /, /^ur-hamza plan 2 \(amp 0\.04\)/,
  // Slice 5U: the new stroke plans (D E F P R f 5) moved this test's random hands along;
  // the judge from before Slice 5U refuses this same q too (read as 9: its round
  // left open where the stick meets it). docs/ideas.md.
  /^q plan 2 \(amp 0\.04\): looks-like/];

const MULTI = ALL.filter((id) => Array.from({ length: planCount(CHARS[id]) }, (_, p) => planStrokes(CHARS[id], p).length).some((n) => n > 1));

test('every character with more than one stroke is in the check: capitals, lowercase, digits, 10 to 20 and Urdu', () => {
  for (const id of ['A', 'E', 'H', 'a', 'm', 'i', '4', '14', 'ur-be', 'ur-kaf', 'ur-alif-madd', 'ur-tte']) assert.ok(MULTI.includes(id), id);
  assert.ok(MULTI.length > 80, `${MULTI.length} characters`);
});

test('each single stroke, dot or mark left out fails, in every plan, written by child-like hands', () => {
  const rnd = seeded(5);
  const passed = [];
  let cases = 0;
  for (const id of MULTI) {
    for (let p = 0; p < planCount(CHARS[id]); p++) {
      const strokes = planStrokes(CHARS[id], p);
      if (strokes.length < 2) continue;
      strokes.forEach((s, k) => {
        if (drawnOver(strokes, k)) return;
        const rest = strokes.filter((_, j) => j !== k);
        for (const hand of HANDS) {
          cases += 1;
          const r = judge(id, childStrokes(rest, hand, rnd));
          if (r.ok) passed.push(`${id} plan ${p + 1} without ${s.part ?? s.kind} (amp ${hand.amp})`);
        }
      });
    }
  }
  assert.deepEqual(passed.filter((x) => !KNOWN_LEAKS.some((k) => k.test(x))), [], `${passed.length} of ${cases} copies with a stroke left out passed`);
  assert.ok(cases > 500, `${cases} cases`);
});

test('the complete copy passes, in every plan, written by the same child-like hands', () => {
  const rnd = seeded(6);
  const failed = [];
  for (const id of MULTI) {
    for (let p = 0; p < planCount(CHARS[id]); p++) {
      for (const hand of HANDS) {
        const r = judge(id, childStrokes(planStrokes(CHARS[id], p), hand, rnd));
        if (!r.ok) failed.push(`${id} plan ${p + 1} (amp ${hand.amp}): ${r.reason}`);
      }
    }
  }
  assert.deepEqual(failed.filter((x) => !KNOWN_REFUSED.some((k) => k.test(x))), []);
});

test('the letters from the tablet test never pass with a part left out: A, H, E, 4 and 14, every hand', () => {
  const rnd = seeded(9);
  for (const [id, k] of [['A', 2], ['H', 2], ['E', 0], ['E', 2], ['4', 2], ['G', 1], ['B', 0], ['14', 4]]) {
    for (let t = 0; t < 12; t++) {
      const hand = { amp: 0.015 + 0.025 * rnd(), shift: 0.02 * rnd() };
      const r = judge(id, childStrokes(planStrokes(CHARS[id], 0).filter((_, j) => j !== k), hand, rnd));
      assert.equal(r.ok, false, `${id} without stroke ${k + 1}`);
    }
  }
});

test('A written as Λ: refused, with a kind line, Jugnu draws the bar, and the hint shows where it goes on her letter', () => {
  const A = CHARS.A;
  const rnd = seeded(7);
  // Her Λ, bigger than the model and further along the lines.
  const legs = childStrokes(A.strokes.slice(0, 2), HANDS[1], rnd).map((pts) => pts.map(([x, y]) => [x * 1.15 + 2, y * 1.15 - 0.05]));
  const r = judge('A', legs);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'missing-stroke');
  assert.equal(r.missing.part, 'bar');
  assert.equal(copyNote(r), 'Almost! Add the missing bar.');
  assert.equal(copyShow(r), 'part');
  // The hint on her letter: the bar at the height of her legs' middle, between them.
  const hint = r.missing.onHers;
  assert.ok(hint && hint.length > 1);
  const ys = hint.map((p) => p[1]);
  const xs = hint.map((p) => p[0]);
  const mid = 0.5 * 1.15 - 0.05;
  assert.ok(Math.abs(ys.reduce((a, b) => a + b, 0) / ys.length - mid) < 0.08, `bar at ${ys[0]}`);
  assert.ok(Math.min(...xs) > 2.1 && Math.max(...xs) < 2.8, `bar from ${Math.min(...xs)} to ${Math.max(...xs)}`);
});

test('a missing part is mapped back onto her letter exactly when she wrote the model itself, moved and scaled', () => {
  const E = CHARS.E;
  const moved = (pts) => pts.map(([x, y]) => [x * 0.9 + 1, y * 0.9 + 0.1]);
  const back = partOnHers(E.strokes.map((s) => moved(s.points)), E, E.strokes[2].points);
  const want = moved(E.strokes[2].points);
  back.forEach((p, i) => assert.ok(Math.hypot(p[0] - want[i][0], p[1] - want[i][1]) < 0.02));
  assert.ok(refBox(E));
});

test('round letters with wobbly curves are not refused for "direction": direction is judged locally along a curve', () => {
  const rnd = seeded(8);
  for (const id of ['C', 'O', 'S', 'B', 'R', 'D', 'G', 'P', 'Q', 'J', 'U', 'c', 'e', 'o', 's', 'ur-noon', 'ur-seen', 'ur-ain', 'ur-jeem', 'ur-meem']) {
    for (let p = 0; p < planCount(CHARS[id]); p++) {
      for (const hand of [{ amp: 0.04, shift: 0.015 }, { amp: 0.035, shift: 0.02 }]) {
        const r = judge(id, childStrokes(planStrokes(CHARS[id], p), hand, rnd));
        assert.ok(r.ok, `${id} plan ${p + 1}: ${r.reason}`);
      }
    }
  }
  assert.equal(DIRECTION.maxAngle, 45);
  assert.ok(COPY_MATCH.maxGap > 0);
});
