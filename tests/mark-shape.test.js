// Run: node --test tests/mark-shape.test.js
// The family test (December 2026): a straight line over ڑ counted as its little ṭ.
// A small mark is judged by its own shape (src/mark-shape.js), at any size: every
// straight or bent line, zigzag, ring, tap and mirrored ṭ fails, and wobbly,
// slanted, squashed, open or two-stroke child-like ones pass, on the tablet and on
// the smallest phone. And the page comes near for it (src/mark-zoom.js), so it is
// always large enough for her finger.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, planStrokes } from './screens-sim.js';
import { markShape, markShapeOf, markSize, boxCentre, teeParts } from '../src/mark-shape.js';
import { MARK_ZOOM, zoomFor, zoomPart, zoomLayout, zoomBoard, zoomEdges, besideMark } from '../src/mark-zoom.js';
import { planCandidates, startPlans, startsOk, scoreMark, markCentre, withParts, isMarkPart } from '../src/variants.js';
import { startTrace, traceLift } from '../src/progress.js';
import { DEFAULTS, withPen } from '../src/geometry.js';
import { writingLayout, letterToPx, pxToLetter, penOf, leftRoom, rightRoom } from '../src/render.js';
import { boardFor, pageOnBoard, boardRoom, cardOnBoard, writingRoom } from '../src/board.js';
import { SIZE } from '../src/jugnu.js';
import { seeded } from './crude-urdu.js';

const TEES = ['ur-tte', 'ur-ddal', 'ur-rre'];
const MARKED = [...TEES, 'ur-alif-madd'];
const markOf = (id) => load(id).strokes.find((s) => s.kind === 'mark');
const TABLET = [1280, 800];
const SCREENS = [TABLET, [1280, 626], [1024, 768], [932, 430], [852, 277], [667, 330], [592, 280]];

// The screen as game.js lays it out: { layout, offset, w, h }.
function screenOf(char, [w, h]) {
  const pts = char.strokes.flatMap((s) => s.points);
  const letters = [Math.min(0, ...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1])), Math.max(char.width, ...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[1]))];
  const raw = (vw, vh) => { const r = writingLayout(vw, vh, char, false); return { layout: r.layout, offset: r.offset }; };
  const placed = pageOnBoard(boardFor('urdu'), w, h, raw, { letters, ys: [-0.4, 1.5], ...writingRoom(h), room: boardRoom(w, h) });
  return { ...cardOnBoard(placed.layout, placed.offset), board: placed.board, w, h };
}
const edgesOf = (w, h) => zoomEdges(w, h, leftRoom(h), rightRoom(h));

// Lines in a mark's box: corners as shares of its size, about its middle.
function lineThrough(corners, points) {
  const [cx, cy] = boxCentre(points);
  const size = markSize(points);
  const at = corners.map(([x, y]) => [cx + (x - 0.5) * size, cy + (y - 0.5) * size]);
  return at.slice(1).flatMap((b, i) => Array.from({ length: 12 }, (_, k) => [at[i][0] + ((b[0] - at[i][0]) * k) / 11, at[i][1] + ((b[1] - at[i][1]) * k) / 11]));
}
// A child's hand: slanted, squashed, sheared, wobbling, any size.
function hand(strokes, rnd, { wobble = 0.05, slant = 18, squash = 0.25 } = {}) {
  const all = strokes.flat();
  const [cx, cy] = boxCentre(all);
  const size = markSize(all);
  const r = () => rnd() * 2 - 1;
  const a = (r() * slant * Math.PI) / 180;
  const [sx, sy, shear, k] = [1 + r() * squash, 1 + r() * squash, r() * 0.2, 0.8 + rnd() * 0.8];
  return strokes.map((pts) => {
    const [p, q, f] = [rnd() * 6, rnd() * 6, 4 + rnd() * 12];
    return pts.map(([x, y], i) => {
      const t = i / pts.length;
      const X = (x - cx) * sx + (y - cy) * shear + size * wobble * (Math.sin(f * t + p) * 0.7 + r() * 0.3);
      const Y = (y - cy) * sy + size * wobble * (Math.cos(f * t + q) * 0.7 + r() * 0.3);
      return [cx + k * (X * Math.cos(a) - Y * Math.sin(a)), cy + k * (X * Math.sin(a) + Y * Math.cos(a))];
    });
  });
}
const mirrored = (pts) => { const [cx] = boxCentre(pts); return pts.map(([x, y]) => [2 * cx - x, y]); };
const ring = (pts) => { const [cx, cy] = boxCentre(pts); const r = markSize(pts) / 2; return Array.from({ length: 30 }, (_, i) => [cx + r * Math.cos(i / 4.6), cy + r * Math.sin(i / 4.6)]); };

