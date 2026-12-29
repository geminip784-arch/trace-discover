// Run: node --test tests/sort.test.js
// Sort it: the sets, the boards, where things and baskets sit, the drop rules,
// the hint, Jugnu's first move and the log. The color set is checked against
// every color actually drawn in each thing's picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { SORT_SETS, sortThingArt, basketArt, MENU } from '../data/games.js';
import { PICTURES } from '../data/drawings.js';
import { hsl, chromatic, HUES, colorsOf } from './art-colors.js';
import { GAME_ROWS, marginUnits, RELEASE_MARGIN_PX, boardFit, BOARD, gameLogEntry } from '../src/games.js';
import { SORT, sortBoard, thingHome, basketBoxes, hitBasket, hitThing, basketSlot, startSort, dropThing, sortPlay, sortKey, sortTable, colorTrick, otherRule, ruleBoard } from '../src/sort-rules.js';
import { SORT_THINGS, SORT_RULES, SORT_APART, SORT_PAINTED, SORT_COLORS } from '../data/sort-things.js';
import { sortBasketArt } from '../src/sort-art.js';
import { sortNote } from '../src/notes.js';

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);
const GAMES = Object.keys(SORT_SETS);
const isInlineSvg = (s) => s.startsWith('<svg') && s.endsWith('</svg>') && !/https?:\/\/(?!www\.w3\.org)/.test(s);

// A color-set thing is really its basket's color: its biggest colored shape is
// that color, and nothing drawn in it is the other basket's color.
function colorCheck(art, own, other) {
  const cs = colorsOf(art).filter((c) => chromatic(c.color));
  const biggest = cs.reduce((a, c) => (c.area > a.area ? c : a), { area: -1 });
  return {
    biggest: biggest.color,
    biggestIsOwn: HUES[own](hsl(biggest.color).h),
    otherColors: cs.filter((c) => HUES[other](hsl(c.color).h)).map((c) => c.color),
  };
}

// ---- the sets ----

test('Sort it has its own menu row: by color, by kind, three baskets, twice, find the rule', () => {
  const row = GAME_ROWS.find((r) => r.kind === 'sort');
  assert.deepEqual(row.games, ['sort-colors', 'sort-kinds', 'sort-three', 'sort-again', 'sort-rule']);
  assert.deepEqual(GAMES, ['sort-colors', 'sort-kinds']);
  for (const g of GAMES) assert.ok(isInlineSvg(MENU[g]), g);
  assert.deepEqual(SORT_SETS['sort-colors'].map((b) => b.id), ['red', 'blue']);
  assert.deepEqual(SORT_SETS['sort-kinds'].map((b) => b.id), ['fruit', 'toys']);
});

test('every basket: a sample on its front that is never on the board, and at least 4 things to pick from', () => {
  for (const g of GAMES) {
    const [a, b] = SORT_SETS[g];
    for (const basket of [a, b]) {
      assert.ok(basket.things.length >= 4, `${g} ${basket.id}: some variety`);
      assert.ok(!basket.things.includes(basket.sample), `${basket.id}: the sample is not on the board`);
      assert.ok(isInlineSvg(basketArt(basket.sample)));
      for (const id of [basket.sample, ...basket.things]) assert.ok(isInlineSvg(sortThingArt(id)), id);
    }
    assert.ok(a.things.every((t) => !b.things.includes(t) && t !== b.sample), `${g}: nothing could go in both`);
    assert.ok(b.things.every((t) => t !== a.sample));
  }
  assert.ok(!SORT_SETS['sort-kinds'][0].things.includes('tomato'), 'no arguing about tomatoes');
});

test('every red or blue thing is really that color, read from its own picture', () => {
  const [red, blue] = SORT_SETS['sort-colors'];
  for (const [basket, other] of [[red, 'blue'], [blue, 'red']]) {
    for (const id of [basket.sample, ...basket.things]) {
      const r = colorCheck(sortThingArt(id), basket.id, other);
      assert.ok(r.biggestIsOwn, `${id}: its biggest shape is ${r.biggest}, not ${basket.id}`);
      assert.deepEqual(r.otherColors, [], `${id}: has ${other} in it`);
    }
  }
});

