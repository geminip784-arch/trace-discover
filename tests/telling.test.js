// Run: node --test tests/telling.test.js
// Telling the time: every question has one right answer and no trick finds it, it gets harder
// only as she gets hours right, the hands stand where they should, and it fits every screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TELLING, HOURS, faceNumbers, later, tellingSaved, tellingPlay, tellingAfterPlay, tellingNote, hourSpot, angleAt, hourAt, nearTurn,
  tellingLayout, tellingEnd,
} from '../src/telling.js';
import { navigate, boardTileCount, tuneFor, TELLING_GAME } from '../src/session.js';
import { cornerButtons } from '../src/screen-parts.js';
import { setNote } from '../src/notes.js';
import { howtoKind, firstTime } from '../src/howto.js';
import { TELLING_KEY, readTelling, saveTelling } from '../src/storage.js';
import { SHARED_KEYS } from '../src/children.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const at = (level, missed = []) => ({ level, missed });
const LEVELS = [1, 2, 3, 4];
const all = (level, n = 400) => Array.from({ length: n }, (_, s) => tellingPlay(at(level), [], seeded((s + 1) * 7919))).flat();

test('hours go round the clock', () => {
  assert.equal(later(12, 1), 1);
  assert.equal(later(1, -1), 12);
  assert.equal(later(12, -7), 5);
  assert.equal(later(11, 14), 1);
});

test('a play: five different hours, each asked one way with one right answer', () => {
  for (const level of LEVELS) for (let s = 1; s < 200; s++) {
    const play = tellingPlay(at(level), [], seeded(s));
    assert.equal(new Set(play.map((r) => r.hour)).size, TELLING.rounds);
    for (const r of play) {
      assert.ok(HOURS.includes(r.hour));
      if (r.kind === 'set') { assert.ok(HOURS.includes(r.start)); assert.ok(![0, 1, 11].includes((r.start - r.hour + 12) % 12), 'it starts away from the answer'); continue; }
      assert.equal(new Set(r.choices).size, TELLING.choices);
      assert.ok(r.choices.every((h) => HOURS.includes(h)));
      assert.equal(r.choices[r.right], r.hour);
    }
  }
});

test('it gets harder: reading, then turning the hand, then fewer numbers, then none and 7:00', () => {
  const kinds = (level) => new Set(all(level, 20).map((r) => r.kind));
  assert.deepEqual([...kinds(1)], ['read']);
  assert.deepEqual([...kinds(2)].sort(), ['read', 'set']);
  assert.deepEqual([...kinds(3)].sort(), ['read', 'set']);
  assert.deepEqual([...kinds(4)].sort(), ['pick', 'set']);
  assert.deepEqual(LEVELS.map((l) => faceNumbers(l).length), [12, 12, 4, 0]);
  assert.ok(all(1).every((r) => r.hour !== 12), 'both hands on one number wait for level 2');
  assert.ok(all(2).some((r) => r.hour === 12));
  assert.ok(all(4, 5).every((r) => r.written === `${r.hour}:00`));
});

test('no trick finds the right card: its place, the middle number, or never 12', () => {
  for (const level of LEVELS) {
    const rounds = all(level).filter((r) => r.choices);
    const share = (won) => rounds.filter(won).length / rounds.length;
    for (const i of [0, 1, 2]) assert.ok(Math.abs(share((r) => r.right === i) - 1 / 3) < 0.05, `level ${level} place ${i}`);
    const sorted = (r) => [...r.choices].sort((a, b) => a - b).indexOf(r.hour);
    for (const i of [0, 1, 2]) assert.ok(share((r) => sorted(r) === i) < 0.48, `level ${level}: number ${i} in order wins ${share((r) => sorted(r) === i)}`);
    assert.ok(rounds.every((r) => r.choices.some((h) => h === later(r.hour, 1) || h === later(r.hour, -1))), 'an hour beside it is always there');
  }
  // Reading the long hand is the mistake to catch: 12 is a wrong card often, not always.
  const read = all(1);
  const twelve = read.filter((r) => r.choices.includes(12)).length / read.length;
  assert.ok(twelve > 0.35 && twelve < 0.75, String(twelve));
});

test('the hours she missed come first; those of the last play last', () => {
  for (let s = 1; s < 60; s++) {
    const hours = tellingPlay(at(3, [4, 9]), [4, 1, 2, 3, 5], seeded(s)).map((r) => r.hour);
    assert.ok(hours.includes(4) && hours.includes(9));
    assert.ok(![1, 2, 3, 5].some((h) => hours.includes(h)));
  }
});

