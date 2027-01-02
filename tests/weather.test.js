// Run: node --test tests/weather.test.js
// The weather: every question is fair, the things that go with it are clear, it gets harder, and it fits every screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import {
  WEATHERS, WEATHER_GAME, NEEDS, THING_NAMES, SKY, objectArt, weatherPlay, rowCards, weatherLevel, nextWeatherLevel, weatherNote, weatherLayout,
} from '../src/weather.js';
import { cornerButtons } from '../src/screen-parts.js';
import { navigate } from '../src/session.js';
import { setNote } from '../src/notes.js';
import { howtoKind, firstTime } from '../src/howto.js';
import { WEATHER_KEY, readWeatherLevel, saveWeatherLevel } from '../src/storage.js';
import { SHARED_KEYS } from '../src/children.js';
import { openFromHome } from './rooms-nav.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const LEVELS = [1, 2, 3, 4];
const plays = (level, n = 300) => Array.from({ length: n }, (_, i) => weatherPlay(level, seeded((i + 1) * 7919)));

test('every weather and every thing has its picture and its name', () => {
  for (const name of [...WEATHERS.map((w) => w.art), ...Object.keys(THING_NAMES), 'autumn-leaf']) assert.ok(existsSync(new URL(`../${objectArt(name)}`, import.meta.url)), name);
  for (const n of NEEDS) for (const t of [n.thing, ...n.not]) assert.ok(THING_NAMES[t], t);
});

test('level 2: nothing that could go with the weather is offered as wrong', () => {
  const ids = NEEDS.map((n) => WEATHERS[n.weather].id);
  for (const [i, n] of NEEDS.entries()) {
    assert.ok(n.not.length >= 2 && !n.not.includes(n.thing));
    for (const [j, other] of NEEDS.entries()) if (ids[i] === ids[j]) assert.ok(!n.not.includes(other.thing), `${other.thing} also goes with ${ids[i]}`);
  }
  const not = (id) => NEEDS.filter((n, i) => ids[i] === id).flatMap((n) => n.not);
  assert.ok(!not('snowy').includes('umbrella') && !not('sunny').includes('umbrella') && !not('sunny').includes('kite') && !not('sunny').includes('ice-cream') && !not('windy').includes('scarf'));
});

test('levels 1 and 2: three cards, the right one once; every weather, or thing, once in a play', () => {
  for (const level of [1, 2]) for (const play of plays(level)) {
    assert.equal(play.length, SKY.rounds[level]);
    for (const [i, r] of play.entries()) {
      assert.equal(r.cards.length, SKY.choices);
      assert.equal(new Set(r.cards).size, SKY.choices);
      assert.ok(r.cards.includes(r.right));
      if (i) assert.notEqual(r.weather, play[i - 1].weather);
    }
    assert.equal(new Set(play.map((r) => r.right)).size, 5);
  }
});

test('levels 3 and 4: rows of three and four, no weather twice, each beginning with another', () => {
  for (const level of [3, 4]) for (const [i, play] of plays(level).entries()) {
    assert.equal(play.length, SKY.rounds[level]);
    assert.equal(new Set(play.map((r) => r.row[0])).size, play.length);
    for (const { row } of play) {
      assert.equal(row.length, level);
      assert.equal(new Set(row).size, level);
      for (const spot of row.keys()) {
        const cards = rowCards(row, spot, seeded(i + spot + 1));
        assert.ok(cards.length >= 2 && cards.length <= SKY.choices && cards.includes(row[spot]), 'always something to choose');
        assert.equal(new Set(cards).size, cards.length);
        for (const w of row.slice(0, spot)) assert.ok(!cards.includes(w));
      }
    }
  }
});

test('the right card has no usual place', () => {
  for (const level of LEVELS) {
    const at = [0, 0, 0];
    for (const [i, play] of plays(level, 800).entries()) for (const r of play) at[r.row ? rowCards(r.row, 0, seeded((i + 3) * 7919)).indexOf(r.row[0]) : r.cards.indexOf(r.right)] += 1;
    const all = at.reduce((a, b) => a + b);
    for (const n of at) assert.ok(n / all > 0.26 && n / all < 0.41, `level ${level}: ${at}`);
  }
});

test('the level: up after at most one slip, down after many, between 1 and 4, per child', () => {
  assert.deepEqual([0, 1, 2, 4, 5].map((s) => nextWeatherLevel(2, s)), [3, 3, 2, 2, 1]);
  assert.equal(nextWeatherLevel(4, 0), 4);
  assert.equal(nextWeatherLevel(1, 9), 1);
  for (const bad of [null, 0, 5, 1.5, '2', {}]) assert.equal(weatherLevel(bad), 1);
  const map = new Map();
  const store = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  assert.equal(readWeatherLevel(store), 1);
  saveWeatherLevel(3, store);
  assert.equal(readWeatherLevel(store), 3);
  map.set(WEATHER_KEY, '{broken');
  assert.equal(readWeatherLevel(store), 1);
  assert.ok(!SHARED_KEYS.includes(WEATHER_KEY));
});

test('it opens from the shelf\'s page with its "?", its line and its demo', () => {
  const play = openFromHome(WEATHER_GAME);
  assert.deepEqual(navigate(play, { type: 'gameDone' }), { screen: 'everyday' });
  assert.ok(cornerButtons(play).showme && setNote(WEATHER_GAME));
  assert.equal(howtoKind(WEATHER_GAME), WEATHER_GAME);
  assert.ok(firstTime([], WEATHER_GAME));
  for (const level of LEVELS) for (const r of weatherPlay(level, seeded(5))) assert.ok(weatherNote(r).length > 10);
});

test('on every screen: the cards, the places and Jugnu are whole, big enough and apart', () => {
  for (const [w, h] of [[1280, 800], [1340, 800], [1280, 626], [1024, 600], [1024, 530], [1366, 1024], [1080, 810], [826, 324], [740, 360], [667, 375], [592, 280], [932, 430]]) {
    for (const places of [0, 3, 4]) {
      const at = `${w}x${h}, ${places} places`;
      const L = weatherLayout(w, h, { rounds: places ? 3 : 5, places });
      const inside = (b) => b.x >= 0 && b.y >= 0 && b.x + b.w <= w && b.y + b.h <= h;
      for (const row of [L.cards, L.places]) for (const [i, b] of row.entries()) {
        assert.ok(inside(b), `${at}: off the screen`);
        if (i) assert.ok(b.x >= row[i - 1].x + row[i - 1].w + 4, `${at}: too close`);
      }
      for (const c of L.cards) {
        assert.ok(Math.min(c.w, c.h) >= (h <= 520 ? 64 : 88) && c.w >= L.word.size * 4.6, `${at}: a card ${c.w} x ${c.h}`);
        if (places) assert.ok(c.y >= L.plank.y + L.plank.h, `${at}: the plank is over a card`);
        else assert.ok(c.y >= L.gift.y + L.gift.h, `${at}: Jugnu is over a card`);
      }
      if (places) assert.ok(L.places[0].w >= 40 && inside(L.plank), `${at}: a place ${L.places[0].w}`);
      else assert.ok(inside(L.jugnu) && inside(L.gift) && L.jugnu.w >= 50, `${at}: Jugnu`);
    }
  }
});
