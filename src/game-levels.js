// game-levels.js — pure functions only. No DOM, no storage, no audio.
// When the level of Sort it, Odd one out and the path page's games moves. Each set has three levels,
// and each child a level of their own in every set (src/storage.js td.levels); she sees no level.
// What a level holds: src/sort-levels.js, src/odd-levels.js, src/path-rules.js (the crossing roads),
// src/roads.js and src/river.js. Match has the same idea in src/match-levels.js.

import { gamesOf, kindOf } from './game-list.js';

export const GAME_LEVELS = 3;
export const LEVEL_KINDS = ['sort', 'odd', 'path'];
export const LEVEL_GAMES = LEVEL_KINDS.flatMap(gamesOf);
export const gameLevelOk = (n) => Number.isInteger(n) && n >= 1 && n <= GAME_LEVELS;

// Slips for each thing she had to do in the play (a thing to sort, a row, a road, a stone): at most
// `up` moves her up one level, `down` or more moves her down one. A slip is a wrong basket, card, food or
// stone, leaving the road, or a tap on the "?".
// Choosing blindly never goes up and mostly goes down (tests/game-levels.test.js plays it).
export const LEVEL_MOVES = {
  sort: { up: 0.15, down: 0.45 },  // 12 things: 1 slip, 6 slips
  odd: { up: 0.2, down: 0.8 },     // 5 rows: 1, 4
  road: { up: 0.34, down: 1.3 },   // 3 roads: 1, 4
  river: { up: 0.12, down: 0.45 }, // 17 stones: 2, 8
};
const movesOf = (game) => LEVEL_MOVES[game.startsWith('river-') ? 'river' : kindOf(game) === 'path' ? 'road' : kindOf(game)];

export function nextGameLevel(game, level, slips, things) {
  const { up, down } = movesOf(game);
  if (slips <= up * things) return Math.min(GAME_LEVELS, level + 1);
  return slips >= down * things ? Math.max(1, level - 1) : level;
}
