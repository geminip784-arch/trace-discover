// Run: node --test tests/flip.test.js
// The flip books: every flip makes a real word with a picture, no trick wins without thinking, a wrong
// word shows the pattern and never the answer, everything fits, and the toy blocks open them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { FLIP_BOOKS, FLIP_ALIKE, FLIP_EARLY } from '../data/flip-words.js';
import {
  FLIP, FLIP_LEVELS, FLIP_WORDS, flipLevel, flipWord, flipClips, flipRound, flipPlay, startFlip, flipPage, canCheck, checkFlip, pickPicture,
  flipAfterPlay, flipSaved, flipIsNew, flipSuggested,
} from '../src/flip.js';
import { flipBoard1, flipBoard2 } from '../src/flip-layout.js';
import { phoneArea, PIECE_MIN } from '../src/phone-layout.js';
import { BOARD } from '../src/games.js';
import { flipNote, setNote, soundsOut } from '../src/notes.js';
import { HOWTO, howtoKind } from '../src/howto.js';
import { clipById } from '../data/voice-script.js';
import { cornerButtons } from '../src/screen-parts.js';
import { navigate, tuneFor } from '../src/session.js';
import { FLIP_KEY, readFlip, saveFlip } from '../src/storage.js';
import { SHARED_KEYS } from '../src/children.js';
import { openFromHome } from './rooms-nav.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
// The words a grown-up has read and agreed: real, child-safe, and easy to draw. A new page is added here too.
const AGREED = 'map tap nap cap pan can man fan van mat cat rat hat bat rug bug jug'.split(' ');

test('every page of every book makes an agreed word, with a picture in the app', () => {
  assert.deepEqual(FLIP_WORDS.map((w) => w.word).sort(), [...AGREED].sort());
  for (const w of FLIP_WORDS) assert.ok(existsSync(new URL(`../${w.art}`, import.meta.url)), w.art);
  assert.equal(new Set(FLIP_WORDS.map((w) => w.art)).size, FLIP_WORDS.length, 'no picture has two names');
  for (const b of FLIP_BOOKS) assert.ok(Object.keys(b.pages).length >= FLIP.choices, b.end);
});

test('a round: its word once among its pages, one ending, no letters that are alike, and always enough of them', () => {
  for (const w of FLIP_WORDS) for (const n of [2, 3]) for (let seed = 1; seed < 40; seed++) {
    const r = flipRound(w, n, seeded(seed));
    assert.equal(r.pages.length, n, w.word);
    assert.equal(r.pages.filter((p) => p.word === w.word).length, 1);
    for (const p of r.pages) {
      assert.equal(p.end, w.end);
      for (const q of r.pages) if (p !== q) assert.ok(!FLIP_ALIKE.some((pair) => pair.includes(p.letter) && pair.includes(q.letter)), `${p.word} ${q.word}`);
    }
  }
});

test('a play: five different words, never one book twice in a row, none from the play before', () => {
  for (const level of [1, 2]) for (const isNew of [true, false]) {
    let last = [];
    for (let seed = 1; seed < 200; seed++) {
      const play = flipPlay(level, { last, isNew }, seeded(seed));
      const words = play.map((r) => r.word);
      assert.equal(new Set(words).size, FLIP.rounds);
      for (const w of words) assert.ok(!last.includes(w), w);
      play.forEach((r, k) => {
        if (k) assert.notEqual(r.end, play[k - 1].end);
        assert.equal(r.pages.length, isNew && level === 1 && k < FLIP.easyRounds ? 2 : 3);
        if (isNew && k < FLIP.easyRounds) assert.ok(FLIP_EARLY.includes(r.letter));
      });
      last = words;
    }
  }
});

test('no trick wins: flipping a set number of times, or always one picture, is right no more often than a guess', () => {
  const N = 6000;
  for (const trick of [1, 2, 3]) {
    let right = 0;
    for (let k = 0; k < N; k++) {
      const [r] = flipPlay(1, {}, Math.random);
      let s = startFlip(r);
      for (let i = 0; i < trick; i++) s = flipPage(s);
      if (checkFlip(s, r).won) right++;
    }
    assert.ok(Math.abs(right / N - 1 / 3) < 0.04, `${trick} flips then the tick: ${right / N}`);
  }
});

