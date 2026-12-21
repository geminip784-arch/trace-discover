// Run: node --test tests/pr-i.test.js
// PR I: the 7-inch tablet (1024 x 600 installed, 1024 x 530 in a browser tab)
// and the drawing book in clay. The pure parts: the Urdu board's pages of 88 px
// tiles where one page cannot hold them, the narrow-screen rule for word labels,
// the device sizes; the paper (board-paper between the button columns), the
// crayon box (every crayon a full tap area: 88 px, 64 on a short screen), and
// the whole dot-to-dot picture fitted onto the paper.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { boardSpace, boardGrid, tallBoardPages, MIN_TILE } from '../src/session.js';
import { boardPages } from '../src/phone-layout.js';
import { isNarrow, isShort, NARROW_TABLET } from '../src/render.js';
import { crayonBox, CRAYON_BOX, fitPicture, boxesFor, BOXES, LEVELS, levelPictures } from '../src/drawing.js';
import { paperPlace, BOARD_SLICES } from '../src/board.js';
import { BOARD_ART } from '../data/boards.js';
import { shortColumn, minTarget } from '../src/rooms.js';
import { CRAYONS } from '../data/drawings.js';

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

// Every size the device check opens, w x h.
const SIZES = [[1280, 800], [1280, 626], [1180, 820], [1133, 744], [1024, 600], [1024, 530], [932, 430], [915, 412],
  [832, 384], [826, 324], [667, 375], [667, 330], [640, 360], [592, 280]];

test('the paper is board-paper, cut by hand like the blackboard, and fills the space between the button columns', () => {
  assert.ok(BOARD_ART.paper, 'npm run art made board-paper');
  assert.match(BOARD_ART.paper.file, /board-paper\.webp$/);
  assert.deepEqual(BOARD_SLICES.paper.props, []);
  for (const [w, h] of SIZES) {
    const p = paperPlace(w, h);
    const col = isShort(h) ? shortColumn(h) : 124;
    // Its frame between the columns, and as wide or as tall as it can be.
    assert.ok(p.inner.x > col && p.inner.x + p.inner.w < w - col, `${w}x${h}: the paper between the columns`);
    assert.ok(p.inner.y > 0 && p.inner.y + p.inner.h < h, `${w}x${h}: on screen`);
    const wide = Math.abs(w - 2 * col - (p.pieces.reduce((r, q) => Math.max(r, q.x + q.w), 0) - Math.min(...p.pieces.map((q) => q.x))));
    const tall = Math.abs(h - (p.pieces.reduce((r, q) => Math.max(r, q.y + q.h), 0) - Math.min(...p.pieces.map((q) => q.y))));
    assert.ok(Math.min(wide, tall) <= 20, `${w}x${h}: fills the room (${wide.toFixed(0)}, ${tall.toFixed(0)} px over)`);
  }
});

test('the crayon box: 12 crayons in their order, 6 x 2 on a taller screen, every tap area at least the screen\'s minimum', () => {
  assert.equal(CRAYONS.length, 12);
  for (const [w, h] of SIZES) {
    const p = paperPlace(w, h);
    const min = minTarget(h);
    const b = crayonBox({ w: p.inner.w, h: h - 16 }, min);
    if (!isShort(h)) assert.deepEqual([b.cols, b.rows], [6, 2], `${w}x${h}`);
    assert.ok(b.cell.w >= min && b.cell.h >= min, `${w}x${h}: ${b.cell.w} x ${b.cell.h}`);
    assert.ok(b.w <= p.inner.w && b.h <= h - 16, `${w}x${h}: the box fits over the paper`);
    // In order, all the same size, in line, none on another.
    b.slots.forEach((s, i) => {
      assert.equal(s.x, CRAYON_BOX.pad + (i % b.cols) * (b.cell.w + CRAYON_BOX.gap));
      assert.equal(s.y, CRAYON_BOX.pad + Math.floor(i / b.cols) * (b.cell.h + CRAYON_BOX.gap));
    });
  }
  // A short screen takes the grid that keeps 64 px: 4 x 3 where 6 x 2 does not fit.
  assert.deepEqual((({ cols, rows }) => [cols, rows])(crayonBox({ w: 380, h: 260 }, 64)), [4, 3]);
});

test('a dot-to-dot picture fits whole on the paper on every screen, centred; where it fits it keeps its size', () => {
  for (const [w, h] of SIZES) {
    const p = paperPlace(w, h);
    const units = Math.round(p.inner.h / (p.inner.w / 1280));
    for (const level of LEVELS) for (const pic of levelPictures(level)) {
      const scene = pic.things.length > 1;
      const f = fitPicture(boxesFor(pic.things), units, { scene });
      assert.ok(f.k <= 1 && f.k > 0.5, `${w}x${h} ${pic.id}: k ${f.k}`);
      for (const b of f.boxes) assert.ok(b.y >= 0 && b.y + b.size <= units + 1e-6, `${w}x${h} ${pic.id}: on the paper`);
    }
  }
  assert.equal(fitPicture(BOXES.one, 700).k, 1);
});

test('the crayon button: first time per child the box starts open; the crayon rows are gone', () => {
  const paper = read('src/paper.js');
  assert.match(paper, /readDrawBoxSeen\(\)/);
  assert.match(paper, /open: first/);
  assert.doesNotMatch(paper, /createCrayonRow|crayonLayout|useDrawer/);
  assert.doesNotMatch(read('src/drawing.js'), /crayonLayout|useDrawer|CRAYON_FIT|DRAWER_ROWS/);
  assert.doesNotMatch(read('index.html'), /dw-crayons|dw-drawer|dw-tray/);
  assert.match(read('src/storage.js'), /DRAW_BOX_KEY = 'td\.drawBox'/);
});

test('the drawing book menu is clay: the play table and the clay card; no flat teal or white tiles', () => {
  const css = readFileSync('index.html', 'utf8');
  const block = css.slice(css.indexOf('PR I: the Drawing book\'s menu in clay'));
  assert.match(block, /\.view-drawing \{ background: [^}]*play-table\.webp/);
  assert.match(block, /border-image: url\(assets\/art\/ui\/card-front\.webp\) 72 fill/);
  assert.match(read('src/drawing-menu.js'), /export function drawDrawingMenu/);
});

function read(f) { return readFileSync(f, 'utf8'); }
