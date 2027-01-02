// The level a child's games start at, by age (src/ages.js). Made-up names only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AGES, AGE_KEY, AGE_GAMES, AGE_NAMES, cleanAge, startLevel, openTo } from '../src/ages.js';
import { isShared } from '../src/children.js';
import { GAME_LEVELS, LEVEL_KINDS } from '../src/game-levels.js';
import { NUMBERS, NUMBER_GAMES } from '../src/numbers.js';
import { GONE } from '../src/gone.js';
import { DAY } from '../src/skies.js';
import { YEAR } from '../src/seasons.js';
import { SKY } from '../src/weather.js';
import { TELLING } from '../src/telling.js';
import { WEEK } from '../src/days.js';
import { ISPY } from '../src/ispy-levels.js';
import { QUEST_LEVELS } from '../src/quest.js';
import { MEMORY, MEMORY_GAMES, MISSING, MISSING_GAMES } from '../src/games.js';
import { MATCH } from '../src/match-levels.js';
import { PATTERN, PATTERN_GAMES } from '../src/pattern.js';
import { DETECTIVE, detectiveLock } from '../src/detective.js';
import { LEVELS, levelLockOf, levelGlow } from '../src/drawing.js';
import { gameTile, gameGlow } from '../src/game-menu.js';
import {
  childStore, readAge, readChildAge, saveChildAge, readNumberLevel, saveNumberLevel, readCases, saveCases, readTelling, saveTelling,
  readDaysLevel, saveDaysLevel, readQuest, saveQuest, readChildQuestStart, saveChildQuestStart, readFlip, readBackupData, clearChildProgress,
} from '../src/storage.js';

function memoryStore(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
    all: () => Object.fromEntries(m),
  };
}
const openTiles = (games, rounds, boards, opts) => games.filter((g) => !gameTile(g, [], rounds, boards, opts).locked).length;

test('no age, a broken one, and 3 or 4: every game starts at level 1', () => {
  for (const age of [null, undefined, '', 'x', 12, 4]) for (const g of AGE_GAMES) assert.equal(startLevel(g, age), 1);
  assert.equal(startLevel('chess', 7), 1);
  assert.equal(cleanAge('5'), 5);
  assert.deepEqual(AGES.map((a) => typeof AGE_NAMES[a]), AGES.map(() => 'string'));
});

test('an older child never starts lower, and every start is a level the game has', () => {
  const top = {
    ...Object.fromEntries(LEVEL_KINDS.map((kind) => [kind, GAME_LEVELS])),
    ...Object.fromEntries(NUMBER_GAMES.map((g) => [g, NUMBERS.levels])), cases: 3, telling: TELLING.levels, days: WEEK.levels, ispy: ISPY.levels,
    seasons: YEAR.levels, weather: SKY.levels,
    quest: QUEST_LEVELS.length, match: MATCH.levels, memory: MEMORY.levels.length, missing: MISSING.levels.length,
    pattern: PATTERN_GAMES.length, detective: DETECTIVE.levels, drawing: LEVELS.length,
  };
  top.skies = DAY.levels;
  top.gone = GONE.levels;
  assert.deepEqual([...AGE_GAMES].sort(), Object.keys(top).sort());
  for (const g of AGE_GAMES) {
    const levels = AGES.map((a) => startLevel(g, a));
    assert.deepEqual(levels, [...levels].sort(), g);
    assert.ok(levels.at(-1) > 1 && levels.at(-1) <= top[g], g);
  }
});

test('the age is saved in the child\'s own storage, can be taken back, and is in the backup', () => {
  const real = memoryStore({ 'td.children': JSON.stringify({ next: 3, list: [{ id: 'c1', name: 'Sara' }, { id: 'c2', name: 'Omar' }] }) });
  assert.equal(isShared(AGE_KEY), false);
  assert.equal(readChildAge('c2', real), null);
  assert.equal(saveChildAge('c2', 6, real), true);
  assert.equal(real.getItem('td.child.c2.age'), '6');
  assert.equal(readChildAge('c2', real), 6);
  assert.equal(readChildAge('c1', real), null, 'nobody else\'s');
  assert.equal(readBackupData(real).find((k) => k.child.id === 'c2').data.age, '6');
  saveChildAge('c2', null, real);
  assert.equal(readAge(childStore(real, 'c2')), null);
});

test('a game that moves its own level starts at her age while nothing is saved for it', () => {
  const real = memoryStore();
  saveChildAge('c1', 7, real);
  const c1 = childStore(real, 'c1');
  for (const g of NUMBER_GAMES) assert.equal(readNumberLevel(g, c1), 3, g);
  assert.equal(readCases(c1).level, 3);
  assert.equal(readTelling(c1).level, 3);
  assert.equal(readDaysLevel(c1), 3);
  assert.equal(readQuest(c1).level, 3);
  assert.equal(readFlip(c1).step, 1, 'the flip books follow how she reads, not her age');
  const c2 = childStore(real, 'c2');
  assert.deepEqual([readNumberLevel('num-feed', c2), readCases(c2).level, readTelling(c2).level, readDaysLevel(c2), readQuest(c2).level], [1, 1, 1, 1, 1]);
});

