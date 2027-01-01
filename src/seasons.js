// seasons.js — pure functions only. No DOM, no storage, no audio.
// The seasons, from the Explore room's everyday shelf: one tree through the year, each season on its
// clay tile. src/seasons-game.js puts it on screen with src/order-game.js. First the whole year goes
// by; then some tiles are empty, and she puts the year back in order. Four levels:
//   1  three seasons are gone, in a year that begins with spring
//   2  the trees all stand there: which thing belongs to each season?
//   3  the year begins later, with the season that is left: after the winter comes the spring again
//   4  the season that is left stands further along, so she also has to think backwards
// The level is each child's own: up after a play with at most one slip, down after a play with many.
// A hint shows the order, or the year's trees again, never which card is right.

import { shuffle } from './finds.js';
import { nextCards } from './days.js';
import { orderLayout } from './skies.js';

export const SEASONS_GAME = 'seasons';
// In order. name: the word under the picture; wall: what the wall turns to as that season goes by.
export const SEASONS = [
  { id: 'spring', name: 'Spring', wall: '#F0CFD8' },
  { id: 'summer', name: 'Summer', wall: '#BFE3A0' },
  { id: 'autumn', name: 'Autumn', wall: '#F3C07C' },
  { id: 'winter', name: 'Winter', wall: '#C3D6EA' },
];
export const seasonArt = (season) => `assets/art/ui/season-${SEASONS[season].id}.webp`;
// rows: how many rows make a play, by level.
export const YEAR = { levels: 4, choices: 3, rows: { 1: 3, 2: 2, 3: 3, 4: 3 }, upAt: 1, downAt: 5, yearAfter: 2 };

// Level 2: what belongs to each season, in order (many: that many of it on its card). A play takes another one in its second row where there is one.
export const BELONGS = [
  [{ id: 'flower', name: 'Flower' }],
  [{ id: 'ice-cream', name: 'Ice cream' }, { id: 'hat', name: 'Sun hat' }],
  [{ id: 'autumn-leaf', name: 'Leaves', many: 3 }],
  [{ id: 'snowman', name: 'Snowman' }, { id: 'scarf', name: 'Scarf' }],
];
export const thingArt = (thing) => `assets/art/objects/${thing.id}.webp`;

// ---- a play ----
export const seasonsLevel = (raw) => (Number.isInteger(raw) && raw >= 1 && raw <= YEAR.levels ? raw : 1);
export const nextSeasonsLevel = (level, slips) => (slips >= YEAR.downAt ? Math.max(1, level - 1) : slips <= YEAR.upAt ? Math.min(YEAR.levels, level + 1) : level);

const ALL = SEASONS.map((_, i) => i);
const from = (first) => ALL.map((i) => (first + i) % ALL.length);

// A row: { order: the season at each tile, missing: those to put back, in the row's order, cards: the
// ones waiting beside each other at first, things (level 2): what belongs to each season }.
const row = (level, order, missing, rand, more = {}) => ({ level, order, missing, cards: nextCards(missing, [], rand), ...more });
export function seasonsPlay(level, rand = Math.random) {
  const n = YEAR.rows[level];
  if (level === 1) return shuffle(ALL, rand).slice(0, n).map((left) => row(1, ALL, ALL.filter((s) => s !== left), rand));
  if (level === 2) {
    const sets = BELONGS.map((list) => shuffle(list, rand));
    return Array.from({ length: n }, (_, i) => row(2, ALL, ALL, rand, { things: sets.map((list) => list[i % list.length]) }));
  }
  if (level === 3) return shuffle([1, 2, 3], rand).slice(0, n).map((first) => row(3, from(first), from(first).slice(1), rand));
  // Level 4: the season that is left is never the first, and each row leaves another one.
  const lefts = shuffle(ALL, rand);
  return Array.from({ length: n }, (_, i) => {
    const order = from((lefts[i] + 4 - (1 + Math.floor(rand() * 3))) % 4);
    return row(4, order, order.filter((s) => s !== lefts[i]), rand);
  });
}

// The grown-up's line.
export const YEAR_NOTE = 'A whole year goes by: say the names together';
export const YEAR_DONE = 'The whole year, in order';
export const seasonsNote = ({ level }) => (level === 4 ? 'One season is left: what comes before it, and after it?'
  : level === 3 ? 'What comes next? After the winter, it is spring again'
    : level === 2 ? 'What belongs to each season?' : 'Put the missing seasons back, from spring to winter');

export const seasonsLayout = (w, h, rows = 3) => orderLayout(w, h, { n: SEASONS.length, shape: 1, rows });
