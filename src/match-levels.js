// match-levels.js — pure functions only. No DOM, no storage, no audio.
// Match's three levels, in each of its five sets. The number of cards never changes; the cards
// get closer, and then ask for one more step of thinking:
//            level 2                                 level 3
//   numbers  near numbers, all of one thing          11 to 20 in ten-frames, near numbers
//   colors   light and dark of a color               two paints, and what they make
//   letters  small letters that look alike           the written word and its picture
//   shadows  shadows that are almost alike           the shadows have turned
//   shapes   circle and oval, square and rectangle   two shapes, and the thing they make
// Level 1 is the game as it always was (src/match-rules.js). The level is each child's own, one for
// each set of cards (src/storage.js td.match), and she sees no level.
// A card of level 2 or 3: { label (for the log and for variety), word (under it; null: none,
// it would be the answer), show (what src/match-art.js draws) }.

import { ROOMS } from '../data/finds.js';
import { COLORS, LETTER_WORDS, SHADOW_THINGS } from '../data/games.js';
import {
  SHADES, SHADE_THINGS, MIXES, SHADOW_CLOSE, TURN_LEFT_OUT, TURNS, CLOSE_SHAPES, SHAPE_COUPLES, JOINED,
} from '../data/match-levels.js';
import { shuffle, groupWord, looksAlike } from './finds.js';
import { itemWord } from './howto.js';
import { freshPlay } from './fresh-play.js';
import { makeSet, withOrder, setKey, shadowsClash, SETS_PER_PLAY, PAIRS } from './match-rules.js';

// upAt: a play with at most this many slips goes up one. downAt: this many go down one.
// A slip is a line to a wrong card, or a tap on the "?" (letting go beside every card is none).
export const MATCH = { levels: 3, upAt: 2, downAt: 6 };
export const matchLevelOk = (n) => Number.isInteger(n) && n >= 1 && n <= MATCH.levels;
export function nextMatchLevel(level, slips, M = MATCH) {
  if (slips <= M.upAt) return Math.min(M.levels, level + 1);
  return slips >= M.downAt ? Math.max(1, level - 1) : level;
}

const pick = (list, rand) => list[Math.floor(rand() * list.length)];
const between = (lo, hi, rand) => lo + Math.floor(rand() * (hi - lo + 1));
const card = (label, word, show) => ({ label, word, show });
const pair = (key, left, right) => ({ key, left, right });

// n numbers out of n + 1 in a row, so at least two are neighbors; the same thing on every card.
function nearNumbers(lo, hi, n, rand) {
  const first = between(lo, hi - n, rand);
  const counts = shuffle([...Array(n + 1).keys()].map((i) => first + i), rand).slice(0, n);
  const kind = pick(pick(Object.values(ROOMS), rand).pool, rand);
  return counts.map((c) => pair(String(c), card(String(c), null, { digit: c }), card(groupWord(kind, c), null, { group: kind, count: c })));
}

// Two colors, each light and dark (with 3 pairs, one of the four stays out), on one kind of thing.
function shades(n, rand) {
  const thing = pick(Object.keys(SHADE_THINGS), rand);
  const all = shuffle(Object.keys(SHADES), rand).slice(0, 2).flatMap((color) => ['light', 'dark'].map((tone) => ({ color, tone })));
  return shuffle(all, rand).slice(0, n).map(({ color, tone }) => pair(`${tone} ${color}`,
    card(`${tone} ${color}`, `${tone} ${color}`, { blob: color, tone }), card(`${tone} ${color} ${thing}`, thing, { shaded: thing, color, tone })));
}

function mixes(n, rand) {
  return shuffle(Object.keys(MIXES), rand).slice(0, n).map((color) => {
    const thing = pick(COLORS[color].things, rand);
    const [a, b] = shuffle(MIXES[color], rand);
    return pair(color, card(MIXES[color].join('+'), null, { mix: [a, b] }), card(thing, thing, { colorThing: thing }));
  });
}

// Small letters that are easy to take for each other. C, K and Q are never in one set, nor G and J:
// their words can start with the same sound.
export const SMALL_ALIKE = [['b', 'd', 'p', 'q'], ['h', 'm', 'n', 'u', 'r'], ['i', 'j', 'l', 't', 'f'], ['a', 'c', 'e', 'o', 'd'], ['v', 'w', 'y', 'z'], ['g', 'p', 'q', 'y']];
const SAME_SOUND = ['ckq', 'gj'];
export const sameSound = (a, b) => a !== b && SAME_SOUND.some((g) => g.includes(a) && g.includes(b));
const SMALL = Object.keys(LETTER_WORDS).map((l) => l.toLowerCase());
const taken = (chosen, id) => chosen.some((c) => c === id || looksAlike(c, id));

