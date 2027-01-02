// Run: node --test tests/play-limit.test.js
// The play time limit: the rules (src/play-limit.js), what is saved (src/storage.js) and where
// the goodnight leads (src/session.js). The app itself: tools/limit-shots.cjs.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  LIMITS, MINUTE, GRACE_MS, IDLE_MS, TICK_MS, MORE_MIN, cleanLimit, cleanPlayed, timeUp, graceOver, withMore, withNoLimit,
  tickTime, closes, mayGoOn, playedLine, grownUpSum,
} from '../src/play-limit.js';
import {
  useStore, useChild, readPlayLimit, readPlayed, savePlayed, readChildPlayLimit, saveChildPlayLimit, clearChildProgress,
} from '../src/storage.js';
import { navigate, tuneFor } from '../src/session.js';

const DAY = '2027-01-02';
const at = (min, more = {}) => ({ ...cleanPlayed(null, DAY), ms: min * MINUTE, ...more });
beforeEach(() => { useStore(null); useChild(null); });

test('no limit until a parent sets one, and only the limits on the page count', () => {
  for (const raw of [null, undefined, '', 'off', '0', '-15', '20', 'x', NaN]) assert.equal(cleanLimit(raw), null, String(raw));
  for (const n of LIMITS) assert.equal(cleanLimit(String(n)), n);
  assert.equal(timeUp(null, at(10000)), false);
  assert.equal(closes({ screen: 'shelf' }, null, at(10000)), false);
});

test('a new day starts at nothing, and a damaged count too', () => {
  const full = { day: DAY, ms: 5000, extra: 60000, free: true };
  assert.deepEqual(cleanPlayed(full, DAY), full);
  const none = { day: '2027-01-03', ms: 0, extra: 0, free: false };
  for (const raw of [full, null, 'x', 7, [], { day: '2027-01-03', ms: -5, extra: 'a', free: 1 }]) assert.deepEqual(cleanPlayed(raw, '2027-01-03'), none);
});

test('a menu closes at the limit; a letter or a game may be finished, for a while', () => {
  assert.equal(closes({ screen: 'shelf' }, 30, at(29.9)), false);
  for (const screen of ['shelf', 'room', 'board', 'games', 'lessons', 'numbers', 'a-new-menu']) assert.equal(closes({ screen }, 30, at(30)), true, screen);
  for (const screen of ['write', 'find', 'practice', 'play', 'dots', 'paper', 'lesson']) {
    assert.equal(closes({ screen }, 30, at(30)), false, screen);
    assert.equal(closes({ screen }, 30, at(30 + GRACE_MS / MINUTE)), true, `${screen}: not forever`);
  }
  for (const screen of ['door', 'children', 'goodnight']) assert.equal(closes({ screen }, 30, at(999)), false, screen);
});

test('with the time up she goes on only with the same thing, or to a grown-up\'s screen', () => {
  const to = (a, b) => mayGoOn({ screen: a }, { screen: b });
  for (const [a, b] of [['write', 'find'], ['lesson', 'lesson'], ['goodnight', 'door'], ['door', 'children'], ['children', 'door'], ['shelf', 'door']]) assert.ok(to(a, b), `${a} to ${b}`);
  for (const [a, b] of [['find', 'board'], ['play', 'games'], ['lesson', 'lessons'], ['games', 'play'], ['shelf', 'room'], ['door', 'shelf'], ['goodnight', 'shelf'], ['paper', 'drawing']]) assert.ok(!to(a, b), `${a} to ${b}`);
});

test('more time is 15 minutes from now, also after going on a little; or no limit today', () => {
  const at15 = (limit, played) => [timeUp(limit, { ...played, ms: played.ms + MORE_MIN * MINUTE - 1 }), timeUp(limit, { ...played, ms: played.ms + MORE_MIN * MINUTE })];
  assert.deepEqual(at15(30, withMore(30, at(30))), [false, true]);
  assert.deepEqual(at15(30, withMore(30, at(34))), [false, true]);
  const twice = withMore(30, { ...withMore(30, at(30)), ms: 45 * MINUTE });
  assert.deepEqual(at15(30, twice), [false, true]);
  const free = withNoLimit(at(30));
  assert.equal(timeUp(30, free) || graceOver(30, { ...free, ms: 1e9 }), false);
  assert.equal(timeUp(30, cleanPlayed({ ...free, ms: 31 * MINUTE }, DAY)), false, 'it is saved with the day');
});

test('a sleeping tablet and an untouched screen are not play', () => {
  assert.equal(tickTime(TICK_MS, 0), TICK_MS);
  assert.equal(tickTime(8 * 3600 * 1000, 0), 2 * TICK_MS);
  assert.equal(tickTime(TICK_MS, IDLE_MS), 0);
  assert.equal(tickTime(-5, 0), 0);
});

test('the sum: six different numbers, the right one among them, and no first place to learn', () => {
  const places = new Set();
  for (let i = 0; i < 300; i++) {
    const s = grownUpSum();
    assert.equal(s.answer, s.a + s.b);
    assert.ok(s.a % 10 + s.b >= 10, 'it carries: no counting on fingers from ten');
    assert.equal(new Set(s.choices).size, 6);
    places.add(s.choices.indexOf(s.answer));
  }
  assert.deepEqual([...places].sort(), [0, 1, 2, 3, 4, 5]);
});

test('the goodnight: from any screen of hers, to the door or home again', () => {
  const night = { screen: 'goodnight' };
  assert.deepEqual(navigate({ screen: 'play', game: 'numbers' }, { type: 'timeUp' }), night);
  for (const screen of ['door', 'children', 'goodnight']) { const s = { screen }; assert.equal(navigate(s, { type: 'timeUp' }), s); }
  assert.deepEqual(navigate(night, { type: 'switchChild' }), { screen: 'door' });
  assert.deepEqual(navigate(night, { type: 'timeAgain' }), { screen: 'shelf' });
  for (const type of ['home', 'back', 'openDoor', 'openParents']) assert.equal(navigate(night, { type }), night, type);
  assert.equal(tuneFor('goodnight'), null);
});

test('each child has an own limit and count; clearing the progress gives no extra time', () => {
  const data = new Map(Object.entries({ 'td.children': JSON.stringify({ next: 3, list: [{ id: 'c1', name: 'Sara' }, { id: 'c2', name: 'Omar' }] }), 'td.child.c1.stars': '["A"]' }));
  const store = {
    getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, String(v)), removeItem: (k) => void data.delete(k),
    key: (i) => [...data.keys()][i] ?? null, get length() { return data.size; },
  };
  useStore(store);
  useChild('c1');
  assert.equal(readPlayLimit(), null);
  assert.ok(saveChildPlayLimit('c1', 30) && savePlayed(at(31)));
  assert.deepEqual([readPlayLimit(), readPlayed(DAY).ms, readChildPlayLimit('c2')], [30, 31 * MINUTE, null]);
  clearChildProgress('c1');
  assert.ok(!data.has('td.child.c1.stars') && timeUp(readPlayLimit(), readPlayed(DAY)));
  useChild('c2');
  assert.equal(timeUp(readPlayLimit(), readPlayed(DAY)), false);
  saveChildPlayLimit('c1', NaN); // Off
  assert.equal(data.has('td.child.c1.playLimit'), false);
  assert.equal(playedLine(at(1)), 'Played today: 1 minute.');
});
