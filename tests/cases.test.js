// Run: node --test tests/cases.test.js
// Big and small letters: every question has one right card and is fair, the letters come back
// until she knows them, it gets harder only as she gets pairs right, and it fits every screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CASES, LETTERS, SAME_SHAPE, NEW_SHAPE, CASE_WORDS, alike, twins, casesSaved, casesPlay, casesAfterPlay, casesNote, casesIds,
  casesArt, casesRoom, casesWidth, casesLayout,
} from '../src/cases.js';
import { navigate, boardTileCount, tuneFor, charFile, CASES_GAME } from '../src/session.js';
import { cornerButtons } from '../src/screen-parts.js';
import { setNote } from '../src/notes.js';
import { howtoKind, firstTime } from '../src/howto.js';
import { CASES_KEY, readCases, saveCases } from '../src/storage.js';
import { SHARED_KEYS } from '../src/children.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const allKnown = Object.fromEntries(LETTERS.map((l) => [l, 1]));
const at = (level, known = {}) => ({ level, known, missed: [] });
const LEVELS = [1, 2, 3, 4];
const each = (fn, n = 200) => { for (const level of LEVELS) for (let s = 1; s <= n; s++) for (const r of casesPlay(at(level), [], seeded(s * 7919))) fn(r, level); };
const file = (id) => JSON.parse(readFileSync(new URL(`../data/chars/${charFile(id)}.json`, import.meta.url), 'utf8'));
const charsOf = (item, big) => casesIds(item, big).map(file);

test('all 26 letters, each in level 1 or level 2, and level 3 has them all', () => {
  assert.equal(LETTERS.length, 26);
  assert.deepEqual([...SAME_SHAPE, ...NEW_SHAPE].sort(), LETTERS);
  assert.ok(NEW_SHAPE.length > CASES.rounds && SAME_SHAPE.length > CASES.rounds);
});

test('every question: three different cards, one of them the pair, and never a big I with a small l', () => {
  each((r, level) => {
    assert.equal(new Set(r.choices).size, CASES.choices);
    assert.ok(r.choices.every(Boolean));
    assert.equal(r.choices[r.right], r.item);
    assert.equal(r.word, r.item.length === 3);
    if (r.word) assert.equal(level, 4);
    for (const a of r.choices) for (const b of r.choices) for (let i = 0; i < a.length; i++) assert.ok(!twins(a[i], b[i]), `${a} ${b}`);
    if (level < 3) assert.equal(r.toBig, false);
  });
});

test('the other cards: far from it, then any, then easy to mix up, then a word one letter off', () => {
  each((r, level) => {
    for (const c of r.choices.filter((x) => x !== r.item)) {
      if (r.word) {
        assert.ok(CASE_WORDS.includes(c));
        assert.equal([...c].filter((l, i) => l !== r.item[i]).length, 1);
      } else if (level === 1) assert.ok(!alike(c, r.item), `${r.item} ${c}`);
      else if (level >= 3) assert.ok(alike(c, r.item), `${r.item} ${c}`);
    }
  });
});

test('the right card has no usual place, and both ways are asked from level 3', () => {
  const places = [0, 0, 0];
  let big = 0, n = 0;
  each((r, level) => { places[r.right] += 1; if (level >= 3) { n += 1; big += r.toBig; } });
  const all = places.reduce((a, b) => a + b);
  for (const p of places) assert.ok(p / all > 0.28 && p / all < 0.39, String(places));
  assert.ok(big / n > 0.4 && big / n < 0.6);
});

test('a play: five pairs, none twice; missed ones first, then those she knows least, last play\'s last', () => {
  for (const level of LEVELS) for (let s = 1; s < 60; s++) {
    const items = casesPlay(at(level), [], seeded(s)).map((r) => r.item);
    assert.equal(new Set(items).size, CASES.rounds);
    assert.equal(items.filter((i) => i.length === 3).length, level === 4 ? 3 : 0);
  }
  const saved = { level: 3, known: { ...allKnown, q: 0, g: 0, r: 0 }, missed: ['b', 'd'] };
  delete saved.known.q; delete saved.known.g; delete saved.known.r;
  const next = casesPlay(saved, ['b', 'd', 'x', 'y', 'z'], seeded(5)).map((r) => r.item);
  assert.deepEqual([...next].sort(), ['b', 'd', 'g', 'q', 'r']);
});

// A child who always gets them right: how many plays until every letter was asked and words come.
test('she meets all 26 before the words, in a few plays', () => {
  for (let s = 1; s < 40; s++) {
    const rand = seeded(s);
    let saved = casesSaved(null), last = [], plays = 0;
    const met = new Set();
    while (saved.level < 4) {
      const play = casesPlay(saved, last, rand);
      last = play.map((r) => r.item);
      last.forEach((l) => met.add(l));
      saved = casesAfterPlay(saved, last.map((item) => ({ item, first: true, helped: false })), 0);
      assert.ok((plays += 1) <= 9);
    }
    assert.equal(met.size, 26);
  }
});

