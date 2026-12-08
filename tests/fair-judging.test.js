// Run: node --test tests/fair-judging.test.js
// Slice 5U: fair judging. A letter she writes on her own counts when it clearly
// looks like the letter, however she builds it: the fair reading (src/copy.js
// FAIR), accepted forms (data/child-shapes.js `alt`), and a size a bit off
// counting with a hint (SIZE_HINT). Scribbles, wrong letters and mirror images
// judge as before. Every name here is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scoreCopy, compareIds, sameShape, FAIR, SIZE_HINT, SIZE_TWINS, sizeVerdict, mirrorChar, copyLogEntry } from '../src/copy.js';
import { CHILD_SHAPES } from '../data/child-shapes.js';
import { charFile } from '../src/session.js';
import { nameOf, placeLetters, nameSlots } from '../src/name.js';
import { scoreName, nameCompareIds } from '../src/name-copy.js';
import { seeded, wobble, slant, sized, poly, bow, HANDS } from './crude-letters.js';

const CHARS = {};
const char = (id) => (CHARS[id] ??= JSON.parse(readFileSync(new URL(`../data/chars/${charFile(id)}.json`, import.meta.url), 'utf8')));
const judge = (id, strokes) => scoreCopy(strokes, char(id), { others: compareIds(id).filter((i) => i !== id).map(char) });
const lines = (id) => char(id).strokes.filter((s) => s.kind === 'line').map((s) => s.points);
const join = (...p) => p.flat();
const m = 0.08;
const handed = (strokes, h, rnd) => slant(wobble(sized(strokes, h.size), h.amp, rnd), h.slant);
const bez = (p0, p1, p2, n = 20) => Array.from({ length: n }, (_, i) => {
  const t = i / (n - 1);
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
});

// ---------------------------------------------------------------------------
// The r from the tablet video: stem, lift, then a short arch part-way up

// Her r: a stick from `top` to the grass line, then an arch from `from` on the
// stick, over to (endX, endY).
const twoStrokeR = ({ top = 0.5, from = 0.75, endX = 0.4, endY = 0.58 } = {}) => [
  poly([m, top], [m, 1]),
  bez([m, from], [0.1, 0.47], [endX, endY]),
];

test('the r from the video: stem, lift, then a short arch from part-way up, passes in every hand', () => {
  const rnd = seeded(11);
  const failed = [];
  for (const from of [0.55, 0.65, 0.75, 0.85]) {
    for (const endX of [0.4, 0.5]) {
      for (const endY of [0.5, 0.58, 0.68]) {
        for (const h of [{ amp: 0.02, slant: 0, size: 1 }, { amp: 0.02, slant: 0.1, size: 0.9 }, { amp: 0.02, slant: -0.07, size: 1.15 }]) {
          const r = judge('r', handed(twoStrokeR({ from, endX, endY }), h, rnd));
          if (!r.ok) failed.push(`from ${from}, to (${endX}, ${endY}), slant ${h.slant}: ${r.reason} ${r.lookalike ?? ''}`);
        }
      }
    }
  }
  assert.deepEqual(failed, []);
});

test('a shorter arch (about half the model\'s) and a stick up past the dashed line: nearly every one passes', () => {
  const rnd = seeded(12);
  let ok = 0;
  let n = 0;
  for (const top of [0.5, 0.4]) {
    for (const from of [0.55, 0.7, 0.85]) {
      for (const endY of [0.5, 0.6]) {
        for (const h of [{ amp: 0.02, slant: 0, size: 1 }, { amp: 0.02, slant: 0.1, size: 0.9 }]) {
          n += 1;
          if (judge('r', handed(twoStrokeR({ top, from, endX: 0.32, endY }), h, rnd)).ok) ok += 1;
        }
      }
    }
  }
  assert.ok(ok / n >= 0.9, `${ok} of ${n}`);
});

