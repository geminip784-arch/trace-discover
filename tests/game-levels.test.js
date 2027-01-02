// Run: node --test tests/game-levels.test.js
// The levels of Sort it, Odd one out and the path page (src/game-levels.js, sort-levels.js, odd-levels.js,
// and the levels in path-rules.js, roads.js and river.js). Made-up names only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { GAME_LEVELS, LEVEL_GAMES, nextGameLevel } from '../src/game-levels.js';
import { gamesOf } from '../src/game-list.js';
import { GAME_LEVELS_KEY, readGameLevel, readGameLevels, saveGameLevel, childStore } from '../src/storage.js';
import { isShared } from '../src/children.js';
import { AGE_KEY } from '../src/ages.js';
import { sortLevelPlay } from '../src/sort-levels.js';
import { sortKey, sortPlay, otherRule, colorTrick, sortTable, basketBoxes } from '../src/sort-rules.js';
import { sortBasketArt, sortArt } from '../src/sort-art.js';
import { SORT_THINGS, SORT_APART, PLAIN_COLORS, MIXED_THINGS } from '../data/sort-things.js';
import { MIXES } from '../data/match-levels.js';
import { oddLevelPlay, seenIn } from '../src/odd-levels.js';
import { ODD, oddKey, oddRule, oddRuleHidden, aloneIn, ODD_COUNT } from '../src/odd-rules.js';
import { oddCardArt, oddRulePicture, countBoxes } from '../src/odd-art.js';
import { ODD_LOOKS, sortNote, roadNote, riverNote } from '../src/notes.js';
import { pathBoard, pathThings, PATH, PATH_TURNS, nearestOnLine, startTrace, stepTrace } from '../src/path-rules.js';
import { phoneArea, pathLayout } from '../src/phone-layout.js';
import { ROAD_GAMES, EATERS, EATS, roadPlay, roadKey, roadLayout, roadLines, startRoad, moveRoad, pointAlong } from '../src/roads.js';
import { RIVER_GAMES, riverPlay, riverKey } from '../src/river.js';
import { clayArt } from '../data/games.js';

function memoryStore(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
}
const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const SEEDS = Array.from({ length: 150 }, (_, i) => 97 * (i + 1));
const file = (art) => existsSync(new URL(`../assets/art/${art}.webp`, import.meta.url));
const pictured = (id) => Boolean(clayArt(id)) || file(`objects/${id}`);
const phones = [[915, 412], [592, 280], [852, 278], [667, 375]].map(([w, h]) => phoneArea(w, h).inner);

// ---- when the level moves ----

test('the level moves one at a time, stays from 1 to 3, and the "?" she sees on a first visit never holds her back', () => {
  for (const g of LEVEL_GAMES) {
    const things = { sort: 12, odd: 5, road: 3, path: 3, river: 17 }[g.split('-')[0]];
    assert.deepEqual([1, 2, 3].map((l) => nextGameLevel(g, l, 0, things)), [2, 3, 3], g);
    assert.equal(nextGameLevel(g, 1, 1, things), 2, `${g}: one slip`);
    assert.deepEqual([1, 2, 3].map((l) => nextGameLevel(g, l, 99, things)), [1, 1, 2], g);
    assert.equal(nextGameLevel(g, 2, things === 3 ? 2 : Math.ceil(0.3 * things), things), 2, `${g}: a middling play stays`);
  }
});

test('a child who only guesses does not go up, and mostly goes down', () => {
  const rand = seeded(5);
  // Trying one after another until the right one: how many wrong ones of `n`.
  const wrong = (n) => Math.floor(rand() * n);
  for (const [game, choices, things] of [['sort-kinds', 2, 12], ['sort-three', 3, 18], ['odd-kinds', 4, 5], ['river-numbers', 3, 17]]) {
    let [up, down] = [0, 0];
    for (let k = 0; k < 2000; k++) {
      let slips = 0;
      for (let i = 0; i < things; i++) slips += wrong(choices);
      const next = nextGameLevel(game, 2, slips, things);
      up += next === 3; down += next === 1;
    }
    assert.ok(up < 40, `${game}: up ${up} of 2000`);
    assert.ok(down > 1000, `${game}: down ${down} of 2000`);
  }
});

