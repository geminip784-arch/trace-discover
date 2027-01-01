// PR D: the picture words' clay tiles (D1) and the games in clay (D2).
// Only looks change: these tests check the pictures and the layout, never a rule.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  TILE_FINDS, CLAY_MISSING, hasClay, objectPicture, wordTileLayout, letterScene,
} from '../src/finds.js';
import {
  clayPath, clayArt, clayObject, clayGroup, clayBasketArt, CLAY_OBJECTS, CLAY_NOT_FOR_COLOR,
  COLORS, SORT_SETS, ODD_THINGS, ANIMALS, HOMES, FURNITURE, LETTER_WORDS, MENU,
} from '../data/games.js';
import { THINGS, OBJECTS, INSIDE_OBJECTS, URDU_OBJECTS } from '../data/finds.js';
import { MEMORY_PICTURES } from '../src/games.js';
import { REWARD_STAR } from '../src/art.js';

const root = new URL('../', import.meta.url);
const exists = (path) => existsSync(new URL(path, root));
const read = (path) => readFileSync(new URL(path, root), 'utf8');
// Every screen size the device check runs (tests/layout.test.js DEVICES).
const DEVICES = {
  'galaxy-tab': [1280, 626], 'galaxy-tab-full': [1280, 800], 'ipad-10': [1180, 820], 'ipad-mini': [1133, 744],
  'large-phone': [932, 430], 'large-phone-safari': [932, 370], 'large-phone-android': [915, 412],
  'small-phone': [667, 375], 'small-phone-safari': [667, 330], 'small-phone-android': [640, 360],
};

// ---- D1: the picture words ----

