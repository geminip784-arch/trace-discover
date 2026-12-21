// memory-cards.js — pure functions only. No DOM, no storage, no audio.
// Memory's cards on the board (Slice 5N; moved out of src/games.js in PR H):
// each card's box in board units (1280 x 640, src/games.js BOARD) on the tablet
// and the iPads, and the card a tap lands on. A phone's grid is src/phone-layout.js
// memoryLayout. The game's rules (MEMORY, the deal, turning cards) stay in games.js.

import { MEMORY, BOARD, hitCard } from './games.js';

// A card's height for a level: as big as fits its grid in the card area, never above maxCard.
// (Its place is this wide too, or wider for its clay card: memoryCards.)
export function memoryCardSize(level, m = MEMORY) {
  const { rows, cols } = m.layouts[level];
  const h = m.area.y1 - m.area.y0;
  return Math.min(m.maxCard, (h - (rows - 1) * m.gap) / rows, (BOARD.w - 80 - (cols - 1) * m.gap) / cols);
}

// PR H: the clay card inside its place. `aspect`: its width : height when its
// word has room, as before (0.74 of a square place; the picture,
// assets/art/ui/card-front.webp, is 351 x 480). `word`: the least card width, in units, for the longest word
// on a Memory card ("lunchbox", 115 px at its normal 22 px with its pill's
// padding) at the smallest board scale (the iPad mini, 0.76), with the card's
// clay edge: 160. `phoneWord`: the same on a phone (1 unit = 1 px): 124.
// A card is never wider than its column allows; a place is at least square.
export const MEMORY_CARD = { aspect: 0.74, word: 160, phoneWord: 124 };

// The clay card's width for a card `h` tall, with at most `room` across.
export const memoryFaceWidth = (h, room, word = MEMORY_CARD.word, c = MEMORY_CARD) => Math.min(room, Math.max(c.aspect * h, word));

// The room across for one card of a level (its columns across the board, less the edges and gaps).
const columnRoom = (cols, m = MEMORY) => (BOARD.w - 80 - (cols - 1) * m.gap) / cols;

// Every card's place, in slot order (row by row, left to right), centred on the
// board: as tall as memoryCardSize, and as wide as its clay card (`face`, PR H)
// or as tall, whichever is wider.
export function memoryCards(level) {
  const { rows, cols } = MEMORY.layouts[level];
  const c = memoryCardSize(level);
  const face = memoryFaceWidth(c, columnRoom(cols));
  const cw = Math.max(c, face);
  const w = cols * cw + (cols - 1) * MEMORY.gap;
  const h = rows * c + (rows - 1) * MEMORY.gap;
  const x0 = (BOARD.w - w) / 2;
  const y0 = MEMORY.area.y0 + (MEMORY.area.y1 - MEMORY.area.y0 - h) / 2;
  return [...Array(rows * cols).keys()].map((slot) => {
    const x = x0 + (slot % cols) * (cw + MEMORY.gap);
    const y = y0 + Math.floor(slot / cols) * (c + MEMORY.gap);
    return { slot, x0: x, y0: y, x1: x + cw, y1: y + c, face };
  });
}

// The card a tap lands on: inside a card (a tap in a gap between cards is nothing).
// `cards`: the boxes (memoryCards, or on a phone src/phone-layout.js memoryLayout's slots).
export const hitMemory = (point, level, cards = memoryCards(level)) => hitCard(point, cards, 0)?.slot ?? null;
