// board-pages.js — a letter board's tiles cut into pages and put on the board
// (Slice 5S; moved out of src/screens.js in PR I). On a phone the tiles come in
// pages of a fixed grid (src/phone-layout.js boardPageGrid), with a next-page
// tile; the tablet keeps one page with everything.

import { boardPageGrid, boardPages } from './phone-layout.js';

// The board's items (every tile, in board order) cut into pages on a w x h screen.
// Returns { pages, phoneGrid } (phoneGrid null: one page, the tablet's grid).
export function boardPagesFor(items, w, h) {
  const phoneGrid = boardPageGrid(w, h);
  return { pages: boardPages(items, phoneGrid), phoneGrid };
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
  } else grid.append(...pages[0]);
}

// How many places the clay board's grid is sized for: its tiles.
export const tileCount = (grid) => grid.children.length;
