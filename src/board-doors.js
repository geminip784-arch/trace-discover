// board-doors.js — the tiles after a letter board's characters that open a page of
// games (moved out of src/screens.js): the Urdu board's magnifying glass, the 123 board's rabbit,
// and its clock, the ABC board's two ducks.

import { hasDetective, hasNumbers, hasCases, hasTelling, CASES_GAME, TELLING_GAME } from './session.js';
import { detectiveTile } from './detective-menu.js';
import { numbersTile } from './numbers-screen.js';
import { casesTile } from './cases-game.js';
import { tellingTile } from './telling-game.js';
import { readGameStars } from './storage.js';

// book: the board's. pick(tile, event): a tile was tapped (src/screens.js).
// newGameStar: the game whose star she has just earned.
export function boardDoors(book, { pick, newGameStar = null }) {
  const doors = [];
  // Slice 10F: opens Dot Detective.
  if (hasDetective(book)) doors.push(detectiveTile((el) => pick(el, { type: 'openDetective' })));
  // Opens the Numbers page.
  if (hasNumbers(book)) doors.push(numbersTile((el) => pick(el, { type: 'openNumbers' })));
  // One game each, so its star shows here: Telling the time, and Big and small letters.
  const star = (game) => (readGameStars().includes(game) ? { fresh: newGameStar === game } : null);
  if (hasTelling(book)) doors.push(tellingTile((el) => pick(el, { type: 'openTelling' }), star(TELLING_GAME)));
  if (hasCases(book)) doors.push(casesTile((el) => pick(el, { type: 'openCases' }), star(CASES_GAME)));
  return doors;
}