test('picture words: six tiles in 3 x 2, each at least 88 px and inside the screen, on every device', () => {
  assert.equal(TILE_FINDS, 6);
  for (const [name, [w, h]] of Object.entries(DEVICES)) {
    const L = wordTileLayout(w, h);
    assert.equal(L.tiles.length, 6, name);
    assert.ok(L.size >= 88, `${name}: ${L.size}`);
    for (const t of L.tiles) assert.ok(t.x >= 0 && t.y >= L.tag.y + L.tag.h && t.x + t.w <= w && t.y + t.h <= h, name);
    for (const [i, a] of L.tiles.entries()) for (const b of L.tiles.slice(i + 1)) {
      assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${name}: tiles overlap`);
    }
    assert.equal(new Set(L.tiles.map((t) => t.w)).size, 1, `${name}: every tile the same size`);
  }
});

test('picture words: a letter scene holds six things, and each shows its clay object unless none is made', () => {
  for (const id of ['A', 'B', 'H', 'M', 'S']) {
    const scene = letterScene(id, Math.random, undefined, undefined, TILE_FINDS);
    assert.equal(scene.items.length, TILE_FINDS, id);
  }
  for (const o of [...OBJECTS, ...INSIDE_OBJECTS, ...URDU_OBJECTS]) {
    assert.equal(exists(objectPicture(o.id)), hasClay(o.id), `${o.id}: ${hasClay(o.id) ? 'clay picture missing' : 'listed as missing but made'}`);
  }
  for (const id of CLAY_MISSING) assert.ok(!exists(objectPicture(id)), `${id}: listed as missing but made`);
});

// ---- D2: the games ----

const everyGameThing = () => new Set([
  ...Object.values(COLORS).flatMap((c) => c.things),
  ...Object.values(SORT_SETS).flatMap((s) => s.flatMap((b) => [b.sample, ...b.things])),
  ...Object.keys(ODD_THINGS), ...Object.keys(ANIMALS), ...Object.keys(HOMES), ...Object.keys(FURNITURE),
]);

test('every clay picture a game asks for is shipped', () => {
  let found = 0;
  for (const id of everyGameThing()) {
    const path = clayPath(id);
    if (!path) continue;
    found += 1;
    assert.ok(exists(`assets/art/${path}.webp`), `${id}: assets/art/${path}.webp`);
  }
  assert.ok(found > 50, `${found} game things in clay`);
  for (const id of CLAY_OBJECTS) assert.ok(exists(`assets/art/objects/${id}.webp`), id);
  for (const id of [...MEMORY_PICTURES, ...Object.values(LETTER_WORDS).flat()]) assert.ok(exists(`assets/art/objects/${id}.webp`), `${id}: Memory and the letters game`);
  for (const kind of Object.keys(THINGS)) assert.ok(exists(`assets/art/objects/${kind}.webp`), `${kind}: Count`);
  for (const f of ['ui/card-back', 'ui/card-front', 'ui/reward-star', 'props/basket', 'backdrops/play-table']) assert.ok(exists(`assets/art/${f}.webp`), f);
});

test('a clay picture keeps the color the game gives its thing', () => {
  assert.equal(clayPath('tshirt'), 'variants/tshirt-blue', 'the clay T-shirt is yellow: the blue one');
  assert.equal(clayPath('cap'), 'variants/cap-blue');
  assert.equal(clayPath('socks'), 'variants/sock-blue');
  assert.equal(clayPath('car-blue'), 'variants/car-blue');
  // Odd one out's color rows: each painted thing is its own clay variant.
  for (const t of Object.values(ODD_THINGS).filter((x) => x.painted)) assert.equal(clayPath(t.id), `variants/${t.object}-${t.color}`, t.id);
  // The colors game: the striped clay sock is never the pink thing; PR E tints the plain
  // red clay sock pink in code instead (CLAY_TINTED), so the pink thing is clay too.
  for (const id of CLAY_NOT_FOR_COLOR) assert.equal(clayPath(id, { forColor: true }), null, id);
  const pink = clayArt('sock', 60, { forColor: true });
  assert.match(pink, /assets\/art\/variants\/sock-red\.webp/);
  assert.match(pink, /<feColorMatrix type="matrix"/, 'tinted in code');
  assert.equal(clayPath('no-such-thing'), null);
});

test('clay pictures are inline SVG in the same box, so the menus, baskets and boards are unchanged', () => {
  const art = clayArt('apple');
  assert.match(art, /^<svg [^>]*viewBox="0 0 60 60"/);
  assert.match(art, /<image href="assets\/art\/objects\/apple\.webp"/);
  assert.match(clayArt('dog', 120, { shadow: true }), /viewBox="0 0 120 120".*<ellipse/);
  assert.match(clayObject('egg'), /assets\/art\/objects\/egg\.webp/);
  const basket = clayBasketArt('apple');
  assert.match(basket, /props\/basket\.webp/);
  assert.match(basket, /objects\/apple\.webp/);
  for (const a of [art, basket, clayObject('egg')]) assert.doesNotMatch(a, /<text/, 'no text');
});

test('Count and the numbers game: every Twemoji in a group becomes its clay picture; the count is the same', () => {
  for (const [kind, thing] of Object.entries(THINGS)) {
    const art = `<svg><g class="cnt"><g>${thing.art}</g></g><g class="cnt"><g>${thing.art}</g></g></svg>`;
    const clay = clayGroup(art, kind);
    assert.ok(!clay.includes(thing.art), kind);
    assert.equal((clay.match(/<image /g) ?? []).length, 2, kind);
    assert.equal((clay.match(/class="cnt"/g) ?? []).length, 2, kind);
  }
  const mat = '<rect rx="22" fill="#FFFFFF" opacity=".92" stroke="#F2C6D8" stroke-width="4"/>';
  assert.match(clayGroup(mat, 'ball'), /fill="#F6EAD3"/, 'a cream clay mat');
  assert.match(clayGroup(mat, 'ball', { mat: false }), /fill="none"/, 'no mat inside a clay card');
});

test('the Memory menu tiles show the clay cards; the stars are the clay reward star', () => {
  for (const id of ['memory-1', 'memory-2', 'memory-3', 'memory-4', 'memory-5']) {
    assert.match(MENU[id], /ui\/card-back\.webp/, id);
    assert.match(MENU[id], /ui\/card-front\.webp/, id);
  }
  assert.match(REWARD_STAR, /assets\/art\/ui\/reward-star\.webp/);
  const screens = read('src/detective-menu.js') + read('src/games-view.js');
  assert.match(read('src/games-view.js'), /gm-stars">\$\{REWARD_STAR\.repeat\(n\)\}/, 'the games shelf');
  assert.equal((screens.match(/innerHTML = REWARD_STAR;/g) ?? []).length, 2, 'the games menus and Dot Detective');
  assert.match(read('src/match.js'), /innerHTML = REWARD_STAR;/, 'the sparkle on a pair');
});

test('index.html: the games sit on the clay play table; cards are clay; no flat white panel is left', () => {
  const html = read('index.html');
  const block = html.slice(html.indexOf('PR D: the games in clay'));
  assert.match(block, /\.view-games:not\(:has\(\.pic\)\), \.view-play \{[^}]*play-table\.webp/);
  assert.match(block, /\.view-play \.gm-board\.gm-board[^{]*\{ background: none; box-shadow: none; \}/);
  assert.match(block, /\.gm-tile, \.gm-card, \.od-card, \.dd-tile, \.od-rule \{[^}]*background: var\(--clay-disc\)/);
  assert.match(block, /\.mm-back \{[^}]*card-back\.webp/);
  assert.match(block, /\.mm-face \{[^}]*card-front\.webp/);
  assert.doesNotMatch(read('src/memory.js'), /MEMORY_BACK/, 'the old blue card back is not drawn');
});
