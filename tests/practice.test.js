// Run: node --test tests/practice.test.js
// The practice pages (src/practice.js, pure): three pages for a letter, a
// number, an Urdu letter or her name. Page 1 guided tracing, page 2 a faint
// guide with a gentle coverage check, page 3 free writing on the lines with a
// small model above, a done button and a star. A finished page stays until she
// taps next. Nothing is judged letter by letter, and nothing ever fades.
// Her ink on screen: tools/practice-checks.cjs (Chrome). Every name is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PAGES, PAGE_ONE_RULES, startPractice, finishPage, nextPage, canShowMe, canFinishFree, fireflies,
  COVERAGE, coverageReach, samplePath, guidePoints, coverage, guideCovered, freeLines, fitPage, practiceLogEntry,
} from '../src/practice.js';
import { CONFIG, initialState, traceLift } from '../src/progress.js';
import { LINES, URDU_LINES, TAIL_LINE, writingLayout, letterToPx } from '../src/render.js';
import { placeLetters, spaceLetters, nameOf, nameCopyLayout, nameLayout, wrapName, fitFor, NAME_CARD } from '../src/name.js';
import { DEFAULTS, withMinLeeway, MIN_LEEWAY_PX } from '../src/geometry.js';
import { charFile } from '../src/session.js';

const cache = new Map();
const load = (id) => {
  if (!cache.has(id)) cache.set(id, JSON.parse(readFileSync(new URL(`../data/chars/${charFile(id)}.json`, import.meta.url), 'utf8')));
  return cache.get(id);
};
const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const MANIFEST = JSON.parse(readFileSync(new URL('../data/chars/index.json', import.meta.url), 'utf8'));
const lines = (chars) => chars.flatMap((c) => c.strokes.map((s) => s.points));

// ---------------------------------------------------------------------------
// The pages

test('three pages: trace, then the faint guide, then page 3; then the board, never page 1 again', () => {
  assert.equal(PAGES, 3);
  let s = startPractice();
  assert.deepEqual(s, { page: 1, done: false });
  assert.deepEqual(fireflies(s), ['now', 'next', 'next']);
  for (const page of [1, 2, 3]) {
    assert.equal(s.page, page);
    assert.equal(nextPage(s), s, `page ${page}: never moves on before it is done`);
    s = finishPage(s);
    assert.equal(s.done, true);
    assert.equal(finishPage(s), s, 'finishing twice changes nothing');
    s = nextPage(s);
  }
  assert.deepEqual(s, { page: 3, done: true }, 'page 3 is the last: no loop to page 1');
  assert.deepEqual(fireflies({ page: 2, done: false }), ['done', 'now', 'next']);
  assert.deepEqual(fireflies({ page: 3, done: true }), ['done', 'done', 'done']);
});

test('show me only on pages 1 and 2 before they are done; the done button only on page 3', () => {
  assert.equal(canShowMe({ page: 1, done: false }), true);
  assert.equal(canShowMe({ page: 2, done: false }), true);
  assert.equal(canShowMe({ page: 2, done: true }), false);
  assert.equal(canShowMe({ page: 3, done: false }), false);
  assert.equal(canFinishFree({ page: 3, done: false }), true);
  assert.equal(canFinishFree({ page: 3, done: true }), false);
  assert.equal(canFinishFree({ page: 1, done: false }), false);
});

test('page 1: Jugnu shows the stroke she is on again after 2 misses, and never draws it for her', () => {
  assert.equal(PAGE_ONE_RULES.failsForDemo, CONFIG.failsForDemo);
  assert.equal(PAGE_ONE_RULES.failsForDemo, 2);
  assert.equal(PAGE_ONE_RULES.failsForAssist, Infinity);
  assert.deepEqual(CONFIG.failsForAssist, 3, 'the rounds keep their own rule');
  // Ten misses on stroke 1 of L: a re-show of the current stroke each time from the 2nd, never an assist.
  const L = load('L');
  let progress = initialState(L);
  const away = [[5, 5], [5.2, 5.2], [5.4, 5.4]];
  for (let k = 1; k <= 10; k++) {
    const t = traceLift({ progress, following: null }, L, { points: away, candidates: [{ points: L.strokes[0].points, stroke: 0 }], startOk: false, score: () => ({ ok: false, reason: 'off-path' }), cfg: DEFAULTS, rules: PAGE_ONE_RULES });
    assert.equal(t.lift.assist, false, `miss ${k}: never drawn for her`);
    if (k >= 2) assert.equal(t.lift.demo, true, `miss ${k}: the stroke is shown again`);
    progress = t.lift.state;
    assert.equal(progress.stroke ?? 0, 0, 'still on the same stroke');
  }
});

