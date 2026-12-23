// Run: node --test tests/urdu-band.test.js
// Slice 10G: the Urdu writing band, as in her school workbook. Every Urdu
// screen shows two lines (top 0.5, bottom 1) instead of the four English ones;
// the letters sit in the band (bodies fill it, tails drop below it, ا ل and
// ط's stem start on its top line, the madd and the slants of ک گ go above).
// Tests per letter group (body only, tail, tall, marks), the old shapes and
// stroke orders she may have learned, and Jugnu kept clear of آ's madd.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { URDU_GLYPHS } from '../data/glyphs.js';
import { glyphCharacter } from '../src/glyph-points.js';
import { scoreCopy, copyShow, POSITION, POSITION_LINES, positionLines, childShapes } from '../src/copy.js';
import { LINES, URDU_LINES, URDU_BAND, linesFor } from '../src/render.js';
import { DEFAULTS, scoreStroke } from '../src/geometry.js';
import {
  planCount, planStrokes, startPlans, planCandidates, advancePlans, shownPlan, pickCandidate, scoreMark, markRings,
} from '../src/variants.js';
import { initialState, applyLift, applyPlanPass, isLetterDone } from '../src/progress.js';
import { perchFor, PERCH, jugnuBox, boxMeetsRing } from '../src/jugnu.js';
import { charFile, URDU } from '../src/session.js';

const CHARS = Object.entries(URDU_GLYPHS).map(([id, g]) => glyphCharacter(id, g));
const C = Object.fromEntries(CHARS.map((c) => [c.id, c]));
const judge = (id, strokes) => scoreCopy(strokes, C[id], { others: CHARS });
const body = (id) => C[id].strokes.filter((s) => s.kind === 'line').map((s) => s.points);
const taps = (id) => C[id].strokes.filter((s) => s.kind === 'dot').map((s) => [s.points[0]]);
const marks = (id) => C[id].strokes.filter((s) => s.kind === 'mark').map((s) => s.points);
const copyOf = (id) => [...body(id), ...marks(id), ...taps(id)];
const ys = (strokes) => strokes.flat().map((p) => p[1]);
const move = (strokes, dy) => strokes.map((pts) => pts.map(([x, y]) => [x, y + dy]));

// The letters as they were before this slice (our own generated files, kept as a fixture).
const OLD = JSON.parse(readFileSync(new URL('./fixtures/urdu-tall-before-10g.json', import.meta.url), 'utf8')).letters;

// ---- the lines ----

test('Urdu screens show two solid ruled lines (Slice 5T): blue at the top of the tall letters (0), green the baseline (1)', () => {
  assert.deepEqual(URDU_BAND, { top: 0.5, bottom: 1 }); // a short body reaches about halfway (no line there)
  assert.deepEqual(URDU_LINES.map((l) => [l.y, l.color, l.dash ?? null]), [[0, '#5bb8ff', null], [1, '#4cc25a', null]]);
  assert.equal(linesFor(C['ur-be']), URDU_LINES);
});

test('English keeps its four lines, exactly as before', () => {
  assert.deepEqual(LINES.map((l) => l.y), [0, 0.5, 1, 1.5]);
  assert.equal(linesFor({ script: 'latin' }), LINES);
  assert.equal(linesFor(null), LINES);
  assert.deepEqual(positionLines('position-tail', { script: 'latin' }), POSITION_LINES['position-tail']);
  assert.deepEqual(positionLines('position-tall', { script: 'latin' }), [0, 0.5]);
});

test('every screen that draws an Urdu letter draws its lines by script', () => {
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  assert.match(read('src/game.js'), /drawLines\(els\.lines, layout, linesFor\(char\)\)/);
  assert.match(read('src/game.js'), /positionLines\(result\.reason, char\)/);
  // The practice pages: pages 1 and 2 by script, page 3 by freeLines (the band for an Urdu letter).
  assert.match(read('src/practice-pages.js'), /drawLines\(els\.lines, layout, isName \? undefined : linesFor\(loaded\[0\]\)\)/);
  assert.match(read('src/practice-pages.js'), /drawLines\(els\.lines, layout, freeLines\(placed\)\)/);
  assert.match(read('src/render.js'), /for \(const line of linesFor\(char\)\)/, 'the model card');
  assert.doesNotMatch(read('src/detective-game.js'), /\bLINES\b(?!.*URDU)/, 'Dot Detective draws only the band');
});

// ---- body only: sits in the band, on the bottom line ----

const BODY_ONLY = ['ur-be', 'ur-te', 'ur-dal', 'ur-kaf', 'ur-chhoti-he', 'ur-bari-ye', 'ur-fe'];

