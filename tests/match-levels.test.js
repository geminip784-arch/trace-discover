// Match's levels 2 and 3 (src/match-levels.js, src/match-art.js, data/match-levels.js). Made-up names only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  MATCH, nextMatchLevel, levelSet, levelPlay, lettersIn, examplePair, sameSound, SMALL_ALIKE, READ_WORDS,
} from '../src/match-levels.js';
import { MATCH_GAMES, setKey, shadowsClash, startMatch, dropCard, cardsOf } from '../src/games.js';
import { cardArt } from '../src/match-art.js';
import { MATCH_NOTES, matchNote } from '../src/notes.js';
import { SHADES, SHADE_THINGS, MIXES, SHADOW_CLOSE, TURN_LEFT_OUT, CLOSE_SHAPES, SHAPE_COUPLES, JOINED, SHADOW_CLOSE as CLOSE } from '../data/match-levels.js';
import { SHADOW_THINGS } from '../data/games.js';
import { charFile } from '../src/session.js';
import { itemWord } from '../src/howto.js';
import { looksAlike } from '../src/finds.js';
import { MATCH_KEY, readMatchLevel, readMatchLevels, saveMatchLevel, childStore } from '../src/storage.js';
import { AGE_KEY } from '../src/ages.js';
import { isShared } from '../src/children.js';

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
function memoryStore(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
}
const SIZES = [4, 3]; // pairs on a tablet, on a phone
// Every kind of set, many times: f(set, n).
const each = (game, level, f) => { for (const n of SIZES) for (let s = 1; s <= 300; s++) f(levelSet(game, level, seeded(s * 13 + n), n), n); };

test('every level of every set: the right number of pairs, and no two cards of a side alike', () => {
  for (const game of MATCH_GAMES) for (let level = 1; level <= MATCH.levels; level++) {
    each(game, level, (set, n) => {
      assert.equal(set.pairs.length, n);
      for (const side of ['left', 'right']) {
        const seen = set.pairs.map((p) => p[side].label);
        assert.equal(new Set(seen).size, n, `${game} ${level}: ${seen}`);
        if (level > 1) {
          const shown = set.pairs.map((p) => JSON.stringify(p[side].show));
          assert.equal(new Set(shown).size, n, `${game} ${level}: ${shown}`);
        }
        assert.deepEqual([...set.rows[side]].sort(), [...Array(n).keys()]);
      }
      assert.notDeepEqual(set.rows.left, set.rows.right, 'not straight across');
    });
  }
});

test('a play never repeats a set, nor one of the play before', () => {
  for (const game of MATCH_GAMES) for (const level of [2, 3]) for (const n of SIZES) {
    let last = [];
    for (let s = 1; s <= 60; s++) {
      const keys = levelPlay(game, level, last, seeded(s), n).map(setKey);
      assert.equal(new Set([...keys, ...last]).size, 3 + last.length, `${game} ${level}`);
      last = keys;
    }
  }
});

test('numbers: one kind of thing, near counts; level 3 is 11 to 20', () => {
  for (const [level, lo, hi] of [[2, 3, 9], [3, 11, 20]]) {
    const seen = new Set();
    each('numbers', level, (set, n) => {
      const counts = set.pairs.map((p) => p.right.show.count).sort((a, b) => a - b);
      counts.forEach((c) => seen.add(c));
      assert.deepEqual(set.pairs.map((p) => p.left.show.digit), set.pairs.map((p) => p.right.show.count));
      assert.equal(new Set(set.pairs.map((p) => p.right.show.group)).size, 1);
      assert.ok(counts.at(-1) - counts[0] <= n);
    });
    assert.deepEqual([...seen].sort((a, b) => a - b), Array.from({ length: hi - lo + 1 }, (_, i) => lo + i));
  }
});

test('colors: light and dark of one color always meet; two paints never make two colors', () => {
  each('colors', 2, (set) => {
    const colors = set.pairs.map((p) => p.left.show.blob);
    assert.ok(colors.some((c, i) => colors.indexOf(c) !== i));
    for (const p of set.pairs) assert.deepEqual([p.left.show.blob, p.left.show.tone], [p.right.show.color, p.right.show.tone]);
  });
  const light = (hex) => [1, 3, 5].reduce((s, i, k) => s + parseInt(hex.slice(i, i + 2), 16) * [0.2126, 0.7152, 0.0722][k], 0) / 255;
  for (const s of Object.values(SHADES)) assert.ok(light(s.light) - light(s.dark) > 0.3, 'easy to tell light from dark');
  const made = Object.values(MIXES).map((m) => [...m].sort().join());
  assert.equal(new Set(made).size, made.length);
  each('colors', 3, (set) => { for (const p of set.pairs) assert.equal(p.left.word, null, 'its word would be the answer'); });
});

test('letters: small letters that look alike, never two with the same sound', () => {
  each('letters', 2, (set, n) => {
    const letters = set.pairs.map((p) => p.left.show.write);
    for (const a of letters) for (const b of letters) assert.ok(!sameSound(a, b), `${letters}`);
    assert.ok(SMALL_ALIKE.some((g) => letters.filter((l) => g.includes(l)).length >= 2), `${letters}`);
    for (const p of set.pairs) assert.equal(p.right.show.object[0], p.left.show.write);
  });
});

