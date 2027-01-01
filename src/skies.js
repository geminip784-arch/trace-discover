// skies.js — pure functions only. No DOM, no storage, no audio.
// Day and night, from the Explore room's everyday shelf: the sky at five times of a day, each in
// its clay window. src/skies-game.js puts it on screen. First the whole day goes by; then some
// windows are empty, and she puts the skies back in order. The empty windows fill from the left,
// the one asked for glows, and there are never more than three cards. Four levels:
//   1  three skies are gone, no two of them alike
//   2  three are gone, two of them easy to mix up (morning and evening, or midday and afternoon)
//   3  one sky is left: she builds the day around it
//   4  the row starts later in the day: after the night comes the morning again
// The level is each child's own: up after a play with at most one slip, down after a play with many.
// No card shows a sky that is already in the row. A hint shows the order, never which card is right.

import { shuffle } from './finds.js';
import { nextCards } from './days.js';
import { numbersFrame } from './numbers-layout.js';

export const SKIES_GAME = 'skies';
// In order. name: the word under the picture; wall: what the wall turns to as that time goes by.
export const SKIES = [
  { id: 'dawn', name: 'Morning', wall: '#E8CFE2' },
  { id: 'noon', name: 'Midday', wall: '#BDE6F0' },
  { id: 'afternoon', name: 'Afternoon', wall: '#A5CBEC' },
  { id: 'sunset', name: 'Evening', wall: '#F5B394' },
  { id: 'night', name: 'Night', wall: '#6C7DB8' },
];
export const skyArt = (sky) => `assets/art/ui/sky-${SKIES[sky].id}.webp`;
// rows: how many rows make a play, by level.
export const DAY = { levels: 4, choices: 3, rows: { 1: 3, 2: 3, 3: 2, 4: 2 }, upAt: 1, downAt: 5, dayAfter: 2 };

// Skies that are easy to mix up: a low pink light, or the sun high in the blue.
const PAIRS = [[0, 3], [1, 2]];
export const alikeSkies = (a, b) => a !== b && PAIRS.some((p) => p.includes(a) && p.includes(b));

// ---- a play ----
export const skiesLevel = (raw) => (Number.isInteger(raw) && raw >= 1 && raw <= DAY.levels ? raw : 1);
export const nextSkiesLevel = (level, slips) => (slips >= DAY.downAt ? Math.max(1, level - 1) : slips <= DAY.upAt ? Math.min(DAY.levels, level + 1) : level);

const ALL = SKIES.map((_, i) => i);
const byOrder = (list) => [...list].sort((a, b) => a - b);
// Every three skies, with two alike among them or not.
const THREES = ALL.flatMap((a) => ALL.flatMap((b) => ALL.filter((c) => a < b && b < c).map((c) => [a, b, c])));
const mixed = (three) => three.some((a) => three.some((b) => alikeSkies(a, b)));

// A row: { order: the sky at each window, missing: the skies to put back, in the row's order,
// cards: those waiting beside each other at first }.
const row = (level, order, missing, rand) => ({ level, order, missing, cards: nextCards(missing, [], rand) });
export function skiesPlay(level, rand = Math.random) {
  const n = DAY.rows[level];
  if (level === 1) return shuffle(THREES.filter((t) => !mixed(t)), rand).slice(0, n).map((t) => row(1, ALL, t, rand));
  if (level === 2) {
    // Each pair once, then either again with another third sky.
    const sets = PAIRS.map((p) => shuffle(THREES.filter((t) => p.every((s) => t.includes(s))), rand));
    const again = sets[Math.floor(rand() * sets.length)][1];
    return shuffle([sets[0][0], sets[1][0], again], rand).map((t) => row(2, ALL, byOrder(t), rand));
  }
  if (level === 3) return shuffle(ALL, rand).slice(0, n).map((left) => row(3, ALL, ALL.filter((s) => s !== left), rand));
  // Level 4: the first sky is there, never the morning, so every row goes on into a new day.
  return shuffle([1, 2, 3, 4], rand).slice(0, n).map((first) => {
    const order = ALL.map((i) => (first + i) % ALL.length);
    return row(4, order, order.slice(1), rand);
  });
}

// The grown-up's line.
export const DAY_NOTE = 'A whole day goes by: say the names together';
export const DAY_DONE = 'The whole day, in order';
export const skiesNote = ({ level }) => (level === 4 ? 'What comes next? After the night, it is morning again'
  : level === 3 ? 'Build the whole day, from morning to night' : 'Put the missing skies back, from morning to night');

// ---- where things stand, in CSS px ----
// A box holds a picture with its word under it (`word`: that strip's height, the letters' size).
export const SKY_SHAPE = 332 / 480; // a window's width for its height
export const skiesLayout = (w, h, rows = 3) => orderLayout(w, h, { n: SKIES.length, shape: SKY_SHAPE, rows });

// A row of n pictures on a plank, and three cards under it (src/order-game.js). The seasons use it too.
export function orderLayout(w, h, { n, shape, rows = 3 }) {
  const { short, room } = numbersFrame(w, h);
  const word = short ? { h: 20, size: 14 } : { h: 34, size: 22 };
  const pad = short ? 5 : 16;       // from the plank's edge to the windows
  const top = short ? 54 : 126;
  const foot = short ? 6 : 24;
  const gap = short ? 10 : 30;      // from the plank to the cards
  const pitch = (room.w - 2 * pad) / n;
  const free = h - top - foot - gap - 2 * pad - 2 * word.h;
  const rowH = Math.min(free * 0.47, (pitch * 0.9) / shape);
  const cardGap = short ? 20 : 48;
  const cardH = Math.min(free - rowH, short ? 200 : 300, (room.w - 2 * cardGap) / 3 / shape);
  const box = (x, y, bw, bh) => ({ x, y, w: bw, h: bh });
  const mid = room.x + room.w / 2;
  const step = Math.min(pitch, Math.max(rowH * shape * 1.3, short ? 84 : 136)); // the longest word fits too
  const boxW = step - (short ? 4 : 10);
  const cardW = Math.max(cardH * shape, short ? 80 : 126);
  const plank = box(mid - (n / 2) * step - pad, top, n * step + 2 * pad, rowH + word.h + 2 * pad);
  const below = plank.y + plank.h + gap;
  const cardY = below + (h - foot - below - cardH - word.h) / 2;
  const r = short ? 6 : 11;
  const dot = short ? 20 : 36;
  const topY = short ? 43 : 102;
  return {
    short, word, plank,
    windows: Array.from({ length: n }, (_, i) => box(mid + (i - (n - 1) / 2) * step - boxW / 2, top + pad, boxW, rowH + word.h)),
    cards: [-1, 0, 1].map((k) => box(mid + k * (cardW + cardGap) - cardW / 2, cardY, cardW, cardH + word.h)),
    dots: Array.from({ length: rows }, (_, i) => box(mid + (i - (rows - 1) / 2) * dot - r, topY - r, 2 * r, 2 * r)),
    jugnu: short ? 44 : 84,
  };
}
