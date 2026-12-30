// Run: node --test tests/flip.test.js
// The flip books: every flip makes a real word with a picture, no trick wins without thinking, a wrong
// word shows the pattern and never the answer, everything fits, and the toy blocks open them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { FLIP_ALIKE, FLIP_EARLY, FLIP_WHO, FLIP_PLACES, FLIP_PLACES_ALIKE } from '../data/flip-words.js';
import { hasScene, sceneSvg, scenePictures } from '../data/flip-scenes.js';
import {
  FLIP, FLIP_LEVELS, FLIP_WORDS, FLIP_ENDS, flipLevel, flipWord, partClips, wordClip, letterPages, letterRound, readRound, flipPlay, startFlip, flipPage,
  canCheck, checkFlip, pickPicture, sharedParts, madeWord, flips, sentence, flipAfterPlay, flipSaved, flipIsNew, flipSuggested,
} from '../src/flip.js';
import { flipBoard1, flipBoard2, flipBoard5 } from '../src/flip-layout.js';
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
const AGREED = `map tap nap cap pan can man fan van mat cat rat hat bat bag hen net jet bed pig wig pin bin zip
  pot cot dog log box rug bug jug sun bun nut hut bus cup
  pen men dig fox dot top mop run hug cut
  tag rag ram jam sad pad pat cab wet web red ten peg fin win fig fix six mix lip rip sip sit hit lid bib
  hot hop pop pod rod cob cub tub tug mud bud`.split(/\s+/);
const MAKING = [1, 3, 4, 5]; // the steps where she flips and taps the tick; in step 2 she picks a picture
// Everything the pages of a round can make, part by part.
const mixes = (r) => r.slots.reduce((all, s) => all.flatMap((m) => s.options.map((t) => [...m, t])), [[]]);

test('every word is agreed, has three letters and a picture in the app, and no picture has two names', () => {
  assert.deepEqual(FLIP_WORDS.map((w) => w.word).sort(), [...AGREED].sort());
  for (const w of FLIP_WORDS) {
    assert.match(w.word, /^[a-z][aeiou][a-z]$/);
    assert.ok(existsSync(new URL(`../${w.art}`, import.meta.url)), w.art);
  }
  assert.equal(new Set(FLIP_WORDS.map((w) => w.art)).size, FLIP_WORDS.length);
});

test('every mix of the pages is an agreed word or a scene that is drawn, one of them the asked one', () => {
  for (const level of MAKING) for (const isNew of [true, false]) for (let seed = 1; seed < 150; seed++) {
    for (const r of flipPlay(level, { isNew }, seeded(seed))) {
      const made = mixes(r);
      for (const m of made) {
        if (level === 5) assert.ok(hasScene(m), m.join(' '));
        else assert.ok(AGREED.includes(m.join('')), `${r.word}: ${m.join('')}`);
      }
      assert.equal(made.filter((m) => madeWord(level, m) === r.word).length, 1, r.word);
      assert.equal(new Set(made.map((m) => madeWord(level, m))).size, made.length);
      assert.ok(made.length > 1);
      for (const s of r.slots) assert.ok(s.options.length <= FLIP.choices, 'at most three to choose from');
    }
  }
});

test('no two choices look or sound alike', () => {
  const apart = (list, pairs) => pairs.every((pair) => [...pair].filter((x) => list.includes(x)).length < 2);
  for (const level of MAKING) for (let seed = 1; seed < 150; seed++) for (const r of flipPlay(level, { isNew: seed % 2 === 0 }, seeded(seed))) {
    if (level === 5) { assert.ok(apart(r.slots[2].options, FLIP_PLACES_ALIKE), r.word); continue; }
    let pos = 0;
    for (const s of r.slots) {
      if (flips(s)) assert.ok(apart(s.options, FLIP_ALIKE[pos]), `${r.word}: ${s.options}`);
      pos += s.text.length;
    }
  }
});

