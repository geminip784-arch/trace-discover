// flip.js — pure functions only. No DOM, no storage, no audio.
// The flip books (words: data/flip-words.js; on screen: src/flip-game.js). Five steps, all always open:
//   flip-1, first sound:  the ending stays, the first page flips.            [m][ap]
//   flip-2, read it:      the book shows a word, she picks its picture from three with the same ending.
//   flip-3, last sound:   the last page flips, then the first and the last.  [ca][t], [c][a][t]
//   flip-4, middle sound: the middle page flips, then one more.              [h][u][t]
//   flip-5, sentences:    whole words flip, and a scene shows what they say. The [cat] is [on] the [box]
// In all but step 2 she makes what a picture shows, then taps the tick. Flipping alone wins nothing: every
// flipping page opens empty, no page says it is the right one, and the tick waits until all are filled. What
// she makes is always a real word or a real scene: when it is not the asked one, its picture comes up beside
// it and the parts both share glow, which shows the pattern and never the answer.

import { FLIP_ART, FLIP_ALIKE, FLIP_EARLY, FLIP_WHO, FLIP_PLACES, FLIP_PLACES_ALIKE } from '../data/flip-words.js';

export const FLIP_LEVELS = ['flip-1', 'flip-2', 'flip-3', 'flip-4', 'flip-5'];
export const FLIP = {
  rounds: 5,
  choices: 3,
  easyChoices: 2, // the first rounds of a child who is new to a step, and any round after `fewerAfter` misses
  easyRounds: 2,
  fewerAfter: 3,
  good: 4,        // right on the first try, on `goodDays` different days: the next step is suggested
  goodDays: 2,    // (all five in one play suggest it at once)
};
export const isFlip = (game) => FLIP_LEVELS.includes(game);
export const flipLevel = (game) => FLIP_LEVELS.indexOf(game) + 1;

// Every word: { word, letter, middle, last, end, art }.
export const FLIP_WORDS = Object.entries(FLIP_ART).map(([word, art]) => (
  { word, letter: word[0], middle: word[1], last: word[2], end: word.slice(1), art: `assets/art/${art}.webp` }));
const BY_WORD = new Map(FLIP_WORDS.map((w) => [w.word, w]));
export const flipWord = (word) => BY_WORD.get(word) ?? null;
// The endings she meets as one sound: a book has two words or more.
export const FLIP_ENDS = [...new Set(FLIP_WORDS.map((w) => w.end))].filter((end) => FLIP_WORDS.filter((w) => w.end === end).length > 1);

// The recordings a page or a word needs (data/voice-script.js), in the order they are said. A word of a
// sentence and an ending are one clip; letters are a letter sound each. Nothing plays yet: a grown-up says them.
export const wordClip = (word) => `flip-word-${word}`;
export const partClips = (level, text) => (level === 5 ? [wordClip(text)]
  : level < 3 && text.length > 1 ? [`flip-end-${text}`] : [...text].map((l) => `sound-${l}`));

const alike = (pos, a, b) => FLIP_ALIKE[pos].some((pair) => pair.includes(a) && pair.includes(b));
export function shuffled(list, rand) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// ---- the pages that can flip ----
// options for each letter of `word`: `sizes[pos]` letters there, its own among them, in a random order.
// Every mix of them is a word in the list, and no two are alike. null: the list has no such set.
export function letterPages(word, sizes, rand = Math.random) {
  const letters = [0, 1, 2].map((pos) => shuffled([...new Set(FLIP_WORDS.map((w) => w.word[pos]))], rand));
  const real = (o) => o[0].every((a) => o[1].every((b) => o[2].every((c) => BY_WORD.has(a + b + c))));
  const grow = (options) => {
    const pos = sizes.findIndex((n, i) => options[i].length < n);
    if (pos < 0) return options;
    for (const l of letters[pos]) {
      if (options[pos].some((o) => o === l || alike(pos, o, l))) continue;
      const next = options.map((o, i) => (i === pos ? [...o, l] : o));
      const done = real(next) && grow(next);
      if (done) return done;
    }
    return null;
  };
  const found = grow([...word].map((l) => [l]));
  return found && found.map((o) => shuffled(o, rand));
}

// A round: { level, word, art, slots }. slots: the pages of the book, { text, options }: what the asked
// word has there, and what the page can show (one option: a page that does not flip).
const round = (level, w, slots) => ({ level, word: w.word, art: w.art, slots });
const slot = (text, options = [text]) => ({ text, options });
export const flips = (s) => s.options.length > 1;

