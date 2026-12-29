// PR F (F2): every game shows how to play. The first time she opens a kind of
// game Jugnu shows the action once, every game screen has the round "?" button
// (it shows the demo again), every thing she must recognize has its word under
// it, and all game text is at least 22 px. Visual demo and text only: no speech
// synthesis, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOWTO, HOWTO_KINDS, howtoKind, firstTime, markSeen, itemWord, memoryDemoPair, LABEL_MIN_PX } from '../src/howto.js';
import { GAMES, GAME_KINDS } from '../src/games.js';
import { DETECTIVE_GAMES } from '../src/detective.js';
import { SHARED_KEYS } from '../src/children.js';
import { HOWTO_KEY } from '../src/storage.js';
import { ICONS } from '../src/art.js';
import { setNote } from '../src/notes.js';
import * as G from '../data/games.js';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const html = read('index.html');
const DETECTIVE = DETECTIVE_GAMES;

test('every kind of game, and Dot Detective, has a demo and a line for a grown-up', () => {
  for (const kind of [...GAME_KINDS, 'detective']) {
    assert.ok(HOWTO[kind], `${kind} has a demo`);
    assert.ok(HOWTO_KINDS.includes(kind));
  }
  for (const id of [...GAMES, ...DETECTIVE]) {
    const kind = howtoKind(id);
    assert.ok(HOWTO[kind], `${id} -> ${kind}`);
    const line = setNote(id, kind === 'detective' ? null : kind);
    assert.ok(line && line.length <= 48, `${id}: a short line (${line})`);
  }
});

test('the demo plays by itself only the first time a kind is opened', () => {
  assert.equal(firstTime([], 'sort'), true);
  const seen = markSeen([], 'sort');
  assert.deepEqual(seen, ['sort']);
  assert.equal(firstTime(seen, 'sort'), false);
  assert.equal(firstTime(seen, 'match'), true);
  assert.equal(markSeen(seen, 'sort'), seen);
  assert.equal(firstTime([], 'not-a-game'), false);
  // Saved per child: td.howto is not a device setting.
  assert.equal(HOWTO_KEY, 'td.howto');
  assert.ok(!SHARED_KEYS.includes(HOWTO_KEY));
});

test('every game screen runs the demo on the first open and has the "?" button that shows it again', () => {
  const shell = read('src/screens.js');
  const games = read('src/games-view.js');
  assert.match(games, /firstTime\(seen, kind\)/);
  assert.match(games, /saveHowto\(markSeen\(readHowto\(\), kind\)\)/);
  assert.match(shell, /els\.showme\.innerHTML = screen === 'play' \? ICONS\.help : ICONS\.showMe/);
  assert.match(shell, /els\.showme\.hidden = !shown\.showme/); // src/screen-parts.js: game screens only
  assert.ok(ICONS.help.includes('<path') && !ICONS.help.includes('<text'), 'the "?" is drawn, not typed');
  // The button is one place on every game screen (index.html #showme).
  assert.match(html, /<button id="showme" class="btn"/);
  for (const f of ['match', 'path', 'sort', 'odd', 'missing', 'memory', 'numbers-game', 'detective-game', 'scene']) {
    assert.match(read(`src/${f}.js`), /showMe[,:(]/, `${f} has a demo`);
  }
});

test('Memory\'s demo turns two cards that are the same; never one she has matched', () => {
  const deal = { cards: [{ slot: 0, pic: 'cat' }, { slot: 1, pic: 'egg' }, { slot: 2, pic: 'cat' }, { slot: 3, pic: 'egg' }] };
  assert.deepEqual(memoryDemoPair(deal, { up: [], matched: [] }), [0, 2]);
  assert.deepEqual(memoryDemoPair(deal, { up: [], matched: [0, 2] }), [1, 3]);
  assert.equal(memoryDemoPair(deal, { up: [], matched: [0, 1, 2, 3] }), null);
  assert.equal(memoryDemoPair(deal, { up: [1, 2], matched: [] }), null);
});

test('every thing she has to recognize has a short word', () => {
  const ids = new Set();
  for (const s of Object.values(G.SORT_SETS)) for (const b of s) { ids.add(b.id); b.things.forEach((t) => ids.add(t)); }
  Object.keys(G.ODD_THINGS).forEach((i) => ids.add(i));
  for (const [a, v] of Object.entries(G.ANIMALS)) { ids.add(a); ids.add(v.home); }
  for (const [f, v] of Object.entries(G.FURNITURE)) { ids.add(f); ids.add(v.home); }
  for (const [c, v] of Object.entries(G.COLORS)) { ids.add(c); v.things.forEach((t) => ids.add(t)); }
  for (const [c, v] of Object.entries(G.SHAPES)) { ids.add(c); v.things.forEach((t) => ids.add(t)); }
  Object.keys(G.MISSING_PICTURES).forEach((i) => ids.add(i));
  for (const id of ids) {
    const w = itemWord(id);
    assert.ok(typeof w === 'string' && w.length > 0 && w.length <= 16, `${id}: "${w}"`);
    assert.ok(/^[A-Za-z][A-Za-z -]*$/.test(w), `${id}: "${w}" reads as a word`);
  }
  assert.equal(itemWord('ball-red'), 'red ball');
  assert.equal(itemWord('tshirt'), 'T-shirt');
  assert.equal(itemWord('living'), 'living room');
});

test('every game puts the words under its pictures', () => {
  for (const f of ['match', 'sort', 'odd', 'path']) assert.match(read(`src/${f}.js`), /labelItem\(/, f);
  assert.match(read('src/memory.js'), /mm-word/);
  assert.match(read('src/missing.js'), /svg-word/);
  assert.match(read('src/detective-game.js'), /dataset\.word = pictureOf\(id\)\.word/);
  assert.match(read('src/games-view.js'), /words: true, \/\/ PR F \(F2\)/); // I spy
});

test('all game text is at least 22 px on screen, whatever the board\'s scale', () => {
  assert.equal(LABEL_MIN_PX, 22);
  const px = (re) => Number(html.match(re)?.[1]);
  assert.ok(px(/#note\.game \{ font-size: (\d+)px/) >= LABEL_MIN_PX, 'the line');
  // The labels are sized against the board's scale (--bs), so they never shrink with it.
  // PR G: --wf is 1 unless a word is wider than its card; then it shrinks to fit (howto-view.js fitWordLabel).
  assert.ok(px(/font: 600 calc\((\d+)px \* var\(--wf, 1\) \/ var\(--bs, 1\)\)\/1\.25 Fredoka/) >= LABEL_MIN_PX, 'the labels');
  assert.ok(px(/\.mm-word \{[^}]*font-size: calc\((\d+)px \* var\(--wf, 1\) \/ var\(--bs, 1\)\)/) >= LABEL_MIN_PX, 'Memory\'s words');
  assert.ok(px(/\.svg-word \{ font: 600 calc\((\d+)px \/ var\(--bs, 1\)\)/) >= LABEL_MIN_PX, 'Missing piece\'s words');
  assert.ok(px(/\.wt-tile \.sc-word \{[^}]*font-size: (\d+)px/) >= LABEL_MIN_PX, 'I spy\'s words');
  assert.match(read('src/match.js'), /setProperty\('--bs', String\(s\)\)/);
});

test('visual demo and text only: no speech synthesis, no network, no keys', () => {
  for (const f of ['src/howto.js', 'src/howto-view.js']) {
    const src = read(f);
    assert.doesNotMatch(src, /speechSynthesis|SpeechSynthesisUtterance|fetch\(|XMLHttpRequest|https?:\/\/|api[_-]?key/i, f);
  }
});
