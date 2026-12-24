// Run: node --test tests/pattern.test.js
// Finish the pattern: eight kinds of pattern over four levels. Every row is
// fair (one right card, never two), shows its rule before it asks, and is new;
// its pictures exist; it fits every screen; its levels open one after another.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  PATTERN, PATTERN_LEVELS, PATTERN_GAMES, PATTERN_THINGS, PATTERN_PAINTED, PATTERN_COLORS, PATTERN_COUNTED, PATTERN_COUNTS,
  patternLevel, patternLevelOpen, patternRound, patternPlay, patternKey, patternNotes, checkPattern, fitsPattern, turnOf,
  startPattern, tapPattern, patternBoard, patternBoxes, isCounting,
} from '../src/pattern.js';
import { patternArt, groupBoxes, pairBeads, GROUP_LINES } from '../src/pattern-art.js';
import { patternLayout, phoneArea, PIECE_MIN } from '../src/phone-layout.js';
import { gamesOf, BOARD, hitCard } from '../src/games.js';
import { gameTile, gameGlow } from '../src/game-menu.js';
import { itemWord } from '../src/howto.js';
import { patternNote, PATTERN_NOTES } from '../src/notes.js';
import { PATTERN_KEY, readPatternPlays, addPatternPlay, childStore } from '../src/storage.js';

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
const TYPES = PATTERN_LEVELS.flatMap((l) => PATTERN.types[l]);
const each = (fn, n = 400) => {
  for (const type of TYPES) for (const way of PATTERN.ways) for (let seed = 1; seed <= n; seed++) fn(patternRound(type, way, seeded(seed)), `${type} ${way} ${seed}`);
};
function memoryStore(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)) };
}

test('eight kinds of pattern, two to a level, four levels', () => {
  assert.deepEqual(PATTERN_GAMES, gamesOf('pattern'));
  assert.equal(new Set(TYPES).size, 8);
  for (const l of PATTERN_LEVELS) assert.equal(PATTERN.types[l].length, 2);
  assert.deepEqual(PATTERN_GAMES.map(patternLevel), [1, 2, 3, 4]);
});

test('every row is fair: three different cards, exactly one carries the rule on', () => {
  each((r, label) => {
    assert.ok(checkPattern(r), label);
    assert.equal(r.choices[r.right].id, r.row[r.blank].id, label);
  });
});

test('the referee says no to a row with several right cards, and to the wrong right card', () => {
  const t = (id) => ({ id, art: '' });
  // Star, star, moon, ?, star, star: six places are too few: any card makes a row of four that starts again.
  const row = ['star', 'star', 'moon', 'moon', 'star', 'star'].map(t);
  const two = { type: 'gap', unit: 'AABB', row, blank: 3, choices: ['star', 'moon', 'frog'].map(t), right: 1 };
  assert.deepEqual([0, 1, 2].map((i) => fitsPattern(two, i)), [true, true, true]);
  assert.equal(checkPattern(two), false);
  const ok = patternRound('AB', 'object', seeded(1));
  assert.equal(checkPattern({ ...ok, right: (ok.right + 1) % 3 }), false);
  assert.equal(turnOf([...'ABAB']), 2);
  assert.equal(turnOf([...'AABAA']), 3);
  assert.equal(turnOf([...'ABC']), 3);
});

test('the rule is seen before she is asked: one whole turn and a start of the next, or two groups and more', () => {
  each((r, label) => {
    if (isCounting(r.type)) return assert.ok(r.blank >= 3, label);
    assert.ok(r.blank >= r.unit.length, label);
    assert.ok(r.row.length > r.unit.length + 1, label);
    if (r.type === 'gap') assert.ok(r.blank < r.row.length - 1, `${label}: the gap is inside the row`);
    else assert.equal(r.blank, r.row.length - 1, `${label}: the empty spot is the last`);
  });
});

test('things in one round are easy to tell apart: one color each, one thing in several colors, or big and small', () => {
  const colorOf = (id) => Object.keys(PATTERN_THINGS).find((c) => PATTERN_THINGS[c].includes(id));
  each((r, label) => {
    if (r.way === 'object') assert.equal(new Set(r.choices.map((c) => colorOf(c.id))).size, 3, label);
    if (r.way === 'color') assert.equal(new Set(r.choices.map((c) => c.id.split('-')[0])).size, 1, label);
    if (r.way === 'size') assert.equal(new Set(r.row.map((c) => c.id.slice(c.id.indexOf('-') + 1))).size, 1, label);
  }, 100);
});