test('the rule that rejected it: before Slice 5U a short-arch r was nearer l by shape; now the fair reading counts it', () => {
  const r = judge('r', twoStrokeR({ from: 0.8, endX: 0.32, endY: 0.56 }));
  assert.equal(r.ok, true, r.reason);
  // A plain stick (no arch at all) is still not an r, however it wobbles or bends.
  const stick = judge('r', [poly([m, 0.5], [m, 1])]);
  assert.equal(stick.ok, false);
  const rnd = seeded(5);
  for (let t = 0; t < 200; t++) {
    const s = wobble([char('r').strokes[0].points], 0.01 + 0.03 * rnd(), rnd);
    assert.equal(judge('r', s).ok, false, `stick ${t}`);
  }
});

test('Mirha with a short-arch r, by the letter slots, passes', () => {
  const ids = nameOf('Mirha').letters;
  const chars = ids.map(char);
  const letters = placeLetters(chars);
  const k = ids.indexOf('r');
  for (const r of [twoStrokeR({ from: 0.8, endX: 0.32, endY: 0.56 }), twoStrokeR({ from: 0.65, endX: 0.4, endY: 0.6 })]) {
    const strokes = letters.flatMap((L, i) => (i === k ? r : chars[i].strokes.map((s) => s.points)).map((p) => p.map(([x, y]) => [x + L.x, y])));
    const res = scoreName(strokes, letters, chars, { othersOf: (id) => nameCompareIds(id).map(char), slots: nameSlots(letters) });
    assert.equal(res.ok, true, `${res.reason} ${res.letters[k].reason}`);
  }
});

// ---------------------------------------------------------------------------
// Accepted forms (approved list)

const FORMS = [
  ['r', 'short arch', [poly([m, 0.5], [m, 1]), bow(0.24, 0.7, 0.16, 0.18, 180, 300)]],
  ['r', 'arch from the top of the stick', [poly([m, 0.5], [m, 1]), bow(0.28, 0.62, 0.2, 0.12, 180, 330)]],
  ['r', 'tall stick', [poly([m, 0.35], [m, 1]), bow(0.28, 0.75, 0.2, 0.22, 180, 320)]],
  ['4', 'open, slanted', [poly([0.3, 0], [m, 0.65], [0.6, 0.65]), poly([0.46, 0.3], [0.46, 1])]],
  ['4', 'open, upright', [poly([m, 0], [m, 0.65], [0.6, 0.65]), poly([0.46, 0], [0.46, 1])]],
  ['1', 'plain stick', [poly([0.3, 0], [0.3, 1])]],
  ['J', 'with a top bar', [poly([0.36, 0], [0.8, 0]), join(poly([0.58, 0], [0.58, 0.75]), bow(0.33, 0.75, 0.25, 0.24, 0, 180))]],
  ['I', 'with bars', [poly([0.3, 0], [0.3, 1]), poly([0.08, 0], [0.52, 0]), poly([0.08, 1], [0.52, 1])]],
  ['8', 'two stacked circles', [bow(0.35, 0.24, 0.2, 0.24, 0, 360), bow(0.35, 0.74, 0.26, 0.26, 0, 360)]],
  ['a', 'a circle, then the stick', [bow(0.33, 0.75, 0.25, 0.25, 0, 360), poly([0.58, 0.5], [0.58, 1])]],
  ['d', 'a circle, then the tall stick', [bow(0.33, 0.75, 0.25, 0.25, 0, 360), poly([0.58, 0], [0.58, 1])]],
  ['q', 'a circle, then the stick', [bow(0.33, 0.75, 0.25, 0.25, 0, 360), poly([0.58, 0.5], [0.58, 1.5])]],
  ['n', 'arch drawn on its own', [poly([m, 0.5], [m, 1]), join(bow(0.33, 0.75, 0.25, 0.25, 180, 360), poly([0.58, 0.75], [0.58, 1]))]],
  ['m', 'two arches drawn on their own', [poly([m, 0.5], [m, 1]), join(bow(0.29, 0.72, 0.21, 0.22, 180, 360), poly([0.5, 0.72], [0.5, 1])), join(bow(0.71, 0.72, 0.21, 0.22, 180, 360), poly([0.92, 0.72], [0.92, 1]))]],
  ['M', 'four strokes', [poly([m, 0], [m, 1]), poly([m, 0], [0.5, 0.65]), poly([0.5, 0.65], [0.92, 0]), poly([0.92, 0], [0.92, 1])]],
  ['E', 'top bar, stem and bottom bar in one, then the middle', [poly([0.5, 0], [m, 0], [m, 1], [0.5, 1]), poly([m, 0.5], [0.42, 0.5])]],
];

