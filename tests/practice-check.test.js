// PR A ("P1"): the check of practice pages 2 and 3 (src/practice.js judgePage).
// Every stroke must be covered on its own, every dot touched, and not too much
// of her ink may be stray. Built from the characters' own points.
import { markSize, boxCentre, teeParts } from '../src/mark-shape.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { judgePage, guideParts, readyToCheck, afterPass, CHECK, COVERAGE, coverageReach } from '../src/practice.js';
import { charFile } from '../src/session.js';
import { spaceLetters, nameOf } from '../src/name.js';

const load = (id) => JSON.parse(readFileSync(new URL(`../data/chars/${charFile(id)}.json`, import.meta.url), 'utf8'));
const MANIFEST = JSON.parse(readFileSync(new URL('../data/chars/index.json', import.meta.url), 'utf8'));
const REACH = COVERAGE.reach;
const IDS = ['A', 'H', 'b', 'i', '4', 'j', 'E', 'ur-alif', 'ur-pe', 'ur-be', 'ur-jeem', 'ur-te', 'ur-tte', 'ur-alif-madd'];
const judge = (ink, c, reach = REACH) => judgePage(ink, [c], reach);

// A letter as she writes it neatly: every line stroke along its points; a dot tapped; a small mark drawn.
const neat = (c) => c.strokes.map((s) => (s.kind === 'dot' ? [s.points[0]] : s.points));

// A seeded random number, so every run tests the same wobbles.
function random(seed) {
  let x = seed;
  return () => ((x = (x * 16807) % 2147483647) / 2147483647);
}

// A wobbly, child-like copy: every point jitters (a slow random walk, never
// more than 0.6 of the reach from the letter), both ends overshoot a little,
// and a dot is tapped a little off its middle.
function wobbly(c, seed = 7, reach = REACH) {
  const rnd = random(seed);
  const over = (u, v, k) => {
    const d = Math.hypot(u[0] - v[0], u[1] - v[1]) || 1;
    return [u[0] + ((u[0] - v[0]) / d) * k, u[1] + ((u[1] - v[1]) / d) * k];
  };
  return c.strokes.map((s) => {
    const p = s.points;
    if (s.kind === 'dot') return [[p[0][0] + (rnd() - 0.5) * reach, p[0][1] + (rnd() - 0.5) * reach]];
    // A small mark is drawn with a wobble of its own size (src/mark-shape.js), as a finger does close up.
    const by = s.kind === 'mark' ? markSize(p) * 0.3 : reach;
    let jx = 0;
    let jy = 0;
    const pts = [];
    for (let i = 1; i < p.length; i++) {
      for (const t of [0, 0.5]) {
        jx = Math.max(-0.6, Math.min(0.6, jx + (rnd() - 0.5) * 0.5));
        jy = Math.max(-0.6, Math.min(0.6, jy + (rnd() - 0.5) * 0.5));
        pts.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t + jx * by, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t + jy * by]);
      }
    }
    pts.push(p[p.length - 1]);
    if (p.length < 2) return pts;
    return [over(p[0], p[1], by * 0.4), ...pts, over(p[p.length - 1], p[p.length - 2], by * 0.4)];
  });
}

// A scribble over the whole board: back and forth across the page, top to bottom.
function scribble(seed = 3) {
  const rnd = random(seed);
  const s = [];
  for (let i = 0; i < 60; i++) s.push([-2 + rnd() * 5, -0.4 + rnd() * 2]);
  return [s];
}

test('the check has its numbers in one place: each stroke 70%, 75% of her ink near the letter', () => {
  assert.equal(CHECK.share, 0.7);
  assert.equal(CHECK.near, 0.75);
  assert.equal(COVERAGE.reach, 0.155, 'the finger reach is unchanged');
  assert.equal(COVERAGE.minPx, 16);
});

test('a neat letter passes, for every character and every plan it allows', () => {
  for (const id of MANIFEST) {
    const c = load(id);
    for (const plan of c.plans ?? [{ strokes: c.strokes }]) {
      const r = judge(neat({ strokes: plan.strokes }), c);
      assert.ok(r.ok, `${id}: ${r.reason} ${r.missed}`);
    }
  }
});

test('a wobbly, child-like letter (jitter up to 0.6 of the reach, a little overshoot) passes', () => {
  for (const id of MANIFEST) {
    const c = load(id);
    for (const seed of [7, 11, 29]) {
      const r = judge(wobbly(c, seed), c);
      assert.ok(r.ok, `${id} seed ${seed}: ${r.reason} ${r.missed} near ${r.near.toFixed(2)}`);
    }
  }
});

test('in any order or direction, it still passes', () => {
  for (const id of IDS) {
    const c = load(id);
    const ink = neat(c).reverse().map((s) => [...s].reverse());
    assert.ok(judge(ink, c).ok, id);
  }
});

test('H with only its two sticks fails: the bar is missing', () => {
  const H = load('H');
  const sticks = H.strokes.filter((s) => s.points[0][1] !== s.points[s.points.length - 1][1]).map((s) => s.points);
  assert.equal(sticks.length, 2);
  const r = judge(sticks, H);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'missing');
  assert.deepEqual(r.missed, [2], 'the bar, stroke 3');
  assert.equal(judge(wobbly({ strokes: H.strokes.slice(0, 2) }), H).ok, false, 'wobbly sticks too');
});

test('A without its bar fails: the legs do not cover it', () => {
  const A = load('A');
  const r = judge(neat(A).slice(0, 2), A);
  assert.equal(r.ok, false);
  assert.deepEqual(r.missed, [2]);
});

