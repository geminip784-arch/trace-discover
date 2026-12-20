// Run: node --test tests/pr-h.test.js
// PR H: the bug sweep. The pure parts: the grown-up's line inside a tall board
// (fix 2), word labels never under 14 px and on two lines when they still do
// not fit (fix 3), Memory's clay cards on a phone (fix 4), Odd one out's dots
// below the game's line (fix 5), the dot-to-dot picture above the crayons
// (fix 7) and the crayon drawer on a very short screen (fix 9).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tallNotePlace, NOTE_H, NOTE_H_TIGHT } from '../src/board.js';
import { splitWord, fitLabel, WORD_MIN } from '../src/word-fit.js';
import { phoneArea, oddLayout, memoryLayout, ODD_PHONE, tallBoardH, shortBoardFit } from '../src/phone-layout.js';
import { MEMORY_CARD } from '../src/memory-cards.js';
import { crayonLayout, useDrawer, fitPicture, boxesFor, BOXES } from '../src/drawing.js';
import { SHORT_SIZES } from '../src/rooms.js';

const PHONES = { 's24': [915, 412], 's24-alt': [832, 384], 's24-browser': [826, 324], 'small-android': [640, 360], 'small-safari': [667, 330], 'small-browser': [592, 280] };

test('fix 2: the line sits inside the board, between its top and the top line, or keeps its place', () => {
  const board = { surface: { y: 100 } };
  const p = tallNotePlace(board, 150);
  assert.equal(p.tight, false);
  assert.ok(p.top >= 102 && p.top + NOTE_H <= 148, JSON.stringify(p));
  const t = tallNotePlace(board, 130);
  assert.equal(t.tight, true, 'little room: the compact line');
  assert.ok(t.top >= 102 && t.top + NOTE_H_TIGHT <= 128);
  assert.equal(tallNotePlace(board, 120), null, 'no room: its old place');
  const css = readFileSync('index.html', 'utf8');
  assert.match(css, /#note\.tight \{[^}]*font-size: 15px/);
});

test('fix 3: a word splits at a space or between syllables, with a hyphen', () => {
  assert.deepEqual(splitWord('strawberry'), ['straw-', 'berry']);
  assert.deepEqual(splitWord('lunchbox'), ['lunch-', 'box']);
  assert.deepEqual(splitWord('elephant'), ['ele-', 'phant']);
  assert.deepEqual(splitWord('ice cream'), ['ice', 'cream']);
  assert.equal(splitWord('cat'), null);
  for (const w of ['umbrella', 'alligator', 'octopus', 'jellyfish', 'rainbow']) {
    const [a, b] = splitWord(w);
    assert.equal(a.replace(/-$/, '') + b, w);
    assert.ok(a.length >= 3 && b.length >= 2, `${w}: ${a} ${b}`);
  }
});

test('fix 3: a label shrinks to fit, never below 14 px; then it goes onto two lines', () => {
  const lineNeed = (lines) => Math.max(...lines.map((l) => l.length * 10));
  assert.deepEqual(fitLabel({ need: 80, avail: 100, base: 24, word: 'net', lineNeed }), { scale: 1, lines: null });
  const a = fitLabel({ need: 120, avail: 100, base: 24, word: 'yogurt', lineNeed });
  assert.equal(a.lines, null);
  assert.ok(a.scale * 24 >= WORD_MIN && a.scale < 1);
  const b = fitLabel({ need: 200, avail: 70, base: 24, word: 'strawberry', lineNeed });
  assert.deepEqual(b.lines, ['straw-', 'berry']);
  assert.ok(Math.abs(b.scale * 24 - WORD_MIN) < 1e-9, `on two lines at 14 px: ${b.scale * 24} px`);
  const c = fitLabel({ need: 200, avail: 70, base: 22, word: 'cat', lineNeed });
  assert.equal(c.lines, null, 'too short to split: 14 px');
  assert.equal(c.scale, WORD_MIN / 22);
  assert.equal(WORD_MIN, 14);
});

test('fix 4: on every phone Memory\'s clay card is as wide as its word needs where the row has room, its place at least square', () => {
  for (const [dev, [w, h]] of Object.entries(PHONES)) {
    const area = phoneArea(w, h).inner;
    for (const level of [1, 2, 3]) {
      const L = memoryLayout(area, level);
      for (const s of L.slots) {
        assert.ok(s.x1 - s.x0 >= s.y1 - s.y0 - 1e-9, `${dev} ${level}: at least square`);
        assert.ok(s.face <= s.x1 - s.x0 + 1e-9 && s.face >= 0.74 * L.card - 1e-9, `${dev} ${level}: its card fits its place`);
      }
      // The S24 (installed) has room for the longest word at 22 px on every level.
      if (dev === 's24') assert.ok(L.slots[0].face >= MEMORY_CARD.phoneWord - 1e-9, `${dev} ${level}: ${L.slots[0].face}`);
    }
  }
});

test('fix 5: Odd one out\'s dots stand dotDrop px below the board\'s top, the rule picture below them', () => {
  for (const [dev, [w, h]] of Object.entries(PHONES)) {
    const O = oddLayout(phoneArea(w, h).inner);
    assert.ok(O.dots.y - O.dots.r >= ODD_PHONE.dotDrop - ODD_PHONE.dotR - 1e-9, dev);
    assert.ok(O.rule.y - O.rule.size / 2 >= O.dots.y + O.dots.r + 4, `${dev}: the rule picture clear of the dots`);
  }
});

test('fix 7: on a short screen the dot-to-dot picture ends above the crayons; the tablet keeps its picture', () => {
  for (const [dev, [w, h]] of Object.entries(PHONES)) {
    const bh = tallBoardH(w, h);
    const s = shortBoardFit(w, h, { w: 1280, h: bh }).s;
    const fit = crayonLayout(s, 12, SHORT_SIZES.object, bh);
    const top = useDrawer(fit) ? bh : fit.top;
    for (const things of [['house'], ['car', 'building']]) {
      const f = fitPicture(boxesFor(things), top, { scene: things.length > 1 });
      const bottom = things.length > 1 ? 12 + (628 - 12) * f.k : Math.max(...f.boxes.map((b) => b.y + b.size));
      assert.ok(bottom <= top - 6 + 1e-6, `${dev} ${things}: ${bottom} > ${top}`);
      assert.ok(f.k > 0.5, `${dev}: the picture stays big (${f.k.toFixed(2)})`);
    }
  }
  // Room enough: nothing moves.
  assert.equal(fitPicture(BOXES.one, 640).k, 1);
  assert.deepEqual(fitPicture(BOXES.one, 640).boxes, BOXES.one);
});

test('fix 9: the crayon drawer only where the crayons would need three rows (the smallest phone in a browser tab)', () => {
  const drawerOn = Object.entries(PHONES).filter(([, [w, h]]) => {
    const bh = tallBoardH(w, h);
    return useDrawer(crayonLayout(shortBoardFit(w, h, { w: 1280, h: bh }).s, 12, SHORT_SIZES.object, bh));
  }).map(([d]) => d);
  assert.deepEqual(drawerOn, ['small-browser']);
  assert.equal(useDrawer(crayonLayout(0.875)), false, 'the tablet: one row');
});
