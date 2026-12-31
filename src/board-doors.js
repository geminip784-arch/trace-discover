// board-doors.js — the tiles after a letter board's characters that open a page of
// games (moved out of src/screens.js): the Urdu board's magnifying glass, the 123 board's rabbit,
// the ABC board's two ducks.

import { hasDetective, hasNumbers, hasCases, CASES_GAME } from './session.js';
import { detectiveTile } from './detective-menu.js';
import { numbersTile } from './numbers-screen.js';
import { casesTile } from './cases-game.js';
import { readGameStars } from './storage.js';

// book: the board's. pick(tile, event): a tile was tapped (src/screens.js).
// newGameStar: the game whose star she has just earned.
export function boardDoors(book, { pick, newGameStar = null }) {
  const doors = [];
  // Slice 10F: opens Dot Detective.
  if (hasDetective(book)) doors.push(detectiveTile((el) => pick(el, { type: 'openDetective' })));
  // Opens the Numbers page.
  if (hasNumbers(book)) doors.push(numbersTile((el) => pick(el, { type: 'openNumbers' })));
  // Opens Big and small letters; one game, so its star shows here.
  if (hasCases(book)) doors.push(casesTile((el) => pick(el, { type: 'openCases' }), readGameStars().includes(CASES_GAME) ? { fresh: newGameStar === CASES_GAME } : null));
  return doors;
}
