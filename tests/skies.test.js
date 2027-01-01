// Run: node --test tests/skies.test.js
// Day and night: every row can be filled and is fair, it gets harder, it fits every screen; and the everyday shelf's page leads to its topics.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import {
  SKIES, SKIES_GAME, DAY, SKY_SHAPE, alikeSkies, skyArt, skiesPlay, skiesLevel, nextSkiesLevel, skiesNote, skiesLayout,
} from '../src/skies.js';
import { nextCards } from '../src/days.js';
import { EVERYDAY, TOPICS } from '../src/everyday.js';
import { navigate, tuneFor } from '../src/session.js';
import { cornerButtons } from '../src/screen-parts.js';
import { setNote } from '../src/notes.js';
import { howtoKind, firstTime } from '../src/howto.js';
import { SKIES_KEY, readSkiesLevel, saveSkiesLevel } from '../src/storage.js';
import { SHARED_KEYS } from '../src/children.js';
import { openFromHome } from './rooms-nav.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const LEVELS = [1, 2, 3, 4];
const plays = (level, n = 300) => Array.from({ length: n }, (_, i) => skiesPlay(level, seeded((i + 1) * 7919)));

test('five skies from morning to night, each with its picture', () => {
  assert.deepEqual(SKIES.map((s) => s.id), ['dawn', 'noon', 'afternoon', 'sunset', 'night']);
  for (const i of SKIES.keys()) assert.ok(existsSync(new URL(`../${skyArt(i)}`, import.meta.url)), skyArt(i));
});

test('at every window: at most three cards, the right one once, none already in the row', () => {
  for (const level of LEVELS) for (const [i, play] of plays(level).entries()) {
    assert.equal(play.length, DAY.rows[level]);
    for (const r of play) {
      const rand = seeded(i + 1);
      assert.deepEqual([...r.order].sort(), [0, 1, 2, 3, 4]);
      assert.deepEqual(r.missing, r.order.filter((s) => r.missing.includes(s)), 'the windows fill from the left');
      let missing = [...r.missing];
      let cards = r.cards;
      while (missing.length) {
        const there = cards.filter((s) => s !== null);
        assert.equal(there.length, Math.min(DAY.choices, missing.length));
        assert.equal(there.filter((s) => s === missing[0]).length, 1);
        assert.equal(new Set(there).size, there.length);
        for (const s of there) assert.ok(missing.includes(s));
        cards = cards.map((s) => (s === missing[0] ? null : s));
        missing = missing.slice(1);
        cards = nextCards(missing, cards, rand);
      }
    }
  }
});

test('level 1: no two alike; level 2: always two alike, both pairs in every play; no row twice', () => {
  const mixed = (m) => m.some((a) => m.some((b) => alikeSkies(a, b)));
  for (const level of [1, 2]) for (const play of plays(level)) {
    for (const r of play) assert.ok(r.missing.length === 3 && mixed(r.missing) === (level === 2));
    assert.equal(new Set(play.map((r) => r.missing.join())).size, play.length);
    if (level === 2) for (const pair of [[0, 3], [1, 2]]) assert.ok(play.some((r) => pair.every((s) => r.missing.includes(s))));
  }
});

test('level 3: one sky is left; level 4: the row starts later and goes on into a new morning', () => {
  for (const play of plays(3)) {
    for (const r of play) assert.deepEqual([r.order.join(), r.missing.length], ['0,1,2,3,4', 4]);
    assert.notDeepEqual(play[0].missing, play[1].missing);
  }
  for (const play of plays(4)) {
    for (const r of play) {
      assert.ok(r.order[0] !== 0 && r.missing.length === 4);
      assert.equal(r.order[r.order.indexOf(4) + 1], 0);
    }
    assert.notEqual(play[0].order[0], play[1].order[0]);
  }
});