test('the color check would catch a red car in the blue basket, or a blue one in the red', () => {
  const carSvg = (body, edge) => `<svg viewBox="0 0 100 100">${PICTURES.car.art.replaceAll('#4D96FF', body).replaceAll('#2F74D9', edge)}</svg>`;
  const red = colorCheck(carSvg('#FF4D4D', '#D93636'), 'blue', 'red');
  assert.equal(red.biggestIsOwn, false);
  assert.ok(red.otherColors.length > 0);
  const drawingCar = colorCheck(`<svg>${PICTURES.car.art}</svg>`, 'blue', 'red');
  assert.equal(drawingCar.biggestIsOwn, true, 'the Drawing book car is blue');
  assert.deepEqual(drawingCar.otherColors, [], 'its pink tail light is not counted as red...');
  // Slice 5M part 4: Sort it's cars are Twemoji: the blue one for the blue
  // basket, the red one (the toys basket) never in it.
  const blueCar = colorCheck(sortThingArt('car-blue'), 'blue', 'red');
  assert.ok(blueCar.biggestIsOwn && blueCar.otherColors.length === 0, '...and the blue Twemoji car has no red at all');
  assert.equal(colorCheck(sortThingArt('car'), 'blue', 'red').biggestIsOwn, false, 'the red car is not blue');
  // And the red balloon the other way round.
  assert.equal(colorCheck(sortThingArt('balloon'), 'blue', 'red').biggestIsOwn, false);
});

// ---- the boards ----

test('a board: 6 things, 2 to 4 for each basket, all different, in a shuffled row', () => {
  for (const g of GAMES) {
    const seen = new Set();
    let mixed = false;
    const splits = new Set();
    for (const seed of SEEDS) {
      const b = sortBoard(g, seeded(seed));
      assert.equal(b.things.length, 6);
      assert.deepEqual(b.things.map((t) => t.spot), [0, 1, 2, 3, 4, 5]);
      assert.equal(new Set(b.things.map((t) => t.id)).size, 6);
      for (const k of [0, 1]) {
        const mine = b.things.filter((t) => t.basket === k);
        assert.ok(mine.length >= 2 && mine.length <= 4);
        splits.add(b.things.filter((t) => t.basket === 0).length);
        assert.ok(mine.every((t) => SORT_SETS[g][k].things.includes(t.id)));
        assert.ok(b.things.every((t) => t.id !== SORT_SETS[g][k].sample), 'no sample on the board');
      }
      assert.deepEqual(b.baskets, SORT_SETS[g].map(({ id, sample }) => ({ id, sample })));
      b.things.forEach((t) => seen.add(t.id));
      if (b.things.slice(0, 3).some((t) => t.basket !== b.things[0].basket)) mixed = true;
    }
    assert.equal(seen.size, SORT_SETS[g].reduce((n, k) => n + k.things.length, 0), `${g}: every thing turns up`);
    assert.equal(splits.size, 3, 'how many go in a basket changes');
    assert.ok(mixed, 'the two kinds are mixed along the row');
  }
});

test('things and baskets fit the board, never overlap, and are at least 88 px', () => {
  const boxes = basketBoxes();
  assert.ok(boxes[0].x1 < boxes[1].x0, 'the baskets are apart');
  for (const bx of boxes) assert.ok(bx.x0 >= 12 && bx.x1 <= BOARD.w - 12 && bx.y0 >= 12 && bx.y1 <= BOARD.h);
  const h = SORT.size / 2;
  SORT.row.xs.forEach((x, i) => {
    assert.ok(x - h >= 12 && x + h <= BOARD.w - 12);
    if (i > 0) assert.ok(x - SORT.row.xs[i - 1] >= SORT.size + 20, 'room between things');
    assert.ok(SORT.row.y + h < Math.min(...boxes.map((bx) => bx.y0)) - 40, 'the row is clear of the baskets');
  });
  for (const [w, hh] of [[1280, 626], [1280, 800]]) {
    const { s } = boardFit(w, hh);
    assert.ok(SORT.size * s >= 88, `a thing: ${SORT.size * s} px`);
    assert.ok(SORT.basket * s >= 88);
  }
  for (const k of [0, 1]) {
    for (let n = 0; n < 3; n++) {
      const [x, y] = basketSlot(k, n);
      assert.ok(x > boxes[k].x0 && x < boxes[k].x1 && y > boxes[k].y0 && y < boxes[k].y1, 'a thing sits in its basket');
    }
  }
});

