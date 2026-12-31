// telling.js — pure functions only. No DOM, no storage, no audio.
// Telling the time, from the 123 board's clock tile: whole hours on a clay clock.
// src/telling-game.js puts it on screen. Three things she does with an hour:
//   read  the clock shows it; she taps its number among three cards
//   set   its number stands beside the clock; she turns the short hand there, then taps the tick
//   pick  it is written 7:00, as on a phone; she taps the clock among three that shows it
// Five hours make a play. Four levels:
//   1  read, all twelve numbers on the clock
//   2  read and set, 12 o'clock too
//   3  the same, but only 12, 3, 6 and 9 are on the clock
//   4  pick and set, no numbers on the clock, written 7:00
// The level is each child's own: up after a play with at most one slip, down after one with many.
// The hours she missed come first in the next play.
// A hint shows how a clock is read (which hand, and the numbers all the way round): never the answer.

import { shuffle } from './finds.js';
import { numbersFrame } from './numbers-layout.js';

export const TELLING = { rounds: 5, levels: 4, choices: 3, upAt: 1, downAt: 5, hintAfter: 2 };
export const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);

const KINDS = {
  1: ['read', 'read', 'read', 'read', 'read'],
  2: ['read', 'set', 'read', 'set', 'set'],
  3: ['read', 'set', 'read', 'set', 'read'],
  4: ['pick', 'set', 'pick', 'set', 'pick'],
};
// The numbers that stand on the clock.
export const faceNumbers = (level) => (level < 3 ? HOURS : level === 3 ? [3, 6, 9, 12] : []);

// n hours after h, round the clock: 1..12.
export const later = (h, n) => ((h - 1 + n) % 12 + 12) % 12 + 1;

// What she has done: { level, missed: [hours] }. Anything broken reads as a fresh start.
export function tellingSaved(raw) {
  return {
    level: Number.isInteger(raw?.level) && raw.level >= 1 && raw.level <= TELLING.levels ? raw.level : 1,
    missed: Array.isArray(raw?.missed) ? raw.missed.filter((h) => HOURS.includes(h)) : [],
  };
}

// The two wrong answers: the hour beside it, and one that a slip really gives. For a card
// that is often 12, where the long hand points; for a clock, the same hour in the mirror.
function wrongHours(hour, kind, rand) {
  const side = rand() < 0.5 ? 1 : -1;
  const next = later(hour, side);
  const slip = kind === 'read' ? 12 : later(12, -hour);
  const other = rand() < 0.5 && slip !== hour && slip !== next ? slip : later(hour, rand() < 2 / 3 ? 2 * side : -side);
  return [next, other];
}

function tellingRound(hour, kind, level, rand) {
  const r = { hour, kind, numbers: faceNumbers(level), written: level === 4 ? `${hour}:00` : `${hour}` };
  if (kind === 'set') return { ...r, start: later(hour, 2 + Math.floor(rand() * 9)) }; // where the short hand stands first: never at or beside it
  const choices = shuffle([hour, ...wrongHours(hour, kind, rand)], rand);
  return { ...r, choices, right: choices.indexOf(hour) };
}

// The five rounds of a play: five different hours. last: those of the play before.
export function tellingPlay({ level, missed }, last = [], rand = Math.random) {
  const pool = level === 1 ? HOURS.slice(0, 11) : HOURS;
  const rank = (h) => (missed.includes(h) ? -1 : last.includes(h) ? 1 : 0);
  const hours = shuffle(shuffle(pool, rand).sort((a, b) => rank(a) - rank(b)).slice(0, TELLING.rounds), rand);
  return hours.map((h, i) => tellingRound(h, KINDS[level][i], level, rand));
}

// What to save after a play. missed: the hours not right at the first try. slips: wrong tries and calls for help.
export function tellingAfterPlay({ level }, missed, slips) {
  const step = slips <= TELLING.upAt ? 1 : slips >= TELLING.downAt ? -1 : 0;
  return { level: Math.min(TELLING.levels, Math.max(1, level + step)), missed: [...new Set(missed)] };
}

// The grown-up's line for a round.
export function tellingNote({ kind, hour }) {
  if (kind === 'read') return 'What time is it? The short hand tells the hour';
  if (kind === 'set') return `Turn the short hand to ${hour} o'clock, then the tick`;
  return `Which clock says ${hour} o'clock?`;
}

