// Run: node --test tests/maze.test.js
// The adventure's mazes: thousands per level, each with a way through and paths a finger fits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAZE_LEVELS, MIN_CELL, MAZE, makeMaze, distances, wayTo, exits, beside, isOpen, searchMaze, homeMaze, walk, withOpen,
  follow, hops, shining, targetOf, mazeLayout, cellAt, centerOf, wallLines,
} from '../src/maze.js';
import { boardFit } from '../src/games.js';
import { phoneArea } from '../src/phone-layout.js';

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// The screens of the device check (tools/device-checks.cjs): the board's room in each.
const SCREENS = {
  tablet: [1280, 800], 'tablet in a tab': [1280, 626], 'small tablet': [1024, 600], 'small tablet in a tab': [1024, 530],
  'iPad mini': [1133, 744], iPad: [1180, 820], 'iPad Pro': [1366, 1024],
  'big phone': [915, 412], 'big phone in a tab': [826, 324], iPhone: [844, 390], 'iPhone in a tab': [750, 342], 'small iPhone': [667, 375], 'small phone in a tab': [592, 280],
};
function room([w, h]) {
  const p = phoneArea(w, h);
  return p ? { ...p.inner, s: 1 } : { w: 1280, h: 640, s: boardFit(w, h).s, corner: null };
}
const PER_LEVEL = 2000;

test('thousands of mazes per level: every square can be reached, and there is always a way to the duck and home', () => {
  for (const [i, size] of MAZE_LEVELS.entries()) {
    const rand = seeded(100 + i);
    for (let n = 0; n < PER_LEVEL; n++) {
      const m = makeMaze(size.cols, size.rows, rand);
      assert.ok(distances(m, 0).every(Number.isFinite), `level ${i + 1}, maze ${n}: a square cannot be reached`);
      assert.equal(m.open.size, size.cols * size.rows - 1, 'one way between any two squares');
    }
  }
});

test('on every screen and level: no path is too narrow for a finger, and the maze stays on its board', () => {
  for (const [name, wh] of Object.entries(SCREENS)) for (const level of [1, 2, 3]) {
    const r = room(wh);
    const L = mazeLayout(r, level);
    assert.ok(L.cell * r.s >= MIN_CELL - 0.01, `${name}, level ${level}: ${(L.cell * r.s).toFixed(1)} px`);
    assert.ok(L.x >= 0 && L.y >= 0 && L.x + L.cols * L.cell <= L.strip.x + 0.01 && L.y + L.rows * L.cell <= r.h + 0.01, `${name}, level ${level}: off the board`);
    assert.ok(L.strip.x + L.strip.w <= r.w + 0.01 && L.strip.h * r.s >= 150, `${name}: the friend's strip`);
  }
  for (const wh of [SCREENS.tablet, SCREENS['tablet in a tab'], SCREENS.iPad]) {
    for (const [i, size] of MAZE_LEVELS.entries()) {
      const L = mazeLayout(room(wh), i + 1);
      assert.deepEqual([L.cols, L.rows], [size.cols, size.rows], 'the tablets get the whole maze');
    }
    assert.ok(mazeLayout(room(wh), 1).cell * room(wh).s >= 88, 'level 1: the youngest gets full-size paths');
  }
});

test('the search and the way home, on every screen: solvable, well apart, the gate a real shortcut', () => {
  const rand = seeded(7);
  for (const wh of Object.values(SCREENS)) for (const level of [1, 2, 3]) {
    const size = mazeLayout(room(wh), level);
    for (let n = 0; n < 25; n++) {
      const s = searchMaze(size, rand);
      const way = wayTo(s.maze, s.start, s.goal);
      assert.ok(way && way.length - 1 >= size.cols - 1, 'a search worth the name');
      assert.ok(way.includes(s.tortoise) && s.tortoise !== s.start && s.tortoise !== s.goal, 'she meets the tortoise on the way');
      for (const helped of [false, true]) {
        const h = homeMaze(size, 'DUCK', { helped, off: level === 1 ? 0 : 2, rand });
        assert.deepEqual(h.letters.map((l) => l.ch), ['D', 'U', 'C', 'K']);
        assert.equal(new Set([h.start, h.goal, ...h.letters.map((l) => l.cell)]).size, 6, 'each in a square of its own');
        const stops = [h.start, ...h.letters.map((l) => l.cell), h.goal];
        assert.ok(Number.isFinite(walk(h.maze, stops)), 'D, U, C, K and home can all be reached in order');
        assert.ok(h.gate.saved >= 2, 'the gate saves steps');
        assert.equal(isOpen(h.maze, h.gate.a, h.gate.b), helped);
        if (!helped) assert.equal(walk(withOpen(h.maze, h.gate.a, h.gate.b), stops), walk(h.maze, stops) - h.gate.saved);
      }
    }
  }
});

test('mazes are new every time', () => {
  const rand = seeded(3);
  const seen = new Set(Array.from({ length: 500 }, () => [...makeMaze(7, 4, rand).open].sort().join()));
  assert.ok(seen.size > 495, `${seen.size} different of 500`);
});

test('the hero follows a finger round a corner or down a straight path, and never through a wall', () => {
  const rand = seeded(11);
  for (let n = 0; n < 60; n++) {
    const m = makeMaze(7, 4, rand);
    for (let at = 0; at < 28; at++) for (let to = 0; to < 28; to++) {
      const steps = follow(m, at, to);
      if (!steps) continue;
      let c = at;
      for (const s of steps) { assert.ok(isOpen(m, c, s)); c = s; }
      assert.equal(c, to);
    }
    for (const h of hops(m, 9)) assert.ok(beside(m, 9).includes(h) && !isOpen(m, 9, h));
    assert.equal(hops(m, 9).length + exits(m, 9).length, 4);
  }
  assert.equal(follow(makeMaze(7, 4, rand), 5, 5), null);
});

test('what shines in the dark, what she looks for, and the square under her finger', () => {
  const h = homeMaze({ cols: 10, rows: 5 }, 'DUCK', { rand: seeded(5) });
  assert.equal(shining(h, 1, 0).length, 5);
  assert.deepEqual(shining(h, 2, 1), [h.letters[1].cell, h.goal]);
  assert.equal(targetOf(h, 0), h.letters[0].cell);
  assert.equal(targetOf(h, 4), h.goal);
  const s = searchMaze({ cols: 14, rows: 7 }, seeded(5));
  assert.deepEqual(shining(s, 3, 0), [], 'level 3: the duck is hidden until she is near');
  assert.deepEqual(shining(s, 1, 0), [s.goal]);
  assert.ok(MAZE.dragonLight > MAZE.light);
  const L = mazeLayout({ w: 1280, h: 640, s: 0.9 }, 2);
  for (let c = 0; c < L.cols * L.rows; c++) assert.equal(cellAt(L, centerOf(L, c)), c);
  assert.equal(cellAt(L, [-200, 10]), null);
  const walls = wallLines(s.maze, { ...L, cols: 14, rows: 7 });
  assert.equal(walls.length, 14 * 6 + 13 * 7 - s.maze.open.size + 4, 'every closed wall once, and the outside');
});
