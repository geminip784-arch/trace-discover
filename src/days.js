// days.js — pure functions only. No DOM, no storage, no audio.
// The days of the week, from the Explore room's everyday shelf: a train with seven wagons, one
// day on each. src/days-game.js puts it on screen. First the whole week rolls by; then some names
// come off, and she puts them back. The empty wagons fill in order, the one asked for glows, and
// there are never more than three cards. Four levels:
//   1  three days in a row are gone, each with its own first letter
//   2  three days from anywhere, two of them easy to mix up (Tuesday Thursday, Saturday Sunday)
//   3  one day is left on the train: she builds the week around it
//   4  one day is left, and the wagon before or after it is asked for: the day on its other side
//      is always among the cards
// The level is each child's own: up after a play with at most one slip, down after a play with many.
// No card shows a day that is still on the train, so looking alone rules none out.
// A hint shows the order, never which card is right.

import { shuffle } from './finds.js';
import { numbersFrame, TRAIN } from './numbers-layout.js';

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const DAYS_GAME = 'days';
// trains: how many trains make a play, by level.
export const WEEK = { levels: 4, choices: 3, trains: { 1: 3, 2: 3, 3: 2, 4: 5 }, upAt: 1, downAt: 5, weekAfter: 2 };

// Days that begin with the same letter.
export const alikeDays = (a, b) => a !== b && DAYS[a][0] === DAYS[b][0];
export const todayOf = (date) => (date.getDay() + 6) % 7; // Monday is 0

// ---- a play ----
export const daysLevel = (raw) => (Number.isInteger(raw) && raw >= 1 && raw <= WEEK.levels ? raw : 1);
export const nextDaysLevel = (level, slips) => (slips >= WEEK.downAt ? Math.max(1, level - 1) : slips <= WEEK.upAt ? Math.min(WEEK.levels, level + 1) : level);

const ALL = DAYS.map((_, i) => i);
// The rows of three whose first letters all differ.
export const ROWS = [0, 1, 2, 3, 4].map((i) => [i, i + 1, i + 2]).filter((r) => !r.some((a) => r.some((b) => alikeDays(a, b))));
const PAIRS = [[1, 3], [5, 6]];
const anyOf = (list, rand) => list[Math.floor(rand() * list.length)];

// A train: { empty: the wagons with no name, ask: those she fills, in order, cards: the days waiting
// beside each other at first, side: 'before' or 'after' (level 4), given: the day it is before or after }.
function train(level, empty, rand) {
  return { level, empty, ask: empty, cards: shuffle(empty, rand).slice(0, WEEK.choices) };
}
export function daysPlay(level, rand = Math.random) {
  if (level === 1) return shuffle(ROWS, rand).map((r) => train(1, r, rand));
  if (level === 2) {
    // Each pair once, then either again; the third day is never the same twice.
    const used = [];
    return shuffle([...PAIRS, anyOf(PAIRS, rand)], rand).map((pair) => {
      const third = anyOf(ALL.filter((d) => !pair.includes(d) && !used.includes(d)), rand);
      used.push(third);
      return train(2, [...pair, third].sort((a, b) => a - b), rand);
    });
  }
  if (level === 3) {
    // The day that is left is never at the same place in both trains.
    return shuffle(ALL, rand).slice(0, WEEK.trains[3]).map((left) => {
      const empty = ALL.filter((d) => d !== left);
      return { ...train(3, empty, rand), cards: nextCards(empty, [], rand) };
    });
  }
  // Level 4: a day with a neighbor on both sides, each once.
  return shuffle([1, 2, 3, 4, 5], rand).map((given) => {
    const side = rand() < 0.5 ? 'before' : 'after';
    const right = side === 'before' ? given - 1 : given + 1;
    const other = side === 'before' ? given + 1 : given - 1;
    const rest = ALL.filter((d) => ![given, right, other].includes(d));
    const mixUp = rest.filter((d) => alikeDays(d, right) || alikeDays(d, other));
    return { level, given, side, empty: ALL.filter((d) => d !== given), ask: [right], cards: shuffle([right, other, anyOf(mixUp.length ? mixUp : rest, rand)], rand) };
  });
}

