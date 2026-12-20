// memory-cards.js — pure functions only. No DOM, no storage, no audio.
// Memory's cards on the board (Slice 5N; moved out of src/games.js in PR H):
// each card's box in board units (1280 x 640, src/games.js BOARD) on the tablet
// and the iPads, and the card a tap lands on. A phone's grid is src/phone-layout.js
// memoryLayout. The game's rules (MEMORY, the deal, turning cards) stay in games.js.

import { MEMORY, BOARD, hitCard } from './games.js';

// A card's side for a level: as big as fits its grid in the card area, never above maxCard.
export function memoryCardSize(level, m = MEMORY) {
  const { rows, cols } = m.layouts[level];
  const h = m.area.y1 - m.area.y0;
  return Math.min(m.maxCard, (h - (rows - 1) * m.gap) / rows, (BOARD.w - 80 - (cols - 1) * m.gap) / cols);
}

// Every card's box, in slot order (row by row, left to right), centred on the board.
export function memoryCards(level) {
  const { rows, cols } = MEMORY.layouts[level];
  const c = memoryCardSize(level);
  const w = cols * c + (cols - 1) * MEMORY.gap;
  const h = rows * c + (rows - 1) * MEMORY.gap;
  const x0 = (BOARD.w - w) / 2;
  const y0 = MEMORY.area.y0 + (MEMORY.area.y1 - MEMORY.area.y0 - h) / 2;
  return [...Array(rows * cols).keys()].map((slot) => {
    const x = x0 + (slot % cols) * (c + MEMORY.gap);
    const y = y0 + Math.floor(slot / cols) * (c + MEMORY.gap);
    return { slot, x0: x, y0: y, x1: x + c, y1: y + c };
  });
}

// The card a tap lands on: inside a card (a tap in a gap between cards is nothing).
// `cards`: the boxes (memoryCards, or on a phone src/phone-layout.js memoryLayout's slots).
export const hitMemory = (point, level, cards = memoryCards(level)) => hitCard(point, cards, 0)?.slot ?? null;