test('each step flips its own page: first, last, middle, then words', () => {
  const turning = (r) => r.slots.map((s) => (flips(s) ? s.text : '.')).join(' ');
  assert.equal(turning(letterRound(1, 'map', [3, 1, 1])), 'm .');
  assert.equal(turning(letterRound(3, 'cat', [1, 1, 3])), '. t');
  assert.equal(turning(letterRound(3, 'cat', [2, 1, 2])), 'c . t');
  assert.equal(turning(letterRound(4, 'hut', [1, 2, 1])), '. u .');
  assert.equal(letterRound(4, 'dog', [1, 3, 1]), null, 'no such pages in the list');
  assert.equal(letterPages('bus', [2, 1, 1]), null);
  for (let seed = 1; seed < 60; seed++) {
    for (const [level, own] of [[1, 0], [3, -1]]) for (const r of flipPlay(level, {}, seeded(seed))) assert.ok(flips(r.slots.at(own)), r.word);
    for (const r of flipPlay(4, {}, seeded(seed))) assert.ok(flips(r.slots[1]) && r.slots.length === 3, r.word);
    // Sentences: "in" or "on" stays for two rounds, one of each, with small pictures; then it flips too.
    const s = flipPlay(5, {}, seeded(seed));
    assert.deepEqual(s.map((r) => flips(r.slots[1])), [false, false, true, true, true]);
    assert.deepEqual(s.map((r) => r.pictures), [true, true, false, false, false]);
    assert.deepEqual(s.slice(0, 2).map((r) => r.slots[1].text).sort(), ['in', 'on']);
    assert.equal(new Set(s.map((r) => r.slots[0].text)).size, FLIP.rounds, 'five animals');
    assert.equal(new Set(s.slice(2).map((r) => r.slots[1].text)).size, 2, 'both "in" and "on" are asked');
  }
});

test('a play: five different words or sentences, the letters that stay never twice in a row, none from the play before', () => {
  const stays = (r) => r.slots.filter((s) => !flips(s)).map((s) => s.text).join('');
  for (const level of [1, 2, 3, 4, 5]) for (const isNew of [true, false]) {
    let last = [];
    let again = 0;
    for (let seed = 1; seed < 200; seed++) {
      const play = flipPlay(level, { last, isNew }, seeded(seed));
      const words = play.map((r) => r.word);
      assert.equal(new Set(words).size, FLIP.rounds);
      again += words.filter((w) => last.includes(w)).length;
      play.forEach((r, k) => {
        if (level < 3 && k) assert.notEqual(flipWord(r.word).end, flipWord(play[k - 1].word).end);
        if (level === 3 && k) assert.notEqual(r.word.slice(0, 2), play[k - 1].word.slice(0, 2));
        if (level === 4 && k) assert.notEqual(stays(r), stays(play[k - 1]));
        if (level === 1) assert.equal(r.slots[0].options.length, isNew && k < FLIP.easyRounds ? 2 : 3);
        if (level === 2) assert.equal(r.cards.length, 3);
        if (isNew && k < FLIP.easyRounds) {
          if (level < 3) assert.ok(FLIP_EARLY.includes(r.word[0]));
          if (level !== 2) for (const s of r.slots) assert.ok(s.options.length < 3, 'two choices to begin with');
        }
      });
      last = words;
    }
    assert.ok(again / (199 * FLIP.rounds) < (level > 2 ? 0.12 : 0.001), `step ${level}: ${again} words again`);
  }
});

test('step 2: a word and three pictures from its book, itself among them', () => {
  for (const w of FLIP_WORDS) for (let seed = 1; seed < 20; seed++) {
    const r = readRound(w.word, seeded(seed));
    if (!r) { assert.ok(FLIP_WORDS.filter((o) => o.end === w.end).length < 3, w.word); continue; }
    assert.equal(r.cards.filter((c) => c.word === w.word).length, 1);
    for (const c of r.cards) assert.equal(c.end, w.end);
  }
});