test('body only: the letter fills the band and sits on its bottom line; copied, it passes', () => {
  for (const id of BODY_ONLY) {
    const y = ys(body(id));
    assert.ok(Math.max(...y) > 0.9 && Math.max(...y) <= 1 + 1e-9, `${id} on the bottom line`);
    const r = judge(id, copyOf(id));
    assert.ok(r.ok, `${id}: ${r.reason}`);
  }
  // ب fills the band: its tips reach near the top line.
  assert.ok(Math.min(...ys(body('ur-be'))) < 0.5 + 0.05);
});

test('body only: no "below the band" check (a body written a little low still passes)', () => {
  for (const id of ['ur-be', 'ur-dal']) {
    const r = judge(id, move(copyOf(id), 0.2));
    assert.ok(r.ok, `${id} low: ${r.reason}`);
  }
});

// ---- tails: drop below the band, and must dip ----

const TAILS = ['ur-jeem', 'ur-seen', 'ur-lam', 'ur-noon', 'ur-ain', 'ur-chhoti-ye', 'ur-re', 'ur-qaf'];

test('tails drop below the band\'s bottom line, as deep as the workbook (0.2 to 0.45 below)', () => {
  for (const id of TAILS) {
    const below = Math.max(...ys(body(id))) - URDU_BAND.bottom;
    assert.ok(below >= POSITION.urduDipModel && below < 0.45, `${id} (${below.toFixed(2)})`);
  }
});

test('tails: copied, the letter passes; with its tail not dipping, it fails gently and only the bottom line glows', () => {
  for (const id of TAILS) {
    const r = judge(id, copyOf(id));
    assert.ok(r.ok, `${id}: ${r.reason}`);
    // The whole letter raised until its lowest point is just above the bottom line.
    const lift = Math.max(...ys(body(id))) - (URDU_BAND.bottom + POSITION.urduDipBelow - 0.05);
    const high = judge(id, move(copyOf(id), -lift));
    assert.equal(high.reason, 'position-tail', `${id} raised: ${high.reason}`);
    assert.equal(copyShow(high), 'lines', id);
    assert.deepEqual(positionLines(high.reason, C[id]), [URDU_BAND.bottom], id);
  }
});

// ---- tall (Slice 5T): ا ل ط ظ up to the alif line; آ's madd just inside its row ----

const TALL = ['ur-alif', 'ur-lam', 'ur-toe', 'ur-zoe'];
const BAND = JSON.parse(readFileSync(new URL('./fixtures/urdu-band-before-5t.json', import.meta.url), 'utf8')).letters;

test('Slice 5T: the tall letters (ا ل ط ظ ک گ) reach the blue line, the top of the tall letters, never above it', () => {
  for (const id of ['ur-alif', 'ur-lam', 'ur-toe', 'ur-zoe']) assert.ok(Math.abs(Math.min(...ys(body(id)))) < 0.01, id);
  for (const id of ['ur-kaf', 'ur-gaf']) assert.ok(Math.min(...ys(body(id))) >= -1e-9 && Math.min(...ys(body(id))) < 0.2, id);
  // ب's body reaches about halfway up: an alif is about twice as tall.
  assert.ok(Math.abs(Math.min(...ys(body('ur-be'))) - URDU_BAND.top) < 0.1, 'ب about halfway');
});

test('Slice 5T: آ as in her workbook: the madd just inside the top line, the alif from just under it to the baseline', () => {
  const madd = marks('ur-alif-madd');
  assert.ok(Math.min(...ys(madd)) > 0 && Math.min(...ys(madd)) < 0.15, 'just inside the top line');
  const alif = body('ur-alif-madd');
  assert.ok(Math.min(...ys(alif)) > Math.max(...ys(madd)), 'the alif under the madd');
  assert.ok(Math.abs(Math.max(...ys(alif)) - URDU_BAND.bottom) < 0.01, 'down to the baseline');
});

test('Slice 5T: the two ruled lines for every Urdu letter: blue at the top of the tall letters, green the baseline; no middle line', () => {
  for (const id of ['ur-alif', 'ur-alif-madd', 'ur-be', 'ur-lam', 'ur-jeem']) {
    assert.deepEqual(linesFor(C[id]).map((l) => [l.y, l.color]), [[0, '#5bb8ff'], [1, '#4cc25a']], id);
  }
});