test('the counting rows: groups grow by one, numbers by two', () => {
  for (const type of ['grow', 'twos']) {
    for (let seed = 1; seed <= 300; seed++) {
      const r = patternRound(type, null, seeded(seed));
      r.row.forEach((t, i) => i && assert.equal(t.n - r.row[i - 1].n, PATTERN_COUNTS[type].step));
      for (const c of r.choices) assert.ok(c.n >= 1 && c.n <= (type === 'grow' ? 10 : 24), `${type} ${c.n}`);
      if (type === 'twos') assert.ok(r.row.every((t) => t.n % 2 === 0));
    }
  }
});

test('a play: five rows, both kinds of its level, the easier first, none from her last play', () => {
  for (const level of PATTERN_LEVELS) {
    let last = [];
    for (let seed = 1; seed <= 300; seed++) {
      const play = patternPlay(level, last, seeded(seed));
      const keys = play.map(patternKey);
      assert.equal(play.length, PATTERN.rounds);
      assert.equal(play[0].type, PATTERN.types[level][0]);
      assert.deepEqual(new Set(play.map((r) => r.type)), new Set(PATTERN.types[level]));
      assert.equal(new Set(keys).size, keys.length);
      assert.ok(keys.every((k) => !last.includes(k)), `level ${level}, play ${seed}`);
      last = keys;
    }
  }
});

test('the right card is in no favorite place', () => {
  for (const type of TYPES) {
    const n = [0, 0, 0];
    for (let seed = 1; seed <= 600; seed++) n[patternRound(type, 'object', seeded(seed)).right]++;
    assert.ok(Math.min(...n) > 130, `${type}: ${n}`);
  }
});

test('every picture is in the app, and every card has its word', () => {
  const arts = [...Object.values(PATTERN_THINGS).flat().map((id) => `objects/${id}`), ...PATTERN_COUNTED.map((id) => `objects/${id}`),
    ...PATTERN_PAINTED.flatMap((t) => PATTERN_COLORS.map((c) => `variants/${t}-${c}`))];
  for (const a of arts) assert.ok(existsSync(new URL(`../assets/art/${a}.webp`, import.meta.url)), a);
  assert.equal(itemWord('ball-red'), 'red ball');
  assert.equal(itemWord('big-apple'), 'big apple');
  assert.equal(itemWord('small-apple'), 'small apple');
});

test('the drawings: a small thing is smaller, a group has its number of things, all inside the box', () => {
  assert.match(patternArt({ id: 'big-apple', art: 'objects/apple' }), /width="96"/);
  assert.match(patternArt({ id: 'small-apple', art: 'objects/apple', small: true }), /width="48"/);
  for (const n of Object.keys(GROUP_LINES).map(Number)) {
    assert.equal(groupBoxes(n).length, n);
    for (const b of groupBoxes(n)) assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.size <= 100 && b.y + b.size <= 68, `${n}`);
    assert.equal((patternArt({ id: String(n), art: 'objects/star', n }).match(/<image/g) ?? []).length, n);
  }
  for (let n = 1; n <= 24; n++) {
    const beads = pairBeads(n);
    assert.equal(beads.length, n);
    for (const b of beads) assert.ok(b.x - b.r >= 0 && b.x + b.r <= 100 && b.y + b.r <= 100, `${n}`);
  }
});

test('tapping: right, wrong, and the right card wiggles after three wrong in a row; never the wrong one', () => {
  const r = patternRound('AB', 'object', seeded(3));
  const wrong = (r.right + 1) % 3;
  let s = startPattern();
  const hints = [];
  for (let k = 0; k < 6; k++) { const t = tapPattern(s, r, wrong); assert.equal(t.ok, false); hints.push(t.hint); s = t.state; }
  assert.deepEqual(hints, [null, null, r.right, null, null, r.right]);
  const done = tapPattern(s, r, r.right);
  assert.equal(done.ok, true);
  assert.equal(tapPattern(done.state, r, r.right).ok, false, 'found once');
});

test('the same thing sounds the same note; a counting row climbs', () => {
  each((r, label) => {
    const notes = patternNotes(r);
    r.row.forEach((a, i) => r.row.forEach((b, k) => assert.equal(notes[i] === notes[k], a.id === b.id, label)));
  }, 20);
  assert.deepEqual(patternNotes(patternRound('twos', null, seeded(1))), [0, 1, 2, 3, 4]);
});

