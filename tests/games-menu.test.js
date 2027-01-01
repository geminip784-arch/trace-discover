// Run: node --test tests/games-menu.test.js
// The two-step games menu: a tile per kind of game, then that kind's sets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { navigate, GAME_KINDS as NAV_KINDS } from '../src/session.js';
import {
  GAME_ROWS, GAME_KINDS, GAMES, gamesOf, kindOf, MISSING,
} from '../src/games.js';
import { kindStars, gameTile, menuTileSize, menuRows, MENU_TILE } from '../src/game-menu.js';
import { MENU, CLAY_MENU } from '../data/games.js';
import { openFromHome } from './rooms-nav.js';
import { CUBBIES } from '../src/rooms.js';
import { readGameStars, saveGameStar, GAME_STARS_KEY } from '../src/storage.js';

const SHELF = { screen: 'shelf' };
const STEP1 = { screen: 'games' };

// Every game id the one-step menu had (before the two-step menu). Her saved
// stars, last plays and log entries use these ids, so none may change.
const OLD_IDS = [
  'numbers', 'colors', 'letters', 'shadows', 'shapes', 'path', 'path-rooms', 'sort-colors', 'sort-kinds',
  'odd-kinds', 'odd-colors', 'missing-1', 'missing-2', 'missing-3', 'missing-4',
];