test('each set has its own level, per child; one not played starts at the level for the age', () => {
  const real = memoryStore();
  const [sara, omar] = ['c1', 'c2'].map((id) => childStore(real, id));
  assert.equal(isShared(GAME_LEVELS_KEY), false);
  assert.deepEqual(LEVEL_GAMES.map((g) => readGameLevel(g, sara)), LEVEL_GAMES.map(() => 1));
  assert.equal(saveGameLevel('sort-kinds', 2, sara), true);
  assert.deepEqual(['sort-kinds', 'sort-colors', 'path'].map((g) => readGameLevel(g, sara)), [2, 1, 1]);
  assert.equal(readGameLevel('sort-kinds', omar), 1);
  omar.setItem(AGE_KEY, '7');
  saveGameLevel('odd-count', 1, omar);
  assert.deepEqual(['odd-count', 'odd-small', 'river-letters'].map((g) => readGameLevel(g, omar)), [1, 3, 3]);
  for (const bad of ['{oops', 'null', '[]', '7', '{"sort-kinds":9,"numbers":2,"chess":1}']) assert.deepEqual(readGameLevels(memoryStore({ [GAME_LEVELS_KEY]: bad })), {}, bad);
});

test('every game reads the level when it opens, counts slips and the "?", and saves the level at the end', () => {
  for (const f of ['sort', 'odd', 'path', 'roads-game', 'river-game']) {
    const src = readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8');
    assert.match(src, /const level = readGameLevel\(game\)/, f);
    assert.equal(src.match(/saveGameLevel\(game, nextGameLevel\(game, level, /g)?.length, 1, f);
    assert.match(src, /lips \+= 1;\n\s*logAttempt\(showMe/, f);
  }
});

// ---- Sort it ----

const sorts = (game, level, n = SEEDS.length) => SEEDS.slice(0, n).map((s) => sortLevelPlay(game, level, [], seeded(s)));

test('Sort it: every level makes as many boards as level 1, six different things each, none of them on a front or in the last play', () => {
  for (const game of gamesOf('sort')) for (const level of [2, 3]) {
    for (const play of sorts(game, level)) {
      assert.equal(play.length, sortPlay(game, [], seeded(3)).length, game);
      for (const b of play) {
        assert.equal(new Set(b.things.map((t) => t.id)).size, 6);
        assert.deepEqual(b.things.map((t) => t.spot), [0, 1, 2, 3, 4, 5]);
        b.baskets.forEach((_, i) => assert.ok(b.things.some((t) => t.basket === i), `${game} ${level}: an empty basket`));
        const fronts = b.baskets.flatMap((k) => k.seeds?.map((s) => s.id) ?? (k.sample ? [k.sample] : []));
        assert.ok(!b.things.some((t) => fronts.includes(t.id)), `${game} ${level}: ${fronts}`);
        for (const t of b.things) { assert.ok(file(t.art), t.art); assert.ok(sortArt(t)); }
        for (const k of b.baskets) assert.match(sortBasketArt(k), /^<svg/);
        assert.ok(sortNote(game, b)?.length <= 45, sortNote(game, b));
        const boxes = basketBoxes(sortTable(b));
        boxes.forEach((x, i) => assert.ok(x.x0 >= 12 && x.x1 <= 1268 && (!i || x.x0 - boxes[i - 1].x1 >= 40), `${game} ${level}: baskets apart`));
      }
    }
    let last = [];
    const rand = seeded(11);
    for (let i = 0; i < 60; i++) {
      const play = sortLevelPlay(game, level, last, rand);
      const keys = (game === 'sort-again' ? play.filter((b) => !b.again) : play).map(sortKey);
      assert.ok(!keys.some((k) => last.includes(k)), game);
      last = keys;
    }
  }
});

test('Sort it: every thing belongs in its own basket, and by what it is color is no help', () => {
  for (const game of gamesOf('sort')) for (const level of [2, 3]) for (const b of sorts(game, level).flat()) {
    if (b.by === 'mix') {
      b.things.forEach((t) => { const c = b.baskets[t.basket].id; assert.ok(MIXED_THINGS[c].includes(t.id) || t.color === c, t.id); });
      assert.ok(b.baskets.every((k) => MIXES[k.id]));
      continue;
    }
    for (const t of b.things) assert.equal(t[b.by], b.baskets[t.basket].id, `${game} ${level}`);
    if (['color', 'thing'].includes(b.by)) continue;
    const shown = b.baskets.map((k) => k.seeds ?? [SORT_THINGS[k.sample]]);
    const c = colorTrick(shown, b.things);
    assert.ok(c.right <= 2 && c.wrong >= 1, `${game} ${level} ${b.by}`);
    assert.ok(!SORT_APART.every((k) => b.baskets.some((x) => x.id === k)), 'toys beside school things');
  }
});

test('Sort it: where no basket has a sign, no other rule fits the fronts; an example board says its rule by the three together', () => {
  for (const game of ['sort-three', 'sort-rule']) for (const level of [2, 3]) for (const b of sorts(game, level).flat()) if (b.seeded) assert.equal(otherRule(b), null);
  for (const play of sorts('sort-three', 3)) assert.ok(play.every((b) => b.seeded && b.baskets.length === 3));
  assert.ok(sorts('sort-rule', 3).every((p) => p[2].baskets.length === 3 && p.every((b) => b.baskets.every((k) => k.seeds.length === 2))));
  for (const b of sorts('sort-again', 3).flat()) {
    assert.equal(b.free, true);
    const [names, colors] = [0, 1].map((i) => new Set(b.baskets.map((k) => k.sample.split('-')[i])));
    assert.deepEqual([names.size, colors.size], b.by === 'color' ? [1, 3] : [3, 1]);
  }
});

test('the plain colors are the colors the sorting data gives them', () => {
  for (const [c, ids] of Object.entries({ ...PLAIN_COLORS, ...MIXED_THINGS })) for (const id of ids) assert.equal(SORT_THINGS[id].color, c, id);
});

// ---- Odd one out ----

const LOOKS = ['thing', 'color', 'flip', 'small', 'with', 'order'];
const KEY = { kind: 'kind', home: 'home', real: 'size', shape: 'shape', hue: 'color' };
test('Odd one out: exactly one card stands alone, for its rule only, on every row of every level', () => {
  for (const game of gamesOf('odd')) for (const level of [2, 3]) {
    const rules = new Set();
    const places = [0, 0, 0, 0];
    for (const s of SEEDS) {
      const play = oddLevelPlay(game, level, [], seeded(s));
      assert.equal(play.length, ODD.rows);
      for (const row of play) {
        const rule = oddRule(row);
        rules.add(rule);
        places[row.odd] += 1;
        assert.equal(oddRuleHidden(row), true, 'the rule is hers to find');
        assert.ok(ODD_LOOKS[rule] && ODD_LOOKS[rule].length <= 50, rule);
        assert.match(oddRulePicture(rule), /^<svg/, rule);
        assert.equal(new Set(row.items.map((t) => t.id)).size > 1, true);
        row.items.forEach((t, i) => {
          assert.match(oddCardArt(row, i), /^<svg/);
          for (const a of t.arts ?? (t.art ? [t.art] : [])) assert.ok(file(a), a);
        });
        const fields = row.by === 'close' ? (rule === 'tone' ? ['thing', 'color', 'tone'] : seenIn(row.items)) : row.by === 'count' ? ['n', 'kind', 'color'] : LOOKS;
        const alone = aloneIn(row.items, fields);
        assert.deepEqual(alone.map((x) => x.index), [row.odd], `${game} ${level} ${rule}: ${row.items.map((t) => t.id)}`);
        if (KEY[rule]) assert.equal(alone[0].by, KEY[rule]);
      }
    }
    const all = places.reduce((a, b) => a + b);
    assert.ok(places.every((n) => n > all * 0.17), `${game} ${level}: ${places}`);
    if (level === 3 && game === 'odd-kinds') assert.deepEqual([...rules].sort(), ['home', 'real', 'shape']);
    let last = [];
    const rand = seeded(7);
    for (let i = 0; i < 60; i++) {
      const keys = oddLevelPlay(game, level, last, rand).map(oddKey);
      assert.ok(!keys.some((k) => last.includes(k)));
      last = keys;
    }
  }
});

test('a different number: more things each level, always one off, and every group inside its card', () => {
  for (const level of [2, 3]) for (const s of SEEDS) for (const row of oddLevelPlay('odd-count', level, [], seeded(s))) {
    const n = row.items.map((t) => t.n);
    assert.equal(Math.max(...n) - Math.min(...n), 1);
    assert.ok(Math.min(...n) >= [0, 0, 3, 4][level] && Math.max(...n) <= [0, 0, 7, 9][level], String(n));
  }
  for (const [n, ways] of Object.entries(ODD_COUNT.lines)) for (const lines of ways) {
    const boxes = countBoxes({ lines, size: Math.max(...ODD_COUNT.sizes) });
    assert.equal(boxes.length, Number(n));
    assert.ok(boxes.every((b) => b.x >= 0 && b.y >= 0 && b.x + b.size <= 100 && b.y + b.size <= 100), String(lines));
  }
});

// ---- the path page ----

test('the crossing roads get more tangled, stay on the board, never run together, and can be traced', () => {
  const layouts = [PATH, ...phones.map((p) => ({ ...PATH, ...pathLayout(p) }))];
  for (const level of [2, 3]) for (const P of layouts) for (const s of SEEDS.slice(0, 40)) {
    const rand = seeded(s);
    const { roads, homes } = pathBoard(rand, undefined, pathThings('path', rand), P, level);
    const h = P === PATH ? 640 : P.lanes.at(-1) + P.animal / 2;
    roads.forEach((r, i) => {
      assert.ok(r.points.every(([, y]) => y - P.width / 2 >= -1 && y + P.width / 2 <= h + 1), `level ${level}: off the board`);
      assert.ok(homes[i] !== i);
      let state = startTrace();
      let done = false;
      for (const p of r.points) { const step = stepTrace(state, p, r, P.tolerance ?? P.width, P.homeReach); assert.ok(step.on); ({ state, done } = step); if (done) break; }
      assert.ok(done, 'a finger down the middle gets home');
      for (const o of roads) if (o !== r) {
        // They only cross: nowhere are they close for longer than a crossing takes.
        let [run, longest] = [0, 0];
        r.points.forEach((p, i) => {
          run = i && nearestOnLine(p, o.points).dist < 0.6 * P.width ? run + Math.hypot(p[0] - r.points[i - 1][0], p[1] - r.points[i - 1][1]) : 0;
          longest = Math.max(longest, run);
        });
        assert.ok(longest < 3 * P.width, `level ${level}: two roads run together for ${longest / P.width} widths`);
      }
    });
  }
  assert.ok(PATH_TURNS[3] > PATH_TURNS[2]);
});

test('the one-road games: every road of every level stays on its board and can be traced to its end', () => {
  const screens = [{ s: 0.875 }, { s: 0.675 }, ...phones.map((phone) => ({ s: 1, phone }))];
  for (const game of ROAD_GAMES) for (const level of [2, 3]) {
    for (const s of SEEDS.slice(0, 40)) for (const board of roadPlay(game, [], seeded(s), level)) for (const screen of screens) {
      const L = roadLayout(game, screen);
      const { lines } = roadLines(board, L);
      const [w, h] = screen.phone ? [screen.phone.corner.x0, screen.phone.h] : [1280, 640];
      const where = `${game} ${level} ${board.shape} ${board.n}`;
      lines.forEach((line, i) => {
        assert.ok(line.points.every(([x, y]) => x >= L.width / 2 - 1 && x <= w - L.width / 2 + 1 && y >= L.width / 2 - 1 && y <= h - L.width / 2 + 1), where);
        let state = startRoad(lines);
        let [from, end] = [null, null];
        for (let at = 0; end === null; at += 18) {
          assert.ok(at < line.length + 18, `${where}: no end`);
          const p = pointAlong(line, at);
          const r = moveRoad(state, from, p, lines, { tolerance: L.tolerance, homeReach: 0.5 * L.animal });
          assert.ok(r.on, `${where}: off the road`);
          ({ state, end } = r);
          from = p;
        }
        assert.equal(end, i);
      });
    }
    let last = [];
    const rand = seeded(3);
    for (let i = 0; i < 60; i++) { const keys = roadPlay(game, last, rand, level).map(roadKey); assert.ok(!keys.some((k) => last.includes(k))); last = keys; }
  }
});

test('who eats it: one animal that does, two that plainly do not, and it agrees with what each one eats', () => {
  for (const [food, { who, not }] of Object.entries(EATERS)) {
    assert.ok(pictured(food) && [who, ...not].every(pictured), food);
    assert.ok(!not.includes(who) && not.length >= 2);
    for (const a of not) assert.ok(EATS[a]?.food !== food, `${a} eats ${food}`);
    if (EATS[who]) assert.ok(!EATS[who].not.includes(food));
    assert.match(roadNote('road-food', food, true), new RegExp(`^Who eats the ${food}`));
  }
  for (const s of SEEDS) for (const b of roadPlay('road-food', [], seeded(s), 3)) {
    assert.equal(b.ends[b.right], EATERS[b.who].who);
    assert.equal(new Set(b.ends).size, 3);
  }
});

test('Cross the river: every row goes on by its own rule, three different stones a step, none out of range', () => {
  const BY = { on: 1, back: -1, twos: 2, tens: 10 };
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (const game of RIVER_GAMES) for (const level of [2, 3]) {
    for (const s of SEEDS) for (const b of riverPlay(game, [], seeded(s), level)) {
      const row = [...b.given, ...b.steps.map((x) => x.stones[x.right])];
      for (const step of b.steps) assert.equal(new Set(step.stones).size, 3, `${game} ${level}`);
      assert.ok(b.given.length <= 5, 'room on the smallest phone');
      assert.ok(riverNote(game, b.type));
      if (game === 'river-letters') assert.ok(ABC.includes(row.join('')) && row.every(Boolean), row.join(''));
      else if (game === 'river-colors') row.forEach((c, k) => { if (k >= b.type.length) assert.equal(c, row[k - b.type.length]); });
      else {
        row.forEach((v, k) => { if (k) assert.equal(v - row[k - 1], BY[b.type]); });
        assert.ok(b.steps.every((x) => x.stones.every((v) => v >= 1 && v <= (b.type === 'tens' ? 95 : 20))), row.join());
      }
    }
    let last = [];
    const rand = seeded(3);
    for (let i = 0; i < 60; i++) { const keys = riverPlay(game, last, rand, level).map(riverKey); assert.ok(!keys.some((k) => last.includes(k))); last = keys; }
  }
});

test('there are three levels and seventeen sets', () => { assert.equal(GAME_LEVELS, 3); assert.equal(LEVEL_GAMES.length, 17); });
