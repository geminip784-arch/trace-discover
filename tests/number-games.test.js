// The school's number activities (src/numbers.js, src/numbers-layout.js): every
// round is fair and at its level, and everything fits on every screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  NUMBER_GAMES, NUMBERS, PLATE_MAX, EATERS, numberPlay, numberKey, nextLevel, numberLock, lookSpots, numberNote,
} from '../src/numbers.js';
import { numbersFrame, feedLayout, trainLayout, moreLayout, pondLayout, lookLayout, tenLayout, POND_MAX } from '../src/numbers-layout.js';
import { EATS } from '../src/roads.js';
import { navigate, tuneFor, boardTileCount, pageTiles, pagesOf } from '../src/session.js';
import { cornerButtons } from '../src/screen-parts.js';
import { setNote } from '../src/notes.js';
import { howtoKind, firstTime } from '../src/howto.js';
import { readNumberLevels, saveNumberLevel, NUMBER_LEVELS_KEY, readGameStars, saveGameStar } from '../src/storage.js';
import { isShared } from '../src/children.js';
import { GAMES } from '../src/game-list.js';
import { CUBBIES } from '../src/rooms.js';
import { leftRoom, rightRoom, isShort } from '../src/render.js';

const seeded = (seed) => { let v = seed * 7919 + 1; return () => { v = (v * 1103515245 + 12345) % 2147483648; return v / 2147483648; }; };
const LEVELS = [1, 2, 3];
const plays = (game, level, n = 150) => Array.from({ length: n }, (_, i) => numberPlay(game, level, seeded(i + 1)));
const SIZES = [[1280, 800], [1280, 626], [1180, 820], [1133, 744], [1024, 600], [1024, 530], [932, 430], [932, 370], [915, 412], [852, 278], [832, 384], [826, 324], [667, 375], [667, 330], [640, 360], [592, 280]];

test('a play has five rounds, never the same question twice running', () => {
  for (const game of NUMBER_GAMES) for (const level of LEVELS) for (const play of plays(game, level)) {
    assert.equal(play.length, NUMBERS.rounds);
    play.forEach((r, i) => { if (i) assert.notEqual(numberKey(game, r), numberKey(game, play[i - 1]), `${game} ${level}`); });
  }
});

test('three different number cards, one of them right, none below zero', () => {
  for (const game of ['num-train', 'num-ducks', 'num-look', 'num-ten']) for (const level of LEVELS) for (const r of plays(game, level).flat()) {
    assert.equal(new Set(r.choices).size, 3, `${game} ${level}: ${r.choices}`);
    assert.ok(r.choices.every((n) => n >= 0));
    assert.equal(r.choices[r.right], r.answer);
    assert.deepEqual(r.choices, [...r.choices].sort((a, b) => a - b), 'in order, so the place gives nothing away');
  }
});

test('the right card is not always in the same place', () => {
  for (const game of ['num-train', 'num-ducks', 'num-look', 'num-ten', 'num-more']) for (const level of LEVELS) {
    const places = plays(game, level).flat().map((r) => r.right);
    const kinds = game === 'num-more' ? 2 : 3;
    const first = game === 'num-ducks' && level === 1 ? 1 : 0; // one more is never the smallest
    for (let k = first; k < kinds; k++) assert.ok(places.filter((p) => p === k).length > places.length * 0.1, `${game} ${level}: place ${k}`);
  }
});

test('feed: exactly what is asked can be given, and there is always more than that', () => {
  const range = { 1: [2, 5], 2: [4, 8], 3: [7, 12] };
  for (const level of LEVELS) for (const r of plays('num-feed', level).flat()) {
    assert.ok(r.ask >= range[level][0] && r.ask <= range[level][1]);
    assert.ok(r.pile > r.ask && r.pile <= PLATE_MAX);
  }
  for (const e of EATERS) assert.equal(EATS[e.who].food, e.food, 'an animal gets only what it eats');
});

test('train: seven numbers in order from 0 to 20, and no wrong card is on the train', () => {
  for (const level of LEVELS) for (const r of plays('num-train', level).flat()) {
    const step = level === 3 ? -1 : 1;
    r.values.forEach((v, i) => { assert.ok(v >= 0 && v <= (level === 1 ? 10 : 20), `${v}`); if (i) assert.equal(v - r.values[i - 1], step); });
    assert.equal(r.values[r.gap], r.answer);
    for (const c of r.choices) if (c !== r.answer) assert.ok(!r.values.includes(c));
  }
});