// ---- the clock (assets/art/ui/clock-face.webp, 800 x 787): shares of its width ----
export const FACE = { x: 399 / 800, y: 391 / 800, dots: 278 / 800 };
// Where hour h stands on it.
export function hourSpot(h, r = FACE.dots) {
  const a = (h * Math.PI) / 6;
  return { x: FACE.x + r * Math.sin(a), y: FACE.y - r * Math.cos(a) };
}
// The angle (degrees, 0 up, clockwise) from the clock's middle to a point in its box, both as shares.
export const angleAt = (x, y) => (Math.atan2(x - FACE.x, FACE.y - y) * 180) / Math.PI;
// The hour nearest to an angle.
export const hourAt = (deg) => later(12, Math.round(deg / 30));
// The turn nearest to `from` that points the same way as `to`: a hand never takes the long way round.
export const nearTurn = (from, to) => from + ((((to - from + 180) % 360) + 360) % 360) - 180;

// ---- where things stand, in CSS px ----
const box = (x, y, w, h = w) => ({ x, y, w, h });
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// { short, dots, jugnu, clocks, cards, ask, tick }: read has cards, set has ask and tick, pick has ask.
export function tellingLayout(w, h, kind) {
  const { short, room } = numbersFrame(w, h);
  // The five dots stand in a column at the left.
  const r = short ? 6 : 11;
  const step = short ? 20 : 36;
  const midY = room.y + room.h / 2;
  const dots = Array.from({ length: TELLING.rounds }, (_, i) => ({ x: room.x + r + 2, y: midY + (i - 2) * step, r }));
  const x0 = room.x + 2 * r + (short ? 10 : 24);
  const W = room.x + room.w - x0;
  const gap = short ? 12 : 26;
  const L = { short, dots, jugnu: short ? 44 : 84, cards: [], ask: null, tick: null };
  if (kind === 'pick') {
    const ah = Math.min(150, room.h * 0.3);
    const aw = ah * 2.2;
    const d = Math.min(400, (W - 2 * gap) / 3, room.h - ah - gap);
    const top = room.y + (room.h - ah - gap - d) / 2;
    const mid = x0 + W / 2;
    return { ...L, ask: box(mid - aw / 2, top, aw, ah), clocks: [-1, 0, 1].map((k) => box(mid + k * (d + gap) - d / 2, top + ah + gap, d)) };
  }
  const card = Math.min(170, (room.h - 2 * gap) / 3);
  const side = kind === 'read' ? card : Math.min(260, room.h * 0.62, W * 0.34);
  const wide = short ? 26 : 70;
  const d = Math.min(room.h, W - side - wide);
  const x = x0 + (W - d - wide - side) / 2;
  const clocks = [box(x, midY - d / 2, d)];
  const sx = x + d + wide;
  if (kind === 'read') return { ...L, clocks, cards: [-1, 0, 1].map((k) => box(sx, midY - card / 2 + k * (card + gap), card)) };
  const tick = clamp(h * 0.17, short ? 64 : 88, 124);
  const ah = side * 0.72;
  const top = midY - (ah + gap + tick) / 2;
  return { ...L, clocks, ask: box(sx, top, side, ah), tick: box(sx + (side - tick) / 2, top + ah + gap, tick) };
}

// At the end the five clocks stand in a row, each over its hour.
export function tellingEnd(w, h) {
  const { dots, short } = tellingLayout(w, h, 'read');
  const { room } = numbersFrame(w, h);
  const x0 = dots[0].x + dots[0].r + (short ? 10 : 24);
  const gap = short ? 8 : 20;
  const d = Math.min(230, (room.x + room.w - x0 - 4 * gap) / 5);
  const tag = d * 0.5;
  const left = x0 + (room.x + room.w - x0 - 5 * d - 4 * gap) / 2;
  const top = room.y + (room.h - d - gap - tag) / 2;
  return { dots, clocks: HOURS.slice(0, 5).map((_, i) => box(left + i * (d + gap), top, d)), tags: HOURS.slice(0, 5).map((_, i) => box(left + i * (d + gap) + d * 0.14, top + d + gap, d * 0.72, tag)) };
}
