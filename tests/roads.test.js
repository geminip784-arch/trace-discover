// Run: node --test tests/roads.test.js
// Hops, Loops and What does it eat (src/roads.js): the plays, the roads on every screen, her way along.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ROAD_GAMES, ROAD_BOARDS, HOPPERS, LOOPERS, EATS, NOT_FOOD, WRONG_FOODS,
  roadPlay, roadKey, roadLayout, roadLines, startRoad, roadFar, moveRoad, backToFork, pointAlong,
} from '../src/roads.js';
import { phoneArea } from '../src/phone-layout.js';
import { clayArt } from '../data/games.js';
import { existsSync } from 'node:fs';
const pictured = (id) => Boolean(clayArt(id)) || existsSync(new URL(`../assets/art/objects/${id}.webp`, import.meta.url));

const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const SCREENS = [{ s: 0.875 }, { s: 0.675 }, ...[[915, 412], [592, 280], [852, 278], [667, 375]].map(([w, h]) => ({ s: 1, phone: phoneArea(w, h).inner }))];
const everyBoard = (each) => {
  for (const game of ROAD_GAMES) for (let k = 1; k <= 40; k++) for (const board of roadPlay(game, [], seeded(k * 97))) for (const screen of SCREENS) {
    const L = roadLayout(game, screen);
    each(game, board, L, roadLines(board, L), screen);
  }
};

test('a play is three boards, none with a traveller of the last play', () => {
  for (const game of ROAD_GAMES) {
    let last = [];
    const rand = seeded(5);
    for (let i = 0; i < 100; i++) {
      const play = roadPlay(game, last, rand);
      const keys = play.map(roadKey);
      assert.equal(play.length, ROAD_BOARDS);
      assert.equal(new Set([...keys, ...last]).size, keys.length + last.length, game);
      last = keys;
    }
  }
});

test('What does it eat: three different ends, one of them its food, the wrong ones plainly not', () => {
  const rand = seeded(9);
  for (let i = 0; i < 200; i++) {
    roadPlay('road-food', [], rand).forEach((b, k) => {
      const wrong = b.ends.filter((_, e) => e !== b.right);
      assert.equal(new Set(b.ends).size, 3);
      assert.equal(b.ends[b.right], EATS[b.who].food);
      assert.equal(wrong.filter((w) => EATS[b.who].not.includes(w)).length, WRONG_FOODS[k]);
      assert.ok(wrong.every((w) => EATS[b.who].not.includes(w) || NOT_FOOD.includes(w)));
    });
  }
  for (const e of Object.values(EATS)) assert.ok(!e.not.includes(e.food));
});

test('every traveller, end and food has its clay picture', () => {
  const ids = [...Object.entries(HOPPERS).flat(), ...Object.entries(LOOPERS).flat(), ...Object.keys(EATS), ...Object.values(EATS).flatMap((e) => [e.food, ...e.not]), ...NOT_FOOD];
  for (const id of ids) assert.ok(pictured(id), id);
});

test('every road stays on its board, on every screen', () => {
  everyBoard((game, board, L, { lines, homes }, { phone }) => {
    const [w, h] = phone ? [phone.corner.x0, phone.h] : [1280, 640];
    for (const l of lines) for (const [x, y] of l.points) {
      assert.ok(x >= L.width / 2 - 1 && x <= w - L.width / 2 + 1, `${game} ${board.shape} x ${x} of ${w}`);
      assert.ok(y >= L.width / 2 - 1 && y <= h - L.width / 2 + 1, `${game} ${board.shape} y ${y} of ${h}`);
    }
    for (const [x, y] of homes) assert.ok(x <= w - L.home / 2 + 1 && y <= h - L.home / 2 + 1 && y >= L.home / 2 - 36);
  });
});

test('a finger down the middle of any road reaches its end, however fast it samples', () => {
  everyBoard((game, board, L, { lines, fork }) => {
    const rules = { tolerance: L.tolerance, homeReach: 0.5 * L.animal };
    lines.forEach((line, i) => {
      let state = startRoad(lines);
      let from = null;
      let end = null;
      for (let s = 0; end === null; s += 18) {
        assert.ok(s < line.length + 18, `${game} ${board.shape}: the end was not reached`);
        const p = pointAlong(line, s);
        const r = moveRoad(state, from, p, lines, rules);
        assert.ok(r.on, `${game} ${board.shape}: off the road at ${Math.round(s)} of ${Math.round(line.length)}`);
        ({ state, end } = r);
        from = p;
      }
      assert.equal(end, i);
      if (fork) {
        const back = backToFork(state, lines, fork);
        assert.equal(roadFar(back), fork);
        assert.ok(back.trail.length && back.trail.every((t) => t.far <= fork));
      }
    });
  });
});

test('a loop cannot be skipped where it crosses itself', () => {
  const L = roadLayout('road-loops', { s: 0.875 });
  const { lines } = roadLines({ shape: 'loops', n: 2 }, L);
  const rules = { tolerance: L.tolerance, homeReach: 0.5 * L.animal };
  let r = { state: startRoad(lines), on: true };
  let from = null;
  // Straight along the bottom, past both crossings.
  for (let x = L.x0; x <= L.x1 && r.on; x += 10) {
    r = moveRoad(r.state, from, [x, L.y1 - 20], lines, rules);
    from = [x, L.y1 - 20];
    assert.ok(!(r.end >= 0 && r.end !== null), 'the end was reached without the loops');
  }
  assert.equal(r.on, false);
});

test('leaving the road takes nothing back', () => {
  const L = roadLayout('road-hops', { s: 0.875 });
  const { lines } = roadLines({ shape: 'hills', n: 3 }, L);
  const rules = { tolerance: L.tolerance, homeReach: 60 };
  let state = startRoad(lines);
  let from = null;
  for (let s = 0; s < 500; s += 15) { const p = pointAlong(lines[0], s); state = moveRoad(state, from, p, lines, rules).state; from = p; }
  const off = moveRoad(state, from, [from[0], from[1] - 400], lines, rules);
  assert.equal(off.on, false);
  assert.ok(roadFar(off.state) >= roadFar(state) - L.tolerance);
  assert.ok(off.state.trail.length >= state.trail.length);
});