// ---- dropping ----

test('a release lands on a basket inside it or within 40 px, never farther', () => {
  const [left, right] = SORT.baskets;
  assert.equal(hitBasket([left.x, left.y]), 0);
  assert.equal(hitBasket([right.x, right.y]), 1);
  assert.equal(hitBasket([(left.x + right.x) / 2, left.y]), null, 'between the baskets');
  assert.equal(hitBasket([640, 140]), null, 'up in the row');
  const s = boardFit(1280, 626).s;
  const m = marginUnits(s);
  const edge = basketBoxes()[0].x0;
  assert.equal(hitBasket([edge - (RELEASE_MARGIN_PX - 1) / s, left.y], m), 0);
  assert.equal(hitBasket([edge - (RELEASE_MARGIN_PX + 1) / s, left.y], m), null);
});

test('she can pick up a waiting thing, never one already in a basket', () => {
  const b = sortBoard('sort-kinds', seeded(5));
  const t = b.things[2];
  assert.equal(hitThing(thingHome(t), b.things, []), t);
  assert.equal(hitThing(thingHome(t), b.things, [t.spot]), null);
  assert.equal(hitThing([640, 300], b.things, []), null);
});

test('the right basket keeps the thing; a wrong one sends it back; away from both is not a try', () => {
  const b = sortBoard('sort-colors', seeded(9));
  const t = b.things[0];
  const wrong = 1 - t.basket;
  let r = dropThing(startSort(), t, wrong);
  assert.deepEqual([r.ok, r.counted, r.hint, r.done], [false, true, false, false]);
  assert.equal(r.state.wrongInRow, 1);
  r = dropThing(r.state, t, null);
  assert.deepEqual([r.ok, r.counted], [false, false]);
  assert.equal(r.state.wrongInRow, 1, 'letting go away from both does not count');
  r = dropThing(r.state, t, t.basket);
  assert.equal(r.ok, true);
  assert.equal(r.state.wrongInRow, 0);
  assert.deepEqual(r.state.placed, [t.spot]);
  const again = dropThing(r.state, t, t.basket);
  assert.equal(again.ok, false, 'a thing in a basket cannot be dropped again');
});

test('hint: after 2 wrong baskets in a row, once; it never says which basket', () => {
  const b = sortBoard('sort-kinds', seeded(11));
  const [t, u] = b.things;
  let r = dropThing(startSort(), t, 1 - t.basket);
  assert.equal(r.hint, false);
  r = dropThing(r.state, u, null); // away: not a try, does not break the run
  r = dropThing(r.state, u, 1 - u.basket);
  assert.equal(r.hint, true, 'only that it is time: every basket then shows what it takes');
  assert.equal(r.state.wrongInRow, 0, 'the count starts again');
  let st = dropThing(startSort(), t, 1 - t.basket).state;
  st = dropThing(st, u, u.basket).state; // a right one breaks the run
  assert.equal(dropThing(st, t, 1 - t.basket).hint, false);
});

test('a board is done when all 6 are in their baskets; two boards make a play of the first two sets', () => {
  assert.equal(sortPlay('sort-colors', [], seeded(1)).length, 2);
  const b = sortBoard('sort-colors', seeded(13));
  let st = startSort();
  let r;
  for (const t of b.things) {
    r = dropThing(st, t, t.basket);
    st = r.state;
    assert.equal(r.done, st.placed.length === 6);
  }
  assert.ok(r.done);
});