function smallLetters(n, rand) {
  const letters = [];
  const add = (from, upTo) => {
    for (const l of shuffle(from, rand)) if (letters.length < upTo && !letters.includes(l) && !letters.some((o) => sameSound(o, l))) letters.push(l);
  };
  add(pick(SMALL_ALIKE, rand), n - 1);
  add(SMALL, n);
  const objects = [];
  return letters.map((l) => {
    const words = LETTER_WORDS[l.toUpperCase()];
    const fine = words.filter((o) => !taken(objects, o));
    const object = pick(fine.length ? fine : words, rand);
    objects.push(object);
    return pair(l, card(l, null, { write: l }), card(object, object, { object }));
  });
}

// Short words, 3 to 5 letters. Two of a set start with the same letter, so the first letter alone
// does not do it; the others all start differently. A picture has no word under it here.
export const READ_WORDS = Object.values(LETTER_WORDS).flat().filter((id) => itemWord(id) === id && /^[a-z]{3,5}$/.test(id));
const starting = (l) => READ_WORDS.filter((w) => w[0] === l);
const TWICE = [...new Set(READ_WORDS.map((w) => w[0]))].filter((l) => starting(l).length > 1);
function words(n, rand) {
  const chosen = shuffle(starting(pick(TWICE, rand)), rand).slice(0, 2);
  for (const w of shuffle(READ_WORDS, rand)) {
    if (chosen.length < n && !chosen.some((c) => c[0] === w[0] || looksAlike(c, w))) chosen.push(w);
  }
  return chosen.map((w) => pair(w, card(`word ${w}`, null, { write: w }), card(w, null, { object: w })));
}

const shadowPair = (t, turn = 0) => pair(t, card(t, t, { object: t }), card(`${t}-shadow`, null, { shadow: t, turn }));
// Two things whose shadows are close, and two more of another such group (with 3 pairs: one more).
function closeShadows(n, rand) {
  const out = [];
  for (const group of shuffle(SHADOW_CLOSE, rand)) {
    if (out.some((t) => group.some((g) => shadowsClash(t, g)))) continue;
    out.push(...shuffle(group, rand).slice(0, Math.min(2, n - out.length)));
    if (out.length === n) break;
  }
  return out.map((t) => shadowPair(t));
}
const TURN_THINGS = SHADOW_THINGS.filter((id) => !TURN_LEFT_OUT.includes(id));
function turnedShadows(n, rand) {
  const out = [];
  for (const t of shuffle(TURN_THINGS, rand)) if (out.length < n && !out.some((o) => shadowsClash(o, t))) out.push(t);
  return out.map((t) => shadowPair(t, pick(TURNS, rand)));
}

// Two shapes that are close, then others.
function closeShapes(n, rand) {
  const couple = pick(SHAPE_COUPLES, rand);
  const shapes = [...couple, ...shuffle(Object.keys(CLOSE_SHAPES).filter((s) => !couple.includes(s)), rand)].slice(0, n);
  return shapes.map((shape) => {
    const thing = pick(CLOSE_SHAPES[shape], rand);
    return pair(shape, card(shape, shape, { shape }), card(thing, thing, { shapeThing: thing }));
  });
}
function joined(n, rand) {
  return shuffle(JOINED, rand).slice(0, n).map(({ shapes, things }) => {
    const thing = pick(things, rand);
    return pair(shapes.join('+'), card(shapes.join('+'), null, { shapes }), card(thing, thing, { joined: thing }));
  });
}

const MAKERS = {
  numbers: [(n, rand) => nearNumbers(3, 9, n, rand), (n, rand) => nearNumbers(11, 20, n, rand)],
  colors: [shades, mixes],
  letters: [smallLetters, words],
  shadows: [closeShadows, turnedShadows],
  shapes: [closeShapes, joined],
};
export const levelSet = (game, level, rand = Math.random, n = PAIRS) => (level === 1 ? makeSet(game, rand, n) : withOrder(MAKERS[game][level - 2](n, rand), rand));
// A play at a level, none of its sets from the last play (as matchPlay).
export const levelPlay = (game, level, last = [], rand = Math.random, n = PAIRS) => freshPlay(() => levelSet(game, level, rand, n), setKey, SETS_PER_PLAY, last);

// The letters a play writes on its cards, as character ids: 'b', or a word's letters.
export const lettersIn = (plan) => [...new Set(plan.flatMap((set) => set.pairs.flatMap((p) => [...(p.left.letter ?? p.left.show?.write ?? '')])))];

// A hint on levels 2 and 3 shows the idea, never her answer: the line of another pair, one she has
// already joined when there is one. stuck: the pair she is trying, or null.
export function examplePair(set, state, stuck = null) {
  const others = set.rows.left.filter((p) => p !== stuck);
  return state.matched.at(-1) ?? others.find((p) => !state.matched.includes(p)) ?? null;
}
