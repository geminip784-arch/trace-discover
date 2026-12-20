// word-fit.js — pure functions only. No DOM, no storage, no audio.
// PR H: a thing's word label (src/howto-view.js fitWordLabel, src/scene.js fitWord)
// shrinks to fit its card on a short screen, but never below WORD_MIN px on
// screen. A word that still does not fit at WORD_MIN goes onto two lines
// inside its card (splitWord), at WORD_MIN.

export const WORD_MIN = 14;

const VOWELS = new Set('aeiouy');
// Pairs never split: they make one sound (sh, ch, ...) or start a syllable together (br, st, ...).
const KEEP = new Set(['ch', 'sh', 'th', 'ph', 'wh', 'ck', 'ng', 'qu',
  'bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'pl', 'pr', 'sc', 'sk', 'sl', 'sm', 'sn', 'sp', 'st', 'sw', 'tr', 'tw']);

// A word on two lines: [first, second], or null for a word too short to split
// (fewer than 5 letters). Two words split at the space nearest the middle; one
// word before a consonant, between two consonants (lunch-box, straw-berry) or
// after a vowel (ele-phant), never inside a pair that goes together (sh, br),
// nearest the middle, each line 2 letters or more, with a hyphen.
export function splitWord(word) {
  const w = String(word ?? '').trim();
  const spaces = [...w].map((ch, i) => (ch === ' ' ? i : -1)).filter((i) => i > 0);
  const mid = w.length / 2;
  const nearest = (cuts) => cuts.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || b - a)[0];
  if (spaces.length) {
    const i = nearest(spaces);
    return [w.slice(0, i), w.slice(i + 1)];
  }
  if (w.length < 5) return null;
  const low = w.toLowerCase();
  const letter = (ch) => /\p{L}/u.test(ch);
  const isVowel = (i) => VOWELS.has(low[i]);
  const cuts = [];
  for (let i = 2; i <= w.length - 2; i++) cuts.push(i);
  const ok = (i) => letter(low[i - 1]) && letter(low[i]);
  const cons = (i) => i < low.length && letter(low[i]) && !isVowel(i);
  // A cut's cost: its distance from the middle, more after a vowel than between
  // two consonants, and more before three consonants in a row (lun-chbox).
  const cost = (i) => Math.abs(i - mid) + (isVowel(i - 1) ? 1.25 : 0) + (cons(i) && cons(i + 1) && cons(i + 2) ? 1 : 0);
  const good = cuts.filter((i) => ok(i) && !isVowel(i) && (isVowel(i - 1) || !KEEP.has(low.slice(i - 1, i + 1))));
  const i = good.length ? good.sort((a, b) => cost(a) - cost(b) || b - a)[0] : Math.round(mid);
  return [`${w.slice(0, i)}-`, w.slice(i)];
}

// How a label fits: `need` the label's width at its normal size, `avail` the
// card's room (the same px), `base` its normal size on screen (px). Returns
// { scale, lines }: scale the size's factor (1 when it fits), lines null for one
// line, or the two lines; `lineNeed(lines)` gives the wider line's width at the
// normal size (measured by the caller).
export function fitLabel({ need, avail, base, word, lineNeed, min = WORD_MIN }) {
  if (!(need > avail) || !(avail > 0)) return { scale: 1, lines: null };
  const floor = Math.min(1, min / base);
  const scale = Math.floor((avail / need) * 1000) / 1000;
  if (scale >= floor) return { scale, lines: null };
  const lines = splitWord(word);
  if (!lines) return { scale: floor, lines: null };
  // On two lines at WORD_MIN (or smaller still, never below it): it covers as little of the picture as it can.
  return { scale: Math.max(floor, Math.min(floor, Math.floor((avail / lineNeed(lines)) * 1000) / 1000)), lines };
}