test('no trick wins: flipping every page a set number of times is right no more often than a guess', () => {
  const N = 2500;
  for (const level of MAKING) for (const isNew of [true, false]) for (const trick of [1, 2, 3]) {
    let right = 0, guess = 0;
    for (let k = 0; k < N; k++) for (const r of flipPlay(level, { isNew }, Math.random).slice(k % 5, (k % 5) + 1)) {
      let s = startFlip(r);
      for (let i = 0; i < trick; i++) r.slots.forEach((_, page) => { s = flipPage(s, page); });
      if (checkFlip(s, r).won) right++;
      guess += 1 / mixes(r).length;
    }
    assert.ok(Math.abs(right - guess) / N < 0.05, `step ${level}, ${trick} flips then the tick: ${right / N}, a guess ${guess / N}`);
  }
});

test('every page that flips opens empty, and the tick waits until all are filled', () => {
  for (const level of MAKING) for (const r of flipPlay(level, {}, seeded(3))) {
    let s = startFlip(r);
    r.slots.forEach((slot, i) => assert.equal(s.at[i], flips(slot) ? null : slot.text));
    r.slots.forEach((slot, i) => {
      if (!flips(slot)) { assert.equal(flipPage(s, i), s, 'a page that stays does not flip'); return; }
      assert.ok(!canCheck(s));
      assert.equal(checkFlip(s, r), s);
      s = flipPage(s, i);
    });
    assert.ok(canCheck(s));
    // The empty page is gone after the first flip: the choices go round.
    const page = r.slots.findIndex(flips), n = r.slots[page].options.length;
    const seen = [];
    for (let i = 0; i < 2 * n; i++) { s = flipPage(s, page); seen.push(s.at[page]); }
    assert.deepEqual(seen.slice(0, n), seen.slice(n));
    assert.deepEqual(seen.slice(0, n).sort(), [...r.slots[page].options].sort());
  }
});

test('a wrong word waits for the next flip, its shared parts glow; after three misses two choices are left, never one', () => {
  for (const level of MAKING) for (let seed = 1; seed < 30; seed++) for (const r of flipPlay(level, {}, seeded(seed))) {
    const rand = seeded(seed + 7);
    const turning = r.slots.map((s, i) => (flips(s) ? i : -1)).filter((i) => i >= 0);
    const right = (s) => s.at.every((t, i) => t === r.slots[i].text);
    let s = startFlip(r);
    for (const i of turning) s = flipPage(s, i);
    for (let miss = 1; miss <= 5; miss++) {
      do s = flipPage(s, turning[Math.floor(rand() * turning.length)]); while (right(s));
      s = checkFlip(s, r);
      assert.equal(s.misses, miss);
      assert.deepEqual(s.made, s.at);
      assert.ok(!canCheck(s), 'the same word is not checked twice');
      assert.deepEqual(sharedParts(s, r), s.at.map((t, i) => t === r.slots[i].text));
      for (const i of turning) {
        assert.equal(s.options[i].length, miss < FLIP.fewerAfter ? r.slots[i].options.length : 2);
        assert.ok(s.options[i].includes(r.slots[i].text) && s.options[i].includes(s.at[i]));
      }
    }
    for (const i of turning) while (s.at[i] !== r.slots[i].text) s = flipPage(s, i);
    s = checkFlip(s, r);
    assert.ok(s.won);
    assert.equal(flipPage(s, turning[0]), s);
  }
});

test('step 2: a wrong picture is set aside and named, the right one wins', () => {
  const r = readRound('cat', seeded(5));
  const wrong = r.cards.find((p) => p.word !== 'cat').word;
  const s = pickPicture(startFlip(r), r, wrong);
  assert.deepEqual([s.made, s.off, s.misses, s.won], [wrong, [wrong], 1, false]);
  assert.equal(pickPicture(s, r, wrong), s, 'it is not asked again');
  assert.ok(pickPicture(s, r, 'cat').won);
});

