// Run: node --test tests/my-drawings.test.js
// Her free drawings on their shelf: src/my-drawings.js, src/storage.js savePaper,
// and the way there and back (src/session.js). Made-up names only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { KEEP, worthKeeping, thin, packDrawing, unpackDrawing, cleanPapers, placeDrawing, fitDrawing, shelfLayout } from '../src/my-drawings.js';
import { inkStroke, eraseStroke, covers, paintAt, RAINBOW_CHUNK } from '../src/strokes.js';
import { childStore, addChildProfile, removeChildProfile, readPapers, readPaper, savePaper, PAPERS_KEY } from '../src/storage.js';
import { navigate, tuneFor } from '../src/session.js';
import { cornerButtons } from '../src/screen-parts.js';

function memoryStore(full = () => false) {
  const data = new Map();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => { if (full(k, v)) throw new Error('QuotaExceededError'); data.set(k, String(v)); },
    removeItem: (k) => void data.delete(k),
    key: (i) => [...data.keys()][i] ?? null,
    get length() { return data.size; },
  };
}
const line = (pts, color = '#1565C0') => ({ ...inkStroke(pts[0], color, 22), pts });
// A round scribble, a point every few px as a finger gives them.
const loop = (cx, cy, r, turns = 3, color) => line(Array.from({ length: turns * 60 }, (_, i) => [cx + r * Math.cos(i / 9.55), cy + r * Math.sin(i / 9.55) + i / 7]), color);
const PICTURE = { h: 760, strokes: [loop(300, 300, 120), loop(800, 400, 200, 2, null), { ...eraseStroke([780, 210]), pts: [[780, 210], [900, 640]] }, line([[1000.4, 100.6]], '#E53935')] };

test('a saved drawing comes back as she drew it: every line within a unit or two, erased parts still erased', () => {
  const back = unpackDrawing(packDrawing(PICTURE));
  assert.equal(back.h, 760);
  assert.deepEqual(back.strokes.map((s) => [s.kind, s.color, s.width]), PICTURE.strokes.map((s) => [s.kind, s.color, s.width]));
  PICTURE.strokes.forEach((s, i) => {
    for (const p of s.pts) assert.ok(covers({ ...back.strokes[i], width: 5 }, p), `stroke ${i} stays by ${p}`);
  });
  for (const p of PICTURE.strokes[2].pts) assert.equal(paintAt(back.strokes, p), null);
});

test('a drawing is small, and opening and saving it again and again never wears it away', () => {
  const text = packDrawing(PICTURE);
  assert.ok(text.length < JSON.stringify(PICTURE).length / 6, `${text.length} characters`);
  const again = packDrawing(unpackDrawing(text));
  assert.equal(packDrawing(unpackDrawing(again)), again);
  let d = PICTURE;
  for (let i = 0; i < 10; i++) d = unpackDrawing(packDrawing(d));
  PICTURE.strokes.forEach((s, i) => s.pts.forEach((p) => assert.ok(covers({ ...d.strokes[i], width: 6 }, p), 'ten times later still her line')));
});

test('a rainbow line keeps its colors: no piece longer than one color', () => {
  const { strokes: [s] } = unpackDrawing(packDrawing({ h: 640, strokes: [line([[0, 0], [600, 0], [600, 300]], null)] }));
  for (let i = 1; i < s.pts.length; i++) assert.ok(Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]) <= RAINBOW_CHUNK + 0.001);
});

test('a giant drawing is saved more simply; one too big even so is not', () => {
  const wobble = Array.from({ length: 60 }, (_, k) => line(Array.from({ length: 600 }, (_, i) => [i * 2, k * 10 + (i % 2) * 4])));
  assert.ok(packDrawing({ h: 640, strokes: wobble }).length <= KEEP.one);
  assert.equal(packDrawing(PICTURE, { ...KEEP, one: 50 }), null);
});

test('thin keeps the ends and the corners', () => {
  assert.deepEqual(thin([[0, 0], [50, 0.4], [100, 0], [100, 50], [100, 100]], 1), [[0, 0], [100, 0], [100, 100]]);
  assert.deepEqual(thin([[5, 5]], 1), [[5, 5]]);
  assert.ok(thin([[0, 0], [100, 0], [0, 0]], 1).length === 3, 'there and back is not a dot');
});

test('a stray touch is not a drawing', () => {
  assert.equal(worthKeeping([]), false);
  assert.equal(worthKeeping([line([[5, 5]])]), false);
  assert.equal(worthKeeping([{ ...eraseStroke([0, 0]), pts: [[0, 0], [900, 0]] }]), false);
  assert.equal(worthKeeping([line([[0, 0], [130, 0]])]), true);
  assert.equal(worthKeeping([line([[5, 5]]), line([[50, 5]]), line([[90, 5]])]), true);
});

test('broken data never stops the shelf', () => {
  for (const t of ['', 'null', '{}', '[1]', '{"h":640}', '{"h":640,"s":[]}', '{"h":0,"s":[["#111111",22,1,1]]}', '{"h":640,"s":[["url(x)",22,1,1],["#111111",22,1],5]}']) assert.equal(unpackDrawing(t), null, t);
  assert.equal(unpackDrawing('{"h":640,"s":[["#111111",22,1,1],7]}').strokes.length, 1);
  assert.deepEqual(cleanPapers([{ id: 2, size: 5 }, { id: 2 }, null, { id: 'x' }, { id: 3 }]), [{ id: 2, size: 5 }, { id: 3, size: 0 }]);
  assert.deepEqual(cleanPapers('no'), []);
});