// ---------------------------------------------------------------------------
// Page 2's gentle check: ONE named threshold

test('the page 2 threshold is one named constant: 70% of the guide, in any order or direction', () => {
  assert.equal(COVERAGE.share, 0.7);
  assert.ok(COVERAGE.reach > 0 && COVERAGE.minPx > 0 && COVERAGE.minPx < MIN_LEEWAY_PX, 'a share of the letter, with a small px floor');
  // The page module uses the constant, and nothing else decides page 2.
  // PR A: pages 2 and 3 use src/practice.js judgePage (CHECK, each stroke on its own); no number in the page module.
  const page = src('practice-pages.js');
  assert.match(page, /judgePage\(mine\.map\(\(s\) => s\.points\), placed, coverageReach\(layout\.unit\)\)/);
  assert.doesNotMatch(page, /0\.7\b/);
});

test('samplePath: evenly spaced, both ends kept', () => {
  const pts = samplePath([[0, 0], [1, 0]], 0.25);
  assert.deepEqual(pts.map((p) => Number(p[0].toFixed(6))), [0, 0.25, 0.5, 0.75, 1]);
  assert.deepEqual(samplePath([[0.3, 0.4]], 0.1), [[0.3, 0.4]]);
});

test('the model itself covers every guide, for every character and plan', () => {
  for (const id of MANIFEST) {
    const c = load(id);
    const guide = guidePoints([c]);
    assert.ok(guide.length > 0, id);
    for (const plan of c.plans ?? [{ strokes: c.strokes }]) {
      assert.equal(coverage(plan.strokes.map((s) => s.points), guide, COVERAGE.reach), 1, `${id}`);
    }
  }
});

test('any order or direction counts, and so does a wobbly copy; a part of the letter does not', () => {
  const E = load('E');
  const guide = guidePoints([E]);
  const strokes = lines([E]);
  const reach = coverageReach(300);
  assert.equal(guideCovered([...strokes].reverse().map((s) => [...s].reverse()), guide, reach), true, 'backwards, last stroke first');
  const wobbly = strokes.map((s) => s.map(([x, y], i) => [x + 0.06 * Math.sin(i), y + 0.05 * Math.cos(i * 1.3)]));
  assert.equal(guideCovered(wobbly, guide, reach), true, 'wobbly');
  assert.equal(guideCovered([strokes[0]], guide, reach), false, 'only the stick');
  assert.equal(guideCovered([], guide, reach), false, 'nothing yet');
  assert.equal(guideCovered([[[5, 5], [6, 6]]], guide, reach), false, 'somewhere else');
});

test('her name on page 2: most of every letter, in any order', () => {
  const letters = spaceLetters(nameOf('Sara').letters.map(load));
  const guide = guidePoints(letters);
  const strokes = lines(letters);
  assert.equal(guideCovered(strokes.reverse(), guide, COVERAGE.reach), true);
  const firstTwo = lines(letters.slice(0, 2));
  assert.equal(guideCovered(firstTwo, guide, COVERAGE.reach), false, 'half her name is not the page');
});

test('the reach is a share of the letter height, with a small px floor', () => {
  for (const unit of [150, 240, 300, 450, 1000]) assert.equal(coverageReach(unit), COVERAGE.reach, `${unit}`);
  for (const unit of [40, 64, 100]) assert.ok(coverageReach(unit) * unit >= COVERAGE.minPx - 1e-9, `${unit}`);
  // On the 1280x800 tablet's chalk board (unit about 293 px) it is the 45 px it was before.
  assert.ok(Math.abs(coverageReach(293.4) * 293.4 - MIN_LEEWAY_PX) < 1.5);
});