test('who has more: never the same number, and closer together as it gets harder', () => {
  for (const level of LEVELS) for (const r of plays('num-more', level).flat()) {
    const [a, b] = r.counts;
    assert.ok(Math.min(a, b) >= 1);
    assert.equal(r.right, a > b ? 0 : 1);
    if (level === 1) assert.ok(Math.abs(a - b) >= 3);
    if (level === 2) assert.ok(Math.abs(a - b) <= 2 && a !== b);
    assert.equal(r.digits, level === 3);
    assert.notEqual(r.things[0], r.things[1]);
  }
});

test('ducks: how many there were is always one of the cards, and they fit the pond', () => {
  for (const level of LEVELS) for (const r of plays('num-ducks', level).flat()) {
    assert.equal(r.answer, r.before + r.change);
    assert.ok(r.answer >= 1 && Math.max(r.before, r.answer) <= POND_MAX);
    assert.ok(r.choices.includes(r.before));
    assert.equal(Math.abs(r.change), level === 3 ? 2 : 1);
  }
});

test('quick look and fill the ten', () => {
  for (const level of LEVELS) {
    for (const r of plays('num-look', level).flat()) { assert.ok(r.n >= 1 && r.n <= 10); assert.equal(lookSpots(r.n).length, r.n); }
    for (const r of plays('num-ten', level).flat()) { assert.equal(r.have + r.answer, r.size); assert.equal(r.size, level === 1 ? 5 : 10); }
  }
});

test('the level follows how she did, and stays between 1 and 3', () => {
  assert.equal(nextLevel(1, 0), 2);
  assert.equal(nextLevel(2, 1), 3);
  assert.equal(nextLevel(3, 0), 3);
  assert.equal(nextLevel(2, 3), 2);
  assert.equal(nextLevel(2, 5), 1);
  assert.equal(nextLevel(1, 20), 1);
});

test('fill the ten opens after three of the others; nothing else is ever locked', () => {
  assert.deepEqual(numberLock('num-ten', []), { need: 3, have: 0 });
  assert.deepEqual(numberLock('num-ten', ['num-feed', 'num-more', 'shapes']), { need: 3, have: 2 });
  assert.equal(numberLock('num-ten', ['num-feed', 'num-more', 'num-look']), null);
  assert.equal(numberLock('num-ten', [], true), null);
  for (const g of NUMBER_GAMES.filter((x) => x !== 'num-ten')) assert.equal(numberLock(g, []), null);
});

test('a line for every round, and it never says the answer', () => {
  for (const game of NUMBER_GAMES) for (const level of LEVELS) for (const r of plays(game, level, 20).flat()) {
    const line = numberNote(game, r);
    assert.ok(line.length > 8 && line.length < 60, line);
    if (game !== 'num-feed') assert.doesNotMatch(line, /\d/);
  }
});

// ---- on screen ----
const inside = (b, w, h, at) => {
  assert.ok(b.x >= leftRoom(h) - 0.5 && b.x + b.w <= w - rightRoom(h) + 0.5, `${at}: ${b.x.toFixed(0)}..${(b.x + b.w).toFixed(0)} of ${w}`);
  assert.ok(b.y >= 0 && b.y + b.h <= h + 0.5, `${at}: ${b.y.toFixed(0)}..${(b.y + b.h).toFixed(0)} of ${h}`);
};
const touch = (a, b) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
const apart = (list, at) => list.forEach((a, i) => list.slice(i + 1).forEach((b) => assert.ok(!touch(a, b), at)));

test('the cards are big enough to tap, apart, clear of the buttons and the dots', () => {
  for (const [w, h] of SIZES) {
    const f = numbersFrame(w, h);
    const at = `${w}x${h}`;
    f.cards.forEach((c) => { inside(c, w, h, at); assert.ok(c.w >= (isShort(h) ? 64 : 88), `${at}: ${c.w}`); });
    apart([...f.cards, ...f.dots.map((d) => ({ x: d.x - d.r, y: d.y - d.r, w: 2 * d.r, h: 2 * d.r }))], at);
  }
});

