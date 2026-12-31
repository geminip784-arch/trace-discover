// cases.js — pure functions only. No DOM, no storage, no audio.
// Big and small letters, from the ABC board's duck tile: one of a pair is there (A), and she
// taps the other of the pair (a) among three cards. src/cases-game.js puts it on screen.
// Letters only: no sound of a letter is asked for or played. Five pairs make a play. Four levels:
//   1  the small letter looks like the big one (C c); the other cards look nothing like it
//   2  it looks different (G g); the other cards are any letters
//   3  all 26, the other cards look like the right one (b, d, p), and it may ask small to big
//   4  two of those, then three little words in big letters (CAT, cat): the other
//      cards differ from the right one by one letter
// The level is each child's own. It goes up after a play with at most one slip, down after a
// play with many; level 4 waits until she has matched each of the 26 once at the first try.
// The letters she knows least come first, and those she missed come again in the next play.
// A hint turns every card over in turn to show its own partner: never which card is right.

import { shuffle } from './finds.js';
import { FLIP_WORDS } from './flip.js';
import { numbersFrame } from './numbers-layout.js';

export const CASES = { rounds: 5, levels: 4, choices: 3, upAt: 1, downAt: 5, hintAfter: 1, known: 3 };

export const LETTERS = [...'abcdefghijklmnopqrstuvwxyz'];
export const SAME_SHAPE = [...'cijkopstuvwxyz'];
export const NEW_SHAPE = LETTERS.filter((l) => !SAME_SHAPE.includes(l));

// Letters that are easy to take for each other, small (b d) or big (E F).
const ALIKE = {
  a: 'oecdq', b: 'dphqr', c: 'oeagq', d: 'bqapo', e: 'caof', f: 'tjle', g: 'qpyjc', h: 'nbkm', i: 'jt', j: 'igyu',
  k: 'xhr', l: 'tfj', m: 'nwuh', n: 'mhuz', o: 'aceq', p: 'qbgdr', q: 'pgdbo', r: 'nfpb', s: 'zcg', t: 'flij',
  u: 'nvwyj', v: 'wyux', w: 'vmun', x: 'kvzy', y: 'gvjux', z: 'sxn',
};
export const alike = (a, b) => ALIKE[a].includes(b) || ALIKE[b].includes(a);
// A big I and a small l are both one plain stick, so the two never stand in one question.
const TWINS = 'il';
export const twins = (a, b) => a !== b && TWINS.includes(a) && TWINS.includes(b);

export const CASE_WORDS = FLIP_WORDS.map((w) => w.word);
const oneApart = (a, b) => [...a].filter((l, i) => l !== b[i]).length === 1;
const wordsNear = (word) => CASE_WORDS.filter((w) => oneApart(w, word) && ![...w].some((l, i) => twins(l, word[i])));
const ASKED_WORDS = CASE_WORDS.filter((w) => wordsNear(w).length >= CASES.choices - 1);

// ---- a play ----
// What she has done: { level, known: { a: 0..3 }, missed: [] }. known: how often she matched a
// letter at the first try since she last missed it. Anything broken reads as a fresh start.
export function casesSaved(raw) {
  const known = {};
  for (const l of LETTERS) if (Number.isInteger(raw?.known?.[l]) && raw.known[l] > 0) known[l] = Math.min(CASES.known, raw.known[l]);
  const level = Number.isInteger(raw?.level) && raw.level >= 1 && raw.level <= CASES.levels ? raw.level : 1;
  const missed = Array.isArray(raw?.missed) ? raw.missed.filter((k) => LETTERS.includes(k) || ASKED_WORDS.includes(k)) : [];
  return { level, known, missed };
}

// The n to ask: missed ones first, then those she knows least; last play's only when no other is left.
function pickItems(pool, n, { known, missed }, last, rand) {
  const rank = (k) => (missed.includes(k) ? -1 : last.includes(k) ? 10 : known[k] ?? 0);
  return shuffle(pool, rand).sort((a, b) => rank(a) - rank(b)).slice(0, n);
}

function caseRound(item, level, rand) {
  const word = item.length > 1;
  const others = word ? wordsNear(item)
    : LETTERS.filter((l) => l !== item && !twins(l, item) && (level === 1 ? !alike(l, item) : level === 2 || alike(l, item)));
  // The two others are no twins of each other either.
  const [first, ...rest] = shuffle(others, rand);
  const choices = shuffle([item, first, rest.find((o) => ![...o].some((l, i) => twins(l, first[i])))], rand);
  return { item, word, toBig: level >= 3 && rand() < 0.5, choices, right: choices.indexOf(item) };
}

// The five rounds of a play. last: what the play before asked.
export function casesPlay(saved, last = [], rand = Math.random) {
  const { level } = saved;
  const pool = level === 1 ? SAME_SHAPE : level === 2 ? NEW_SHAPE : LETTERS;
  const words = level === 4 ? 3 : 0;
  const items = [...shuffle(pickItems(pool, CASES.rounds - words, saved, last, rand), rand), ...pickItems(ASKED_WORDS, words, saved, last, rand)];
  return items.map((item) => caseRound(item, level, rand));
}

