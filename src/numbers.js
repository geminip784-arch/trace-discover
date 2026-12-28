// numbers.js — pure functions only. No DOM, no storage, no audio.
// The Numbers page of the school: six short number activities, opened from the
// 123 board. What each asks, its three levels, and how a level goes up or down.
//   num-feed   an animal asks for a number of things; she gives exactly that many
//   num-train  seven numbers in a row on the train, one missing
//   num-more   two animals' plates: which has more (level 3: numbers alone)
//   num-ducks  ducks on the pond, then some come or go: how many now
//   num-look   fireflies show for a moment: how many, seen without counting
//   num-ten    a box of five, then of ten, partly full: how many more fill it
// Five rounds make a play. The level is each child's own, for each activity: a
// play with at most one wrong try goes up one, a play with many goes down one.
// A hint never shows the answer: it shows the numbers in order, or counts what is there.

import { shuffle } from './finds.js';

export const NUMBER_GAMES = ['num-feed', 'num-train', 'num-more', 'num-ducks', 'num-look', 'num-ten'];
export const isNumberGame = (id) => NUMBER_GAMES.includes(id);

export const NUMBERS = {
  rounds: 5,
  levels: 3,
  upAt: 1,        // at most this many wrong tries in a play: one level up
  downAt: 5,      // at least this many: one level down
  hintAfter: 2,   // wrong tries in a row, then the hint
  tenAfter: 3,    // Fill the ten opens after this many of the other five are finished
  lookMs: { 1: 2000, 2: 2000, 3: 2400 }, // how long the fireflies show
};

const whole = (lo, hi, rand) => lo + Math.floor(rand() * (hi - lo + 1));
const pick = (list, rand) => list[Math.floor(rand() * list.length)];

// Three number cards: the answer and two others, smallest first. `near`: the
// numbers to take them from.
function cards(answer, near, rand) {
  const others = shuffle([...new Set(near)].filter((n) => n !== answer && n >= 0), rand).slice(0, 2);
  const choices = [answer, ...others].sort((a, b) => a - b);
  return { answer, choices, right: choices.indexOf(answer) };
}

// Who asks, and for what (src/roads.js EATS says the same of both).
export const EATERS = [{ who: 'rabbit', food: 'carrot' }, { who: 'elephant', food: 'banana' }];
const FEED = { 1: [2, 5], 2: [4, 8], 3: [7, 12] };
export const PLATE_MAX = 15; // the most things there can be to give

// Three cards of neighbours: 0, 1 or 2 of the wrong ones are lower than the answer, each
// as often as the numbers allow (none under 1, none over `hi`), so the right card has no usual place.
function neighbours(answer, rand, hi = Infinity) {
  const below = whole(Math.max(0, 2 - (hi - answer)), Math.min(2, answer - 1), rand);
  return cards(answer, [answer - 2, answer - 1].slice(2 - below).concat([answer + 1, answer + 2].slice(0, 2 - below)), rand);
}

const ROUNDS = {
  // `pile`: how many there are to take, always more than it asks for.
  'num-feed': (level, rand) => {
    const ask = whole(...FEED[level], rand);
    return { ask, pile: Math.min(PLATE_MAX, ask + whole(2, 3, rand)), ...pick(EATERS, rand) };
  },
  // Level 1: up to 10. Level 2: up to 20. Level 3: counting back.
  // No other card's number is on the train, so she can't rule a card out by looking.
  'num-train': (level, rand) => {
    const start = level === 1 ? whole(0, 4, rand) : level === 2 ? whole(4, 14, rand) : whole(6, 20, rand);
    const step = level === 3 ? -1 : 1;
    const values = Array.from({ length: 7 }, (_, i) => start + step * i);
    const gap = level === 1 ? whole(1, 5, rand) : whole(0, 6, rand);
    const [lo, hi] = [Math.min(...values), Math.max(...values)];
    const below = whole(0, Math.min(2, lo), rand); // how many of the wrong cards are lower, so the right one is as often last as first
    return { values, gap, ...cards(values[gap], [lo - 2, lo - 1].slice(2 - below).concat([hi + 1, hi + 2].slice(0, 2 - below)), rand) };
  },
  // Level 2: one or two apart, and one plate has bigger things (`big`): as often the one
  // with more as the one with fewer, so size tells her nothing and she has to count or pair.
  'num-more': (level, rand) => {
    const more = level === 1 ? whole(4, 8, rand) : level === 2 ? whole(4, 10, rand) : whole(4, 20, rand);
    const less = level === 1 ? whole(1, more - 3, rand) : level === 2 ? more - whole(1, 2, rand) : more - whole(1, Math.min(6, more - 1), rand);
    const right = rand() < 0.5 ? 0 : 1;
    const things = shuffle(['strawberry', 'cookie', 'orange', 'plum', 'lemon', 'flower'], rand).slice(0, 2);
    return { counts: right === 0 ? [more, less] : [less, more], things, right, answer: more, digits: level === 3, big: level === 2 ? (rand() < 0.5 ? 0 : 1) : null };
  },
  // Level 1: one more. Level 2: one more or one less. Level 3: two more or two less.
  'num-ducks': (level, rand) => {
    const by = level === 3 ? 2 : 1;
    const change = level === 1 || rand() < 0.5 ? by : -by;
    const before = level === 1 ? whole(1, 5, rand) : level === 2 ? whole(2, 9, rand) : whole(3, 10, rand);
    const after = before + change;
    // How many there were is always one of the cards: it is the mistake of not looking.
    const other = pick([after + Math.sign(change), before - Math.sign(change)].filter((n) => n >= 0), rand);
    return { before, change, ...cards(after, [before, other], rand) };
  },
  'num-look': (level, rand) => {
    const n = level === 1 ? whole(1, 5, rand) : level === 2 ? whole(4, 7, rand) : whole(6, 10, rand);
    return { n, ...neighbours(n, rand) };
  },
  'num-ten': (level, rand) => {
    const size = level === 1 ? 5 : 10;
    const have = level === 1 ? whole(1, 4, rand) : level === 2 ? whole(5, 9, rand) : whole(1, 9, rand);
    const need = size - have;
    return { size, have, thing: pick(['strawberry', 'orange', 'cookie', 'plum'], rand), ...neighbours(need, rand, size) };
  },
};

