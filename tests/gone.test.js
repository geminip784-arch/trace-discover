// Run: node --test tests/gone.test.js
// What's missing?: every round is fair and can only be won by remembering; its pictures
// exist; it fits every screen; the level is the child's own; the bears' cubby opens it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  GONE, GONE_GAME, GONE_THINGS, GONE_KINDS, goneKind, goneClash, gonePlay, goneKey, tapGone, goneLevel, nextGoneLevel, goneLookNote, goneNote, GONE_AGAIN,
} from '../src/gone.js';
import { SORT_THINGS } from '../data/sort-things.js';
import { patternBoard, patternBoxes } from '../src/pattern.js';
import { patternLayout, phoneArea } from '../src/phone-layout.js';
import { BOARD } from '../src/games.js';
import { isShared } from '../src/children.js';
import { howtoKind, firstTime } from '../src/howto.js';
import { gameRows } from '../src/progress-report.js';
import { GONE_KEY, readGoneLevel, saveGoneLevel } from '../src/storage.js';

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
const LEVELS = [1, 2, 3, 4];
const plays = (level, n = 400) => Array.from({ length: n }, (_, i) => gonePlay(level, [], seeded((i + 1) * 7919)));
const share = (list, yes) => list.filter(yes).length / list.length;

test('every thing has its clay picture, and there are kinds enough for a play', () => {
  for (const id of GONE_THINGS) assert.ok(existsSync(new URL(`../assets/art/objects/${id}.webp`, import.meta.url)), id);
  assert.ok(GONE_KINDS.length >= GONE.rounds);
});

test('each round: the row, what goes and the three cards fit together, on every level', () => {
  for (const level of LEVELS) for (const play of plays(level)) {
    assert.equal(play.length, GONE.rounds);
    for (const r of play) {
      const want = GONE.row[level];
      assert.equal(new Set(r.row).size, want.things);
      assert.equal(r.gone.length, want.gone);
      assert.equal(new Set(r.cards).size, GONE.choices);
      assert.deepEqual(r.rights.map((i) => r.cards[i]), r.gone);
      assert.ok(r.gone.every((id) => r.row.includes(id)));
      const left = r.row.filter((id) => !r.gone.includes(id));
      if (want.move) {
        assert.deepEqual([...r.after].sort(), [...left].sort());
        assert.ok(r.after.filter((id, i) => id === left[i]).length <= 1, 'the others change places');
      } else assert.deepEqual(r.after, r.row.map((id) => (r.gone.includes(id) ? null : id)));
      // Nothing in a round can be taken for another thing in it.
      const all = [...new Set([...r.row, ...r.cards])];
      all.forEach((a, i) => all.slice(i + 1).forEach((b) => assert.ok(!goneClash(a, b), `${a} ${b}`)));
    }
    const ids = play.flatMap((r) => [...new Set([...r.row, ...r.cards])]);
    assert.equal(new Set(ids).size, ids.length, 'nothing comes twice in a play');
  }
});

test('a wrong card was never in the row, so looking alone crosses nothing out', () => {
  for (const level of LEVELS) for (const play of plays(level, 200)) for (const r of play) {
    r.cards.forEach((id, i) => assert.equal(r.row.includes(id), r.rights.includes(i), id));
  }
});

test('level 1: cards that are nothing alike; from level 2 all three are of one kind', () => {
  for (const level of LEVELS) for (const play of plays(level, 200)) for (const r of play) {
    const kinds = new Set(r.cards.map((id) => goneKind(id) ?? id));
    assert.equal(kinds.size, GONE.row[level].alike ? 1 : 3);
    if (level === 1) {
      const colors = [...r.row, ...r.cards.filter((id) => !r.row.includes(id))].map((id) => SORT_THINGS[id].color).filter(Boolean);
      assert.equal(new Set(colors).size, colors.length);
    }
  }
});

test('no trick finds the card: not its place, nor its kind or color beside what is left', () => {
  for (const level of LEVELS) {
    const rounds = plays(level).flat();
    const chance = GONE.row[level].gone / GONE.choices;
    const near = (x, what) => assert.ok(Math.abs(x - chance) < 0.06, `level ${level}, ${what}: ${x}`);
    for (const i of [0, 1, 2]) near(share(rounds, (r) => r.rights.includes(i)), `card ${i}`);
    // "The first card that shares its color, or shares none, with a thing that is left."
    for (const same of [true, false]) {
      const told = rounds.map((r) => {
        const left = r.after.filter(Boolean).map((id) => SORT_THINGS[id].color);
        return { r, i: r.cards.findIndex((id) => left.includes(SORT_THINGS[id].color) === same) };
      }).filter(({ i }) => i >= 0);
      if (told.length > 300) near(share(told, ({ r, i }) => r.rights.includes(i)), `color ${same}`);
    }
    // What goes stood anywhere in the row.
    const n = GONE.row[level].things;
    for (let p = 0; p < n; p++) assert.ok(Math.abs(share(rounds, (r) => r.gone.includes(r.row[p])) - GONE.row[level].gone / n) < 0.06, `place ${p}`);
  }
});