test('every animal has a scene in and on every place it can be, from pictures in the app', () => {
  for (const who of FLIP_WHO) for (const prep of ['in', 'on']) for (const place of FLIP_PLACES[prep]) {
    assert.ok(hasScene([who, prep, place]), `${who} ${prep} ${place}`);
    assert.ok(flipWord(who) && flipWord(place), 'both words have a page picture');
    assert.doesNotMatch(sceneSvg([who, prep, place]), /NaN|undefined/);
  }
  for (const art of scenePictures()) assert.ok(existsSync(new URL(`../${art}`, import.meta.url)), art);
  const id = (svg) => svg.match(/clipPath id="([^"]+)"/)[1];
  assert.notEqual(id(sceneSvg(['cat', 'in', 'box'])), id(sceneSvg(['cat', 'in', 'box'])), 'two scenes on a screen keep their own shapes');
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
  assert.deepEqual(flipAfterPlay(start, { level: 2, first: 5, day: '2026-12-28' }), start, 'only the suggested step counts');
  // Every step in turn, and the last one stays.
  let s = start;
  for (const level of [1, 2, 3, 4, 5]) {
    assert.equal(flipSuggested(s), `flip-${level}`);
    assert.ok(flipIsNew(s, level), 'she is new to a step she has just reached');
    if (level > 1) assert.ok(!flipIsNew(s, level - 1));
    s = flipAfterPlay(s, { level, first: 5, day: '2026-12-28' });
  }
  assert.equal(flipSuggested(s), 'flip-5');
});

test('her progress is saved per child, and a damaged one reads as new', () => {
  const m = new Map();
  const store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
  assert.deepEqual(readFlip(store), { step: 1, days: [] });
  saveFlip({ step: 3, days: ['2026-12-28'] }, store);
  assert.deepEqual(readFlip(store), { step: 3, days: ['2026-12-28'] });
  // As it was saved while there were two steps.
  m.set(FLIP_KEY, '{"days":["2026-12-28"],"ready":false}');
  assert.deepEqual(readFlip(store), { step: 1, days: ['2026-12-28'] });
  m.set(FLIP_KEY, '{"days":["2026-12-28","2026-12-29"],"ready":true}');
  assert.deepEqual(readFlip(store), { step: 2, days: [] });
  for (const bad of ['broken', '[]', '{"days":"x","ready":1}', '{"step":9,"days":[7]}']) { m.set(FLIP_KEY, bad); assert.deepEqual(readFlip(store), { step: 1, days: [] }); }
  assert.ok(!SHARED_KEYS.includes(FLIP_KEY));
});

test('everything fits its board and is big enough to tap, on the tablet and every phone', () => {
  const inside = (b, w, h) => b.x0 >= 0 && b.y0 >= 0 && b.x1 <= w + 0.01 && b.y1 <= h + 0.01;
  const apart = (a, b) => a.x1 <= b.x0 + 0.01 || b.x1 <= a.x0 + 0.01 || a.y1 <= b.y0 + 0.01 || b.y1 <= a.y0 + 0.01;
  const areas = [['tablet', { w: BOARD.w, h: BOARD.h }, 88], ...[[915, 412], [852, 278], [592, 280], [740, 360], [667, 375], [844, 390], [932, 430]].map(([w, h]) => [`${w}x${h}`, phoneArea(w, h).inner, PIECE_MIN])];
  for (const [name, area, min] of areas) {
    const a = flipBoard1(area), a3 = flipBoard1(area, ['h', 'u', 't']), last = flipBoard1(area, ['ca', 't']), b = flipBoard2(area), c = flipBoard5(area);
    const corner = area.corner && { x0: area.corner.x0, y0: -99, x1: 9999, y1: area.corner.y1 };
    const check = (list, taps) => {
      for (const [i, p] of list.entries()) {
        assert.ok(inside(p, area.w, area.h), `${name} ${i}: ${JSON.stringify(p)}`);
        for (const q of list.slice(i + 1)) assert.ok(apart(p, q), `${name}: ${JSON.stringify([p, q])}`);
        if (corner) assert.ok(apart(p, corner), `${name} ${i}: in the music corner`);
      }
      for (const p of taps) assert.ok(p.x1 - p.x0 >= min && p.y1 - p.y0 >= min, `${name}: ${JSON.stringify(p)}`);
    };
    for (const L of [a, a3, last, c]) {
      check([L.one, L.book, L.tick], [L.tick]);
      check([...L.two, L.book, L.tick], []);
    }
    check([], [a.pages[0], ...a3.pages, last.pages[1], ...c.pages]);
    const row = [c.words.The, c.pages[0], c.words.is, c.pages[1], c.words.the, c.pages[2]];
    row.forEach((p, i) => { if (i) assert.ok(p.x0 > row[i - 1].x1, `${name}: the sentence runs left to right`); });
    check([b.book, ...b.cards], b.cards);
    for (const L of [a, a3, last, b, c]) for (const p of L.pages) assert.ok(p.x0 > L.book.x0 && p.x1 < L.book.x1 && p.y0 > L.book.y0 && p.y1 < L.book.y1, name);
    for (const L of [a, a3, last, b, c]) assert.ok(L.dots.y + L.dots.r <= L.book.y0, `${name}: the dots are above the book`);
  }
});

