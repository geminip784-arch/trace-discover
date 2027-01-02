// Run: node --test tests/seasons.test.js
// The seasons: every row can be filled and is fair, it gets harder, what belongs to a season is shown by a real picture, and it fits every screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import {
  SEASONS, SEASONS_GAME, YEAR, BELONGS, seasonArt, thingArt, seasonsPlay, seasonsLevel, nextSeasonsLevel, seasonsNote, seasonsLayout,
} from '../src/seasons.js';
import { nextCards } from '../src/days.js';
import { cornerButtons } from '../src/screen-parts.js';
import { navigate } from '../src/session.js';
import { setNote } from '../src/notes.js';
import { howtoKind, firstTime } from '../src/howto.js';
import { SEASONS_KEY, readSeasonsLevel, saveSeasonsLevel } from '../src/storage.js';
import { SHARED_KEYS } from '../src/children.js';
import { openFromHome } from './rooms-nav.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const LEVELS = [1, 2, 3, 4];
const plays = (level, n = 300) => Array.from({ length: n }, (_, i) => seasonsPlay(level, seeded((i + 1) * 7919)));
const shipped = (file) => existsSync(new URL(`../${file}`, import.meta.url));

test('four seasons from spring to winter, and what belongs to each, with their pictures', () => {
  assert.deepEqual(SEASONS.map((s) => s.id), ['spring', 'summer', 'autumn', 'winter']);
  for (const i of SEASONS.keys()) assert.ok(shipped(seasonArt(i)), seasonArt(i));
  assert.equal(BELONGS.length, 4);
  for (const thing of BELONGS.flat()) assert.ok(shipped(thingArt(thing)) && thing.name, thing.id);
});

test('at every place: at most three cards, the right one once, and the year goes round', () => {
  for (const level of LEVELS) for (const [i, play] of plays(level).entries()) {
    assert.equal(play.length, YEAR.rows[level]);
    for (const r of play) {
      const rand = seeded(i + 1);
      r.order.forEach((s, k) => { if (k) assert.equal(s, (r.order[k - 1] + 1) % 4); });
      assert.deepEqual(r.missing, r.order.filter((s) => r.missing.includes(s)), 'the places fill from the left');
      let missing = [...r.missing];
      let cards = r.cards;
      while (missing.length) {
        const there = cards.filter((s) => s !== null);
        assert.equal(there.length, Math.min(YEAR.choices, missing.length));
        assert.equal(there.filter((s) => s === missing[0]).length, 1);
        assert.equal(new Set(there).size, there.length);
        cards = cards.map((s) => (s === missing[0] ? null : s));
        missing = missing.slice(1);
        cards = nextCards(missing, cards, rand);
      }
    }
  }
});

test('each level asks for something else, and no row comes twice in a play', () => {
  for (const play of plays(1)) for (const r of play) assert.deepEqual([r.order[0], r.missing.length, r.things], [0, 3, undefined]);
  for (const play of plays(2)) {
    for (const r of play) { assert.equal(r.missing.length, 4); r.things.forEach((t, s) => assert.ok(BELONGS[s].includes(t))); }
    BELONGS.forEach((list, s) => { if (list.length > 1) assert.notEqual(play[0].things[s], play[1].things[s]); });
  }
  for (const play of plays(3)) for (const r of play) assert.ok(r.order[0] !== 0 && !r.missing.includes(r.order[0]) && r.missing.length === 3);
  for (const play of plays(4)) for (const r of play) assert.ok(r.missing.includes(r.order[0]) && r.missing.length === 3);
  for (const level of [1, 3, 4]) for (const play of plays(level)) assert.equal(new Set(play.map((r) => r.order.filter((s) => !r.missing.includes(s)).join())).size, play.length);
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
  assert.deepEqual([0, 1, 2, 4, 5].map((s) => nextSeasonsLevel(2, s)), [3, 3, 2, 2, 1]);
  assert.equal(nextSeasonsLevel(4, 0), 4);
  assert.equal(nextSeasonsLevel(1, 9), 1);
  for (const bad of [null, 0, 5, 1.5, '2', {}]) assert.equal(seasonsLevel(bad), 1);
  const map = new Map();
  const store = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  assert.equal(readSeasonsLevel(store), 1);
  saveSeasonsLevel(3, store);
  assert.equal(readSeasonsLevel(store), 3);
  map.set(SEASONS_KEY, '{broken');
  assert.equal(readSeasonsLevel(store), 1);
  assert.ok(!SHARED_KEYS.includes(SEASONS_KEY));
});

test('it opens from the shelf\'s page with its "?", its line and its demo', () => {
  const play = openFromHome(SEASONS_GAME);
  assert.deepEqual(navigate(play, { type: 'gameDone' }), { screen: 'everyday' });
  assert.ok(cornerButtons(play).showme && setNote(SEASONS_GAME));
  assert.equal(howtoKind(SEASONS_GAME), SEASONS_GAME);
  assert.ok(firstTime([], SEASONS_GAME));
  assert.equal(new Set(LEVELS.map((level) => seasonsNote({ level }))).size, 4);
});

test('on every screen: the tiles and cards are whole, big enough and apart', () => {
  for (const [w, h] of [[1280, 800], [1340, 800], [1280, 626], [1024, 600], [1024, 530], [1366, 1024], [1080, 810], [826, 324], [740, 360], [667, 375], [592, 280], [932, 430]]) {
    const at = `${w}x${h}`;
    const L = seasonsLayout(w, h, 3);
    const inside = (b) => b.x >= 0 && b.y >= 0 && b.x + b.w <= w && b.y + b.h <= h;
    assert.equal(L.windows.length, 4);
    for (const row of [L.windows, L.cards]) for (const [i, b] of row.entries()) {
      assert.ok(inside(b), `${at}: off the screen`);
      assert.ok(b.h - L.word.h >= 60 && b.h - L.word.h <= b.w + 0.5, `${at}: a tile ${b.h - L.word.h} high in ${b.w}`);
      assert.ok(b.w >= L.word.size * 4.6, `${at}: "Ice cream" does not fit ${b.w}`);
      if (i) assert.ok(b.x >= row[i - 1].x + row[i - 1].w + 3.9, `${at}: too close`);
    }
    for (const c of L.cards) assert.ok(Math.min(c.w, c.h) >= (h <= 520 ? 64 : 88) && c.y >= L.plank.y + L.plank.h, `${at}: a card`);
  }
});
