// Run: node --test tests/river.test.js
// Cross the river (src/river.js): the rows of stones, where they lie, a right and a wrong stone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RIVER_GAMES, RIVER_BOARDS, RIVER_CHOICES, RIVER_CROSSERS, RIVER_HINT_AFTER, RIVER,
  riverPlay, riverKey, riverLayout, startRiver, touchStone, stoneAt,
} from '../src/river.js';
import { phoneArea, PIECE_MIN } from '../src/phone-layout.js';
import { clayArt } from '../data/games.js';
import { existsSync } from 'node:fs';
const pictured = (id) => Boolean(clayArt(id)) || existsSync(new URL(`../assets/art/objects/${id}.webp`, import.meta.url));

const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const everyBoard = (game, each) => { for (let k = 1; k <= 300; k++) riverPlay(game, [], seeded(k * 31)).forEach(each); };
const row = (b) => [...b.given, ...b.steps.map((s) => s.stones[s.right])];

test('a play is three new boards; each step has three different stones', () => {
  for (const game of RIVER_GAMES) {
    let last = [];
    const rand = seeded(3);
    for (let i = 0; i < 60; i++) {
      const keys = riverPlay(game, last, rand).map(riverKey);
      assert.equal(new Set([...keys, ...last]).size, RIVER_BOARDS + last.length, game);
      last = keys;
    }
    everyBoard(game, (b) => b.steps.forEach((s) => assert.equal(new Set(s.stones).size, RIVER_CHOICES, game)));
  }
});

test('numbers go on by one, or back by one, from 1 to 20; letters in ABC order', () => {
  everyBoard('river-numbers', (b, i) => {
    const r = row(b);
    const by = b.type === 'back' ? -1 : 1;
    if (by < 0) assert.equal(i, 2, 'counting back only on the last board');
    r.forEach((v, k) => { assert.ok(v >= 1 && v <= 20); if (k) assert.equal(v - r[k - 1], by); });
    b.steps.forEach((s) => s.stones.forEach((v) => assert.ok(v >= 1 && v <= 20)));
  });
  everyBoard('river-letters', (b) => {
    assert.ok('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.includes(row(b).join('')), row(b).join(''));
    assert.equal(b.steps.length + b.given.length, row(b).filter(Boolean).length);
  });
});

test('a color row shows one whole turn and the start of the next, then keeps to it', () => {
  everyBoard('river-colors', (b) => {
    const turn = b.type.length;
    assert.equal(b.given.length, turn + 1);
    row(b).forEach((c, k, r) => { if (k >= turn) assert.equal(c, r[k - turn], `${b.type}: ${r}`); });
  });
});

test('every stone is big enough, inside the river, apart from the others, on every screen', () => {
  const screens = [{ s: 0.875 }, { s: 0.675 }, { s: 0.92 }, ...[[915, 412], [592, 280], [852, 278], [667, 375]].map(([w, h]) => ({ s: 1, phone: phoneArea(w, h).inner }))];
  for (const { s, phone } of screens) for (const given of [2, 3, 4, 5]) for (const steps of [5, 6]) {
    const L = riverLayout({ given, steps }, { s, phone });
    const where = `${phone ? `${phone.w} x ${phone.h}` : s}, ${given} given`;
    assert.ok(L.stone * s >= (phone ? PIECE_MIN : RIVER.minPx), `${where}: stone ${L.stone}`);
    assert.ok(L.n >= RIVER.minSteps && L.n <= steps, `${where}: ${L.n} steps`);
    assert.ok(L.small * s >= 24, `${where}: given stones ${L.small}`);
    const all = [...L.given.map((p) => [p, L.small]), ...L.columns.flat().map((p) => [p, L.stone])];
    all.forEach(([[x, y], d], i) => {
      assert.ok(x - d / 2 >= L.river.x0 - 1 && x + d / 2 <= L.river.x1 + 1 && y - d / 2 >= L.river.y0 && y + d / 2 <= L.river.y1, `${where}: stone ${i} in the river`);
      all.slice(i + 1).forEach(([[a, b], e]) => assert.ok(Math.hypot(x - a, y - b) >= (d + e) / 2 - 0.5, `${where}: stones apart`));
    });
    const right = phone ? phone.corner.x0 : 1280;
    assert.ok(L.home.at[0] + L.home.size / 2 <= right + 1, `${where}: home at ${L.home.at[0]} of ${right}`);
    assert.ok(L.who.at[0] - L.who.size / 2 >= 0 && L.who.at[1] + L.who.size / 2 <= (phone ? phone.h : 640), where);
  }
});

test('a wrong stone changes nothing but the count; after three, the hint', () => {
  const [b] = riverPlay('river-numbers', [], seeded(8));
  let s = startRiver();
  const { right } = b.steps[0];
  const wrong = (right + 1) % 3;
  for (let i = 1; i <= RIVER_HINT_AFTER; i++) {
    const r = touchStone(s, b, wrong);
    assert.equal(r.ok, false);
    assert.equal(r.state.step, 0);
    assert.equal(r.hint, i === RIVER_HINT_AFTER ? right : null);
    s = r.state;
  }
  assert.deepEqual(touchStone(s, b, right), { state: { step: 1, misses: 0 }, ok: true, hint: null });
  assert.equal(stoneAt([10, 10], [[0, 0], [0, 100], [0, 200]], 20), 0);
  assert.equal(stoneAt([10, 50], [[0, 0], [0, 100], [0, 200]], 20), null);
});

test('everyone who crosses, and each home, has a clay picture', () => {
  for (const id of Object.entries(RIVER_CROSSERS).flat()) assert.ok(pictured(id), id);
});