test('every activity fits every screen, at its most', () => {
  for (const [w, h] of SIZES) {
    const at = (s) => `${s} ${w}x${h}`;
    for (let pile = 4; pile <= PLATE_MAX; pile++) {
      const L = feedLayout(w, h, pile);
      for (const b of [L.card, L.who, L.plate, L.tick, L.pileRoom, ...L.pile, ...L.on]) inside(b, w, h, at('feed'));
      apart([L.card, L.who, L.plate, L.tick, L.pileRoom], at('feed'));
      assert.ok(L.tick.w >= (isShort(h) ? 64 : 88) && L.pile[0].w >= 30, `${at('feed')}: ${pile} things of ${L.pile[0].w.toFixed(0)}`);
    }
    const T = trainLayout(w, h);
    for (const t of T.tags) { assert.ok(t.x >= 0 && t.x + t.w <= w && t.y + t.h < T.cards[0].y && t.w >= 40, at('train')); }
    assert.ok(T.picture.x <= 0 && T.picture.y <= 0.01 && T.picture.x + T.picture.w >= w - 0.5 && T.picture.y + T.picture.h >= h - 0.5, at('train picture'));
    for (const [counts, big] of [[[10, 9], 1], [[10, 9], 0], [[8, 1], null], [[20, 19], null]]) {
      const M = moreLayout(w, h, counts, big);
      for (const b of [...M.plates, ...M.heads, ...M.things.flat()]) inside(b, w, h, at('more'));
      apart(M.plates, at('more'));
      if (big !== null) assert.ok(M.things[big][0].w > M.things[1 - big][0].w, 'one plate has the bigger things');
    }
    const P = pondLayout(w, h);
    for (const b of [...P.spots, ...P.bank]) { inside(b, w, h, at('ducks')); assert.ok(b.y + b.h <= P.cards[0].y); }
    apart(P.spots, at('ducks'));
    for (let n = 1; n <= 10; n++) { const K = lookLayout(w, h, lookSpots(n)); K.flies.forEach((b) => inside(b, w, h, at('look'))); apart(K.flies, at(`look ${n}`)); }
    for (const size of [5, 10]) { const B = tenLayout(w, h, size); inside(B.tray, w, h, at('ten')); assert.ok(!touch(B.tray, B.cards[1]) && B.slots[0].w >= 34, at('ten')); }
  }
});

test('who has more, level 2: the bigger things are as often the more as the fewer', () => {
  const rounds = plays('num-more', 2).flat();
  const share = rounds.filter((r) => r.big === r.right).length / rounds.length;
  assert.ok(share > 0.4 && share < 0.6, `${share}`);
  for (const level of [1, 3]) for (const r of plays('num-more', level).flat()) assert.equal(r.big, null);
});

// ---- the page in the app ----
const memoryStore = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)) }; };

test('the way: the 123 board, the Numbers page, one activity, and back the same way', () => {
  const board = { screen: 'board', book: 'num' };
  const page = navigate(board, { type: 'openNumbers' });
  assert.deepEqual(page, { screen: 'numbers' });
  for (const book of ['abc', 'urdu']) assert.equal(navigate({ screen: 'board', book }, { type: 'openNumbers' }).screen, 'board');
  for (const game of NUMBER_GAMES) {
    const play = navigate(page, { type: 'openNumberGame', game, open: true });
    assert.deepEqual(play, { screen: 'play', game });
    for (const type of ['back', 'gameDone']) assert.deepEqual(navigate(play, { type }), page, `${game} ${type}`);
    assert.equal(navigate(page, { type: 'openNumberGame', game }), page, 'a locked one stays shut');
  }
  assert.deepEqual(navigate(page, { type: 'back' }), board);
  assert.equal(cornerButtons(page).back, true);
  assert.equal(tuneFor('numbers'), 'board');
  assert.equal(boardTileCount('num'), pageTiles('num', pagesOf('num')[0]).length + 3, 'the pencil, the rabbit and the clock');
});

test('each activity has its line for a grown-up and its own first-time demo', () => {
  for (const game of NUMBER_GAMES) {
    assert.ok(setNote(game, null), game);
    assert.equal(howtoKind(game), game);
    assert.ok(firstTime([], game) && !firstTime([game], game), game);
  }
});

test('her level in each activity is saved, and a broken save reads as level 1', () => {
  const s = memoryStore();
  assert.deepEqual(readNumberLevels(s), {});
  saveNumberLevel('num-feed', 2, s);
  saveNumberLevel('num-ten', 3, s);
  assert.deepEqual(readNumberLevels(s), { 'num-feed': 2, 'num-ten': 3 });
  assert.deepEqual(readNumberLevels(memoryStore({ [NUMBER_LEVELS_KEY]: '{oops' })), {});
  assert.deepEqual(readNumberLevels(memoryStore({ [NUMBER_LEVELS_KEY]: '{"num-feed":9,"chess":1,"num-look":2}' })), { 'num-look': 2 });
  assert.equal(isShared(NUMBER_LEVELS_KEY), false, 'per child');
});

test('Count is gone from the Play area; its saved stars stay saved and stop nothing', () => {
  assert.ok(!GAMES.some((g) => g.startsWith('count')) && !CUBBIES.some((c) => c.kind === 'count'));
  const s = memoryStore({ 'td.games': '["count-1","numbers"]' });
  saveGameStar('num-feed', s);
  assert.deepEqual(readGameStars(s), ['count-1', 'numbers', 'num-feed']);
});
