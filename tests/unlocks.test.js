// Run: node --test tests/unlocks.test.js
// Slice 5R: unlocks and progress. Memory's new counts, the progress pips on every locked
// level tile in every leveled game, the tap that glows the open level before,
// her progress from before the update counting, and the parent's per-child
// "Unlock all levels" switch. Made-up names only.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { levelLock, pipStates, glowLevel } from '../src/unlocks.js';
import {
  MEMORY, MISSING, MEMORY_GAMES, gamesOf,
} from '../src/games.js';
import { gameTile, gameGlow } from '../src/game-menu.js';
import { DETECTIVE, detectiveLock, detectiveGlow } from '../src/detective.js';
import { UNLOCK_AFTER, levelLockOf, levelGlow } from '../src/drawing.js';
import {
  useStore, useChild, childStore, readUnlockAll, saveUnlockAll,
  readChildUnlockAll, saveChildUnlockAll, readMemoryBoards, readMissingRounds, readDetectivePlays, readDrawStars,
  UNLOCK_ALL_KEY,
} from '../src/storage.js';
import { pipsArt } from '../src/art.js';
import { SHARED_KEYS, isShared } from '../src/children.js';

function memoryStore(init = {}) {
  const data = new Map(Object.entries(init));
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
    key: (i) => [...data.keys()][i] ?? null,
    get length() { return data.size; },
  };
}
const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const filled = (lock) => pipStates(lock).filter(Boolean).length;

beforeEach(() => {
  useStore(null);
  useChild(null);
});

// ---- the pips ----

test('a lock: null when open or unlocked for all; else one pip per board needed, filled for each done', () => {
  assert.equal(levelLock({ open: true, have: 0, need: 2 }), null);
  assert.equal(levelLock({ open: false, have: 0, need: 2, all: true }), null);
  assert.deepEqual(levelLock({ open: false, have: 0, need: 2 }), { need: 2, have: 0 });
  assert.deepEqual(levelLock({ open: false, have: undefined, need: 3 }), { need: 3, have: 0 });
  assert.deepEqual(levelLock({ open: false, have: 9, need: 3 }), { need: 3, have: 3 }, 'never more filled than pips');
  assert.deepEqual(pipStates({ need: 3, have: 1 }), [true, false, false]);
  assert.deepEqual(pipStates(null), []);
});

test('the pips picture: one pip each, gold ones filled, no text', () => {
  const html = pipsArt({ need: 3, have: 2 });
  assert.equal((html.match(/class="pip( on)?"/g) ?? []).length, 3);
  assert.equal((html.match(/class="pip on"/g) ?? []).length, 2);
  assert.equal(html.replace(/<[^>]*>/g, '').trim(), '', 'no text for her');
  assert.match(html, /aria-hidden="true"/);
});

// ---- 1. Memory's unlock counts ----

test('Memory: level 2 after 2 finished boards, level 3 after 2 more (of level 2)', () => {
  assert.equal(MEMORY.unlockAfter, 2);
  const open = (boards) => MEMORY_GAMES.filter((id) => !gameTile(id, [], {}, boards).locked);
  assert.deepEqual(open({}), ['memory-1']);
  assert.deepEqual(open({ 1: 1 }), ['memory-1']);
  assert.deepEqual(open({ 1: 2 }), ['memory-1', 'memory-2']);
  assert.deepEqual(open({ 1: 2, 2: 1 }), ['memory-1', 'memory-2']);
  assert.deepEqual(open({ 1: 2, 2: 2 }), ['memory-1', 'memory-2', 'memory-3']);
  assert.deepEqual(open({ 1: 4 }), ['memory-1', 'memory-2'], 'level 3 counts level 2 boards only');
});

// ---- 2. Pips filling, in every leveled game ----