test('Slice 5T: the ا آ ل ط ظ she learned from Slice 10G (from the band\'s top line, آ\'s madd on it) still pass, in every plan', () => {
  for (const id of [...TALL, 'ur-alif-madd']) {
    const strokes = BAND[id].map((s) => (s.kind === 'dot' ? [s.points[0]] : s.points));
    const r = judge(id, strokes);
    assert.ok(r.ok, `${id} as before 5T: ${r.reason} (size ${r.size?.toFixed(2)})`);
  }
});

test('the ا ل ط ظ and آ of today pass, in every plan', () => {
  for (const id of [...TALL, 'ur-alif-madd']) {
    for (let p = 0; p < planCount(C[id]); p++) {
      const strokes = planStrokes(C[id], p).map((s) => (s.kind === 'dot' ? [s.points[0]] : s.points));
      const r = judge(id, strokes);
      assert.ok(r.ok, `${id} plan ${p + 1}: ${r.reason}`);
    }
  }
});

test('the old tall ا ل ط ظ and آ (from before this slice) still pass, at their old size', () => {
  for (const id of [...TALL, 'ur-alif-madd']) {
    assert.equal(Math.min(...OLD[id].filter((s) => s.kind === 'line').flatMap((s) => s.points.map((p) => p[1]))) < 0.3, true, `${id} was tall`);
    const strokes = OLD[id].map((s) => (s.kind === 'dot' ? [s.points[0]] : s.points));
    const r = judge(id, strokes);
    assert.ok(r.ok, `${id} old tall: ${r.reason} (size ${r.size?.toFixed(2)})`);
  }
});

test('the old tall shapes are copy templates only (legacy), for exactly the reshaped letters', () => {
  for (const id of [...TALL, 'ur-alif-madd']) assert.ok(childShapes(C[id]).some((s) => s.legacy), id);
  for (const id of ['ur-be', 'ur-kaf', 'ur-gaf', 'ur-jeem']) assert.ok(!childShapes(C[id]).some((s) => s.legacy), id);
});

test('a tall letter written far too big is still too big', () => {
  const huge = body('ur-alif').map((pts) => pts.map(([x, y]) => [x, 0.5 + (y - 0.5) * 3]));
  assert.equal(judge('ur-alif', huge).reason, 'too-big');
});

// ---- marks: the madd and the little ṭ ----

test('marks: the madd on the top line and the little ṭ count on top; underneath they do not', () => {
  for (const id of ['ur-alif-madd', 'ur-tte', 'ur-ddal', 'ur-rre']) {
    assert.ok(judge(id, copyOf(id)).ok, id);
    const under = marks(id).map((pts) => pts.map(([x, y]) => [x, y + 1.2]));
    assert.equal(judge(id, [...body(id), ...under]).reason, 'missing-mark', `${id} mark underneath`);
  }
  // A tap is not the madd (the family test, December 2026: a mark has its own shape).
  const m = marks('ur-alif-madd')[0];
  const mid = [m.reduce((a, p) => a + p[0], 0) / m.length, m.reduce((a, p) => a + p[1], 0) / m.length];
  assert.equal(judge('ur-alif-madd', [...body('ur-alif-madd'), [mid]]).reason, 'missing-mark');
});

// ---- dots where the workbook puts them ----

test('dots: ت ث ج چ inside the band pass; ت ث\'s dots a little higher (her old habit) still pass', () => {
  for (const id of ['ur-te', 'ur-se', 'ur-jeem', 'ur-che', 'ur-noon']) {
    for (const [[, y]] of taps(id)) assert.ok(y > URDU_BAND.top && y < URDU_BAND.bottom, `${id} dot in the band`);
    assert.ok(judge(id, copyOf(id)).ok, id);
  }
  for (const id of ['ur-te', 'ur-se']) {
    const high = taps(id).map(([[x, y]]) => [[x, y - 0.26]]);
    assert.ok(judge(id, [...body(id), ...high]).ok, `${id} dots high`);
  }
  // ب's dot is below the band.
  assert.ok(taps('ur-be')[0][0][1] > URDU_BAND.bottom);
});

test('ل and ن, now alike in height, are told apart by ن\'s dot', () => {
  assert.equal(judge('ur-lam', body('ur-lam')).ok, true);
  assert.equal(judge('ur-noon', copyOf('ur-noon')).ok, true);
});

// ---- stroke orders: her workbook's first, the old ones still accepted ----

