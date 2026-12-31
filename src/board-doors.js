// board-doors.js — the tiles after a letter board's characters that open a page of
// games (moved out of src/screens.js): the Urdu board's magnifying glass, the 123 board's rabbit.

import { hasDetective, hasNumbers } from './session.js';
import { detectiveTile } from './detective-menu.js';
import { numbersTile } from './numbers-screen.js';

// book: the board's. pick(tile, event): a tile was tapped (src/screens.js).
export function boardDoors(book, { pick }) {
  const doors = [];
  // Slice 10F: opens Dot Detective.
  if (hasDetective(book)) doors.push(detectiveTile((el) => pick(el, { type: 'openDetective' })));
  // Opens the Numbers page.
  if (hasNumbers(book)) doors.push(numbersTile((el) => pick(el, { type: 'openNumbers' })));
  return doors;
}