test('every accepted form passes, in many child-like hands', () => {
  const rnd = seeded(21);
  const failed = [];
  for (const [id, name, strokes] of FORMS) {
    for (let t = 0; t < 10; t++) {
      const h = { amp: 0.01 + 0.02 * rnd(), slant: -0.06 + 0.16 * rnd(), size: 0.9 + 0.2 * rnd() };
      const r = judge(id, handed(strokes, h, rnd));
      if (!r.ok) failed.push(`${id} ${name}: ${r.reason} ${r.lookalike ?? ''}`);
    }
  }
  assert.deepEqual(failed, []);
});

test('a rounded y (u with a tail) passes in most hands; the rest read as an unclosed g (docs/ideas.md)', () => {
  const y = [join(poly([m, 0.5], [m, 0.8]), bow(0.33, 0.8, 0.25, 0.2, 180, 0).reverse()), join(poly([0.58, 0.5], [0.58, 1.3]), bow(0.36, 1.3, 0.22, 0.18, 0, 160))];
  assert.equal(judge('y', y).ok, true);
  const rnd = seeded(21);
  let ok = 0;
  for (let t = 0; t < 20; t++) {
    const r = judge('y', handed(y, { amp: 0.01 + 0.025 * rnd(), slant: -0.08 + 0.2 * rnd(), size: 0.85 + 0.3 * rnd() }, rnd));
    if (r.ok) ok += 1;
    else assert.equal(r.lookalike, 'g');
  }
  assert.ok(ok >= 12, `${ok} of 20`);
});

test('the accepted forms are templates only (alt), never shown: Jugnu\'s models are unchanged', () => {
  const alts = Object.entries(CHILD_SHAPES).flatMap(([id, list]) => list.filter((s) => s.alt).map((s) => `${id}: ${s.name}`));
  assert.deepEqual(alts.sort(), ['1: plain stick', '4: open, slanted', '4: open, upright', 'I: with bars', 'J: with a top bar', 'r: short arch', 'r: tall stick', 'y: rounded, like u with a tail']);
  // The default plan of each is still the model's.
  assert.equal(lines('1').length, 2); // flag and stem
  assert.equal(lines('4').length, 3); // closed 4
});

// ---------------------------------------------------------------------------
// Safeguards: wrong letters, scribbles and mirror images

test('the usual confusable pairs written as the wrong letter still fail, both ways, in every hand', () => {
  const pairs = [['r', 'n'], ['h', 'n'], ['u', 'v'], ['a', 'd'], ['i', 'l'], ['b', 'h'], ['c', 'e'], ['o', 'a'], ['U', 'V'], ['M', 'N'], ['E', 'F'], ['P', 'R'], ['O', 'Q'], ['C', 'G']];
  const rnd = seeded(3);
  for (const [x, y] of pairs) {
    for (const [target, wrote] of [[x, y], [y, x]]) {
      for (const h of HANDS) {
        const r = judge(target, handed(char(wrote).strokes.map((s) => s.points), h, rnd));
        assert.equal(r.ok, false, `${wrote} for ${target} (${h.name})`);
        assert.notEqual(r.fair, true, `${wrote} for ${target}`);
      }
    }
  }
});

test('a scribble still fails for every accepted form\'s letter', () => {
  const rnd = seeded(8);
  for (const id of ['r', 'y', '4', '1', 'J', 'I']) {
    for (let t = 0; t < 4; t++) {
      const pts = Array.from({ length: 14 }, () => [0.1 + 0.6 * rnd(), 0.5 + 0.5 * rnd()]);
      const scribble = [pts.flatMap((p, i) => (i === 0 ? [p] : poly(pts[i - 1], p).slice(1)))];
      assert.equal(judge(id, scribble).ok, false, `scribble for ${id}`);
    }
  }
});

// Mirror images judge exactly as before Slice 5U (approved: "guard only"):
// b d p q turned round are the other letter; other letters turned round count
// as before, and Jugnu shows the right way round once. The fair reading never
// reads a letter turned round.
const withoutFair = (fn) => {
  const keep = FAIR.maxDistance;
  FAIR.maxDistance = -1; // no template is near enough: the fair reading is off
  try { return fn(); } finally { FAIR.maxDistance = keep; }
};

