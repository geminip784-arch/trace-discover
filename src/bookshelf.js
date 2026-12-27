// bookshelf.js — pure functions only. No DOM, no storage, no audio.
// The little lessons' bookcase (the reading corner): where each book stands on its two shelves.
// Its picture is assets/art/backdrops/room-reading-corner.webp; the books are data/lesson-books.js.

import { minTarget } from './rooms.js';

export const CASE = { backdrop: 'assets/art/backdrops/room-reading-corner.webp', size: [1920, 1080] };
// px of the picture, measured: a shelf's inside from left to right, the line the books stand on, and the
// shelf's height above that line. The yellow cushion covers the lower shelf's right end from x 1365.
export const SHELVES = [
  { x0: 462, x1: 1456, floor: 562, h: 186, free: 1456 },
  { x0: 462, x1: 1456, floor: 800, h: 180, free: 1365 },
];
// Places on a shelf, side by side with no gap, so that every place is one big tap target.
export const PER_SHELF = 7;
const STEP = (SHELVES[0].x1 - SHELVES[0].x0) / PER_SHELF;
// On a small screen the bookcase comes closer, until a book's place is as wide as a tap target must be.
export const shelfZoom = (w, h) => Math.max(1, (1.02 * minTarget(h)) / (STEP * Math.max(w / CASE.size[0], h / CASE.size[1])));

// The books on the shelves, left to right, the top shelf first. ids: the ready lessons, in order;
// books: { id: [w, h] }. Returns [{ id, place, box }], both [x, y, w, h] in picture px: `place` is what takes a
// tap, `box` the book itself, in its middle, standing on the shelf. Books past the shelves' places are left out.
export function shelfPlaces(ids, books) {
  const places = [];
  for (const { x0, floor, h, free } of SHELVES) {
    for (let k = 0; k < PER_SHELF && x0 + (k + 1) * STEP <= free; k++) places.push([x0 + k * STEP, floor - h, STEP, h]);
  }
  return places.slice(0, ids.length).map((place, i) => {
    const [w, h] = books[ids[i]];
    return { id: ids[i], place, box: [place[0] + (place[2] - w) / 2, place[1] + place[3] - h, w, h] };
  });
}
