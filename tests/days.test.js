// Run: node --test tests/days.test.js
// The days of the week: every train can be filled and is fair, it gets harder, and it fits every screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DAYS, DAYS_GAME, WEEK, ROWS, alikeDays, todayOf, daysPlay, nextCards, daysLevel, nextDaysLevel, daysNote, todayNote, daysLayout, daySize,
} from '../src/days.js';
import { navigate, tuneFor } from '../src/session.js';
import { cornerButtons } from '../src/screen-parts.js';
import { setNote } from '../src/notes.js';
import { howtoKind, firstTime } from '../src/howto.js';
import { DAYS_KEY, readDaysLevel, saveDaysLevel } from '../src/storage.js';
import { SHARED_KEYS } from '../src/children.js';
import { openFromHome } from './rooms-nav.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const LEVELS = [1, 2, 3, 4];
const plays = (level, n = 300) => Array.from({ length: n }, (_, i) => daysPlay(level, seeded((i + 1) * 7919)));
// Plays a train through: calls fn(asked, cards) at each wagon, always taking the right card.
function through(t, rand, fn) {
  let missing = [...t.ask];
  let cards = t.cards;
  while (missing.length) {
    fn(missing[0], cards, missing);
    cards = cards.map((d) => (d === missing[0] ? null : d));
    missing = missing.slice(1);
    if (t.level === 3) cards = nextCards(missing, cards, rand);
  }
}

test('the week starts on Monday, and today comes from the clock', () => {
  assert.equal(DAYS.length, 7);
  assert.equal(DAYS[todayOf(new Date(2026, 11, 28))], 'Monday');
  assert.equal(DAYS[todayOf(new Date(2027, 0, 1))], 'Friday');
  assert.equal(todayNote(todayOf(new Date(2027, 0, 3))), 'Today is Sunday');
});

test('at every wagon: at most three cards, the right one once, none already on the train', () => {
  for (const level of LEVELS) for (const [i, play] of plays(level).entries()) {
    assert.equal(play.length, WEEK.trains[level]);
    for (const t of play) through(t, seeded(i + 1), (asked, cards, missing) => {
      const there = cards.filter((d) => d !== null);
      assert.ok(cards.length <= WEEK.choices);
      assert.equal(there.filter((d) => d === asked).length, 1);
      assert.equal(new Set(there).size, there.length);
      for (const d of there) assert.ok(t.empty.includes(d), `${DAYS[d]} is on the train`);
      if (level === 3) assert.equal(there.length, Math.min(WEEK.choices, missing.length));
    });
  }
});

test('the wagons fill from the engine on', () => {
  for (const level of LEVELS) for (const play of plays(level, 50)) for (const t of play) assert.deepEqual(t.ask, [...t.ask].sort((a, b) => a - b));
});

test('level 1: three in a row, no first letter twice; level 2: always two that are easy to mix up', () => {
  assert.deepEqual(ROWS, [[0, 1, 2], [2, 3, 4], [3, 4, 5]]);
  const mixed = (e) => e.some((a) => e.some((b) => alikeDays(a, b)));
  for (const play of plays(1)) for (const t of play) assert.ok(!mixed(t.empty) && t.empty[2] - t.empty[0] === 2);
  for (const play of plays(2)) {
    for (const t of play) assert.ok(new Set(t.empty).size === 3 && mixed(t.empty));
    const all = play.map((t) => t.empty.join());
    assert.ok(all.some((e) => e.includes('1,') && e.includes('3')) && all.some((e) => e.includes('5,6')));
  }
});

test('level 3: six wagons around one day; level 4: the day on the other side is a card', () => {
  for (const play of plays(3)) {
    for (const t of play) assert.equal(t.empty.length, 6);
    assert.notDeepEqual(play[0].empty, play[1].empty);
  }
  for (const play of plays(4)) {
    assert.equal(new Set(play.map((t) => t.given)).size, 5);
    for (const { given, side, ask, cards } of play) {
      assert.equal(ask[0], side === 'after' ? given + 1 : given - 1);
      assert.ok(cards.includes(given - 1) && cards.includes(given + 1) && cards.length === 3);
    }
  }
});