test('step 1: the book opens on an empty page, and the tick waits for a flip', () => {
  const r = flipRound(flipWord('map'), 3, seeded(3));
  const s = startFlip(r);
  assert.equal(s.at, null);
  assert.ok(!canCheck(s));
  assert.equal(checkFlip(s, r), s);
  // The empty page is gone after the first flip: the pages go round.
  let t = s;
  const seen = [];
  for (let i = 0; i < 6; i++) { t = flipPage(t); seen.push(t.at); }
  assert.deepEqual(seen.slice(0, 3), seen.slice(3));
  assert.deepEqual([...seen.slice(0, 3)].sort(), r.pages.map((p) => p.word).sort());
});

test('step 1: a wrong word waits for the next flip; after three misses two pages are left, never one', () => {
  const r = flipRound(flipWord('map'), 3, seeded(3));
  let s = startFlip(r);
  for (let miss = 1; miss <= 5; miss++) {
    do s = flipPage(s); while (s.at === r.word);
    s = checkFlip(s, r);
    assert.equal(s.misses, miss);
    assert.equal(s.made, s.at);
    assert.ok(!canCheck(s), 'the same word is not checked twice');
    assert.equal(s.pages.length, miss < FLIP.fewerAfter ? 3 : 2);
    assert.ok(s.pages.includes(r.word) && s.pages.includes(s.at));
  }
  while (s.at !== r.word) s = flipPage(s);
  s = checkFlip(s, r);
  assert.ok(s.won);
  assert.equal(flipPage(s), s);
});

test('step 2: a wrong picture is set aside and named, the right one wins', () => {
  const r = flipRound(flipWord('cat'), 3, seeded(5));
  const wrong = r.pages.find((p) => p.word !== 'cat').word;
  const s = pickPicture(startFlip(r), r, wrong);
  assert.deepEqual([s.made, s.off, s.misses, s.won], [wrong, [wrong], 1, false]);
  assert.equal(pickPicture(s, r, wrong), s, 'it is not asked again');
  assert.ok(pickPicture(s, r, 'cat').won);
});

test('the next step is suggested after two good days, or five of five; one good day played twice is one day', () => {
  const start = flipSaved(null);
  assert.ok(flipIsNew(start));
  assert.equal(flipSuggested(start), 'flip-1');
  const one = flipAfterPlay(start, { level: 1, first: 4, day: '2026-12-28' });
  assert.equal(flipSuggested(one), 'flip-1');
  assert.equal(flipSuggested(flipAfterPlay(one, { level: 1, first: 4, day: '2026-12-28' })), 'flip-1');
  assert.equal(flipSuggested(flipAfterPlay(one, { level: 1, first: 4, day: '2026-12-29' })), 'flip-2');
  assert.equal(flipSuggested(flipAfterPlay(start, { level: 1, first: 5, day: '2026-12-28' })), 'flip-2');
  assert.deepEqual(flipAfterPlay(start, { level: 1, first: 3, day: '2026-12-28' }), start);
  assert.deepEqual(flipAfterPlay(start, { level: 2, first: 5, day: '2026-12-28' }), start);
});

test('her progress is saved per child, and a damaged one reads as new', () => {
  const m = new Map();
  const store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
  assert.deepEqual(readFlip(store), { days: [], ready: false });
  saveFlip({ days: ['2026-12-28'], ready: true }, store);
  assert.deepEqual(readFlip(store), { days: ['2026-12-28'], ready: true });
  for (const bad of ['broken', '[]', '{"days":"x","ready":1}']) { m.set(FLIP_KEY, bad); assert.deepEqual(readFlip(store), { days: [], ready: false }); }
  assert.ok(!SHARED_KEYS.includes(FLIP_KEY));
});