test('the level: up after at most one slip, the same after some, down after many', () => {
  assert.deepEqual(tellingAfterPlay(at(1), [], 0), { level: 2, missed: [] });
  assert.deepEqual(tellingAfterPlay(at(1), [7], 1), { level: 2, missed: [7] });
  assert.deepEqual(tellingAfterPlay(at(2), [7, 7, 3], 3), { level: 2, missed: [7, 3] });
  assert.equal(tellingAfterPlay(at(3), [], TELLING.downAt).level, 2);
  assert.equal(tellingAfterPlay(at(1), [], 20).level, 1);
  assert.equal(tellingAfterPlay(at(4), [], 0).level, 4);
});

test('what is saved is per child, and a broken save is a fresh start', () => {
  const m = new Map();
  const store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)) };
  const fresh = { level: 1, missed: [] };
  assert.deepEqual(readTelling(store), fresh);
  saveTelling({ level: 3, missed: [8] }, store);
  assert.deepEqual(readTelling(store), { level: 3, missed: [8] });
  for (const bad of ['{oops', '[]', '7', 'null', '{"level":9,"missed":[0,13,"4"]}']) { m.set(TELLING_KEY, bad); assert.deepEqual(readTelling(store), fresh, bad); }
  assert.deepEqual(tellingSaved({ level: 2 }), { level: 2, missed: [] });
  assert.ok(!SHARED_KEYS.includes(TELLING_KEY));
});

test('the hand: a touch at each number, or between it and the middle, means that hour; it turns the short way', () => {
  for (const h of HOURS) for (const r of [0.1, 0.278, 0.45]) { const s = hourSpot(h, r); assert.equal(hourAt(angleAt(s.x, s.y)), h); }
  assert.equal(nearTurn(330, 0), 360);
  assert.equal(nearTurn(0, 330), -30);
  assert.equal(nearTurn(720, 90), 810);
  assert.equal(hourAt(nearTurn(330, 30)), 1);
});

const SCREENS = [[1280, 800], [1280, 626], [1180, 820], [1133, 744], [1024, 768], [1024, 600], [1024, 530], [932, 430], [915, 412], [852, 278], [832, 384], [826, 324], [667, 375], [667, 330], [640, 360], [592, 280]];
const touch = (a, b) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;
test('it fits every screen: big enough to tap, nothing over anything else', () => {
  for (const [w, h] of SCREENS) for (const kind of ['read', 'set', 'pick', 'end']) {
    const label = `${w}x${h} ${kind}`;
    const L = kind === 'end' ? tellingEnd(w, h) : tellingLayout(w, h, kind);
    const min = h <= 520 ? 64 : 88;
    for (const c of [...(L.cards ?? []), ...(L.tick ? [L.tick] : []), ...(kind === 'pick' ? L.clocks : [])]) assert.ok(Math.min(c.w, c.h) >= min, `${label}: ${c.w} x ${c.h}`);
    // On one clock an hour is a slice: at the number it is wide enough for a finger.
    if (kind === 'set') assert.ok(L.clocks[0].w * 0.278 * (Math.PI / 6) >= 30, `${label}: ${L.clocks[0].w}`);
    const dots = L.dots.map((d) => ({ x: d.x - d.r, y: d.y - d.r, w: 2 * d.r, h: 2 * d.r }));
    const things = [...L.clocks, ...(L.cards ?? []), ...(L.tags ?? []), L.ask, L.tick, ...dots].filter(Boolean);
    for (const t of things) assert.ok(t.x >= 0 && t.y >= 0 && t.x + t.w <= w && t.y + t.h <= h, label);
    things.forEach((a, i) => things.slice(i + 1).forEach((b) => assert.ok(!touch(a, b), label)));
  }
});

test('the way: from the 123 board, and back to it', () => {
  const board = { screen: 'board', book: 'num' };
  const play = navigate(board, { type: 'openTelling' });
  assert.deepEqual(play, { screen: 'play', game: TELLING_GAME });
  for (const type of ['back', 'gameDone']) assert.deepEqual(navigate(play, { type }), board);
  assert.equal(cornerButtons(play).showme, true);
  for (const book of ['abc', 'urdu']) assert.equal(navigate({ screen: 'board', book }, { type: 'openTelling' }).screen, 'board');
  assert.equal(boardTileCount('num'), 24);
  assert.equal(tuneFor('play', TELLING_GAME), 'board');
});

test('its lines for a grown-up, and its first-time demo', () => {
  assert.ok(setNote(TELLING_GAME, null));
  assert.equal(howtoKind(TELLING_GAME), TELLING_GAME);
  assert.ok(firstTime([], TELLING_GAME));
  for (const kind of ['read', 'set', 'pick']) for (const hour of HOURS) assert.ok(tellingNote({ kind, hour }).length <= 48);
});