// Slice A2 follow-up: a fixed 45 px reach on a phone's smaller letters let one
// stroke of A finish page 2. As a share of the letter it is the same on every screen.
test('page 2 on the chalk board: one stroke of A does not finish it, on the tablet or a phone', async () => {
  const { pageOnBoard } = await import('../src/board.js');
  const { BUTTONS_RIGHT } = await import('../src/render.js');
  const A = load('A');
  const placed = placeLetters([A]);
  const pts = placed.flatMap((c) => c.strokes.flatMap((s) => s.points));
  const letters = [Math.min(0, ...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(A.width, ...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
  const guide = guidePoints(placed);
  const first = [placed[0].strokes[0].points];
  const all = placed[0].strokes.filter((s) => s.kind === 'line').map((s) => s.points);
  const shares = {};
  for (const [w, h] of [[1280, 800], [667, 375]]) {
    const { layout } = pageOnBoard('chalk', w, h, (vw, vh) => writingLayout(vw, vh, A, false), { letters, ys: [0, TAIL_LINE], left: BUTTONS_RIGHT });
    const reach = coverageReach(layout.unit);
    shares[`${w}x${h}`] = coverage(first, guide, reach);
    assert.equal(guideCovered(first, guide, reach), false, `${w}x${h}: one stroke covers ${shares[`${w}x${h}`].toFixed(3)}`);
    assert.equal(guideCovered(all, guide, reach), true, `${w}x${h}: the whole letter`);
  }
  // The tablet stays where it was: about 62%.
  assert.ok(Math.abs(shares['1280x800'] - 0.62) < 0.02, `${shares['1280x800']}`);
});

// ---------------------------------------------------------------------------
// Page 3: the writing lines only

test('page 3 lines: English sky, fence and grass, plus the tail line only with a tail; Urdu the two-line band', () => {
  const ys = (ls) => ls.map((l) => l.y);
  assert.deepEqual(ys(freeLines(placeLetters([load('A')]))), ys(LINES.filter((l) => l.y < TAIL_LINE)));
  assert.deepEqual(ys(freeLines(placeLetters([load('g')]))), ys(LINES), 'g has its tail line');
  assert.deepEqual(ys(freeLines(spaceLetters(nameOf('Mary').letters.map(load)))), ys(LINES), 'a name with a y');
  assert.deepEqual(ys(freeLines(spaceLetters(nameOf('Sara').letters.map(load)))), ys(LINES.filter((l) => l.y < TAIL_LINE)));
  assert.equal(freeLines(placeLetters([load('ur-be')])), URDU_LINES, 'Urdu: the band');
  assert.deepEqual(URDU_LINES.map((l) => l.color), ['#5bb8ff', '#4cc25a'], 'blue top, green bottom');
});

test('page 3 is laid out as her name\'s: the lines with the model card above, on both tablet screens', () => {
  for (const [w, h] of [[1280, 626], [1280, 800]]) {
    for (const ids of [['A'], ['W'], ['g'], ['ur-be'], nameOf('Sara').letters]) {
      const flat = ids.length > 1 ? spaceLetters(ids.map(load)) : placeLetters(ids.map(load));
      const L = nameCopyLayout(w, h, wrapName(flat, 1).width, fitFor(h), NAME_CARD, 1);
      assert.ok(L.card && L.card.y + L.card.h <= L.top + 1e-6, `${ids.join('')}: the card above the lines`);
      assert.ok(L.top + TAIL_LINE * L.unit <= h + 1e-6, `${ids.join('')}: the lines on the screen`);
    }
  }
});

test('every page keeps the 45 px floor on every tolerance', () => {
  for (const [w, h] of [[1280, 626], [1280, 800], [667, 375]]) {
    const width = spaceLetters(nameOf('Muhammad').letters.map(load)).reduce((a, c) => a + c.width, 0);
    for (const unit of [writingLayout(w, h, load('W')).layout.unit, nameLayout(w, h, width).unit, nameCopyLayout(w, h, width).unit]) {
      const s = withMinLeeway(DEFAULTS, unit).stages[1];
      for (const v of [s.startRadius, s.tolerance, s.dotRadius]) assert.ok(v * unit >= MIN_LEEWAY_PX - 1e-9);
    }
  }
  assert.match(src('practice-pages.js'), /cfg = withMinLeeway\(DEFAULTS, layout\.unit\);/);
});

// ---------------------------------------------------------------------------
// A resize never moves her strokes against the lines

test('fitPage: back at the start size the page is exactly as it was', () => {
  const { layout } = writingLayout(1280, 800, load('A'));
  assert.deepEqual(fitPage(layout, 1280, 800, 1280, 800), { ...layout, areaWidth: 1280, areaHeight: 800 });
});

test('fitPage: 1280x800 to 1280x626 and back: every stroke (inside, above, below and across the lines) keeps its place relative to the lines', () => {
  const flat = placeLetters([load('A')]);
  const L0 = nameCopyLayout(1280, 800, wrapName(flat, 1).width, fitFor(800), NAME_CARD, 1);
  const offset = L0.offset;
  // Her strokes in the page's own units: on the lines, above the sky line, below the tail line, far left, far right, a dot.
  const hers = [[[0.1, 0.2], [0.4, 0.9]], [[-0.3, -0.6], [0.2, -0.4]], [[0.2, 1.9], [0.8, 2.1]], [[-1.2, 0.5], [-0.9, 0.5]], [[3, 0.2], [3.4, 1]], [[0.5, 0.5]]];
  // Where a point sits relative to the lines: in line units from the sky line's start.
  const rel = (L) => (p) => { const q = letterToPx(L, offset)(p); return [(q[0] - L.originX) / L.unit, (q[1] - L.top) / L.unit]; };
  const before = hers.map((s) => s.map(rel(L0)));
  for (const [w, h] of [[1280, 626], [1280, 800]]) {
    const L = fitPage(L0, 1280, 800, w, h);
    const now = hers.map((s) => s.map(rel(L)));
    now.forEach((s, i) => s.forEach((p, j) => {
      assert.ok(Math.hypot(p[0] - before[i][j][0], p[1] - before[i][j][1]) < 1e-9, `${w}x${h}: stroke ${i} point ${j}`);
    }));
    // The whole page fits the new screen, and the card keeps its place above the lines.
    const px = hers.flat().map(letterToPx(L, offset));
    assert.ok(L.top >= 0 && L.top + TAIL_LINE * L.unit <= h + 1e-6, `${w}x${h}: the lines fit`);
    assert.ok(Math.abs((L.card.y - L.top) / L.unit - (L0.card.y - L0.top) / L0.unit) < 1e-9, `${w}x${h}: the card in place`);
    assert.ok(px.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)));
  }
  // And back: exactly where it started, in px too.
  const back = fitPage(L0, 1280, 800, 1280, 800);
  hers.flat().forEach((p) => assert.deepEqual(letterToPx(back, offset)(p), letterToPx(L0, offset)(p)));
});

test('fitPage scales the page as one: unit, pen, card and lines all by the same factor, centred', () => {
  const L0 = { unit: 200, areaWidth: 1280, areaHeight: 800, originX: 120, top: 150, lineEnd: 1200, pen: 180, card: { x: 400, y: 20, w: 300, h: 100, k: 60, origin: [420, 30] } };
  const L = fitPage(L0, 1280, 800, 1280, 626);
  const s = 626 / 800;
  assert.ok(Math.abs(L.unit - 200 * s) < 1e-9 && Math.abs(L.pen - 180 * s) < 1e-9 && Math.abs(L.card.k - 60 * s) < 1e-9);
  const tx = (1280 - 1280 * s) / 2;
  assert.ok(Math.abs(L.originX - (tx + 120 * s)) < 1e-9, 'centred across');
  assert.ok(Math.abs(L.top - 150 * s) < 1e-9);
});

// ---------------------------------------------------------------------------
// The log, and what the practice pages never touch

test('each finished page is one "practice" entry: trace, guide or free', () => {
  const now = new Date('2026-12-14T10:00:00Z');
  const t = practiceLogEntry({ char: 'A', page: 1, sheet: 1, strokes: 3, trace: { misses: 2 }, now });
  assert.deepEqual(t, { type: 'practice', time: now.toISOString(), char: 'A', page: 1, sheet: 1, kind: 'trace', ok: true, strokes: 3, covered: null, trace: { misses: 2, wrongStarts: 0, reversed: 0 } });
  const g = practiceLogEntry({ char: 'name', page: 2, sheet: 2, strokes: 7, covered: 0.83456, now });
  assert.equal(g.kind, 'guide');
  assert.equal(g.covered, 0.835);
  const f = practiceLogEntry({ char: 'ur-be', page: 1, sheet: 3, strokes: 9, review: true, now });
  assert.equal(f.kind, 'free');
  assert.equal(f.review, true);
  assert.equal(JSON.stringify(g).includes('Sara'), false, 'never her name as a word');
});

test('the practice pages never touch stars, reviews, helper levels or the practice-more list', () => {
  const code = ['practice.js', 'practice-pages.js'].map(src).join('\n');
  for (const name of ['saveStar', 'saveReviews', 'savePracticeMore', 'saveHelper', 'readHelper', 'saveRounds', 'clearRounds', 'recordPractice', 'recordReview', 'applyHelperCopy', 'saveNameCard']) {
    assert.equal(code.includes(name), false, `${name} is used`);
  }
});

test('nothing on a practice page is judged by the copy round; her ink goes only on a new page, on leaving, or fades after a miss', () => {
  const page = src('practice-pages.js');
  assert.doesNotMatch(page, /scoreCopy|scoreName|judgeCopy|judgeName|copyNote|ink\.dimTo\(/);
  // Her ink is cleared only when the next page comes (advance) or she leaves the screen (cleanUp).
  assert.equal([...page.matchAll(/ink\.clear\(\)/g)].length, 2);
  assert.match(page.slice(page.indexOf('function cleanUp')), /ink\.clear\(\)/);
  const next = page.slice(page.indexOf('function advance'), page.indexOf('function begin()'));
  assert.match(next, /ink\.clear\(\)/);
});
