// ages.js — pure functions only. No DOM, no storage, no audio.
// The level a child's games start at, from the age a grown-up picks on the children
// page (td.age, per child). It is only a start:
//   - a game that moves its own level (the Numbers page, Match, big and small letters, telling the
//     time, I spy, What's missing?, the days of the week, the mazes) starts there while nothing is saved for it,
//     then goes up or down with the child's play, as ever;
//   - a game with a tile for each level (Memory, Missing piece, Finish the pattern, Dot
//     Detective, the Drawing book) has the levels up to there open from the first day. The
//     easier ones stay open too, and no progress is ever changed.
// Sort it, Odd one out and the path page's games are of the first sort too.
// With no age picked, every game starts at level 1, as before.
// The flip books are left out: their steps follow how she reads, not how old she is.

export const AGE_KEY = 'td.age';
// 4 is "3 or 4" and 7 is "7 or older".
export const AGES = [4, 5, 6, 7];
export const AGE_NAMES = { 4: '3 or 4', 5: '5', 6: '6', 7: '7 or older' };
export const cleanAge = (v) => (AGES.includes(Number(v)) ? Number(v) : null);

// Each game's first level at 5, at 6 and at 7 or older; at 3 or 4 it is always level 1.
// Kept a little low where the level moves by itself: too easy puts itself right after one
// good play, too hard is a bad first try.
const START = {
  'num-feed': [2, 3, 3],  // counting out up to 8, then up to 12
  'num-train': [2, 2, 3], // the order of the numbers to 20, then counting back
  'num-more': [2, 3, 3],  // near numbers to 10, then numbers alone to 20
  'num-ducks': [2, 2, 3], // one more and one less, then two more and two less
  'num-look': [1, 2, 3],  // up to 5 without counting, then up to 7, then up to 10
  'num-ten': [1, 2, 3],   // what makes 5, then what makes 10
  cases: [2, 3, 3],       // never 4: that waits until she has matched all 26 (src/cases.js)
  sort: [2, 2, 3],        // closer kinds and more baskets, then no signs (each of its five sets)
  odd: [2, 2, 3],         // the rule is hers to find, then a step further (each of its four sets)
  path: [1, 2, 3],        // more tangled roads (each of the path page's eight games)
  telling: [1, 2, 3],
  skies: [1, 2, 3],       // day and night
  seasons: [1, 2, 3],     // the year in order, what belongs to each, a year that begins later
  weather: [1, 2, 3],     // its name, what goes with it, a row to remember
  days: [1, 2, 3],
  quest: [1, 2, 3],
  gone: [2, 2, 3],        // five things to remember, then six that change places
  memory: [2, 3, 4],       // never 5: the letters wait until she has done the 10 pairs
  match: [2, 2, 3],       // closer pairs, then mixed colors, words to read and 11 to 20 (each of its five sets)
  missing: [2, 3, 5],     // pieces cut from pictures at 4, pieces to turn from 5
  pattern: [2, 3, 4],
  detective: [1, 2, 3],   // level 2 asks for an Urdu word's first letter
  drawing: [2, 3, 3],
  //
  ispy: [2, 2, 3],        // the whole painted place, then two letters at once
};
export const AGE_GAMES = Object.keys(START);

export function startLevel(game, age) {
  const at = AGES.indexOf(cleanAge(age));
  return at > 0 ? START[game]?.[at - 1] ?? 1 : 1;
}

// A level-tile game's finished plays per level, { [level]: count }, as if the levels before
// `start` were done, so its own rule opens `start`. need: the plays that open a level.
// Only for showing the tiles: never saved.
export function openTo(plays, start, need) {
  const out = { ...plays };
  for (let l = 1; l < start; l++) out[l] = Math.max(out[l] ?? 0, need);
  return out;
}