test('the right card has no usual place', () => {
  for (const level of LEVELS) {
    const at = [0, 0, 0];
    for (const play of plays(level, 600)) for (const t of play) at[t.cards.indexOf(t.ask[0])] += 1;
    const all = at.reduce((a, b) => a + b);
    for (const n of at) assert.ok(n / all > 0.26 && n / all < 0.41, `level ${level}: ${at}`);
  }
});

test('a card that is left keeps its place', () => {
  const next = nextCards([2, 3, 4, 5], [4, null, 5], seeded(3));
  assert.deepEqual([next[0], next[2]], [4, 5]);
  assert.equal(next[1], 2);
  assert.deepEqual(nextCards([5], [null, 5, null]), [null, 5, null]);
});

test('the level: up after at most one slip, down after many, between 1 and 4, per child', () => {
  assert.deepEqual([0, 1, 2, 4, 5].map((s) => nextDaysLevel(2, s)), [3, 3, 2, 2, 1]);
  assert.equal(nextDaysLevel(4, 0), 4);
  assert.equal(nextDaysLevel(1, 9), 1);
  for (const bad of [null, 0, 5, 1.5, '2', {}]) assert.equal(daysLevel(bad), 1);
  const map = new Map();
  const store = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  assert.equal(readDaysLevel(store), 1);
  saveDaysLevel(3, store);
  assert.equal(readDaysLevel(store), 3);
  map.set(DAYS_KEY, '{broken');
  assert.equal(readDaysLevel(store), 1);
  assert.ok(!SHARED_KEYS.includes(DAYS_KEY));
});

test('it opens from the Explore room\'s shelf, and back and the end lead there', () => {
  const play = openFromHome('days');
  assert.deepEqual(play, { screen: 'play', game: DAYS_GAME });
  for (const type of ['back', 'gameDone']) assert.deepEqual(navigate(play, { type }), { screen: 'room', room: 'explore' });
  assert.equal(tuneFor('play', DAYS_GAME), 'board');
  assert.ok(cornerButtons(play).showme && cornerButtons(play).back);
  assert.ok(setNote(DAYS_GAME));
  assert.equal(howtoKind(DAYS_GAME), 'days');
  assert.ok(firstTime([], 'days'));
});

test('the grown-up\'s line says what is asked', () => {
  assert.equal(daysNote({ level: 4, side: 'before', given: 3 }), 'Which day comes before Thursday?');
  for (const level of [1, 2, 3]) assert.ok(daysNote({ level }).length > 10);
});

test('on every screen: the cards and the wagon asked for are whole, big enough and apart', () => {
  const inside = (b, w, h) => b.x >= 0 && b.y >= 0 && b.x + b.w <= w + 0.5 && b.y + b.h <= h + 0.5;
  for (const [w, h] of [[1280, 800], [1340, 800], [1024, 600], [1024, 530], [1366, 1024], [1080, 810], [826, 324], [740, 360], [592, 280], [932, 430]]) {
    for (let at = 0; at < 7; at++) {
      const L = daysLayout(w, h, { at, trains: 5 });
      const tag = L.tags[at];
      assert.ok(inside(tag, w, h), `${w}x${h}: ${DAYS[at]}`);
      const { x, y, w: pw, h: ph } = L.picture;
      assert.ok(x <= 0.5 && y <= 0.5 && x + pw >= w - 0.5 && y + ph >= h - 0.5, `${w}x${h}: the picture leaves a strip`);
      assert.ok(daySize(tag) >= 14, `${w}x${h}: names of ${daySize(tag)} px`);
      for (const [i, c] of L.cards.entries()) {
        assert.ok(inside(c, w, h) && Math.min(c.w, c.h) >= (h <= 520 ? 64 : 88), `${w}x${h}: a card`);
        assert.ok(daySize(c) >= 22, `${w}x${h}: a card's name is ${daySize(c)} px`);
        assert.ok(c.y > tag.y + tag.h);
        if (i) assert.ok(c.x >= L.cards[i - 1].x + c.w + 8);
      }
      for (const d of L.dots) assert.ok(inside(d, w, h) && d.y + d.h < tag.y);
    }
  }
});
