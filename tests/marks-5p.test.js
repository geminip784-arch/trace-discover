// Run: node --test tests/marks-5p.test.js
// Slice 5P, bugs 2, 3 and 5: Urdu marks count by their place on every tracing
// screen, on both screen sizes. A tap right on the madd's glowing dot (آ) or the
// little ṭ (ٹ ڈ ڑ), or a small stroke there, counts in round 1 and on the
// practice pages' page 1; it is never "Start at the glowing dot". From round 2 the
// little ṭ must be a small drawn mark (a lone tap: "Draw the little mark."),
// the madd stays a tap. ک and گ: their small top strokes are short lines, and a
// short stroke along them counts. The grey parent line never takes a touch.
// English letters and numbers are untouched (tests/t-unchanged.test.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, read, SCREENS, planCount, planStrokes, herStroke, practicePages } from './screens-sim.js';
import { planCandidates, startsOk, scoreMark, markCentre, DRAWN_MARKS } from '../src/variants.js';
import { startTrace, traceLift } from '../src/progress.js';
import { DEFAULTS, withMinLeeway } from '../src/geometry.js';
import { writingLayout } from '../src/render.js';
import { traceNote } from '../src/notes.js';

const MARKED = ['ur-alif-madd', 'ur-tte', 'ur-ddal', 'ur-rre'];

// Every screen's tolerances on both screens: the single-letter rounds (the
// defaults) and the practice pages' page 1 (the 45 px floor at its unit).
function screens(char) {
  return SCREENS.flatMap(([w, h]) => [
    { name: `rounds ${w}x${h}`, cfg: DEFAULTS },
    { name: `practice ${w}x${h}`, cfg: withMinLeeway(DEFAULTS, writingLayout(w, h, char, false).layout.unit) },
  ]);
}

// Her tries on the mark of `char`, once the body is traced.
const wiggle = ([x, y], d = 0.06) => [[x - d, y], [x, y + d / 3], [x + d, y], [x + d / 2, y - d / 3]];
const TRIES = {
  'tap on the dot': (c) => [c],
  'tap a little off': (c) => [[c[0] + 0.08, c[1] - 0.04]],
  'small stroke': (c) => wiggle(c),
};

// Trace the body (and anything before the mark), then one try on the mark: does the letter finish?
function markTry(char, tryPts, stage, cfg) {
  let t = startTrace(char, stage);
  const score = (c, ref, st) => scoreMark(c, ref, st, cfg);
  for (const s of char.strokes) {
    const points = s.kind === 'mark' ? tryPts(markCentre(s.points)) : herStroke(s, stage);
    const candidates = planCandidates(char, t.following);
    const startOk = startsOk(points[0], candidates, stage, cfg);
    const out = traceLift(t, char, { points, candidates, startOk, score, cfg });
    if (s.kind === 'mark') return { ...out, startOk };
    assert.ok(out.result.ok, `${char.id}: body`);
    t = out.trace;
  }
  throw new Error(`${char.id} has no mark`);
}

test('round 1 and the practice pages\' page 1: a tap or a small stroke on any mark counts, and its start is never wrong', () => {
  for (const id of MARKED) {
    const char = load(id);
    for (const sc of screens(char)) {
      for (const [name, pts] of Object.entries(TRIES)) {
        const out = markTry(char, pts, 1, sc.cfg);
        assert.equal(out.startOk, true, `${id} ${sc.name} ${name}: start`);
        assert.equal(out.result.ok, true, `${id} ${sc.name} ${name}: ${out.result.reason}`);
        assert.equal(out.lift.letterDone, true, `${id} ${sc.name} ${name}: the letter finishes`);
      }
    }
  }
});

test('round 2: the madd is still a tap; the little ṭ needs a small drawn mark, and a lone tap says "Draw the little mark."', () => {
  assert.deepEqual(DRAWN_MARKS, ['small ṭ']);
  for (const sc of screens(load('ur-alif-madd'))) {
    assert.equal(markTry(load('ur-alif-madd'), TRIES['tap on the dot'], 2, sc.cfg).result.ok, true, sc.name);
  }
  for (const id of ['ur-tte', 'ur-ddal', 'ur-rre']) {
    const char = load(id);
    for (const sc of screens(char)) {
      const tap = markTry(char, TRIES['tap on the dot'], 2, sc.cfg);
      assert.equal(tap.result.ok, false, `${id} ${sc.name}`);
      assert.equal(tap.result.reason, 'mark-tap');
      assert.equal(tap.counted, true); // a miss: in the rounds Jugnu still helps after 3, so never stuck
      assert.equal(tap.startOk, true); // in its ring: never "Start at the glowing dot"
      assert.equal(traceNote(tap.result.reason), 'Draw the little mark.');
      assert.equal(markTry(char, TRIES['small stroke'], 2, sc.cfg).result.ok, true, `${id} ${sc.name}: small stroke`);
      // Its own shape counts too.
      const mark = char.strokes.find((s) => s.kind === 'mark');
      assert.equal(markTry(char, () => mark.points, 2, sc.cfg).result.ok, true, `${id} ${sc.name}: its shape`);
    }
  }
});

test('ک and گ: every plan finishes, and a short stroke along گ\'s small top stroke counts on both screens', () => {
  for (const id of ['ur-kaf', 'ur-gaf']) {
    const char = load(id);
    for (let p = 0; p < planCount(char); p++) {
      for (const [w, h] of SCREENS) {
        const out = practicePages([id], () => (k, t) => herStroke(planStrokes(char, p)[Math.min(k, planStrokes(char, p).length - 1)], 1), { screen: [w, h] });
        assert.deepEqual(out.fired, [], `${id} plan ${p + 1}`);
      }
    }
  }
  const gaf = load('ur-gaf');
  const top = gaf.strokes.find((s) => s.part === 'top slant');
  for (const sc of screens(gaf)) {
    const following = [{ plan: 0, done: [true, false] }];
    const candidates = planCandidates(gaf, following);
    assert.ok(startsOk(top.points[0], candidates, 1, sc.cfg), sc.name);
    assert.equal(scoreMark(top.points, candidates[0].points, 1, sc.cfg).ok, true, sc.name);
  }
});

test('bug 3: the آ practice pages move from page 1 to pages 2 and 3 with taps on the madd', () => {
  const char = load('ur-alif-madd');
  for (const screen of SCREENS) {
    const tries = (k, t) => (char.strokes[t.progress.current].kind === 'mark' ? [markCentre(char.strokes[1].points)] : char.strokes[0].points);
    // Page 2: the alif and a tap on the madd cover the guide.
    const out = practicePages(['ur-alif-madd'], () => tries, { screen, guideStrokes: () => [char.strokes[0].points, [markCentre(char.strokes[1].points)]] });
    assert.deepEqual(out.fired, []);
    assert.equal(out.done, true);
    assert.equal(out.pages, 3);
  }
});

test('the grey parent line and the round lights never take a touch', () => {
  const html = read('index.html');
  const rule = (sel) => html.slice(html.indexOf(`${sel} {`), html.indexOf('}', html.indexOf(`${sel} {`)));
  assert.match(rule('#note'), /pointer-events: none/);
  assert.match(rule('#rounds'), /pointer-events: none/);
  assert.doesNotMatch(html, /#note\.game \{[^}]*pointer-events: (auto|all)/);
});