const forward = (c, r, st) => scoreMark(c, r, st, DEFAULTS, scoreStroke);
function trace(char, strokes, stage) {
  let alive = startPlans(char);
  let progress = initialState(char.strokes.length);
  const results = [];
  for (const s of strokes) {
    const pick = pickCandidate(s, planCandidates(char, alive), stage, forward);
    results.push(pick.result);
    if (pick.result.ok) {
      alive = advancePlans(s, char, alive, stage, forward);
      progress = applyPlanPass(progress, shownPlan(alive).done).state;
    } else progress = applyLift(progress, { ok: false }).state;
  }
  return { results, done: isLetterDone(progress) };
}

test('ط ظ: stem first is the default; in one go, and the old order (body first), are accepted in the tracing rounds', () => {
  for (const id of ['ur-toe', 'ur-zoe']) {
    assert.deepEqual(C[id].strokes.filter((s) => s.kind === 'line').map((s) => s.part), ['stem', 'body'], id);
    const parts = (p) => planStrokes(C[id], p).filter((s) => s.kind === 'line').map((s) => s.part);
    assert.deepEqual([parts(1), parts(2)], [['stem and body'], ['body', 'stem']], id);
    for (let p = 0; p < 3; p++) {
      for (const stage of [1, 2]) {
        const r = trace(C[id], planStrokes(C[id], p).map((s) => s.points), stage);
        assert.ok(r.results.every((x) => x.ok) && r.done, `${id} plan ${p + 1} stage ${stage}: ${r.results.map((x) => x.reason)}`);
      }
    }
  }
});

test('ک گ: body first is the default; the old order (slant and body in one go) is accepted in the tracing rounds', () => {
  for (const id of ['ur-kaf', 'ur-gaf']) {
    assert.deepEqual(C[id].strokes.slice(0, 2).map((s) => s.part), ['body', 'slant'], id);
    assert.equal(planStrokes(C[id], 1)[0].part, 'slant and body', id);
    for (const stage of [1, 2]) {
      const r = trace(C[id], planStrokes(C[id], 1).map((s) => s.points), stage);
      assert.ok(r.results.every((x) => x.ok) && r.done, `${id} old order, stage ${stage}`);
    }
  }
});

test('in a copy, the old orders of ط ظ ک گ pass: a habit noted at most, never a fail', () => {
  const oldPlans = { 'ur-toe': 2, 'ur-zoe': 2, 'ur-kaf': 1, 'ur-gaf': 1 };
  for (const [id, p] of Object.entries(oldPlans)) {
    const strokes = planStrokes(C[id], p).map((s) => (s.kind === 'dot' ? [s.points[0]] : s.points));
    const r = judge(id, strokes);
    assert.ok(r.ok, `${id}: ${r.reason}`);
    assert.equal(r.habits.usual, false, `${id}: noted as not the usual way`);
  }
});

// ---- her saved progress ----

test('the reshaped letters keep their ids and files, so her stars, rounds and reviews (kept by id) stay as they are', () => {
  for (const id of ['ur-alif', 'ur-alif-madd', 'ur-lam', 'ur-toe', 'ur-zoe', 'ur-kaf', 'ur-gaf', 'ur-te', 'ur-se', 'ur-jeem', 'ur-che']) {
    assert.ok(URDU.some((t) => t.id === id), id);
    const f = new URL(`../data/chars/${charFile(id)}.json`, import.meta.url);
    assert.ok(existsSync(f), id);
    assert.equal(JSON.parse(readFileSync(f, 'utf8')).id, id);
  }
});

// ---- Jugnu clear of آ's madd ----

test('Jugnu perches clear of آ\'s madd ring at the alif\'s start; elsewhere his usual perch is unchanged', () => {
  const madd = C['ur-alif-madd'];
  const rings = markRings(madd);
  assert.equal(rings.length, 1);
  const start = madd.strokes[0].points[0];
  const spot = perchFor(start, true, rings);
  assert.ok(!rings.some((m) => boxMeetsRing(jugnuBox(spot), m)), 'clear of the ring');
  assert.ok(spot[0] > start[0] && spot[1] > start[1], 'below and to the right of the alif\'s start');
  // At the madd's own start, and on a letter with no marks, the usual perch.
  const m0 = madd.strokes[1].points[0];
  assert.deepEqual(perchFor(m0, true, rings), perchFor(m0, true)); // Slice 5T: near the top, his usual low perch
  const b0 = C['ur-be'].strokes[0].points[0];
  assert.deepEqual(perchFor(b0, true, markRings(C['ur-be'])), perchFor(b0, true));
  // The little ṭ's ring is high enough that ٹ keeps the usual perch.
  const t0 = C['ur-tte'].strokes[0].points[0];
  assert.deepEqual(perchFor(t0, true, markRings(C['ur-tte'])), perchFor(t0, true));
});