test('mirror images: reversed b, d, p, q still fail as the other letter', () => {
  const rnd = seeded(9);
  for (const [id, as] of [['b', 'd'], ['d', 'b'], ['p', 'q'], ['q', 'p']]) {
    for (const h of HANDS) {
      const r = judge(id, handed(mirrorChar(char(id)).strokes.map((s) => s.points), h, rnd));
      assert.equal(r.ok, false, `${id} turned round (${h.name})`);
      assert.equal(r.reason, 'looks-like');
      assert.equal(r.lookalike, as);
    }
  }
});

test('mirror images: reversed s, z, N, S, Z, 2, 3, 5, 7, 9 judge exactly as without the fair reading (never a fair pass)', () => {
  const rnd = seeded(10);
  for (const id of ['s', 'z', 'N', 'S', 'Z', '2', '3', '5', '7', '9', 'r', 'y', '4', 'J']) {
    for (const h of HANDS) {
      const strokes = handed(mirrorChar(char(id)).strokes.filter((s) => s.kind === 'line').map((s) => s.points), h, rnd);
      const now = judge(id, strokes);
      const before = withoutFair(() => judge(id, strokes));
      assert.equal(now.ok, before.ok, `${id} turned round (${h.name})`);
      assert.equal(now.reason, before.reason, `${id} turned round (${h.name})`);
      assert.equal(now.mirrored, before.mirrored, `${id} turned round (${h.name})`);
      assert.notEqual(now.fair, true, `${id} turned round`);
    }
  }
});

test('the fair reading adds no wrong-letter passes: every letter of a board written for every other', () => {
  const rnd = seeded(4);
  const added = [];
  for (const set of ['abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '0123456789']) {
    for (const target of set) {
      for (const wrote of set) {
        if (wrote === target || sameShape(wrote, target)) continue;
        const strokes = wobble(char(wrote).strokes.map((s) => s.points), 0.02, rnd);
        const now = judge(target, strokes);
        if (now.ok && !withoutFair(() => judge(target, strokes)).ok) added.push(`${wrote} for ${target}`);
      }
    }
  }
  assert.deepEqual(added, []);
});

// ---------------------------------------------------------------------------
// Size: a bit off counts with a hint (approved: 60% to 150%)

test('size: 60% to 150% counts with a hint, except where size is the only difference between two letters', () => {
  assert.deepEqual(SIZE_HINT, { min: 0.6, max: 1.5 });
  assert.deepEqual(sizeVerdict(1, 'r'), { reason: null, hint: null });
  assert.deepEqual(sizeVerdict(1.3, 'r'), { reason: null, hint: 'too-big' });
  assert.deepEqual(sizeVerdict(0.62, 'H'), { reason: null, hint: 'too-small' });
  assert.deepEqual(sizeVerdict(1.6, 'H'), { reason: 'too-big', hint: null });
  assert.deepEqual(sizeVerdict(0.55, 'H'), { reason: 'too-small', hint: null });
  for (const id of ['c', 'C', 'o', 'O', '0', 's', 'S', 'u', 'U', 'v', 'V', 'w', 'W', 'x', 'X', 'z', 'Z', 'p', 'P', 'i', 'l', 'I', 'j', 'J']) {
    assert.ok(SIZE_TWINS.has(id), id);
    assert.deepEqual(sizeVerdict(1.3, id), { reason: 'too-big', hint: null }, id);
  }
  // A capital C written for c is still too big: its size is all that tells them apart.
  assert.equal(judge('c', lines('C')).reason, 'too-big');
});

test('a hinted size is logged', () => {
  const big = lines('H').map((p) => p.map(([x, y]) => [x * 1.35, 1 - (1 - y) * 1.35]));
  const r = judge('H', big);
  assert.equal(r.ok, true);
  assert.equal(r.sizeHint, 'too-big');
  const e = copyLogEntry({ char: 'H', result: r, attempt: 1 });
  assert.equal(e.sizeHint, 'too-big');
  assert.equal(e.fair, false);
});