test('Memory tiles: pips at 0, 1 and 2 finished boards', () => {
  const at = (boards) => MEMORY_GAMES.slice(0, 3).map((id) => gameTile(id, [], {}, boards).pips);
  assert.deepEqual(at({}), [null, { need: 2, have: 0 }, { need: 2, have: 0 }]);
  assert.deepEqual(at({ 1: 1 }), [null, { need: 2, have: 1 }, { need: 2, have: 0 }]);
  assert.deepEqual(at({ 1: 2 }), [null, null, { need: 2, have: 0 }], '2 boards: level 2 opens, its pips go');
  assert.deepEqual(at({ 1: 2, 2: 1 }), [null, null, { need: 2, have: 1 }]);
});


// ---- 3. Tapping a locked tile glows the open level before it ----

test('a locked tap glows the nearest open level before it, in every game', () => {
  assert.equal(glowLevel([1, 2, 3], (l) => l === 1, 3), 1);
  assert.equal(glowLevel([1, 2, 3], (l) => l <= 2, 3), 2);
  assert.equal(gameGlow('memory-2', {}, {}), 'memory-1');
  assert.equal(gameGlow('memory-3', {}, {}), 'memory-1', 'level 2 is locked too: glow level 1');
  assert.equal(gameGlow('memory-3', {}, { 1: 2 }), 'memory-2');
  assert.equal(gameGlow('missing-4', { 1: 3 }, {}), 'missing-2');
  assert.equal(gameGlow('numbers', {}, {}), null, 'a set without levels');
  assert.equal(detectiveGlow(3, { 1: 3 }), 2);
  assert.equal(detectiveGlow(3, {}), 1);
  assert.equal(levelGlow(3, ['L1:house', 'L1:sun', 'L1:cat']), 2);
  assert.equal(levelGlow(2, []), 1);
});