function memoryStore(data = {}) {
  const m = new Map(Object.entries(data));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

// Slice 5N: Memory's three levels. Count left the shelf for the school's Numbers page (Dec 28).
// Three more ways to sort and two more odd-one-outs (Dec 28).
const SORT_IDS = ['sort-three', 'sort-again', 'sort-rule'];
const TURN_IDS = ['missing-5', 'missing-6']; // Missing piece's pieces to turn
const ODD_IDS = ['odd-count', 'odd-small'];
const NEW_IDS = ['memory-1', 'memory-2', 'memory-3', 'memory-4', 'memory-5'];
const PATH_IDS = ['road-food', 'road-hops', 'road-loops', 'river-numbers', 'river-letters', 'river-colors']; // the path page's one road and river games
const PATTERN_IDS = ['pattern-1', 'pattern-2', 'pattern-3', 'pattern-4']; // Finish the pattern
const QUEST_IDS = ['quest-duck', 'quest-fish', 'quest-elephant', 'quest-chick']; // the maze adventures
const GONE_IDS = ['gone']; // What's missing?
const ISPY_IDS = ['ispy-kitchen', 'ispy-living', 'ispy-bedroom', 'ispy-study', 'ispy-garden', 'ispy-zoo', 'ispy-sea']; // PR E (E5)

test('ten kinds (PR E: I spy; Finish the pattern; the jungle adventure; What\'s missing?), in order, and every game id kept in its kind', () => {
  assert.deepEqual(GAME_KINDS, ['match', 'path', 'sort', 'odd', 'missing', 'memory', 'ispy', 'pattern', 'quest', 'gone']);
  assert.deepEqual(GAMES, [...OLD_IDS.slice(0, 7), ...PATH_IDS, ...OLD_IDS.slice(7, 9), ...SORT_IDS, ...OLD_IDS.slice(9, 11), ...ODD_IDS, ...OLD_IDS.slice(11), ...TURN_IDS, ...NEW_IDS, ...ISPY_IDS, ...PATTERN_IDS, ...QUEST_IDS, ...GONE_IDS]);
  assert.deepEqual(Object.keys(NAV_KINDS), GAME_KINDS, 'src/session.js agrees with src/games.js');
  for (const kind of GAME_KINDS) assert.deepEqual(NAV_KINDS[kind], gamesOf(kind), kind);
  for (const id of OLD_IDS) assert.ok(gamesOf(kindOf(id)).includes(id), id);
  assert.deepEqual(gamesOf('chess'), []);
});

test('every kind has its cubby on the games shelf (Slice H2), and every set its own picture', () => {
  assert.deepEqual(CUBBIES.map((c) => c.kind).sort(), [...GAME_KINDS].sort());
  // PR E (E2): every set's tile shows its clay picture (CLAY_MENU); the flat MENU stays for the older sets.
  for (const id of GAMES) assert.match(CLAY_MENU[id], /^<svg /, id);
  for (const id of GAMES.filter((g) => ![...ISPY_IDS, ...PATTERN_IDS, ...PATH_IDS, ...QUEST_IDS, ...SORT_IDS, ...ODD_IDS, ...TURN_IDS, ...GONE_IDS].includes(g))) assert.match(MENU[id], /^<svg /, id);
});

test('step 1 -> a kind -> a set -> back to the kind -> back to step 1 -> back to the Play room', () => {
  const step1 = openFromHome('games');
  assert.deepEqual(step1, STEP1);
  for (const kind of GAME_KINDS) {
    const step2 = navigate(step1, { type: 'openKind', kind });
    if (gamesOf(kind).length === 1) { // one set: the shelf opens it at once, and it ends back there
      const play = { screen: 'play', game: gamesOf(kind)[0] };
      assert.deepEqual(step2, play);
      for (const type of ['back', 'gameDone']) assert.deepEqual(navigate(play, { type }), step1, `${kind} ${type}`);
      continue;
    }
    assert.deepEqual(step2, { screen: 'games', kind });
    for (const game of gamesOf(kind)) {
      const play = navigate(step2, { type: 'openGame', game });
      assert.deepEqual(play, { screen: 'play', game });
      assert.deepEqual(navigate(play, { type: 'back' }), step2, `back from ${game}`);
      assert.deepEqual(navigate(play, { type: 'gameDone' }), step2, `${game} done`);
    }
    assert.deepEqual(navigate(step2, { type: 'back' }), STEP1);
    assert.deepEqual(navigate(step2, { type: 'home' }), SHELF);
  }
  assert.deepEqual(navigate(step1, { type: 'back' }), { screen: 'room', room: 'play' });
  assert.deepEqual(navigate(step1, { type: 'home' }), SHELF);
});

test('a tile only opens what its step holds', () => {
  // Step 1 holds kinds, not games; a kind's step holds only its own sets.
  assert.equal(navigate(STEP1, { type: 'openGame', game: 'numbers' }), STEP1);
  assert.equal(navigate(STEP1, { type: 'openKind', kind: 'chess' }), STEP1);
  assert.equal(navigate(STEP1, { type: 'openKind', kind: 'constructor' }), STEP1);
  const match = { screen: 'games', kind: 'match' };
  assert.equal(navigate(match, { type: 'openGame', game: 'path' }), match);
  assert.equal(navigate(match, { type: 'openKind', kind: 'path' }), match);
  assert.equal(navigate(SHELF, { type: 'openKind', kind: 'match' }), SHELF);
});

test('every set tile is at least 140 px, and each kind\'s row fits across', () => {
  for (const [w, h] of [[1280, 626], [1280, 800]]) {
    for (const k of GAME_KINDS) {
      // PR E (E5): more than five sets take two rows (menuRows); each row fits across.
      const { rows, perRow, size: t } = menuRows(w, h, gamesOf(k).length);
      const n = perRow;
      assert.ok(t >= MENU_TILE.min && t >= 140, `${k}: ${n} tiles at ${w}x${h}: ${t}`);
      const row = n * t + (n - 1) * MENU_TILE.gap;
      assert.ok(row <= w - MENU_TILE.left - MENU_TILE.right + 0.001, `${k} fits across at ${w}x${h}`);
      assert.ok(rows * t + (rows - 1) * MENU_TILE.gap <= h - 100, `${k} fits down at ${w}x${h}`);
    }
  }
  assert.equal(menuTileSize(1280, 626, 5), 200);
});

test('stars saved by the old menu still show: on their set, and counted on their kind', () => {
  const saved = ['numbers', 'shapes', 'path-rooms', 'sort-kinds', 'odd-colors', 'missing-1'];
  const store = memoryStore({ [GAME_STARS_KEY]: JSON.stringify(saved) });
  const stars = readGameStars(store);
  assert.deepEqual(stars, saved);
  for (const id of GAMES) assert.equal(gameTile(id, stars, {}).star, saved.includes(id), id);
  assert.deepEqual(GAME_KINDS.map((k) => kindStars(k, stars)), [2, 1, 1, 1, 1, 0, 0, 0, 0, 0]);
  assert.equal(GAME_KINDS.reduce((n, k) => n + kindStars(k, stars), 0), saved.length);
  // Every old star at once: each kind counts all its sets.
  const all = memoryStore({ [GAME_STARS_KEY]: JSON.stringify(OLD_IDS) });
  assert.deepEqual(GAME_KINDS.map((k) => kindStars(k, readGameStars(all))), [5, 2, 2, 2, 4, 0, 0, 0, 0, 0]);
  // A new star still lands in the same place.
  saveGameStar('letters', store);
  assert.equal(kindStars('match', readGameStars(store)), 3);
  assert.deepEqual(GAME_KINDS.map((k) => kindStars(k, [])), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
});

test('Missing piece levels 2 to 6 stay locked until earned; every other set but Memory\'s and Finish the pattern\'s is open', () => {
  const lockedWith = (rounds) => gamesOf('missing').filter((id) => gameTile(id, [], rounds).locked);
  assert.deepEqual(lockedWith({}), ['missing-2', 'missing-3', 'missing-4', ...TURN_IDS]);
  const n = MISSING.unlockAfter;
  assert.deepEqual(lockedWith({ 1: n - 1 }), ['missing-2', 'missing-3', 'missing-4', ...TURN_IDS]);
  assert.deepEqual(lockedWith({ 1: n }), ['missing-3', 'missing-4', ...TURN_IDS]);
  assert.deepEqual(lockedWith({ 1: n, 2: n }), ['missing-4', ...TURN_IDS]);
  assert.deepEqual(lockedWith({ 1: n, 2: n, 3: n }), TURN_IDS);
  assert.deepEqual(lockedWith({ 1: n, 2: n, 3: n, 4: n, 5: n }), []);
  assert.deepEqual(lockedWith({ 2: n, 3: n }), ['missing-2', 'missing-3', 'missing-4', ...TURN_IDS], 'in order');
  for (const id of GAMES.filter((g) => !['missing', 'memory', 'pattern'].includes(kindOf(g)))) assert.equal(gameTile(id, [], {}).locked, false, id);
});

test('the tile rule in index.html matches menuTileSize', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('--t: min(200px, calc((100vw - 160px - (var(--n) - 1) * 28px) / var(--n)), calc((100dvh - 120px - (var(--rows, 1) - 1) * 28px) / var(--rows, 1)));'));
  assert.equal(MENU_TILE.left + MENU_TILE.right, 160);
  assert.match(html, /\.view-games, \.view-play \{ touch-action: none; \}/);
  assert.match(html, /\.gm-tile \{[^}]*touch-action: none;/);
});

// ---- PR E (E5): I spy ----
test('I spy: one set per find place, in the gallery\'s order, each opening that place', async () => {
  const { ispyPlace, ISPY_GAMES } = await import('../src/games.js');
  const { GALLERY_PLACES } = await import('../src/rooms.js');
  assert.deepEqual(ISPY_GAMES.map(ispyPlace), GALLERY_PLACES);
  assert.equal(ispyPlace('memory-1'), null);
  for (const id of ISPY_GAMES) assert.match(CLAY_MENU[id], new RegExp(`scenes/scene-${ispyPlace(id)}\\.webp`), id);
});

test('more than five sets take two rows of big tiles; five or fewer stay one row', () => {
  assert.deepEqual(menuRows(1280, 800, 5), { rows: 1, perRow: 5, size: menuTileSize(1280, 800, 5) });
  const seven = menuRows(1280, 800, 7);
  assert.equal(seven.rows, 2);
  assert.equal(seven.perRow, 4);
  assert.equal(seven.size, 200);
  assert.ok(menuRows(1280, 626, 7).size >= 140);
});
