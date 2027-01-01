// sort-levels.js — pure functions only. No DOM, no storage, no audio.
// Sort it's three levels, in each of its five sets (level 1: src/sort-rules.js sortPlay). Six things a board
// at every level; the sorting asks for more:
//                level 2                                level 3
//   sort-colors  three colors, one thing in two colors  three baskets that each show two paints to mix
//   sort-kinds   two kinds from around the house        three kinds that are close, such as fruit, other food, kitchen
//   sort-three   close kinds; sky, water, land; no sign no basket has a sign
//   sort-again   three colors and three things, twice   the fronts show an example, never the rule
//   sort-rule    three of the harder rules              two things on a front, not three; then three baskets
// When the level moves: src/game-levels.js. A board's `mixed` or `free`: its baskets wear no word, it would be the answer.

import { MIXES } from '../data/match-levels.js';
import { SORT_COLORS, SORT_PAINTED, SORT_HOMES, SORT_RULES, MIXED_THINGS, CLOSE_TWO, CLOSE_THREE } from '../data/sort-things.js';
import { shuffle } from './finds.js';
import { freshPlay } from './fresh-play.js';
import { SORT, sortPlay, sortKey, threeBoard, threeKinds, ruleBoard, againThings, againBoard, object, paint, inRow } from './sort-rules.js';

const pick = (list, rand) => list[Math.floor(rand() * list.length)];

// Three colors, on the things painted in four: one of them comes in two colors, so what it is says nothing.
export function colorsBoard(rand = Math.random) {
  const colors = shuffle(SORT_COLORS, rand).slice(0, 3);
  const split = pick(SORT.splits[3], rand);
  const names = shuffle(SORT_PAINTED, rand);
  const groups = split.map((n, i) => names.splice(0, n).map((t) => paint(t, colors[i])));
  groups[1][0] = paint(groups[0][0].thing, colors[1]);
  return { game: 'sort-colors', by: 'color', baskets: colors.map((c) => ({ id: c, paint: c })), things: inRow(groups, rand) };
}

// Each basket shows two paints; what they make goes in.
export function mixBoard(rand = Math.random) {
  const colors = shuffle(Object.keys(MIXES), rand).slice(0, 3);
  const split = pick(SORT.splits[3], rand);
  const groups = colors.map((c, i) => {
    const pool = MIXED_THINGS[c].map(object);
    if (c === 'green') pool.push(...SORT_PAINTED.map((t) => paint(t, 'green')));
    return shuffle(pool, rand).slice(0, split[i]);
  });
  return { game: 'sort-colors', by: 'mix', mixed: true, baskets: colors.map((c) => ({ id: c, mix: c })), things: inRow(groups, rand) };
}

// The fronts of Sort it again at level 3: by color, one thing in the three colors; by thing, the three
// things in one color. Only the three together say what to sort by. None of them is among the six.
function byExample(set, by, again, rand) {
  const board = { ...againBoard(set, by, again), free: true };
  if (by === 'thing') return board;
  const other = pick(SORT_PAINTED.filter((t) => !set.things.includes(t)), rand);
  return { ...board, baskets: set.paints.map((c) => ({ id: c, sample: `${other}-${c}`, art: `variants/${other}-${c}` })) };
}

const PLAYS = {
  'sort-colors': {
    2: (last, rand) => freshPlay(() => colorsBoard(rand), sortKey, 2, last),
    3: (last, rand) => freshPlay(() => mixBoard(rand), sortKey, 2, last),
  },
  'sort-kinds': {
    2: (last, rand) => { const two = shuffle(CLOSE_TWO, rand); return freshPlay((i) => threeBoard('kind', shuffle(two[i], rand), rand, { game: 'sort-kinds' }), sortKey, 2, last); },
    3: (last, rand) => { const three = shuffle(CLOSE_THREE, rand); return freshPlay((i) => threeBoard('kind', shuffle(three[i], rand), rand, { game: 'sort-kinds' }), sortKey, 2, last); },
  },
  'sort-three': {
    2: (last, rand) => {
      const boards = [['kind', pick(CLOSE_THREE, rand), 0], ['home', SORT_HOMES, 0], ['kind', threeKinds(rand)[0], 2]];
      return freshPlay((i) => threeBoard(boards[i][0], shuffle(boards[i][1], rand), rand, { seeds: boards[i][2] }), sortKey, 3, last);
    },
    3: (last, rand) => {
      const boards = [['kind', threeKinds(rand)[0]], ['kind', pick(CLOSE_THREE, rand)], ['home', SORT_HOMES]];
      return freshPlay((i) => threeBoard(boards[i][0], shuffle(boards[i][1], rand), rand, { seeds: 2 }), sortKey, 3, last);
    },
  },
  'sort-again': Object.fromEntries([2, 3].map((level) => [level, (last, rand) => {
    const rounds = [['color', 'thing'], ['thing', 'color']];
    return freshPlay((i) => {
      const set = againThings(3, rand);
      const board = level === 3 ? byExample : againBoard;
      const [first, then] = rounds[i];
      return { things: set.six, by: first, boards: [board(set, first, false, rand), board(set, then, true, rand)] };
    }, sortKey, rounds.length, last).flatMap((r) => r.boards);
  }])),
  'sort-rule': {
    2: (last, rand) => {
      const hard = shuffle(SORT_RULES.harder, rand);
      const rules = ['size', 'home', 'shape'].map((by) => hard.find((r) => r.by === by));
      return freshPlay((i) => ruleBoard(rules[i], rand), sortKey, 3, last);
    },
    3: (last, rand) => {
      const hard = shuffle(SORT_RULES.harder, rand);
      const rules = [hard[0], hard.find((r) => r.by !== hard[0].by)];
      const [by, values] = rand() < 0.5 ? ['home', SORT_HOMES] : ['kind', threeKinds(rand)[0]];
      return freshPlay((i) => (i < 2 ? ruleBoard({ ...rules[i], seeds: 2 }, rand) : threeBoard(by, shuffle(values, rand), rand, { game: 'sort-rule', seeds: 2 })), sortKey, 3, last);
    },
  },
};

// A play at a level: its boards, none from the last play.
export const sortLevelPlay = (game, level, last = [], rand = Math.random) => (level === 1 ? sortPlay(game, last, rand) : PLAYS[game][level](last, rand));