// How many letters each place has, for a kind of round, in the order it is tried when the list is too short.
const SHAPES = {
  1: { pair: [[2, 1, 1]], three: [[3, 1, 1]] },
  3: { pair: [[1, 1, 2]], three: [[1, 1, 3], [1, 1, 2]], grid: [[2, 1, 2], [1, 1, 3], [1, 1, 2]] },
  4: { pair: [[1, 2, 1]], three: [[1, 3, 1], [1, 2, 1]], grid: [[2, 2, 1], [1, 2, 2], [1, 3, 1], [1, 2, 1]] },
};
const KINDS = {
  1: { easy: ['pair', 'pair', 'three', 'three', 'three'], full: Array(5).fill('three') },
  3: { easy: ['pair', 'pair', 'three', 'three', 'grid'], full: ['pair', 'three', 'pair', 'three', 'grid'] },
  4: { easy: ['pair', 'pair', 'three', 'three', 'grid'], full: ['pair', 'three', 'pair', 'three', 'grid'] },
};

// One round of steps 1, 3 and 4 for a word; null if the list has no pages for it.
export function letterRound(level, word, shape, rand = Math.random) {
  const w = flipWord(word);
  const o = letterPages(word, shape, rand);
  if (!o) return null;
  if (level === 1) return round(1, w, [slot(w.letter, o[0]), slot(w.end)]);
  if (level === 3 && shape[0] === 1) return round(3, w, [slot(w.letter + w.middle), slot(w.last, o[2])]);
  return round(level, w, [...w.word].map((l, i) => slot(l, o[i])));
}
// One round of step 2: { level, word, art, slots, cards }. cards: three words of its book.
export function readRound(word, rand = Math.random) {
  const w = flipWord(word);
  const o = letterPages(word, [FLIP.choices, 1, 1], rand);
  return o && { ...round(2, w, [slot(w.letter), slot(w.end)]), cards: o[0].map((l) => flipWord(l + w.end)) };
}

// What two rounds should not share: the letters that stay.
const stem = (level, w) => (level === 3 ? w.letter + w.middle : level === 4 ? w.letter + w.last : w.end);

// A play of steps 1 to 4: five different words. Never two rounds in a row with the same letters staying, and
// none from the play before (last: its words), as far as the list allows. isNew: her first rounds have two
// choices, and in the first two steps the letters she meets early.
function wordPlay(level, { last, isNew }, rand) {
  const rounds = [];
  const used = [];
  for (let k = 0; k < FLIP.rounds; k++) {
    const easy = isNew && k < FLIP.easyRounds;
    const kind = level === 2 ? null : KINDS[level][isNew ? 'easy' : 'full'][k];
    const shapes = kind ? SHAPES[level][kind] : [null];
    // A pair is best from letters that only have two words: the others come in the bigger rounds.
    const wide = (w) => kind === 'pair' && FLIP_WORDS.filter((o) => stem(level, o) === stem(level, w)).length > 2;
    const cost = (w) => (wide(w) ? 2 : 0) + (last.includes(w.word) ? 4 : 0) + (used.at(-1) === stem(level, w) ? 8 : 0) + (used.includes(stem(level, w)) ? 1 : 0);
    const words = shuffled(FLIP_WORDS.filter((w) => !rounds.some((r) => r.word === w.word) && (!easy || level > 2 || FLIP_EARLY.includes(w.letter))), rand)
      .map((w) => [cost(w), w]).sort((a, b) => a[0] - b[0]);
    // Letters that already stayed in this play only come again when nothing else can be made.
    const make = (shape, again) => {
      for (const [, w] of words) {
        if (!again && used.includes(stem(level, w))) continue;
        const r = level === 2 ? readRound(w.word, rand) : letterRound(level, w.word, shape, rand);
        if (r) return r;
      }
      return null;
    };
    const r = [false, true].reduce((first, again) => first ?? shapes.reduce((found, shape) => found ?? make(shape, again), null), null);
    rounds.push(r);
    used.push(stem(level, flipWord(r.word)));
  }
  return rounds;
}