test('words: short ones, exactly two that start alike, and no word under a picture', () => {
  assert.ok(READ_WORDS.length >= 25, `${READ_WORDS.length}`);
  for (const w of READ_WORDS) assert.equal(itemWord(w), w);
  each('letters', 3, (set, n) => {
    const words = set.pairs.map((p) => p.left.show.write);
    assert.equal(new Set(words.map((w) => w[0])).size, n - 1, `${words}`);
    for (const a of words) for (const b of words) assert.ok(!looksAlike(a, b));
    for (const p of set.pairs) assert.deepEqual([p.right.show.object, p.right.word], [p.left.show.write, null]);
  });
});

test('shadows: close ones that can be told apart, then turned ones', () => {
  for (const g of SHADOW_CLOSE) {
    for (const id of g) assert.ok(SHADOW_THINGS.includes(id), id);
    for (const pair of [['horse', 'zebra'], ['bus', 'van']]) assert.ok(!pair.every((id) => g.includes(id)), 'the same outline');
  }
  each('shadows', 2, (set) => {
    const ids = set.pairs.map((p) => p.left.show.object);
    assert.ok(CLOSE.some((g) => ids.filter((i) => g.includes(i)).length === 2), `${ids}`);
    assert.ok(!(ids.includes('horse') && ids.includes('zebra')));
    for (const p of set.pairs) assert.equal(p.right.show.shadow, p.left.show.object);
  });
  each('shadows', 3, (set) => {
    const ids = set.pairs.map((p) => p.left.show.object);
    for (const a of ids) for (const b of ids) assert.ok(a === b || !shadowsClash(a, b));
    for (const p of set.pairs) { assert.ok([90, 180, 270].includes(p.right.show.turn)); assert.ok(!TURN_LEFT_OUT.includes(p.left.show.object)); }
  });
});

test('shapes: two close shapes in every set; a thing of level 3 is made of one pair of shapes only', () => {
  each('shapes', 2, (set) => {
    const shapes = set.pairs.map((p) => p.left.show.shape);
    assert.ok(SHAPE_COUPLES.some((c) => c.every((s) => shapes.includes(s))));
    for (const p of set.pairs) assert.ok(CLOSE_SHAPES[p.left.show.shape].includes(p.right.show.shapeThing));
  });
  const pairs = JOINED.map((j) => [...j.shapes].sort().join());
  assert.equal(new Set(pairs).size, pairs.length);
});

test('every card can be drawn, from pictures and letters the app has', () => {
  const load = (id) => JSON.parse(readFileSync(new URL(`../data/chars/${charFile(id)}.json`, import.meta.url)));
  for (const game of MATCH_GAMES) for (const level of [2, 3]) for (let s = 1; s <= 40; s++) {
    const set = levelSet(game, level, seeded(s));
    const chars = Object.fromEntries(lettersIn([set]).map((l) => [l, load(l)]));
    for (const p of set.pairs) for (const side of ['left', 'right']) {
      const art = cardArt(p[side].show, { set, chars, colorOf: () => '#1E88E5' });
      assert.doesNotMatch(art, /undefined|NaN/, `${game} ${level} ${p[side].label}`);
      for (const [, file] of art.matchAll(/href="(assets[^"]+)"/g)) assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), file);
    }
  }
  for (const t of Object.keys(SHADE_THINGS)) assert.ok(existsSync(new URL(`../assets/art/variants/${t}-blue.webp`, import.meta.url)));
  for (const g of MATCH_GAMES) { assert.equal(matchNote(g, 1), null); for (const l of [2, 3]) assert.ok(MATCH_NOTES[g][l].length <= 50); }
});

test('a hint shows another pair: one she has joined, or one she is not trying', () => {
  for (let s = 1; s <= 50; s++) {
    const set = levelSet('shapes', 2, seeded(s));
    const cards = cardsOf(set);
    let state = startMatch();
    for (const [i, pair] of set.rows.left.entries()) {
      const hint = examplePair(set, state, pair);
      assert.notEqual(hint, pair);
      assert.ok(i === 0 || state.matched.includes(hint));
      const [a, b] = ['left', 'right'].map((side) => cards.find((c) => c.side === side && c.pair === pair));
      state = dropCard(state, a, b).state;
    }
  }
});

test('the level moves one at a time and never leaves 1 to 3', () => {
  assert.deepEqual([1, 2, 3].map((l) => nextMatchLevel(l, 0)), [2, 3, 3]);
  assert.deepEqual([1, 2, 3].map((l) => nextMatchLevel(l, MATCH.upAt + 1)), [1, 2, 3]);
  assert.deepEqual([1, 2, 3].map((l) => nextMatchLevel(l, MATCH.downAt)), [1, 1, 2]);
});

test('each set has its own level, per child; one not played starts at the level for the age', () => {
  const real = memoryStore();
  const [sara, omar] = ['c1', 'c2'].map((id) => childStore(real, id));
  assert.equal(isShared(MATCH_KEY), false);
  assert.equal(readMatchLevel('numbers', sara), 1);
  assert.equal(saveMatchLevel('numbers', 2, sara), true);
  assert.deepEqual([readMatchLevel('numbers', sara), readMatchLevel('shapes', sara), readMatchLevel('numbers', omar)], [2, 1, 1]);
  omar.setItem(AGE_KEY, '7');
  saveMatchLevel('colors', 2, omar);
  assert.deepEqual([readMatchLevel('colors', omar), readMatchLevel('shadows', omar)], [2, 3]);
  for (const bad of ['{oops', 'null', '[]', '7', '{"numbers":9,"chess":1}']) assert.deepEqual(readMatchLevels(memoryStore({ [MATCH_KEY]: bad })), {}, bad);
});