// The cards for the next wagon: the ones still lying there keep their place (null: a free one), and
// a free place gets one of the days still missing, so the day asked for is always there.
export function nextCards(missing, cards, rand = Math.random) {
  const slots = Array.from({ length: Math.min(WEEK.choices, missing.length) }, (_, i) => i);
  const kept = cards.filter((d) => d !== null && missing.includes(d));
  const [asked, ...later] = missing;
  const fresh = shuffle(later.filter((d) => !kept.includes(d)), rand);
  const add = (kept.includes(asked) ? [] : [asked]).concat(fresh).slice(0, slots.length - kept.length);
  if (!cards.length) return shuffle(add, rand);
  const next = cards.map((d) => (d !== null && missing.includes(d) ? d : null));
  for (const d of add) next[next.indexOf(null)] = d;
  return next;
}

// The grown-up's line.
export const WEEK_NOTE = 'The days of the week: read them out together';
export const todayNote = (d) => `Today is ${DAYS[d]}`;
export function daysNote({ level, side, given }) {
  if (level === 4) return `Which day comes ${side} ${DAYS[given]}?`;
  return level === 3 ? 'Build the whole week, one day at a time' : 'Put the missing days back, in order';
}

// ---- where things stand, in CSS px ----
// The whole train shows where every name can be read on it (a tablet). On a smaller screen the
// picture is closer, and slides so that the wagon asked for (`at`) is in the middle.
export const DAY_TAG = [198, 92];   // a name's card over a wagon's tag, in picture px
export const MIN_WAGON = 118;       // from one wagon to the next, at least, on screen
export function daysLayout(w, h, { at = 3, trains = 3 } = {}, T = TRAIN) {
  const { short, room } = numbersFrame(w, h);
  const [W, H] = T.size;
  const pitch = (T.tags.at(-1) - T.tags[0]) / (T.tags.length - 1);
  const s = Math.max(w / W, h / H, MIN_WAGON / pitch);
  const ch = short ? 66 : Math.min(120, Math.max(96, h * 0.15));
  const gap = short ? 14 : 34;
  const cw = Math.min(short ? 190 : 270, (room.w - 2 * gap) / 3);
  const mid = room.x + room.w / 2;
  const cardY = h - (short ? 10 : 34) - ch;
  const clamp = (v, len, total) => Math.min(0, Math.max(total - len, v));
  const whole = (T.wagons[1] - T.wagons[0]) * s <= w - 24;
  const x = clamp(whole ? w / 2 - ((T.wagons[0] + T.wagons[1]) / 2) * s : mid - T.tags[at] * s, W * s, w);
  const y = clamp(cardY - (short ? 12 : 40) - T.bottom * s, H * s, h);
  const box = (bx, by, bw, bh) => ({ x: bx, y: by, w: bw, h: bh });
  const r = short ? 6 : 11;
  const step = short ? 20 : 36;
  const topY = short ? 44 : 100;
  return {
    short, whole, picture: box(x, y, W * s, H * s),
    tags: T.tags.map((t) => box(x + (t - DAY_TAG[0] / 2) * s, y + (T.y - DAY_TAG[1] / 2) * s, DAY_TAG[0] * s, DAY_TAG[1] * s)),
    cards: [-1, 0, 1].map((k) => box(mid + k * (cw + gap) - cw / 2, cardY, cw, ch)),
    dots: Array.from({ length: trains }, (_, i) => box(mid + (i - (trains - 1) / 2) * step - r, topY - r, 2 * r, 2 * r)),
    jugnu: short ? 44 : 84,
  };
}
// One letter size for every name in boxes this wide: the longest name just fits ('Wednesday', about 5.1 letters' height wide).
export const daySize = ({ w, h }) => Math.min(h * 0.62, (w * 0.9) / 5.1);