// ---- step 5: sentences ----
export const sentence = ([who, prep, place]) => `The ${who} is ${prep} the ${place}`;
const BOTH = FLIP_PLACES.in.filter((p) => FLIP_PLACES.on.includes(p)); // she can be in them and on them
// `n` of a list, `value` among them, in a random order; no two places that look alike.
function some(value, list, n, rand) {
  const out = [value];
  for (const x of shuffled(list, rand)) {
    if (out.length < n && !out.includes(x) && !FLIP_PLACES_ALIKE.some((pair) => pair.includes(x) && pair.some((y) => out.includes(y)))) out.push(x);
  }
  return shuffled(out, rand);
}
// The first two rounds: "in" or "on" stays, small pictures under the words. Then it flips too, words only.
function sentencePlay({ last, isNew }, rand) {
  const n = isNew ? FLIP.easyChoices : FLIP.choices;
  const make = () => {
    const whos = shuffled(FLIP_WHO, rand);
    const preps = shuffled(['in', 'on'], rand);
    const preps2 = shuffled(['in', 'on', rand() < 0.5 ? 'in' : 'on'], rand);
    const all = shuffled(BOTH, rand);
    return whos.map((who, k) => {
      const early = k < FLIP.easyRounds;
      const prep = early ? preps[k] : preps2[k - FLIP.easyRounds];
      const places = early ? FLIP_PLACES[prep] : BOTH;
      const place = early ? shuffled(places.filter((p) => !BOTH.includes(p)), rand)[0] : all[(k - FLIP.easyRounds) % all.length];
      const parts = [who, prep, place];
      return {
        level: 5, word: parts.join('-'), art: null, pictures: early,
        slots: [slot(who, some(who, FLIP_WHO, n, rand)), early ? slot(prep) : slot(prep, shuffled(['in', 'on'], rand)), slot(place, some(place, places, early ? n : FLIP.easyChoices, rand))],
      };
    });
  };
  const again = (play) => play.filter((r) => last.includes(r.word)).length;
  let best = make();
  for (let i = 0; i < 20 && again(best); i++) { const next = make(); if (again(next) < again(best)) best = next; }
  return best;
}

export const flipPlay = (level, { last = [], isNew = false } = {}, rand = Math.random) => (
  level === 5 ? sentencePlay({ last, isNew }, rand) : wordPlay(level, { last, isNew }, rand));

// ---- one round, tap by tap ----
// options: what each page can still show; at: what each shows (null: empty); made: the wrong word or scene
// she checked last, part by part, or (step 2) the wrong picture's word; off: the pictures she has tried.
export const startFlip = (r) => ({
  options: r.slots.map((s) => s.options), at: r.slots.map((s) => (flips(s) ? null : s.text)), made: null, misses: 0, off: [], won: false,
});
export const madeWord = (level, at) => (level === 5 ? at.join('-') : at.join(''));

export function flipPage(state, page) {
  const list = state.options[page];
  if (state.won || !list || list.length < 2) return state;
  const at = [...state.at];
  at[page] = list[(list.indexOf(at[page]) + 1) % list.length];
  return { ...state, at, made: null };
}
// The tick: every page shows something, and she has not checked this one yet.
export const canCheck = (state) => !state.won && !state.at.includes(null) && state.made === null;
export function checkFlip(state, r) {
  if (!canCheck(state)) return state;
  if (state.at.every((t, i) => t === r.slots[i].text)) return { ...state, won: true };
  const misses = state.misses + 1;
  // After three misses every page has two choices left: the right one, and the one it shows or one more.
  // She still flips and decides.
  const options = misses < FLIP.fewerAfter ? state.options : state.options.map((list, i) => {
    const right = r.slots[i].text;
    const other = state.at[i] !== right ? state.at[i] : list.find((t) => t !== right);
    return list.filter((t) => t === right || t === other);
  });
  return { ...state, misses, options, made: state.at };
}
// The parts the wrong word shares with the asked one: they glow.
export const sharedParts = (state, r) => (state.made ?? []).map((t, i) => t === r.slots[i].text);
// Step 2: a picture.
export function pickPicture(state, r, word) {
  if (state.won || state.off.includes(word) || !r.cards.some((c) => c.word === word)) return state;
  if (word === r.word) return { ...state, won: true, made: null };
  return { ...state, misses: state.misses + 1, made: word, off: [...state.off, word] };
}

// ---- which step to suggest. saved: { step, days: the days she did well at it }. ----
const LAST = FLIP_LEVELS.length;
export function flipSaved(v) {
  // Before steps 3 to 5 it was { days, ready }: ready meant step 2.
  const step = Number.isInteger(v?.step) && v.step >= 1 && v.step <= LAST ? v.step : v?.ready === true ? 2 : 1;
  const days = Array.isArray(v?.days) && !(v.ready === true && !v.step) ? v.days.filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).slice(-FLIP.goodDays) : [];
  return { step, days };
}
// After a finished play. first: how many of its rounds were right on the first try. Only a play of the
// suggested step counts, so a grown-up can try the others.
export function flipAfterPlay(saved, { level, first, day }) {
  if (level !== saved.step || level === LAST || first < FLIP.good) return saved;
  const days = saved.days.includes(day) ? saved.days : [...saved.days, day];
  return first === FLIP.rounds || days.length >= FLIP.goodDays ? { step: saved.step + 1, days: [] } : { ...saved, days };
}
export const flipIsNew = (saved, level = 1) => level > saved.step || (level === saved.step && saved.days.length === 0);
export const flipSuggested = (saved) => FLIP_LEVELS[saved.step - 1];