test('the right card has no usual place', () => {
  for (const level of LEVELS) {
    const at = [0, 0, 0];
    for (const play of plays(level, 800)) for (const r of play) at[r.cards.indexOf(r.missing[0])] += 1;
    const all = at.reduce((a, b) => a + b);
    for (const n of at) assert.ok(n / all > 0.26 && n / all < 0.41, `level ${level}: ${at}`);
  }
});

test('the level: up after at most one slip, down after many, between 1 and 4, per child', () => {
  assert.deepEqual([0, 1, 2, 4, 5].map((s) => nextSkiesLevel(2, s)), [3, 3, 2, 2, 1]);
  assert.equal(nextSkiesLevel(4, 0), 4);
  assert.equal(nextSkiesLevel(1, 9), 1);
  for (const bad of [null, 0, 5, 1.5, '2', {}]) assert.equal(skiesLevel(bad), 1);
  const map = new Map();
  const store = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  assert.equal(readSkiesLevel(store), 1);
  saveSkiesLevel(3, store);
  assert.equal(readSkiesLevel(store), 3);
  map.set(SKIES_KEY, '{broken');
  assert.equal(readSkiesLevel(store), 1);
  assert.ok(!SHARED_KEYS.includes(SKIES_KEY));
});

test('the shelf opens its page, a tile a topic; back goes up one step at a time', () => {
  const page = openFromHome('everyday');
  assert.deepEqual(page, { screen: EVERYDAY });
  assert.ok(cornerButtons(page).back && cornerButtons(page).home);
  assert.equal(tuneFor(EVERYDAY), 'board');
  assert.deepEqual(navigate(page, { type: 'back' }), { screen: 'room', room: 'explore' });
  assert.equal(navigate(page, { type: 'openTopic', game: 'chess' }), page);
  for (const { game } of TOPICS) {
    const play = navigate(page, { type: 'openTopic', game });
    assert.deepEqual(play, { screen: 'play', game });
    for (const type of ['back', 'gameDone']) assert.deepEqual(navigate(play, { type }), page);
  }
  const play = openFromHome(SKIES_GAME);
  assert.equal(tuneFor('play', SKIES_GAME), 'board');
  assert.ok(cornerButtons(play).showme && setNote(SKIES_GAME));
  assert.equal(howtoKind(SKIES_GAME), SKIES_GAME);
  assert.ok(firstTime([], SKIES_GAME));
  for (const level of LEVELS) assert.ok(skiesNote({ level }).length > 10);
});

test('on every screen: the windows and cards are whole, big enough and apart', () => {
  for (const [w, h] of [[1280, 800], [1340, 800], [1280, 626], [1024, 600], [1024, 530], [1366, 1024], [1080, 810], [826, 324], [740, 360], [667, 375], [592, 280], [932, 430]]) {
    const at = `${w}x${h}`;
    const L = skiesLayout(w, h, 3);
    const inside = (b) => b.x >= 0 && b.y >= 0 && b.x + b.w <= w && b.y + b.h <= h;
    for (const row of [L.windows, L.cards]) for (const [i, b] of row.entries()) {
      assert.ok(inside(b), `${at}: off the screen`);
      assert.ok(b.h - L.word.h >= 60 && (b.h - L.word.h) * SKY_SHAPE <= b.w + 0.5, `${at}: a picture ${b.h - L.word.h} high in ${b.w}`);
      assert.ok(b.w >= L.word.size * 5.1, `${at}: "Afternoon" does not fit ${b.w}`);
      if (i) assert.ok(b.x >= row[i - 1].x + row[i - 1].w + 3.9, `${at}: too close`);
    }
    for (const c of L.cards) assert.ok(Math.min(c.w, c.h) >= (h <= 520 ? 64 : 88) && c.y >= L.plank.y + L.plank.h, `${at}: a card`);
    for (const d of L.dots) assert.ok(inside(d) && d.y + d.h <= L.plank.y, `${at}: the dots`);
  }
});