test('what went away in her last play does not go again in this one', () => {
  for (const level of LEVELS) {
    let last = [];
    for (let i = 0; i < 60; i++) {
      const keys = gonePlay(level, last, seeded(i + 1)).map(goneKey);
      assert.ok(!keys.some((k) => last.includes(k)));
      last = keys;
    }
  }
});

test('a tap: wrong takes nothing, right is kept, and two are needed on level 4', () => {
  const [one] = gonePlay(1, [], seeded(3));
  const wrong = [0, 1, 2].find((i) => !one.rights.includes(i));
  assert.deepEqual(tapGone(one, [], wrong), { ok: false, found: [], done: false });
  assert.deepEqual(tapGone(one, [], one.rights[0]), { ok: true, found: one.rights, done: true });
  const [two] = gonePlay(4, [], seeded(3));
  const first = tapGone(two, [], two.rights[1]);
  assert.deepEqual(first, { ok: true, found: [two.rights[1]], done: false });
  assert.equal(tapGone(two, first.found, two.rights[1]).ok, false, 'the same card again');
  assert.equal(tapGone(two, first.found, two.rights[0]).done, true);
});

test('the level is the child\'s own: up after at most one slip, down after five, starting by age', () => {
  assert.deepEqual([0, 1, 2, 4, 5].map((s) => nextGoneLevel(2, s)), [3, 3, 2, 2, 1]);
  assert.deepEqual([nextGoneLevel(4, 0), nextGoneLevel(1, 9)], [4, 1]);
  for (const bad of [null, 0, 5, 1.5, '2', {}]) assert.equal(goneLevel(bad), 1);
  const map = new Map();
  const store = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)) };
  assert.equal(readGoneLevel(store), 1);
  map.set('td.age', '7');
  assert.equal(readGoneLevel(store), 3);
  saveGoneLevel(2, store);
  assert.equal(readGoneLevel(store), 2, 'her own level, once saved, not her age\'s');
  map.set(GONE_KEY, '{broken');
  assert.equal(readGoneLevel(store), 1);
  assert.equal(isShared(GONE_KEY), false);
});

test('the grown-up\'s lines are short, and say how many went', () => {
  const [one, two] = [1, 4].map((l) => gonePlay(l, [], seeded(1))[0]);
  const lines = [goneLookNote(one), goneLookNote(two), goneNote(one), goneNote(two), goneNote(two, 1), GONE_AGAIN];
  assert.equal(new Set(lines).size, lines.length);
  for (const l of lines) assert.ok(l.length <= 48, l);
  assert.equal(howtoKind(GONE_GAME), 'gone');
  assert.ok(firstTime([], 'gone'));
});

test('the progress page shows its level once it has been played', () => {
  const levels = { quest: 1, cases: 1, telling: 1, days: 1, skies: 1, gone: 3 };
  const row = (games) => gameRows({ games, drawings: [], levels }).find((r) => r.id === 'gone');
  assert.deepEqual(row(['gone']), { id: 'gone', name: 'What\'s missing?', done: 1, total: 1, level: 'Level 3 of 4' });
  assert.equal(row([]).level, null);
});

test('the row and the cards fit on the tablet and on phones, and every card is big enough to tap', () => {
  const inside = (b, w, h, what) => assert.ok(b.x0 >= 0 && b.y0 >= 0 && b.x1 <= w && b.y1 <= h, `${what} ${JSON.stringify(b)}`);
  for (const level of LEVELS) {
    const n = GONE.row[level].things;
    const B = patternBoxes(n, patternBoard(n));
    for (const b of [B.plank, ...B.row, ...B.cards]) inside(b, BOARD.w, BOARD.h, `tablet level ${level}`);
    for (const [w, h] of [[915, 412], [826, 324], [592, 280]]) {
      const area = phoneArea(w, h).inner;
      const L = patternLayout(area, n);
      const P = patternBoxes(n, L);
      for (const b of [P.plank, ...P.row, ...P.cards]) inside(b, area.w, area.h, `${w}x${h} level ${level}`);
      assert.ok(L.card >= 64, `${w}x${h}: a card is ${L.card}`);
      assert.ok(L.size >= 40, `${w}x${h}: a thing is ${L.size}`);
    }
  }
});

test('its screen keeps the rules: no speech, no network, no failure sound', () => {
  const src = readFileSync(new URL('../src/gone-game.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /speechSynthesis|fetch\(|buzz/);
});