test('the level: up after at most one slip, the same after some, down after many; a missed letter starts again', () => {
  const right = [{ item: 'c', first: true, helped: false }];
  assert.equal(casesAfterPlay(at(1), right, 0).level, 2);
  assert.equal(casesAfterPlay(at(1), right, 1).level, 2);
  assert.equal(casesAfterPlay(at(2), right, 2).level, 2);
  assert.equal(casesAfterPlay(at(2), right, CASES.downAt).level, 1);
  assert.equal(casesAfterPlay(at(1), right, 20).level, 1);
  assert.equal(casesAfterPlay(at(3), right, 0).level, 3, 'words wait for all 26');
  assert.equal(casesAfterPlay(at(3, allKnown), right, 0).level, 4);
  assert.equal(casesAfterPlay(at(4, allKnown), right, 0).level, 4);
  const after = casesAfterPlay(at(3, allKnown), [{ item: 'b', first: false, helped: false }, { item: 'g', first: true, helped: true }, { item: 'q', first: true, helped: false }], 2);
  assert.equal(after.known.b, undefined);
  assert.equal(after.known.g, 1, 'with help it is not counted, nor lost');
  assert.equal(after.known.q, 2);
  assert.deepEqual(after.missed, ['b']);
});

test('what is saved is per child, and a broken save is a fresh start', () => {
  const m = new Map();
  const store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)) };
  const fresh = { level: 1, known: {}, missed: [] };
  assert.deepEqual(readCases(store), fresh);
  const saved = { level: 3, known: { a: 2 }, missed: ['b'] };
  saveCases(saved, store);
  assert.deepEqual(readCases(store), saved);
  for (const bad of ['{oops', '[]', '7', '{"level":9,"known":{"a":-1,"zz":2},"missed":["?"]}']) { m.set(CASES_KEY, bad); assert.deepEqual(readCases(store), fresh, bad); }
  assert.ok(!SHARED_KEYS.includes(CASES_KEY));
});

test('the letters are her own tracing shapes, all in one ink, with the same room on every card', () => {
  each((r) => {
    const all = r.choices.flatMap((c) => [charsOf(c, true), charsOf(c, false)]);
    const room = casesRoom(all);
    for (const chars of all) {
      assert.ok(casesWidth(chars) <= room.width + 1e-9);
      const svg = casesArt(chars, room, '#1D2B8F');
      assert.equal(svg.match(/viewBox="[^"]*"/)[0], casesArt(all[0], room, '#1D2B8F').match(/viewBox="[^"]*"/)[0]);
      assert.equal((svg.match(/#[0-9A-Fa-f]{6}/g)).length, 1);
    }
  }, 6);
  assert.ok(casesArt([file('g')], casesRoom([[file('g')]]), '#000').includes('polyline'));
});

const SCREENS = [[1280, 800], [1280, 626], [1180, 820], [1133, 744], [1024, 768], [1024, 600], [1024, 530], [932, 430], [915, 412], [852, 278], [832, 384], [826, 324], [667, 375], [667, 330], [640, 360], [592, 280]];
const touch = (a, b) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;
test('it fits every screen: big enough cards, nothing over anything else', () => {
  for (const [w, h] of SCREENS) for (const word of [false, true]) {
    const L = casesLayout(w, h, word);
    const label = `${w}x${h} ${word ? 'word' : 'letter'}`;
    for (const c of L.cards) assert.ok(Math.min(c.w, c.h) >= (h <= 520 ? 64 : 88), `${label}: ${c.w} x ${c.h}`);
    const dots = L.dots.map((d) => ({ x: d.x - d.r, y: d.y - d.r, w: 2 * d.r, h: 2 * d.r }));
    const things = [L.tray, ...L.cards, ...L.ducks, ...dots];
    for (const t of [...things, ...L.pairs]) assert.ok(t.x >= 0 && t.y >= 0 && t.x + t.w <= w && t.y + t.h <= h, label);
    things.forEach((a, i) => things.slice(i + 1).forEach((b) => assert.ok(!touch(a, b), label)));
    for (const d of L.ducks) assert.ok(d.w > 20, `${label}: duck ${d.w}`);
    for (const p of L.pairs) for (const d of dots) assert.ok(!touch(p, d), label);
  }
});

test('the way: from either page of the ABC board, and back to that page', () => {
  for (const board of [{ screen: 'board', book: 'abc' }, { screen: 'board', book: 'abc', page: 'lower' }]) {
    const play = navigate(board, { type: 'openCases' });
    assert.equal(play.screen, 'play');
    assert.equal(play.game, CASES_GAME);
    for (const type of ['back', 'gameDone']) assert.deepEqual(navigate(play, { type }), board);
    assert.equal(cornerButtons(play).showme, true);
  }
  for (const book of ['num', 'urdu']) assert.equal(navigate({ screen: 'board', book }, { type: 'openCases' }).screen, 'board');
  assert.equal(boardTileCount('abc'), 29);
  assert.equal(tuneFor('play', CASES_GAME), 'board');
});

test('its lines for a grown-up, and its first-time demo', () => {
  assert.ok(setNote(CASES_GAME, null));
  assert.equal(howtoKind(CASES_GAME), CASES_GAME);
  assert.ok(firstTime([], CASES_GAME));
  const lines = new Set();
  each((r) => { lines.add(casesNote(r)); }, 20);
  assert.equal(lines.size, 4);
  for (const l of lines) assert.ok(l.length <= 48);
});