test('the line for a grown-up says where the empty spot is', () => {
  assert.equal(patternNote(patternRound('AB', 'object', seeded(1))), PATTERN_NOTES.next);
  assert.equal(patternNote(patternRound('gap', 'object', seeded(1))), PATTERN_NOTES.gap);
});

test('it fits: on the board and on every phone, nothing overlaps and every card is big enough to tap', () => {
  const hit = (a, b) => a.x0 < b.x1 - 1e-6 && b.x0 < a.x1 - 1e-6 && a.y0 < b.y1 - 1e-6 && b.y0 < a.y1 - 1e-6;
  const check = (label, n, L, w, h, least) => {
    const { row, plank, cards } = patternBoxes(n, L);
    for (const b of [plank, ...cards]) assert.ok(b.x0 >= -1e-6 && b.y0 >= -1e-6 && b.x1 <= w + 1e-6 && b.y1 <= h + 1e-6, `${label}: off the board`);
    for (const b of row) assert.ok(b.x0 >= plank.x0 && b.x1 <= plank.x1 && b.y0 >= plank.y0 && b.y1 <= plank.y1, `${label}: on the plank`);
    cards.forEach((c, i) => {
      assert.ok(c.x1 - c.x0 >= least, `${label}: a card is ${c.x1 - c.x0}`);
      assert.ok(!hit(c, plank), `${label}: a card on the plank`);
      cards.slice(i + 1).forEach((d) => assert.ok(!hit(c, d), `${label}: two cards`));
      const [cx, cy] = [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2];
      assert.equal(hitCard([cx, cy], cards), c);
    });
    assert.ok(L.dots.y + L.dots.r <= plank.y0, `${label}: the dots are above the plank`);
    return row[0].x1 - row[0].x0;
  };
  for (let n = 5; n <= 8; n++) {
    check(`board ${n}`, n, patternBoard(n), BOARD.w, BOARD.h, 88);
    for (const [w, h] of [[932, 430], [852, 278], [915, 412], [826, 324], [667, 375], [667, 330], [640, 360], [592, 280]]) {
      const area = phoneArea(w, h).inner;
      const L = patternLayout(area, n);
      assert.ok(check(`${w}x${h} ${n}`, n, L, area.w, area.h, PIECE_MIN) >= 40, `${w}x${h}: a thing in a row of ${n}`);
      const { plank } = patternBoxes(n, L);
      assert.ok(plank.y0 >= area.corner.y1, 'below the music corner');
    }
  }
});

test('the levels open one after another, after two finished plays, per child; "Unlock all" opens them', () => {
  const tile = (id, patterns, all = false) => gameTile(id, [], {}, {}, { patterns, all });
  assert.deepEqual(PATTERN_GAMES.map((g) => tile(g, {}).locked), [false, true, true, true]);
  assert.deepEqual(tile('pattern-2', { 1: 1 }).pips, { need: 2, have: 1 });
  assert.deepEqual(PATTERN_GAMES.map((g) => tile(g, { 1: 2, 2: 2 }).locked), [false, false, false, true]);
  assert.deepEqual(PATTERN_GAMES.map((g) => tile(g, {}, true).locked), [false, false, false, false]);
  assert.equal(patternLevelOpen(1), true);
  assert.equal(gameGlow('pattern-4', {}, {}, { patterns: { 1: 2 } }), 'pattern-2');
  const real = memoryStore();
  addPatternPlay(1, childStore(real, 'c1'));
  addPatternPlay(1, childStore(real, 'c1'));
  assert.deepEqual(readPatternPlays(childStore(real, 'c1')), { 1: 2 });
  assert.deepEqual(readPatternPlays(childStore(real, 'c2')), {});
  assert.deepEqual(readPatternPlays(memoryStore({ [PATTERN_KEY]: '{"1":"x","2":3}' })), { 2: 3 });
  assert.deepEqual(readPatternPlays(memoryStore({ [PATTERN_KEY]: 'broken' })), {});
});

test('on screen: Jugnu never taps for her, a wrong card stays silent, a finished play is counted', () => {
  const src = readFileSync(new URL('../src/pattern-game.js', import.meta.url), 'utf8');
  const demo = src.slice(src.indexOf('async function demo()'), src.indexOf('async function showMe()'));
  assert.doesNotMatch(demo, /tapPattern|found\(/);
  assert.match(src, /addPatternPlay\(level\)/);
  const wrong = src.slice(src.indexOf('if (r.ok) return found(index);'), src.indexOf('const stopTracking'));
  assert.doesNotMatch(wrong, /chime|countTone/);
});