test('the grown-up has a line for every moment, short enough for the top of a phone', () => {
  const map = letterRound(1, 'map', [3, 1, 1]), cat = readRound('cat');
  assert.equal(flipNote(1, map), 'Say “map”. What sound is first?');
  assert.equal(flipNote(1, map, { made: ['t', 'ap'] }), 'That is “tap”. We want “map”');
  assert.equal(flipNote(2, readRound('map')), 'Say “mmm … ap”. Which one is it?');
  assert.equal(flipNote(2, cat, { made: 'hat' }), 'That is “hat”. Say “c … at”');
  assert.equal(flipNote(2, cat, { won: true }), 'Say it together: “cat”');
  assert.equal(flipNote(3, letterRound(3, 'can', [1, 1, 3])), 'Say “can”. What sound is last?');
  assert.equal(flipNote(3, letterRound(3, 'can', [2, 1, 2])), 'Say “can”. What sounds are in it?');
  assert.equal(flipNote(4, letterRound(4, 'hut', [1, 2, 1])), 'Say “hut”. What sound is in the middle?');
  assert.equal(sentence(['cat', 'on', 'box']), 'The cat is on the box');
  assert.equal(soundsOut(flipWord('van')), 'vvv … an');
  for (const id of FLIP_LEVELS) {
    const level = flipLevel(id);
    assert.ok(setNote(id, null).length <= 48, id);
    assert.ok(HOWTO[howtoKind(id)]);
    for (let seed = 1; seed < 40; seed++) for (const r of flipPlay(level, {}, seeded(seed))) {
      const made = level === 2 ? r.cards[0].word : r.slots.map((s) => s.options[0]);
      for (const s of [{}, { made }, { won: true }]) { const line = flipNote(level, r, s); assert.ok(line.length <= 48 && !/undefined/.test(line), line); }
    }
  }
});

test('every page, ending and word has its place for a recording', () => {
  for (const level of [1, 2, 3, 4, 5]) for (let seed = 1; seed < 60; seed++) for (const r of flipPlay(level, {}, seeded(seed))) {
    for (const s of r.slots) for (const t of s.options) for (const id of partClips(level, t)) assert.ok(clipById(id), id);
  }
  for (const w of [...FLIP_WORDS.map((x) => x.word), 'the', 'is']) assert.ok(clipById(wordClip(w)), w);
  for (const end of FLIP_ENDS) assert.equal(clipById(`flip-end-${end}`).words, end);
  assert.deepEqual(partClips(3, 'ca'), ['sound-c', 'sound-a']);
  assert.equal(clipById('flip-word-map').words, 'map');
});

test('the toy blocks open the five steps, all always open; back and the end lead there, then to the room', () => {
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