const angles = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 12);
const NOT_TEES = {
  ...Object.fromEntries(angles.map((a, i) => [`straight line ${i * 15} degrees`, [[0.5 - Math.cos(a) / 2, 0.5 - Math.sin(a) / 2], [0.5 + Math.cos(a) / 2, 0.5 + Math.sin(a) / 2]]])),
  'an L': [[0.1, 0], [0.1, 1], [0.8, 1]],
  'a V': [[0.1, 0], [0.5, 1], [0.9, 0]],
  'up and down again': [[0.5, 0], [0.5, 1], [0.55, 0], [0.5, 1]],
  'a zigzag': [[0, 0], [0.7, 0.3], [0, 0.6], [0.7, 1]],
};

test('a straight line at any slant, a bent line, a zigzag, a ring, a tap or a mirrored ṭ is not a ṭ, wobbly or not', () => {
  const rnd = seeded(5);
  for (const id of TEES) {
    const { points, part } = markOf(id);
    const size = markSize(points);
    const shapes = { ...Object.fromEntries(Object.entries(NOT_TEES).map(([n, c]) => [n, lineThrough(c, points)])), 'a ring': ring(points), mirrored: mirrored(points), tap: [boxCentre(points)] };
    for (const [name, pts] of Object.entries(shapes)) {
      assert.equal(markShape([pts], part, size).ok, false, `${id}: ${name}`);
      if (pts.length === 1) continue;
      let passed = 0;
      for (let k = 0; k < 100; k++) passed += markShape(hand([pts], rnd), part, size).ok ? 1 : 0;
      // A line never. The others: a wobble can close a loop by chance, at most 3 in 100.
      assert.ok(passed <= (name.startsWith('straight') ? 0 : 3), `${id}: a wobbly ${name}: ${passed} of 100`);
    }
  }
});

test('a wobbly, child-like ṭ passes: from either end, its loop left open, in two strokes in either order', () => {
  const rnd = seeded(11);
  for (const id of TEES) {
    const { points, part } = markOf(id);
    const { stick, loop } = teeParts(points);
    const ways = { 'one stroke': [points], 'from the loop': [[...points].reverse()], 'an open loop': [points.slice(0, -3)], 'stick, loop': [stick, loop], 'loop, stick': [loop, stick] };
    for (const [name, strokes] of Object.entries(ways)) {
      assert.ok(markShape(strokes, part, markSize(points)).ok, `${id}: ${name}, neat`);
      let ok = 0;
      for (let k = 0; k < 200; k++) ok += markShapeOf(hand(strokes, rnd), part, markSize(points)).ok ? 1 : 0;
      assert.ok(ok >= 190, `${id}: ${name}: ${ok} of 200`); // 95%
    }
  }
});

test('half a ṭ is a good start, not a miss: the other half is asked for', () => {
  for (const id of TEES) {
    const { points, part } = markOf(id);
    const { stick, loop } = teeParts(points);
    assert.deepEqual(markShape([stick], part, markSize(points)), { ok: false, reason: 'part', need: 'loop' });
    assert.deepEqual(markShape([loop], part, markSize(points)), { ok: false, reason: 'part', need: 'stick' });
  }
});

test('the madd: any wobbly stroke going sideways, never a tap or an upright line', () => {
  const rnd = seeded(3);
  const { points, part } = markOf('ur-alif-madd');
  for (let k = 0; k < 200; k++) assert.ok(markShape(hand([points], rnd), part, markSize(points)).ok, `try ${k}`);
  assert.ok(markShape([lineThrough([[0, 0.5], [1, 0.5]], points)], part, markSize(points)).ok, 'a flat line is a simple madd');
  assert.equal(markShape([[boxCentre(points)]], part, markSize(points)).ok, false);
  assert.equal(markShape([lineThrough([[0.5, 0], [0.5, 1]], points)], part, markSize(points)).ok, false);
});

test('the same drawing gets the same answer at every size: tablet or the smallest phone', () => {
  const rnd = seeded(21);
  const { points, part } = markOf('ur-rre');
  for (const pts of [points, lineThrough(NOT_TEES['a V'], points)]) {
    for (let k = 0; k < 40; k++) {
      const [drawn] = hand([pts], rnd);
      const at = (s) => markShape([drawn.map(([x, y]) => [x * s, y * s])], part, markSize(points) * s).ok;
      const first = at(1);
      for (const s of [0.05, 0.4, 7, 300]) assert.equal(at(s), first);
    }
  }
});

