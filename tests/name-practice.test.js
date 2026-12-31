// Run: node --test tests/name-practice.test.js
// Her name's practice pages (Slice 5L part 3; the boxes replaced by the three
// practice pages, src/practice.js and src/practice-pages.js): the name book's
// pencil, the pages for her name, her name's sticker and page count. The pages'
// own rules (coverage, page 3, resize) are in tests/practice.test.js.
// Every name here is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nameOf, spaceLetters, nameLayout, nameCopyLayout, wrapName, nameRows, NAME_FIT, NAME_ID, TABLET_WIDTH } from '../src/name.js';
import { DEFAULTS, withMinLeeway, MIN_LEEWAY_PX } from '../src/geometry.js';
import { TAIL_LINE } from '../src/render.js';
import { navigate, startScreen, nameTile, charFile, NAME_BOOK } from '../src/session.js';
import { PAGE_ID, isPageSticker, isNamePageSticker, pageSticker, addPageSticker, addNameCard } from '../src/finds.js';
import {
  childStore, savePracticePage, readPages, readFinds, resetName, PAGES_KEY, FINDS_KEY, STARS_KEY,
} from '../src/storage.js';
import { namePageStickerArt, STICKER } from '../src/art.js';
import { family } from './art-colors.js';

const cache = new Map();
const load = (id) => {
  if (!cache.has(id)) cache.set(id, JSON.parse(readFileSync(new URL(`../data/chars/${charFile(id)}.json`, import.meta.url), 'utf8')));
  return cache.get(id);
};
const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

// Made-up names of 3 to 8 letters, and the widest 8 letters a name can have.
const NAMES = ['Ali', 'Zoya', 'Sara', 'Hamza', 'Zainab', 'Ibrahim', 'Muhammad', 'Ommmmmmm'];
const SCREENS = [[1280, 626], [1280, 800]];

// ---------------------------------------------------------------------------
// Entry: the pencil only on a starred name

test('the name book: its pencil tile turns practice mode on and off', () => {
  const book = { screen: NAME_BOOK };
  const on = navigate(book, { type: 'togglePractice' });
  assert.deepEqual(on, { screen: NAME_BOOK, practice: true });
  assert.deepEqual(navigate(on, { type: 'togglePractice' }), book);
  // Leaving the book ends practice mode: back goes to the Learn room (Slice H2), home to the shelf.
  assert.deepEqual(navigate(on, { type: 'back' }), { screen: 'room', room: 'learn' });
  assert.deepEqual(navigate(on, { type: 'home' }), { screen: 'shelf' });
});

test('the pencil badge only on a starred name; without a star the tile is faint (it wiggles)', () => {
  assert.deepEqual(nameTile({ ready: true, star: true, practice: true }), { pencil: true, open: true });
  assert.deepEqual(nameTile({ ready: true, star: false, practice: true }), { pencil: false, open: false });
  assert.deepEqual(nameTile({ ready: false, star: true, practice: true }), { pencil: false, open: false }, 'a name that cannot be written never opens');
  // Outside practice mode: no pencil, and the name opens when it can be written.
  assert.deepEqual(nameTile({ ready: true, star: true }), { pencil: false, open: true });
  assert.deepEqual(nameTile({ ready: true, star: false }), { pencil: false, open: true });
});

test('in practice mode a starred name opens its practice page, and nothing else does', () => {
  const on = { screen: NAME_BOOK, practice: true };
  const page = { screen: 'practice', char: NAME_ID, book: NAME_BOOK };
  assert.deepEqual(navigate(on, { type: 'openPractice', id: NAME_ID, stars: [NAME_ID], ready: true }), page);
  assert.deepEqual(navigate(on, { type: 'openPractice', id: NAME_ID, stars: ['A'], ready: true }), on, 'no star: no page');
  assert.deepEqual(navigate(on, { type: 'openPractice', id: NAME_ID, stars: [NAME_ID], ready: false }), on);
  assert.deepEqual(navigate({ screen: NAME_BOOK }, { type: 'openPractice', id: NAME_ID, stars: [NAME_ID], ready: true }), { screen: NAME_BOOK }, 'practice mode off');
  // In practice mode her tile never opens the rounds or a review.
  assert.deepEqual(navigate(on, { type: 'openName', ready: true }), on);
  // Back leaves the page for the name book, practice mode off; home goes to the shelf.
  assert.deepEqual(navigate(page, { type: 'back' }), { screen: NAME_BOOK });
  assert.deepEqual(navigate(page, { type: 'home' }), { screen: 'shelf' });
  // ?practice=name opens it straight away (for checks).
  assert.deepEqual(startScreen({ practice: 'name', today: '2026-11-20' }), page);
});

// ---------------------------------------------------------------------------
// The pages

test('each page fits names of 3 to 8 letters on both screen sizes, spaced as her rounds', () => {
  for (const [w, h] of SCREENS) {
    for (const raw of NAMES) {
      const flat = spaceLetters(nameOf(raw).letters.map(load));
      const wrapped = wrapName(flat, nameRows(w, h, flat));
      assert.equal(wrapped.rows, 1, `${raw}: one row on the tablet`);
      const width = wrapped.width;
      const pages = [['pages 1 and 2', nameLayout(w, h, width)], ['page 3', nameCopyLayout(w, h, width)]];
      for (const [tag0, L] of pages) {
        const tag = `${raw} ${tag0} at ${w}x${h}`;
        const x0 = L.originX + L.offset * L.unit;
        const x1 = x0 + width * L.unit;
        assert.ok(x0 >= NAME_FIT.left - 1e-6 && x1 <= w - NAME_FIT.right + 1e-6, `${tag}: across ${x0.toFixed(0)}..${x1.toFixed(0)}`);
        assert.ok(L.top >= 0 && L.top + TAIL_LINE * L.unit <= h + 1e-6, `${tag}: the lines fit`);
        const s = withMinLeeway(DEFAULTS, L.unit).stages[1];
        for (const v of [s.startRadius, s.tolerance, s.dotRadius]) assert.ok(v * L.unit >= MIN_LEEWAY_PX - 1e-9, `${tag}: under 45 px`);
      }
      const c = pages[1][1].card;
      assert.ok(c.y >= NAME_FIT.top - 1e-6 && c.y + c.h <= pages[1][1].top + 1e-6, `${raw}: page 3's model above the lines`);
    }
  }
  assert.equal(TABLET_WIDTH, SCREENS[0][0]);
});