// What to save after a play. results: { item, first (right at the first try), helped (she tapped "?") } each.
// slips: her wrong taps and the times she asked for help.
export function casesAfterPlay(saved, results, slips) {
  const known = { ...saved.known };
  for (const { item, first, helped } of results) {
    if (!LETTERS.includes(item)) continue;
    if (!first) delete known[item];
    else if (!helped) known[item] = Math.min(CASES.known, (known[item] ?? 0) + 1);
  }
  let { level } = saved;
  if (slips >= CASES.downAt) level = Math.max(1, level - 1);
  else if (slips <= CASES.upAt && (level < 3 || LETTERS.every((l) => known[l]))) level = Math.min(CASES.levels, level + 1);
  return { level, known, missed: results.filter((r) => !r.first).map((r) => r.item) };
}

// The grown-up's line for a round.
export function casesNote({ word, toBig }) {
  if (word) return toBig ? 'Find the same word in big letters' : 'Find the same word in small letters';
  return toBig ? 'Which big letter goes with it?' : 'Which small letter goes with it?';
}

// ---- how a letter is drawn ----
// The character files (data/chars) for a letter or a word, big or small.
export const casesIds = (item, big) => [...(big ? item.toUpperCase() : item)];

// Letters side by side on one writing line, true to size: a small one is smaller, a tail hangs down.
// chars: their files; width, bottom: how much room the picture has (writing-line units: 1 is a big letter's height).
const GAP = 0.24, PAD = 0.14, LINE = 0.15;
export const casesWidth = (chars) => chars.reduce((w, c) => w + c.width, (chars.length - 1) * GAP);
export function casesArt(chars, { width, bottom }, color) {
  let x = (width - casesWidth(chars)) / 2;
  let ink = '';
  for (const c of chars) {
    const at = ([px, py]) => `${(px + x).toFixed(3)},${py}`;
    for (const s of c.strokes) {
      const pts = s.points.length === 1 ? [s.points[0], s.points[0]] : s.points;
      ink += `<polyline points="${pts.map(at).join(' ')}"/>`;
    }
    x += c.width + GAP;
  }
  return `<svg viewBox="${-PAD} ${-PAD} ${(width + 2 * PAD).toFixed(3)} ${(bottom + 2 * PAD).toFixed(3)}" fill="none" stroke="${color}" stroke-width="${LINE}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ink}</svg>`;
}
// The room every letter of a round gets, the same on every card, so no card's size gives it away.
export function casesRoom(allChars) {
  const low = Math.max(...allChars.flat().flatMap((c) => c.strokes.flatMap((s) => s.points.map((p) => p[1]))));
  return { width: Math.max(...allChars.map(casesWidth)), bottom: Math.max(1, low) };
}

// ---- where things stand, in CSS px ----
const box = (x, y, w, h = w) => ({ x, y, w, h });
export function casesLayout(w, h, word = false) {
  const { short, room } = numbersFrame(w, h);
  // The five dots stand in a column at the left, clear of the cards on any screen.
  const r = short ? 6 : 11;
  const step = short ? 20 : 36;
  const midY = room.y + room.h / 2;
  const dots = Array.from({ length: CASES.rounds }, (_, i) => ({ x: room.x + r + 2, y: midY + (i - 2) * step, r }));
  const x0 = room.x + 2 * r + (short ? 10 : 24);
  const W = room.x + room.w - x0;
  const mid = x0 + W / 2;
  const gapY = short ? 14 : 44;
  const gapX = short ? 14 : 40;
  const pad = short ? 8 : 18;
  const aspect = word ? 1.55 : 1;
  const ch = Math.min(word ? 190 : 210, (room.h - gapY - 2 * pad) / 2, (W - 2 * gapX) / 3 / aspect);
  const cw = ch * aspect;
  const top = room.y + (room.h - (2 * ch + 2 * pad + gapY)) / 2;
  const tray = box(mid - cw - 1.5 * pad, top, 2 * cw + 3 * pad, ch + 2 * pad);
  const slots = [0, 1].map((i) => box(tray.x + pad + i * (cw + pad), top + pad, cw, ch));
  const cards = [-1, 0, 1].map((k) => box(mid + k * (cw + gapX) - cw / 2, tray.y + tray.h + gapY, cw, ch));
  // The big duck beside the big letter's place, the little duck beside the small one's.
  const free = tray.x - x0 - (short ? 4 : 16);
  const big = Math.min(tray.h, free);
  const small = big * 0.58;
  const foot = tray.y + tray.h;
  const ducks = [box(tray.x - big - (short ? 2 : 8), foot - big, big), box(tray.x + tray.w + (short ? 2 : 8), foot - small, small)];
  // At the end the five pairs stand in a row, the big one over the small one.
  const pg = short ? 8 : 20;
  const pw = Math.min(short ? 130 : 200, (W - (CASES.rounds - 1) * pg) / CASES.rounds);
  const ph = Math.min(room.h * 0.8, pw * 1.5);
  const pairs = Array.from({ length: CASES.rounds }, (_, i) => box(mid + (i - 2) * (pw + pg) - pw / 2, midY - ph / 2, pw, ph));
  return { short, dots, tray, slots, cards, ducks, pairs, jugnu: short ? 44 : 84 };
}