test('the page comes near for a mark until it is large enough for a finger, on every screen, clear of the buttons and never cut off', () => {
  for (const id of MARKED) {
    const char = load(id);
    const { points } = markOf(id);
    for (const [w, h] of SCREENS) {
      const s = screenOf(char, [w, h]);
      const z = zoomFor(points, s.layout, s.offset, w, h, edgesOf(w, h));
      const name = `${id} ${w}x${h}`;
      if (!z) { assert.ok(markSize(points) * s.layout.unit >= MARK_ZOOM.px, name); continue; }
      assert.ok(z.s > 1, name);
      const L = zoomLayout(s.layout, penOf(s.layout), z, w, h);
      const px = points.map(letterToPx(L, s.offset));
      assert.ok(Math.abs(markSize(px) - MARK_ZOOM.px) < 1, `${name}: ${markSize(px)} px`);
      assert.equal(penOf(L), penOf(s.layout), 'her pen keeps its size');
      for (const [x, y] of px) assert.ok(x > leftRoom(h) + 8 && x < w - rightRoom(h) - 8 && y > 8 && y < h - 8, `${name}: ${x},${y}`);
      if (h <= 520) for (const [, y] of px) assert.ok(y > 44, `${name}: under the grown-up's line`);
      // Jugnu beside its start dot stands clear of its shape.
      const { by } = besideMark(points, L, penOf(L));
      const tail = letterToPx(L, s.offset)([points[0][0] + by[0], points[0][1] + by[1]]);
      const his = (SIZE / 2) * penOf(L);
      assert.ok(px.every(([x]) => Math.abs(x - tail[0]) > his), `${name}: Jugnu is off the mark`);
      // The board moves with the page.
      assert.equal(zoomBoard(s.board, z).surface.w, s.board.surface.w * z.s);
      const none = zoomPart(z, 0);
      assert.ok(none.s === 1 && none.tx === 0 && none.ty === 0, 'not zoomed: where it was');
      assert.deepEqual(zoomPart(z, 1), z);
    }
  }
});

// Through the rounds, as game.js plays them, her strokes in px on the real screen, close up.
function onScreen(id, stage, size, strokesPx) {
  const char = load(id);
  const s = screenOf(char, size);
  const { points } = markOf(id);
  const z = zoomFor(points, s.layout, s.offset, s.w, s.h, edgesOf(s.w, s.h)) ?? { s: 1, tx: 0, ty: 0 };
  const L = zoomLayout(s.layout, penOf(s.layout), z, s.w, s.h);
  const cfg = withPen(DEFAULTS, L.unit, penOf(L));
  let t = startTrace(char, stage);
  for (const st of planStrokes(char, 0).filter((x) => x.kind !== 'mark')) {
    t = traceLift(t, char, { points: st.points, candidates: planCandidates(char, t.following), score: (c, r, g) => scoreMark(c, r, g, DEFAULTS), cfg: DEFAULTS }).trace;
  }
  const mark = points.map(letterToPx(L, s.offset));
  const mine = strokesPx(mark).map((pts) => pts.map(([x, y]) => pxToLetter({ x, y }, L, s.offset)));
  let half = null;
  let out = null;
  for (const pts of mine) {
    const candidates = planCandidates(char, t.following);
    out = traceLift(t, char, { points: half ? withParts([half, pts]) : pts, candidates, startOk: startsOk(pts[0], candidates, stage, cfg), score: (c, r, g) => scoreMark(c, r, g, cfg), cfg });
    half = isMarkPart(out.result.reason) ? pts : null;
    t = out.trace;
  }
  return out;
}

test('ٹ ڈ ڑ in both tracing rounds, on every screen: straight lines never finish the letter, child-like marks do', () => {
  const rnd = seeded(8);
  for (const id of TEES) {
    for (const stage of [1, 2]) {
      for (const size of SCREENS) {
        const name = `${id} round ${stage} ${size.join('x')}`;
        for (const [shape, corners] of Object.entries(NOT_TEES)) {
          const out = onScreen(id, stage, size, (m) => [lineThrough(corners, m)]);
          assert.equal(out.lift.letterDone, false, `${name}: ${shape}`);
        }
        let ok = 0;
        for (let k = 0; k < 40; k++) {
          const two = k % 2 === 1;
          const out = onScreen(id, stage, size, (m) => hand(two ? Object.values(teeParts(m)) : [m], rnd));
          ok += out.lift.letterDone ? 1 : 0;
        }
        assert.ok(ok >= 36, `${name}: ${ok} of 40 child-like marks`);
      }
    }
  }
});

test('in the rounds: a wrong shape is a miss (Jugnu helps after 3), one half is not, and the start plan is untouched', () => {
  const line = onScreen('ur-rre', 1, TABLET, (m) => [lineThrough(NOT_TEES['a V'], m)]);
  assert.deepEqual([line.result.reason, line.counted], ['mark-shape', true]);
  const half = onScreen('ur-rre', 1, TABLET, (m) => [teeParts(m).stick]);
  assert.deepEqual([half.result.reason, half.counted, half.lift.assist], ['mark-loop', false, false]);
  const twice = onScreen('ur-rre', 1, TABLET, (m) => [teeParts(m).stick, teeParts(m).stick]);
  assert.deepEqual([twice.result.reason, twice.counted], ['mark-shape', true], 'two straight lines are a miss');
  assert.equal(startPlans(load('ur-rre')).length, (load('ur-rre').plans ?? [1]).length);
  assert.ok(markCentre(markOf('ur-rre').points));
});
