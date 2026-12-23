// Run: node --test tests/marks-5p.test.js
// Slice 5P, bugs 2, 3 and 5: Urdu marks finish the letter on every tracing screen,
// on both screen sizes, and a stroke on the mark is never "Start at the glowing
// dot". Since the family test (December 2026) a mark is judged by its shape too
// (src/mark-shape.js, tests/mark-shape.test.js): a tap or a straight line never
// counts. ک and گ: their small top strokes are short lines, and a short stroke
// along them counts. The grey parent line never takes a touch.
// English letters and numbers are untouched (tests/t-unchanged.test.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, read, SCREENS, planCount, planStrokes, herStroke, practicePages } from './screens-sim.js';
import { planCandidates, startsOk, scoreMark, markCentre } from '../src/variants.js';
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

// Her tries on the mark of `char` (its points, and their middle), once the body is traced.
const grown = (pts, c, k, dx = 0, dy = 0) => pts.map(([x, y]) => [c[0] + (x - c[0]) * k + dx, c[1] + (y - c[1]) * k + dy]);
const GOOD = {
  'its shape': (c, pts) => pts,
  'half as big again': (c, pts) => grown(pts, c, 1.5),
  'small, a little off': (c, pts) => grown(pts, c, 0.7, 0.08, -0.04),
};
const WRONG = {
  tap: [(c) => [c], 'mark-tap'],
  'tiny stroke': [([x, y]) => [[x - 0.03, y], [x, y + 0.02], [x + 0.03, y]], 'mark-tap'],
};

// Trace the body (and anything before the mark), then one try on the mark: does the letter finish?
function markTry(char, tryPts, stage, cfg) {
  let t = startTrace(char, stage);
  const score = (c, ref, st) => scoreMark(c, ref, st, cfg);
  for (const s of char.strokes) {
    const points = s.kind === 'mark' ? tryPts(markCentre(s.points), s.points) : herStroke(s);
    const candidates = planCandidates(char, t.following);
    const startOk = startsOk(points[0], candidates, stage, cfg);
    const out = traceLift(t, char, { points, candidates, startOk, score, cfg });
    if (s.kind === 'mark') return { ...out, startOk };
    assert.ok(out.result.ok, `${char.id}: body`);
    t = out.trace;
  }
  throw new Error(`${char.id} has no mark`);
}

test('a mark drawn in its shape, larger, smaller or a little off, finishes the letter in every round and on page 1; its start is never wrong', () => {
  for (const id of MARKED) {
    const char = load(id);
    for (const stage of [1, 2]) {
      for (const sc of screens(char)) {
        for (const [name, pts] of Object.entries(GOOD)) {
          const out = markTry(char, pts, stage, sc.cfg);
          assert.equal(out.startOk, true, `${id} ${sc.name} ${name}: start`);
          assert.equal(out.result.ok, true, `${id} ${sc.name} ${name}: ${out.result.reason}`);
          assert.equal(out.lift.letterDone, true, `${id} ${sc.name} ${name}: the letter finishes`);
        }
      }
    }
  }
});

test('a tap on a mark says "Draw the little mark.", in round 1 too, and is a miss: Jugnu still helps after 3', () => {
  for (const id of MARKED) {
    const char = load(id);
    for (const stage of [1, 2]) {
      for (const sc of screens(char)) {
        for (const [name, [pts, reason]] of Object.entries(WRONG)) {
          const out = markTry(char, pts, stage, sc.cfg);
          assert.deepEqual([out.result.ok, out.result.reason, out.counted, out.startOk], [false, reason, true, true], `${id} ${sc.name} ${name}`);
          assert.equal(traceNote(out.result.reason), 'Draw the little mark.');
        }
      }
    }
  }
});

test('ک and گ: every plan finishes, and a short stroke along گ\'s small top stroke counts on both screens', () => {
  for (const id of ['ur-kaf', 'ur-gaf']) {
    const char = load(id);
    for (let p = 0; p < planCount(char); p++) {
      for (const [w, h] of SCREENS) {
        const out = practicePages([id], () => (k, t) => herStroke(planStrokes(char, p)[Math.min(k, planStrokes(char, p).length - 1)]), { screen: [w, h] });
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

test('bug 3: the آ practice pages move from page 1 to pages 2 and 3 with the madd drawn', () => {
  const char = load('ur-alif-madd');
  for (const screen of SCREENS) {
    const tries = (k, t) => char.strokes[t.progress.current].points;
    // Page 2: the alif and the madd cover the guide.
    const out = practicePages(['ur-alif-madd'], () => tries, { screen, guideStrokes: () => char.strokes.map((s) => s.points) });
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