// ---- the log ----

test('Sort it logs as the existing "game" entry: board, thing, basket, right or wrong', () => {
  const now = new Date('2026-11-05T09:00:00Z');
  assert.deepEqual(gameLogEntry({ game: 'sort-colors', set: 1, from: 'car', to: 'red', ok: false, ms: 1500.4, now }),
    { type: 'game', time: '2026-11-05T09:00:00.000Z', game: 'sort-colors', set: 1, from: 'car', to: 'red', ok: false, ms: 1500 });
  assert.deepEqual(gameLogEntry({ game: 'sort-kinds', set: 2, from: 'banana', to: 'fruit', ok: true, ms: 9, now }),
    { type: 'game', time: '2026-11-05T09:00:00.000Z', game: 'sort-kinds', set: 2, from: 'banana', to: 'fruit', ok: true, ms: 9 });
  assert.deepEqual(gameLogEntry({ game: 'sort-kinds', set: 2, from: 'top', to: null, ok: false, ms: 9, now }),
    { type: 'game', time: '2026-11-05T09:00:00.000Z', game: 'sort-kinds', set: 2, from: 'top', to: null, ok: false, ms: 9 });
});

// ---- three baskets, sort it again, find the rule ----

const playsOf = (game, n = 150) => SEEDS.slice(0, n).map((seed) => sortPlay(game, [], seeded(seed)));
const pictures = (b) => [...b.things, ...b.baskets.flatMap((k) => k.seeds ?? (k.art ? [k] : []))].map((t) => t.art);
const shownBy = (b) => b.baskets.map((k) => k.seeds ?? [SORT_THINGS[k.sample]]);

test('every thing of the newer sets has its clay picture', () => {
  for (const id of Object.keys(SORT_THINGS)) assert.ok(existsSync(new URL(`../assets/art/objects/${id}.webp`, import.meta.url)), id);
  for (const t of SORT_PAINTED) for (const c of SORT_COLORS) assert.ok(existsSync(new URL(`../assets/art/variants/${t}-${c}.webp`, import.meta.url)), `${t}-${c}`);
});

test('the newer sets: six different things, each in one basket, no basket empty, nothing shown twice', () => {
  for (const game of ['sort-three', 'sort-again', 'sort-rule']) {
    for (const b of playsOf(game).flat()) {
      assert.equal(new Set(b.things.map((t) => t.id)).size, 6);
      assert.deepEqual(b.things.map((t) => t.spot), [0, 1, 2, 3, 4, 5]);
      b.baskets.forEach((_, i) => assert.ok(b.things.some((t) => t.basket === i), `${game}: basket ${i} gets something`));
      assert.ok(b.baskets.length <= 3);
      const art = pictures(b);
      assert.equal(new Set(art).size, art.length, `${game}: ${art}`);
      for (const k of b.baskets) assert.match(sortBasketArt(k), /^<svg/);
      assert.ok(sortNote(game, b).length <= 45);
    }
  }
});

test('three baskets: two boards of kinds, none twice, no toys beside school things, then fly, swim or walk', () => {
  for (const [a, b, c] of playsOf('sort-three')) {
    const kinds = [a, b].flatMap((x) => x.baskets.map((k) => k.id));
    assert.equal(new Set(kinds).size, 6);
    for (const x of [a, b]) assert.ok(!SORT_APART.every((k) => x.baskets.some((y) => y.id === k)));
    assert.deepEqual(c.baskets.map((k) => k.id).sort(), ['land', 'sky', 'water']);
    for (const x of [a, b, c]) for (const t of x.things) assert.equal(t[x.by], x.baskets[t.basket].id);
  }
});

