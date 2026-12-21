// Run: node --test tests/pr-i.test.js
// PR I: the 7-inch tablet (1024 x 600 installed, 1024 x 530 in a browser tab)
// and the drawing book in clay. The pure parts: the Urdu board's pages of 88 px
// tiles where one page cannot hold them, the narrow-screen rule for word labels,
// a dot-to-dot picture fitted above two rows of crayons, and the device sizes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { boardSpace, boardGrid, tallBoardPages, MIN_TILE } from '../src/session.js';
import { boardPages } from '../src/phone-layout.js';
import { isNarrow, isShort, NARROW_TABLET } from '../src/render.js';
import { crayonLayout, fitPicture, boxesFor, LEVELS, levelPictures } from '../src/drawing.js';
import { boardFit } from '../src/games.js';

const SMALL_TABLET = [[1024, 600], [1024, 530]];
const BIG = [[1280, 800], [1280, 626], [1180, 820], [1133, 744]]; // the Galaxy Tab and the iPads
const TILES = { urdu: 41, abc: 28, num: 22 }; // every tile of a board page, the extra tiles too

test('the device check has the small tablet, installed and in a browser tab', () => {
  const D = createRequire(import.meta.url)('../tools/device-checks.cjs');
  const small = D.DEVICES.filter((d) => d.id === 'small-tablet');
  assert.deepEqual(small.map((d) => [d.o, d.w, d.h]), [['landscape-full', 1024, 600], ['landscape-browser', 1024, 530]]);
  for (const d of small) assert.ok(!isShort(d.h) && isNarrow(d.w), `${d.o}: taller than SHORT_SCREEN, narrower than an iPad`);
});

test('isNarrow: only the small tablet (and phones), never the Galaxy Tab or an iPad held sideways', () => {
  for (const [w] of SMALL_TABLET) assert.equal(isNarrow(w), true);
  for (const [w] of BIG) assert.equal(isNarrow(w), false);
  assert.equal(NARROW_TABLET, 1100);
});

test('a letter board on the small tablet: pages of tiles at 88 px or more; the tablet and iPads keep one page', () => {
  for (const [w, h] of SMALL_TABLET) {
    for (const [book, n] of Object.entries(TILES)) {
      const s = boardSpace(w, h, book);
      const grid = tallBoardPages(book, n, s.w, s.h);
      const pages = boardPages(Array.from({ length: n }, (_, i) => i), grid);
      if (!grid) {
        assert.ok(boardGrid(book, n, s.w, s.h).size >= MIN_TILE, `${book} ${w}x${h}: one page at 88+`);
        continue;
      }
      // A full page (its tiles and the next-page tile) sets every page's tile size.
      const size = boardGrid(book, pages[0].length + 1, s.w, s.h).size;
      assert.ok(size >= MIN_TILE, `${book} ${w}x${h}: ${size} px`);
      assert.equal(pages.flat().length, n, 'every tile on a page');
    }
    const s = boardSpace(w, h, 'urdu');
    assert.ok(tallBoardPages('urdu', 41, s.w, s.h), `the Urdu board is paged on ${w}x${h}`);
  }
  for (const [w, h] of BIG) {
    for (const [book, n] of Object.entries(TILES)) {
      const s = boardSpace(w, h, book);
      assert.equal(tallBoardPages(book, n, s.w, s.h), null, `${book} ${w}x${h}: unchanged`);
    }
  }
});

test('a dot-to-dot picture fits above two rows of crayons on the small tablet; one row on the tablet needs no fit', () => {
  for (const [w, h] of SMALL_TABLET) {
    const { s } = boardFit(w, h);
    const c = crayonLayout(s);
    assert.equal(c.rows, 2);
    for (const level of LEVELS) for (const p of levelPictures(level)) {
      const f = fitPicture(boxesFor(p.things), c.top, { scene: p.things.length > 1 });
      for (const b of f.boxes) assert.ok(b.y + b.size <= c.top, `${p.id} ends above the crayons`);
    }
  }
  const one = crayonLayout(boardFit(1280, 800).s);
  assert.equal(one.rows, 1);
  for (const level of LEVELS) for (const p of levelPictures(level)) {
    assert.ok(Math.max(...boxesFor(p.things).map((b) => b.y + b.size)) <= one.top, `${p.id}: the tablet is unchanged`);
  }
});

test('the drawing book menu is clay: the play table and the clay card; no flat teal or white tiles', () => {
  const css = readFileSync('index.html', 'utf8');
  const block = css.slice(css.indexOf('PR I: the Drawing book\'s menu in clay'));
  assert.match(block, /\.view-drawing \{ background: [^}]*play-table\.webp/);
  assert.match(block, /border-image: url\(assets\/art\/ui\/card-front\.webp\) 72 fill/);
  assert.match(read('src/drawing-menu.js'), /export function drawDrawingMenu/);
});

function read(f) { return readFileSync(f, 'utf8'); }
