// game-menu.js — pure functions only. No DOM, no storage, no audio.
// The games menu (moved out of src/games.js): the stars a kind wears on the
// shelf, a set's tile (its star, its lock and pips) and how big the tiles are.
// src/games-view.js draws it.

import { gamesOf, COUNT_GAMES, kindOf } from './game-list.js';
import { MISSING, missingLevel, missingLevelOpen, MEMORY, memoryLevel, memoryLevelOpen } from './games.js';
import { COUNT, countLevel, countLevelOpen } from './count-rules.js';
import { PATTERN, patternLevel, patternLevelOpen } from './pattern.js';
import { levelLock, glowLevel } from './unlocks.js';

// Step 1: how many of a kind's sets she has finished (stars: her saved game ids).
export const kindStars = (kind, stars) => gamesOf(kind).filter((id) => stars.includes(id)).length;

// Step 2: one set's tile. A Missing piece level is locked until she earns it
// (src/games.js missingLevelOpen), and so is a Memory level (Slice 5N,
// memoryLevelOpen) and Count's level 2 (Slice 5R, countLevelOpen).
// rounds: Missing piece's finished rounds per level; boards: Memory's finished
// boards per level; counts: Count's td.count ({ plays, kept }); patterns:
// Finish the pattern's finished plays per level (patternLevelOpen); all: the
// parent's "Unlock all levels" switch for this child (Slice 5R).
// Returns { id, locked, star, pips }: pips is src/unlocks.js levelLock's
// { need, have } on a locked tile, else null. A locked tile's pips hop when
// tapped and the open level before it glows (gameGlow).
function levelOf(id, rounds, boards, counts, patterns) {
  const kind = kindOf(id);
  if (kind === 'missing') {
    const level = missingLevel(id);
    return { level, open: missingLevelOpen(level, rounds), have: rounds[level - 1], need: MISSING.unlockAfter };
  }
  if (kind === 'memory') {
    const level = memoryLevel(id);
    return { level, open: memoryLevelOpen(level, boards), have: boards[level - 1], need: MEMORY.unlockAfter };
  }
  if (COUNT_GAMES.includes(id)) {
    const level = countLevel(id);
    return { level, open: countLevelOpen(level, counts), have: counts.plays?.[level - 1], need: COUNT.unlockAfter };
  }
  if (kind === 'pattern') {
    const level = patternLevel(id);
    return { level, open: patternLevelOpen(level, patterns), have: patterns[level - 1], need: PATTERN.unlockAfter };
  }
  return null;
}

export function gameTile(id, stars, rounds = {}, boards = {}, { counts = {}, patterns = {}, all = false } = {}) {
  const lv = levelOf(id, rounds, boards, counts, patterns);
  const pips = lv ? levelLock({ ...lv, all }) : null;
  return { id, locked: pips !== null, star: stars.includes(id), pips };
}

// Slice 5R: the tile to glow when she taps locked tile `id`: the nearest open
// level of the same game before it (same arguments as gameTile). null if none.
export function gameGlow(id, rounds = {}, boards = {}, { counts = {}, patterns = {}, all = false } = {}) {
  const lv = levelOf(id, rounds, boards, counts, patterns);
  if (!lv) return null;
  const prefix = id.slice(0, id.lastIndexOf('-') + 1);
  const ids = gamesOf(kindOf(id)).filter((g) => g.startsWith(prefix));
  const levels = ids.map((g) => Number(g.slice(prefix.length)));
  const open = (l) => !gameTile(`${prefix}${l}`, [], rounds, boards, { counts, patterns, all }).locked;
  const l = glowLevel(levels, open, lv.level);
  return l === null ? null : `${prefix}${l}`;
}

// A menu tile's side in CSS px, for n tiles in one row on a w x h screen. The
// row sits right of the button column (136 px) with 24 px to spare on the
// right and 28 px between tiles. index.html's .gm-tile --t is the same rule.
export const MENU_TILE = { max: 200, min: 140, gap: 28, left: 136, right: 24, spare: 120 };
export const menuTileSize = (w, h, n, m = MENU_TILE) =>
  Math.min(m.max, (w - m.left - m.right - (n - 1) * m.gap) / n, h - m.spare);
// PR E (E5): more than five sets (I spy's seven places) take two rows, the
// first one the longer (4 + 3); the tiles are as big as both rows allow.
export const menuRows = (w, h, n, m = MENU_TILE) => {
  const rows = n > 5 ? 2 : 1;
  const perRow = Math.ceil(n / rows);
  const size = Math.min(menuTileSize(w, h, perRow, m), (h - m.spare - (rows - 1) * m.gap) / rows);
  return { rows, perRow, size };
};