// What makes two rounds of an activity the same question.
export const numberKey = (game, r) => ({
  'num-feed': () => `${r.ask}`,
  'num-train': () => `${r.answer}`,
  'num-more': () => [...r.counts].sort((a, b) => a - b).join('-'),
  'num-ducks': () => `${r.before}${r.change > 0 ? '+' : '-'}`,
  'num-look': () => `${r.n}`,
  'num-ten': () => `${r.size}-${r.have}`,
})[game]();

// A play: five rounds. No question comes again while there is another to ask, and never twice running.
export function numberPlay(game, level, rand = Math.random) {
  const rounds = [];
  const seen = new Set();
  while (rounds.length < NUMBERS.rounds) {
    let r = null;
    for (let i = 0; i < 60; i++) {
      r = ROUNDS[game](level, rand);
      if (!seen.has(numberKey(game, r))) break;
      if (i > 40 && numberKey(game, r) !== numberKey(game, rounds.at(-1))) break;
    }
    seen.add(numberKey(game, r));
    rounds.push(r);
  }
  return rounds;
}

// The level after a play with `wrong` wrong tries.
export function nextLevel(level, wrong, N = NUMBERS) {
  if (wrong <= N.upAt) return Math.min(N.levels, level + 1);
  return wrong >= N.downAt ? Math.max(1, level - 1) : level;
}

// Fill the ten is locked until three of the others are finished:
// { need, have } for its pips, or null for an open tile. all: the parent's "Unlock all levels".
export function numberLock(id, stars, all = false) {
  if (id !== 'num-ten' || all || stars.includes(id)) return null;
  const have = NUMBER_GAMES.filter((g) => g !== id && stars.includes(g)).length;
  return have >= NUMBERS.tenAfter ? null : { need: NUMBERS.tenAfter, have };
}

// Where the fireflies stand, as shares of a square: a dice's faces up to 6, then
// rows of five (7 is five and two), so she can see a number as parts.
const DICE = {
  1: [[0.5, 0.5]],
  2: [[0.1, 0.1], [0.9, 0.9]],
  3: [[0, 0], [0.5, 0.5], [1, 1]],
  4: [[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]],
  5: [[0, 0], [1, 0], [0.5, 0.5], [0, 1], [1, 1]],
  6: [[0.1, 0], [0.9, 0], [0.1, 0.5], [0.9, 0.5], [0.1, 1], [0.9, 1]],
};
export const lookSpots = (n) => DICE[n]
  ?? Array.from({ length: n }, (_, i) => [0.25 * (i % 5), i < 5 ? 0.1 : 0.9]);

// The grown-up's line for a round (src/notes.js says each activity's first line).
export function numberNote(game, r) {
  if (game === 'num-feed') return `Give the ${r.who} ${r.ask} ${r.food}s, then tap the tick`;
  if (game === 'num-train') return r.values[0] > r.values[1] ? 'Count back. Which number is missing?' : 'Which number is missing?';
  if (game === 'num-more') return r.digits ? 'Which number is more?' : 'Who has more?';
  if (game === 'num-ducks') {
    const n = Math.abs(r.change);
    return `${n === 1 ? 'One duck' : 'Two ducks'} ${r.change > 0 ? (n === 1 ? 'comes' : 'come') : (n === 1 ? 'leaves' : 'leave')}. How many now?`;
  }
  if (game === 'num-look') return 'How many fireflies did you see?';
  return 'How many more to fill the box?';
}
