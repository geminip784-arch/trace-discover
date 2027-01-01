// word-card.js — the word of a picture, with her letter in it colored, and the card
// that shows her letter, the picture and the word together (the family test,
// December 2026). scene.js uses both. The parts are pure; wordInto and cardInto draw.
//
// The card is silent for now. Each word on it carries the id of its recording
// (clipOf, the ids of data/voice-script.js) as data-clip, ready for the word voices.

import { glyphOf } from './session.js';
import { isUrduLetter } from './finds.js';

// Urdu letters that never join the letter after them.
const NO_JOIN = new Set([...'اآدڈذرڑزژوےءأؤ']);
const JOINER = '\u200D'; // keeps two joined letters joined when they are in different colors (Safari)
const isUrdu = (ch) => /[\u0600-\u06FF]/.test(ch ?? '');

// Where her letter is in the word: { before, hit, after }. The first one (a
// word that starts with it, or holds it: گاڑی, fox); hit '' when it is not there.
export function letterIn(word, letter) {
  const glyph = glyphOf(letter);
  const i = isUrduLetter(letter) ? word.indexOf(glyph) : word.toLowerCase().indexOf(glyph.toLowerCase());
  return i < 0 ? { before: word, hit: '', after: '' } : { before: word.slice(0, i), hit: word.slice(i, i + glyph.length), after: word.slice(i + glyph.length) };
}

// The same three parts, with a joiner on both sides of a join between two of them.
export function joinedParts({ before, hit, after }) {
  const joins = (a, b) => isUrdu(a.at(-1)) && isUrdu(b[0]) && !NO_JOIN.has(a.at(-1)) && b[0] !== 'ء';
  const j1 = hit && before && joins(before, hit) ? JOINER : '';
  const j2 = hit && after && joins(hit, after) ? JOINER : '';
  return { before: before + j1, hit: j1 + hit + j2, after: j2 + after };
}

// The recording of a picture's word (data/voice-script.js).
export const clipOf = (o) => `find-${isUrduLetter(o.letter) ? o.letter : o.id}`;

// Write `word` into `el`, her letter in `color` (null: plain).
export function wordInto(el, word, letter, color) {
  if (!color) { el.textContent = word; return; }
  const { before, hit, after } = joinedParts(letterIn(word, letter));
  const b = document.createElement('b');
  b.style.color = color;
  b.textContent = hit;
  el.replaceChildren(before, b, after);
}

const letterEl = (char) => {
  const letter = document.createElement('div');
  letter.className = 'sc-letter';
  letter.textContent = glyphOf(char);
  return letter;
};
const cellsOf = ({ char, items, color, picture }) => items.map((o) => {
  const cell = document.createElement('div');
  cell.className = 'sc-cell';
  cell.innerHTML = `<div class="sc-slot got">${picture(o)}</div>`;
  const word = document.createElement('div');
  word.className = `wc-word${isUrduLetter(o.letter) ? ' ur' : ''}`;
  word.dataset.clip = clipOf(o);
  wordInto(word, o.word, char, color);
  cell.append(word);
  return cell;
});
// Turn the scene's tag into the card: her letter, and each picture with its word
// below it. items: the pictures she found; picture(o): its HTML.
export function cardInto(card, { char, items, color, picture }) {
  const letter = letterEl(char);
  const cells = cellsOf({ char, items, color, picture });
  card.classList.add('words');
  card.classList.toggle('one', items.length === 1);
  if (items.length === 1) {
    // One picture: the letter beside it, and its word below both.
    const top = document.createElement('div');
    top.className = 'wc-top';
    top.append(letter, cells[0].firstElementChild);
    card.replaceChildren(top, cells[0].lastElementChild);
  } else card.replaceChildren(letter, ...cells);
}

// Two letters at once (I spy's level 3): a row for each, its letter and its pictures.
// groups: [{ char, items, color, picture }].
export function cardRowsInto(card, groups) {
  card.classList.add('words', 'rows');
  card.replaceChildren(...groups.map((g) => {
    const row = document.createElement('div');
    row.className = 'wc-row';
    row.append(letterEl(g.char), ...cellsOf(g));
    return row;
  }));
}

// The card's size (--wc, px) on a w x h screen: as large as fits between the
// button columns, for a card `ratio` times as wide as --wc.
export const CARD_FIT = { high: 0.86, max: 460, side: 96 };
export const cardSize = (w, h, ratio, c = CARD_FIT) => Math.floor(Math.min(c.max, h * c.high, (w - 2 * c.side) / ratio));