test('every part on its own: leave out any one stroke, dot or mark and it fails, naming that part', () => {
  for (const id of IDS) {
    const c = load(id);
    if (c.strokes.length < 2) continue;
    c.strokes.forEach((_, k) => {
      const ink = neat(c).filter((__, i) => i !== k);
      const r = judge(ink, c);
      assert.equal(r.ok, false, `${id} without part ${k}`);
      assert.ok(r.missed.includes(k), `${id} without ${k}: missed ${r.missed}`);
    });
  }
});

test('پ without its dots fails, and so do ب ت ج i j without theirs', () => {
  for (const id of ['ur-pe', 'ur-be', 'ur-te', 'ur-jeem', 'i', 'j']) {
    const c = load(id);
    const body = c.strokes.filter((s) => s.kind === 'line').map((s) => s.points);
    const r = judge(body, c);
    assert.equal(r.ok, false, id);
    assert.equal(r.reason, 'missing', id);
    assert.deepEqual(r.missed, c.strokes.map((s, i) => [s, i]).filter(([s]) => s.kind !== 'line').map(([, i]) => i), id);
    // A wobbly body, however close it passes, is still no dot.
    assert.equal(judge(wobbly({ strokes: c.strokes.filter((s) => s.kind === 'line') }), c).ok, false, `${id} wobbly body`);
  }
  // پ with only one of its three dots: still missing two.
  const pe = load('ur-pe');
  const oneDot = [pe.strokes[0].points, [pe.strokes[1].points[0]]];
  const r = judge(oneDot, pe);
  assert.equal(r.ok, false);
});

test('a scribble over the whole board fails, even one that crosses every part', () => {
  for (const id of IDS) {
    const c = load(id);
    for (const seed of [3, 5, 8]) {
      const r = judge(scribble(seed), c);
      assert.equal(r.ok, false, `${id} seed ${seed}`);
    }
    // The letter, neatly, then a scribble over the board on top: still too much stray ink.
    const r = judge([...neat(c), ...scribble(4)], c);
    assert.equal(r.ok, false, `${id} letter plus scribble`);
    assert.equal(r.reason, 'stray', id);
  }
});

test('a dense scribble on top of the letter fails: her ink may be at most CHECK.maxInk times the letter', () => {
  const H = load('H');
  const rnd = random(9);
  const s = [];
  for (let i = 0; i < 400; i++) s.push([0.05 + rnd() * 0.7, rnd()]);
  const r = judge([s], H);
  assert.equal(r.ok, false);
});

test('nothing yet, or the letter somewhere else, fails', () => {
  const A = load('A');
  assert.equal(judge([], A).reason, 'empty');
  const away = neat(A).map((s) => s.map(([x, y]) => [x + 3, y]));
  assert.equal(judge(away, A).ok, false);
});

test('the same on a phone: the reach floor in px keeps a neat and a wobbly letter passing', () => {
  for (const unit of [60, 100, 293]) {
    const reach = coverageReach(unit);
    for (const id of IDS) {
      const c = load(id);
      assert.ok(judgePage(neat(c), [c], reach).ok, `${id} at ${unit}`);
      assert.ok(judgePage(wobbly(c, 7, REACH), [c], reach).ok, `${id} wobbly at ${unit}`);
    }
  }
});

test('her name: every stroke of every letter', () => {
  const letters = spaceLetters(nameOf('Sara').letters.map(load));
  const all = letters.flatMap((c) => c.strokes.map((s) => (s.kind === 'dot' ? [s.points[0]] : s.points)));
  assert.ok(judgePage(all, letters, REACH).ok);
  assert.equal(judgePage(all.slice(0, -1), letters, REACH).ok, false, 'one stroke short');
});

test('the parts are in drawing order; a page is checked once she has drawn as many strokes as it has parts', () => {
  const pe = load('ur-pe');
  const parts = guideParts([pe]);
  assert.deepEqual(parts.map((p) => p.kind), ['line', 'dot', 'dot', 'dot']);
  assert.equal(readyToCheck(3, [pe]), false);
  assert.equal(readyToCheck(4, [pe]), true);
});

test('after a passed page: the next page; after page 3, back to the board (no loop to page 1)', () => {
  assert.equal(afterPass({ page: 1, done: true }), 'next');
  assert.equal(afterPass({ page: 2, done: true }), 'next');
  assert.equal(afterPass({ page: 3, done: true }), 'board');
});

test('pages 2 and 3: a tap or a straight line where the small mark goes leaves the mark missing; its own shape passes, in one stroke or two', () => {
  for (const id of ['ur-tte', 'ur-ddal', 'ur-rre', 'ur-alif-madd']) {
    const c = load(id);
    const at = c.strokes.findIndex((s) => s.kind === 'mark');
    const pts = c.strokes[at].points;
    const [x, y] = boxCentre(pts);
    const rest = c.strokes.filter((_, i) => i !== at).map((s) => s.points);
    for (const wrong of [[[x, y]], [[x, y - 0.13], [x, y], [x + 0.02, y + 0.13]]]) {
      const r = judge([...rest, wrong], c);
      assert.deepEqual([r.ok, r.reason, r.missed], [false, 'missing', [at]], id);
      assert.equal(guideParts([c])[at].mark.points, pts, 'its own shape glows');
    }
    assert.ok(judge([...rest, pts], c).ok, id);
    if (id === 'ur-alif-madd') continue;
    const { stick, loop } = teeParts(pts);
    assert.ok(judge([...rest, stick, loop], c).ok, `${id}: stick, then loop`);
    assert.ok(judge([[[x, y - 0.13], [x, y + 0.13]], ...rest, pts], c).ok, `${id}: a wrong try first`);
  }
});
