// board-pages.js — a letter board's tiles cut into pages and put on the board
// (Slice 5S; moved out of src/screens.js in PR I). On a phone the tiles come in
// pages of a fixed grid (src/phone-layout.js boardPageGrid), with a next-page
// tile; the tablet keeps one page with everything.

import { boardPageGrid, boardPages } from './phone-layout.js';
import { boardSpace, tallBoardPages } from './session.js';

// The board's items (every tile, in board order) cut into pages on a w x h screen.
// Returns { pages, phoneGrid } (phoneGrid null: the clay board's own grid).
// PR I: on a small tablet whose board cannot hold every tile at 88 px, pages
// on the clay board too (src/session.js tallBoardPages).
export function boardPagesFor(items, w, h, book) {
  const phoneGrid = boardPageGrid(w, h);
  if (phoneGrid) return { pages: boardPages(items, phoneGrid), phoneGrid };
  const space = boardSpace(w, h, book);
  return { pages: boardPages(items, tallBoardPages(book, items.length, space.w, space.h)), phoneGrid: null };
}

// Puts page `part` into the tile grid. nextTile(part, count, rtl): the next-page tile.
export function fillBoardPage(box, grid, { pages, phoneGrid, part, rtl, nextTile }) {
  if (phoneGrid) {
    box.classList.add('phone-board');
    // The top row stops short of the music corner (top right): empty places
    // there. Urdu fills its rows right to left, so they come first.
    const gaps = Array.from({ length: phoneGrid.cols - phoneGrid.topCols }, () => Object.assign(document.createElement('div'), { className: 'tile-gap' }));
    const shown = [...pages[part]];
    if (pages.length > 1) shown.push(nextTile(part, pages.length, rtl));
    if (rtl) grid.append(...gaps, ...shown);
    else grid.append(...shown.slice(0, phoneGrid.topCols), ...gaps, ...shown.slice(phoneGrid.topCols));
  } else if (pages.length > 1) {
    // PR I: a small tablet's paged clay board: every page's tiles the size of a full page's.
    grid.append(...pages[part], nextTile(part, pages.length, rtl));
    grid.dataset.places = String(pages[0].length + 1);
  } else grid.append(...pages[0]);
}

// How many places the clay board's grid is sized for: its tiles (PR I: or, on a
// small tablet's paged board, a full page's places, so the last page's tiles match).
export const tileCount = (grid) => Math.max(grid.children.length, Number(grid.dataset.places) || 0);