test('a child with progress keeps it: picking an age changes no saved level, star or play', () => {
  const real = memoryStore();
  const c1 = childStore(real, 'c1');
  saveNumberLevel('num-feed', 1, c1);
  saveCases({ level: 2, known: {}, missed: [] }, c1);
  saveTelling({ level: 1, missed: [3] }, c1);
  saveDaysLevel(4, c1);
  saveQuest({ ...readQuest(c1), level: 2 }, c1);
  c1.setItem('td.stars', '["A"]');
  c1.setItem('td.memory', '{"1":1}');
  const before = real.all();
  for (const age of [7, 4]) {
    saveChildAge('c1', age, real);
    assert.deepEqual([readNumberLevel('num-feed', c1), readCases(c1).level, readTelling(c1).level, readDaysLevel(c1), readQuest(c1).level], [1, 2, 1, 4, 2]);
  }
  const after = real.all();
  for (const [k, v] of Object.entries(before)) assert.equal(after[k], v, k);
});

test('a game she starts at her age then moves by her own play', () => {
  const real = memoryStore();
  saveChildAge('c1', 6, real);
  const c1 = childStore(real, 'c1');
  saveNumberLevel('num-more', 2, c1); // too hard: down one
  assert.equal(readNumberLevel('num-more', c1), 2);
  assert.equal(readNumberLevel('num-feed', c1), 3, 'the others still wait at her age');
});

test('the maze start on the children page: her age until a grown-up picks one, and the truth for a maze already begun', () => {
  const real = memoryStore();
  saveChildAge('c1', 7, real);
  assert.equal(readChildQuestStart('c1', real), 3);
  saveChildQuestStart('c1', 1, real);
  assert.equal(readChildQuestStart('c1', real), 1);
  assert.equal(readQuest(childStore(real, 'c1')).level, 1);
  // c2 began at level 1 with no age: the page goes on saying so.
  const c2 = childStore(real, 'c2');
  saveQuest(readQuest(c2), c2);
  saveChildAge('c2', 7, real);
  assert.equal(readChildQuestStart('c2', real), 1);
  assert.equal(readQuest(c2).level, 1);
});

test('clearing the progress keeps the age, and every game starts at its level again', () => {
  const real = memoryStore({ 'td.children': JSON.stringify({ next: 2, list: [{ id: 'c1', name: 'Sara' }] }) });
  const c1 = childStore(real, 'c1');
  saveQuest(readQuest(c1), c1); // a maze begun at Easy, before the age
  saveNumberLevel('num-feed', 1, c1);
  saveChildAge('c1', 7, real);
  assert.equal(clearChildProgress('c1', { store: real }), true);
  assert.equal(readChildAge('c1', real), 7);
  assert.deepEqual([readNumberLevel('num-feed', c1), readQuest(c1).level, readChildQuestStart('c1', real)], [3, 3, 3]);
});

test('the level tiles: the levels up to her age are open, the next one shows its pips, nothing easier closes', () => {
  const at = (age, plays = {}) => {
    const missing = openTo(plays, startLevel('missing', age), MISSING.unlockAfter);
    const memory = openTo(plays, startLevel('memory', age), MEMORY.unlockAfter);
    const patterns = openTo(plays, startLevel('pattern', age), PATTERN.unlockAfter);
    const detective = openTo(plays, startLevel('detective', age), DETECTIVE.opensAfter);
    return {
      missing: openTiles(MISSING_GAMES, missing, memory),
      memory: openTiles(MEMORY_GAMES, missing, memory),
      pattern: openTiles(PATTERN_GAMES, missing, memory, { patterns }),
      detective: [1, 2, 3].filter((l) => !detectiveLock(l, detective)).length,
      drawing: LEVELS.filter((l) => !levelLockOf(l, [], false, startLevel('drawing', age))).length,
    };
  };
  // How many tiles are open with no age, at 3 or 4, 5, 6, and 7 or older. One game a line, with a
  // line between, so two games can change side by side.
  const open = {
    missing: [1, 1, 2, 3, 5],
    //
    memory: [1, 1, 2, 3, 4],
    //
    pattern: [1, 1, 2, 3, 4],
    //
    detective: [1, 1, 1, 2, 3],
    //
    drawing: [1, 1, 2, 3, 3],
  };
  for (const [game, counts] of Object.entries(open)) assert.deepEqual([null, 4, 5, 6, 7].map((age) => at(age)[game]), counts, game);
  // Her own plays still count, and open more than her age does.
  const plays = { 1: 3, 2: 3 };
  assert.deepEqual(at(5, plays), { missing: 3, memory: 3, pattern: 3, detective: 3, drawing: 2 });
  const memory = openTo({ 2: 1 }, 2, MEMORY.unlockAfter);
  assert.deepEqual(gameTile('memory-3', [], {}, memory).pips, { need: 2, have: 1 });
  assert.equal(gameGlow('memory-3', {}, memory), 'memory-2');
  assert.equal(levelGlow(3, [], false, 2), 2);
  assert.deepEqual(plays, { 1: 3, 2: 3 }, 'openTo changes nothing');
});