test('the shell opens her name\'s practice pages with her spaced letters', () => {
  assert.match(src('writing-screens.js'), /startPractice\(els, \{ id: NAME_ID, letters: nameOf\(readProfile\(\)\.name\)\.letters, manifest, onFinish \}\)/);
  const page = src('practice-pages.js');
  assert.match(page, /const flat = isName \? spaceLetters\(loaded\) : placeLetters\(loaded\);/);
  // Page 1 traces as her name's round 1 (letter by letter), without Jugnu drawing for her.
  assert.match(page, /finishNameLetter\(np, \{ assisted: false \}\)/);
  assert.match(page, /rules: PAGE_ONE_RULES/);
  // Each finished page 3 adds to her name's page count and sticker; never in a review.
  assert.match(page, /if \(state\.page === 3 && !review\) savePracticePage\(id\);/);
});

// ---------------------------------------------------------------------------
// The sticker, the page count and the children

function memoryStore(init = {}) {
  const data = new Map(Object.entries(init));
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
}

test('her name\'s sticker is { pg: "name" } and stores no name', () => {
  assert.equal(PAGE_ID.test(NAME_ID), true);
  assert.deepEqual(pageSticker(NAME_ID), { pg: 'name' });
  assert.equal(isNamePageSticker({ pg: 'name' }), true);
  assert.equal(isNamePageSticker({ pg: 'A' }), false);
  assert.equal(isPageSticker({ pg: 'Sara' }), false, 'never a name');
});

test('each full page adds to the name\'s count; one sticker, at the newest place', () => {
  const store = memoryStore();
  store.setItem(FINDS_KEY, JSON.stringify([{ pg: 'A' }, { o: 'apple' }]));
  assert.equal(savePracticePage(NAME_ID, store), 1);
  assert.equal(savePracticePage('A', store), 1, "A's own count, apart from the name's");
  assert.equal(savePracticePage(NAME_ID, store), 2);
  assert.equal(savePracticePage(NAME_ID, store), 3);
  assert.deepEqual(readPages(store), { name: 3, A: 1 });
  const finds = readFinds(store);
  assert.equal(finds.filter(isNamePageSticker).length, 1, 'one sticker for her name');
  assert.deepEqual(finds.at(-1), { pg: 'name' }, 'at the newest place');
  assert.equal(store.data.get(FINDS_KEY).includes('Sara'), false);
});

test('the name sticker: her name on a lined page, two places wide, the count in a gold badge, never red', () => {
  const one = namePageStickerArt('Sara', 1);
  assert.match(one, /viewBox="0 0 220 120"/, 'two places wide, like her name card');
  assert.match(one, />Sara</);
  assert.match(one, />1</);
  const many = namePageStickerArt('Muhammad', 12);
  assert.match(many, />12</);
  const sheets = (svg) => (svg.match(/<rect /g) ?? []).length;
  assert.equal(sheets(namePageStickerArt('Sara', 3)), 3);
  assert.equal(sheets(namePageStickerArt('Sara', 40)), STICKER.maxSheets);
  assert.equal(namePageStickerArt('<b>', 1).includes('<b>'), false, 'escaped');
  for (const hex of many.match(/#[0-9A-Fa-f]{6}/g)) assert.notEqual(family(hex), 'red', hex);
});

test('two children\'s name pages are kept apart', () => {
  const real = memoryStore();
  const c1 = childStore(real, 'c1');
  const c2 = childStore(real, 'c2');
  savePracticePage(NAME_ID, c1);
  savePracticePage(NAME_ID, c1);
  savePracticePage(NAME_ID, c2);
  assert.deepEqual(readPages(c1), { name: 2 });
  assert.deepEqual(readPages(c2), { name: 1 });
  assert.equal(readFinds(c1).filter(isNamePageSticker).length, 1);
  assert.equal(readFinds(c2).filter(isNamePageSticker).length, 1);
  // Renaming one child clears only that child's name pages and sticker.
  resetName(NAME_ID, c1);
  assert.deepEqual(readPages(c1), {});
  assert.equal(readFinds(c1).some(isNamePageSticker), false);
  assert.deepEqual(readPages(c2), { name: 1 });
});

test('renaming clears the name\'s page count and sticker, never a letter\'s', () => {
  const store = memoryStore();
  store.setItem(PAGES_KEY, JSON.stringify({ name: 4, A: 2 }));
  store.setItem(FINDS_KEY, JSON.stringify(addPageSticker(addNameCard(addPageSticker([{ o: 'apple' }], 'A')), NAME_ID)));
  store.setItem(STARS_KEY, JSON.stringify([NAME_ID, 'A']));
  assert.equal(resetName(NAME_ID, store), true);
  assert.deepEqual(readPages(store), { A: 2 });
  assert.deepEqual(readFinds(store), [{ o: 'apple' }, { pg: 'A' }]);
});