test('the newest is last; one she draws on again becomes the newest; past the limits the oldest go', () => {
  const keep = { ...KEEP, drawings: 3, chars: 100 };
  let r = placeDrawing([], null, 10, keep);
  for (let i = 0; i < 2; i++) r = placeDrawing(r.list, null, 10, keep);
  assert.deepEqual(r.list.map((p) => p.id), [1, 2, 3]);
  r = placeDrawing(r.list, 1, 20, keep);
  assert.deepEqual([r.id, r.list.map((p) => p.id), r.gone], [1, [2, 3, 1], []]);
  r = placeDrawing(r.list, null, 10, keep);
  assert.deepEqual([r.id, r.list.map((p) => p.id), r.gone], [4, [3, 1, 4], [2]]);
  r = placeDrawing(r.list, null, 85, keep);
  assert.deepEqual([r.id, r.list.map((p) => p.id), r.gone], [5, [4, 5], [3, 1]]);
});

test('each child has a shelf of their own, and a removed child leaves no drawing behind', () => {
  const real = memoryStore();
  const a = addChildProfile({ name: 'Sara' }, real).child.id;
  const b = addChildProfile({ name: 'Omar' }, real).child.id;
  const id = savePaper(null, PICTURE, childStore(real, a));
  assert.equal(readPaper(id, childStore(real, a)).strokes.length, 4);
  assert.equal(savePaper(id, PICTURE, childStore(real, a)), id);
  assert.equal(readPapers(childStore(real, a)).length, 1);
  assert.deepEqual(readPapers(childStore(real, b)), []);
  assert.equal(readPaper(id, childStore(real, b)), null);
  removeChildProfile(a, real);
  assert.deepEqual([...real.data.keys()].filter((k) => k.includes('paper')), []);
});

test('the shelf never outgrows its limits, and dropped drawings leave storage', () => {
  const store = memoryStore();
  for (let i = 0; i < KEEP.drawings + 5; i++) savePaper(null, PICTURE, store);
  assert.equal(readPapers(store).length, KEEP.drawings);
  assert.equal([...store.data.keys()].filter((k) => k.startsWith('td.paper.')).length, KEEP.drawings);
  assert.ok(readPapers(store).every((p) => readPaper(p.id, store)));
});

test('a full storage never throws and never costs her an older drawing', () => {
  let full = false;
  const store = memoryStore(() => full);
  const id = savePaper(null, PICTURE, store);
  full = true;
  assert.equal(savePaper(null, PICTURE, store), null);
  assert.equal(savePaper(id, { h: 640, strokes: [line([[0, 0], [200, 0]])] }, store), id);
  assert.equal(readPaper(id, store).strokes.length, 4);
  assert.equal(JSON.parse(store.getItem(PAPERS_KEY)).length, 1);
});

test('a drawing from a taller paper is shown whole and in the middle of a shorter one', () => {
  assert.equal(fitDrawing(PICTURE, 760), PICTURE);
  assert.equal(fitDrawing(PICTURE, 900), PICTURE);
  const d = fitDrawing({ h: 800, strokes: [line([[0, 0], [1280, 800]])] }, 400);
  assert.deepEqual([d.h, d.strokes[0].pts, d.strokes[0].width], [400, [[320, 0], [960, 400]], 11]);
});

test('the way: the menu leads to her shelf once something is on it, and back from the paper too', () => {
  const menu = { screen: 'drawing' }, shelf = { screen: 'drawings' };
  assert.deepEqual(navigate(menu, { type: 'openPaper', shelf: true }), shelf);
  assert.deepEqual(navigate(menu, { type: 'openPaper', shelf: false }), { screen: 'paper' });
  assert.deepEqual(navigate(shelf, { type: 'openPaper' }), { screen: 'paper' });
  assert.deepEqual(navigate(shelf, { type: 'openDrawing', id: 3 }), { screen: 'paper', drawing: 3 });
  assert.equal(navigate(shelf, { type: 'openDrawing' }), shelf);
  assert.equal(navigate(menu, { type: 'openDrawing', id: 3 }), menu);
  assert.deepEqual(navigate({ screen: 'paper', drawing: 3 }, { type: 'back', shelf: true }), shelf);
  assert.deepEqual(navigate({ screen: 'paper' }, { type: 'back', shelf: false }), menu);
  assert.deepEqual(navigate(shelf, { type: 'back', shelf: true }), menu);
  assert.deepEqual(navigate({ screen: 'dots', level: 1, picture: 'house' }, { type: 'back', shelf: true }), menu);
  assert.equal(tuneFor('drawings'), 'board');
  assert.equal(cornerButtons(shelf).back, true);
});

test('every card is big enough to tap and stays between the buttons, on every screen', () => {
  for (const [w, h] of [[1280, 800], [1280, 626], [1180, 820], [1133, 744], [1024, 600], [1024, 530], [932, 430], [915, 412], [852, 278], [826, 324], [667, 330], [640, 360], [592, 280]]) {
    for (const n of [0, 3, 7, KEEP.drawings]) {
      const l = shelfLayout(w, h, n), min = h <= 520 ? 64 : 88;
      assert.ok(l.tile.h >= min && l.tile.w >= min, `${w}x${h}: ${l.tile.w} x ${l.tile.h}`);
      assert.ok(l.tile.w * l.cols <= l.width, `${w}x${h} fits across`);
      assert.ok((l.tile.h + l.plank) * l.rows <= h, `${w}x${h} fits down`);
      assert.ok(l.perPage * l.pages >= n, 'every drawing has a page');
    }
  }
});