test('everything fits its board and is big enough to tap, on the tablet and every phone', () => {
  const inside = (b, w, h) => b.x0 >= 0 && b.y0 >= 0 && b.x1 <= w + 0.01 && b.y1 <= h + 0.01;
  const apart = (a, b) => a.x1 <= b.x0 + 0.01 || b.x1 <= a.x0 + 0.01 || a.y1 <= b.y0 + 0.01 || b.y1 <= a.y0 + 0.01;
  const areas = [['tablet', { w: BOARD.w, h: BOARD.h }, 88], ...[[915, 412], [852, 278], [592, 280], [740, 360], [667, 375], [844, 390], [932, 430]].map(([w, h]) => [`${w}x${h}`, phoneArea(w, h).inner, PIECE_MIN])];
  for (const [name, area, min] of areas) {
    const a = flipBoard1(area), b = flipBoard2(area);
    const corner = area.corner && { x0: area.corner.x0, y0: -99, x1: 9999, y1: area.corner.y1 };
    const check = (list, taps) => {
      for (const [i, p] of list.entries()) {
        assert.ok(inside(p, area.w, area.h), `${name} ${i}: ${JSON.stringify(p)}`);
        for (const q of list.slice(i + 1)) assert.ok(apart(p, q), `${name}: ${JSON.stringify([p, q])}`);
        if (corner) assert.ok(apart(p, corner), `${name} ${i}: in the music corner`);
      }
      for (const p of taps) assert.ok(p.x1 - p.x0 >= min && p.y1 - p.y0 >= min, `${name}: ${JSON.stringify(p)}`);
    };
    check([a.one, a.book, a.tick], [a.pages[0], a.tick]);
    check([...a.two, a.book, a.tick], []);
    check([b.book, ...b.cards], b.cards);
    for (const L of [a, b]) for (const p of L.pages) assert.ok(p.x0 > L.book.x0 && p.x1 < L.book.x1 && p.y0 > L.book.y0 && p.y1 < L.book.y1, name);
    for (const L of [a, b]) assert.ok(L.dots.y + L.dots.r <= L.book.y0, `${name}: the dots are above the book`);
  }
});

test('the grown-up has a line for every moment, short enough for the top of a phone', () => {
  const map = flipWord('map'), cat = flipWord('cat');
  assert.equal(flipNote(1, map), 'Say “map”. What sound is first?');
  assert.equal(flipNote(1, map, { made: 'tap' }), 'That is “tap”. We want “map”');
  assert.equal(flipNote(2, map), 'Say “mmm … ap”. Which one is it?');
  assert.equal(flipNote(2, cat, { made: 'hat' }), 'That is “hat”. Say “c … at”');
  assert.equal(flipNote(2, cat, { won: true }), 'Say it together: “cat”');
  assert.equal(soundsOut(flipWord('van')), 'vvv … an');
  for (const id of FLIP_LEVELS) {
    assert.ok(setNote(id, null).length <= 48, id);
    assert.ok(HOWTO[howtoKind(id)]);
    for (const w of FLIP_WORDS) for (const s of [{}, { made: w.word }, { won: true }]) assert.ok(flipNote(flipLevel(id), w, s).length <= 48);
  }
});

test('every page, ending and word has its place for a recording', () => {
  for (const w of FLIP_WORDS) for (const id of flipClips(w)) assert.ok(clipById(id), id);
  assert.equal(clipById('flip-word-map').words, 'map');
  assert.equal(clipById('flip-end-ap').words, 'ap');
});

test('the toy blocks open the two steps, both always open; back and the end lead there, then to the room', () => {
  const menu = openFromHome('flip');
  assert.deepEqual(menu, { screen: 'flip' });
  for (const game of FLIP_LEVELS) {
    const play = navigate(menu, { type: 'openFlip', game });
    assert.deepEqual(play, { screen: 'play', game });
    assert.deepEqual(navigate(play, { type: 'back' }), menu);
    assert.deepEqual(navigate(play, { type: 'gameDone' }), menu);
    // No tune while a grown-up says sounds, so no music button either; the "?" is there.
    assert.equal(tuneFor('play', game), null);
    assert.deepEqual(cornerButtons(play), { home: true, back: true, music: false, switch: false, showme: true });
  }
  assert.equal(navigate(menu, { type: 'openFlip', game: 'path' }), menu);
  assert.deepEqual(navigate(menu, { type: 'back' }), { screen: 'room', room: 'learn' });
  assert.equal(tuneFor('play', 'path'), 'board');
});

test('a miss makes no sound and nothing in the game is red', () => {
  const src = readFileSync(new URL('../src/flip-game.js', import.meta.url), 'utf8');
  const tap = src.slice(src.indexOf('function tap('), src.indexOf('// Jugnu\'s demonstration'));
  assert.doesNotMatch(tap, /chime|Tone|Sound/);
  assert.doesNotMatch(src, /speech/i);
});