test('the screens: every leveled menu draws pips and answers a locked tap; never a dead tap', () => {
  // PR I: the Drawing book's menu is in src/drawing-menu.js (drawn by src/drawing-screens.js), the games menu in src/games-view.js, Dot Detective's in src/detective-menu.js; the counts are over all five files.
  const src = read('src/screens.js') + read('src/drawing-screens.js') + read('src/drawing-menu.js') + read('src/games-view.js') + read('src/detective-menu.js');
  assert.match(src, /function lockedTap\(el, glowEls\)/);
  assert.equal((src.match(/pipsArt\(/g) ?? []).length, 3, 'the games menu, Dot Detective and the Drawing book');
  assert.equal((src.match(/(?:lockedTap|onLocked)\(el,/g) ?? []).length, 7, 'the helper, its four callers and the two menus that ask for it');
  assert.equal((src.match(/readUnlockAll\(\)/g) ?? []).length, 3, 'each menu reads the switch');
  assert.match(read('src/drawing-menu.js'), /if \(!open\) return busy\(\) \|\| lockedTap\(el,/, 'the Drawing book answers a locked tap');
  assert.doesNotMatch(src, /if \(locked\) return busy \|\| wiggle|if \(!open\) return wiggle/, 'no locked tile only wiggles any more');
  const css = read('index.html');
  assert.match(css, /\.pips\.hop \.pip \{ animation: pip-hop/);
  assert.match(css, /\.hint-glow \{ animation: hint-glow/);
  assert.doesNotMatch(css.match(/@keyframes hint-glow[^\n]*/)[0], /#f00|red|rgba\(2[0-9]{2}, [0-9]{1,2}, [0-9]{1,2}/i, 'never red');
});

// ---- 4. Progress from before the update counts ----

test('saved data from before the update: every game\'s pips start where her real progress is', () => {
  // A child's storage as Slice 5P left it: Memory counted toward 3.
  const real = memoryStore({
    'td.child.c1.memory': JSON.stringify({ 1: 1 }),
    'td.child.c1.missing': JSON.stringify({ 1: 2 }),
    'td.child.c1.detective': JSON.stringify({ 1: 1 }),
    'td.child.c1.drawings': JSON.stringify(['L1:house', 'L1:sun']),
  });
  const c1 = childStore(real, 'c1');
  assert.deepEqual(gameTile('memory-2', [], {}, readMemoryBoards(c1)).pips, { need: 2, have: 1 });
  assert.deepEqual(gameTile('missing-2', [], readMissingRounds(c1)).pips, { need: 3, have: 2 });
  assert.deepEqual(detectiveLock(2, readDetectivePlays(c1)), { need: 3, have: 1 });
  assert.deepEqual(levelLockOf(2, readDrawStars(c1)), { need: 3, have: 2 });
  // Memory's new count opens level 2 for a child who had already finished 2 boards.
  const two = childStore(memoryStore({ 'td.child.c1.memory': JSON.stringify({ 1: 2 }) }), 'c1');
  assert.equal(gameTile('memory-2', [], {}, readMemoryBoards(two)).locked, false);
});

// ---- 5. The parent's per-child "Unlock all levels" switch ----

test('the switch is off by default and saved in that child\'s own storage', () => {
  assert.equal(isShared(UNLOCK_ALL_KEY), false);
  assert.equal(SHARED_KEYS.includes(UNLOCK_ALL_KEY), false);
  const real = memoryStore();
  assert.equal(readChildUnlockAll('c1', real), false);
  assert.equal(saveChildUnlockAll('c2', true, real), true);
  assert.equal(real.getItem('td.child.c2.unlockAll'), 'on');
  assert.equal(real.getItem(UNLOCK_ALL_KEY), null, 'never a device-wide key');
  assert.equal(readChildUnlockAll('c2', real), true);
  assert.equal(readChildUnlockAll('c1', real), false);
  saveChildUnlockAll('c2', false, real);
  assert.equal(readChildUnlockAll('c2', real), false);
});

test('the switch opens every level in every game for the chosen child only', () => {
  const real = memoryStore();
  useStore(real);
  saveChildUnlockAll('c2', true);
  const levelsFor = (id) => {
    useChild(id);
    const all = readUnlockAll();
    const games = ['memory', 'missing'].flatMap(gamesOf);
    return {
      lockedGames: games.filter((g) => gameTile(g, [], {}, {}, { all }).locked),
      pips: games.some((g) => gameTile(g, [], {}, {}, { all }).pips),
      detective: [1, 2, 3].filter((l) => detectiveLock(l, {}, all)),
      drawing: [1, 2, 3].filter((l) => levelLockOf(l, [], all)),
    };
  };
  assert.deepEqual(levelsFor('c2'), { lockedGames: [], pips: false, detective: [], drawing: [] });
  assert.deepEqual(levelsFor('c1'), {
    lockedGames: [
      'memory-2', 'memory-3', 'memory-4', 'memory-5',
      // Missing piece
      'missing-2', 'missing-3', 'missing-4', 'missing-5', 'missing-6',
    ],
    pips: true,
    detective: [2, 3],
    drawing: [2, 3],
  });
});

test('her progress keeps counting under the switch: turned off, she is back where her own play put her', () => {
  const real = memoryStore({ 'td.child.c1.memory': JSON.stringify({ 1: 1 }) });
  const c1 = childStore(real, 'c1');
  saveUnlockAll(true, c1);
  assert.equal(gameTile('memory-3', [], {}, readMemoryBoards(c1), { all: readUnlockAll(c1) }).locked, false);
  saveUnlockAll(false, c1);
  assert.deepEqual(gameTile('memory-2', [], {}, readMemoryBoards(c1), { all: readUnlockAll(c1) }).pips, { need: 2, have: 1 });
});

test('the children page: a switch per child, saved per child, with a short parent-facing label', () => {
  const src = read('src/child-settings.js');
  assert.match(src, /role="switch" id="unlock-\$\{c\.id\}" aria-checked="\$\{readChildUnlockAll\(c\.id\)\}"/);
  assert.match(src, /saveChildUnlockAll\(c\.id, flip\(unlockAll\)\)/);
  assert.match(src, /Unlock all levels/);
});