test('sort it again: the same six in the same places, by color and by kind; the second time the other way round', () => {
  for (const [a, b, c, d] of playsOf('sort-again')) {
    for (const [x, y] of [[a, b], [c, d]]) {
      assert.deepEqual(y.things.map((t) => t.id), x.things.map((t) => t.id));
      assert.deepEqual([Boolean(x.again), y.again], [false, true]);
      assert.notEqual(x.by, y.by);
    }
    assert.deepEqual([a.by, c.by], ['color', 'thing']);
    assert.deepEqual([a, b, c, d].map((x) => x.baskets.length), [2, 3, 3, 3]);
    for (const x of [a, b, c, d]) {
      for (const t of x.things) assert.equal(t[x.by], x.baskets[t.basket].id);
      if (x.by === 'thing') for (const k of x.baskets) assert.ok(!x.things.some((t) => k.sample.endsWith(t.color)), 'a basket shows its thing in a color that is not on the board');
    }
    for (const x of [c, d]) assert.ok(new Set(x.baskets.map((_, i) => x.things.filter((t) => t.basket === i).length)).size > 1, 'not two and two and two');
  }
});

test('find the rule: an easy rule, then two harder ones; no other rule fits the fronts and sorts differently', () => {
  for (const play of playsOf('sort-rule')) {
    assert.equal(new Set(play.slice(1).map((b) => b.by)).size, 2);
    for (const b of play) {
      assert.equal(otherRule(b), null);
      for (const [i, k] of b.baskets.entries()) {
        assert.ok(k.seeds.length >= 2 && k.seeds.length <= 3);
        for (const t of [...k.seeds, ...b.things.filter((x) => x.basket === i)]) assert.equal(t[b.by], k.id);
      }
    }
  }
  for (const rule of [...SORT_RULES.easy, ...SORT_RULES.harder]) for (const seed of SEEDS.slice(0, 40)) assert.ok(ruleBoard(rule, seeded(seed)));
  // The referee does say no: big land animals and small flying ones, then a big one that swims.
  const T = (id) => ({ id, ...SORT_THINGS[id] });
  assert.equal(otherRule({ by: 'size', baskets: [{ seeds: ['horse', 'cow'].map(T) }, { seeds: ['bee', 'bird'].map(T) }], things: [{ ...T('whale'), basket: 0 }] }), 'home');
});

test('no trick sorts for her: neither color, nor counting what is left', () => {
  let right = 0;
  let all = 0;
  for (const b of [...playsOf('sort-three'), ...playsOf('sort-rule')].flat()) {
    if (b.by === 'color') continue;
    const c = colorTrick(shownBy(b), b.things);
    assert.ok(c.right <= 2 && c.wrong >= 1, `${b.by}: color is right ${c.right} times`);
    right += c.right; all += 6;
  }
  assert.ok(right / all < 0.3, `the basket of its color: right for ${right} of ${all}`);
  for (const game of ['sort-three', 'sort-rule']) {
    const splits = new Set(playsOf(game).flat().map((b) => b.baskets.map((_, i) => b.things.filter((t) => t.basket === i).length).join('-')));
    assert.ok(splits.size >= 3, `${game}: ${[...splits]}`);
  }
});

test('the tablet boards of the newer sets: baskets apart, on the board, under the row', () => {
  for (const game of ['sort-three', 'sort-rule']) {
    const G = sortTable(playsOf(game, 1)[0][0]);
    const boxes = basketBoxes(G);
    boxes.forEach((b, i) => {
      assert.ok(b.x0 >= 12 && b.x1 <= BOARD.w - 12 && b.y1 <= BOARD.h);
      assert.ok(b.y0 > G.row.y + G.size / 2 + 40, 'room for the words of the row');
      if (i) assert.ok(b.x0 - boxes[i - 1].x1 >= 40);
    });
  }
});

test('the hint and show me: every basket shows what it takes, and nothing knows the right one', () => {
  const src = readFileSync(new URL('../src/sort.js', import.meta.url), 'utf8');
  const demo = src.slice(src.indexOf('async function demo(t)'), src.indexOf('async function showMe()'));
  assert.doesNotMatch(demo, /t\.basket|dropThing\(/);
  const hint = src.slice(src.indexOf('async function hint()'), src.indexOf('async function demo(t)'));
  assert.doesNotMatch(hint, /basket\b.*wig/);
  assert.match(hint, /showBaskets\(\)/);
});
