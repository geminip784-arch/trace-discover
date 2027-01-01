// games.js — pure functions only. No DOM, no storage, no audio.
// The rules of the games book (Slices 5D and 5F; its menu: src/game-menu.js): the board on screen
// and the attempt-log entry. Each game's own rules are in a module of their own, exported here too.
// Every random choice takes `rand` (Math.random by default) so tests can repeat it.
//
// Slice 5H: every game draws from pools, and a play never repeats the sets of
// the play before it (src/fresh-play.js; the last play is saved per game).
//
// Layout units: every game is drawn on a board 1280 x 640 units. The board is
// scaled to fit the screen right of the button column (boardFit), so cards,
// lines and traces are all kept in units and stay put when the screen changes.

import { THINGS } from '../data/finds.js';
import { GAME_ROWS, GAME_KINDS, gamesOf, GAMES, MATCH_GAMES, ISPY_GAMES, ispyPlace, kindOf } from './game-list.js';
import { musicCorner } from './render.js';
import { freshPlay } from './fresh-play.js';

// The menu's rows, and which kind a game is: src/game-list.js.
export { GAME_ROWS, GAME_KINDS, gamesOf, GAMES, MATCH_GAMES, ISPY_GAMES, ispyPlace, kindOf };

// Slice 5M: Jugnu never makes a move for her. Every set of every game is hers
// from the start; the instruction line and "show me" (below) help instead.

// Variety (Slice 5H), and the match games' rules: each in a module of its own.
export { freshPlay };
export * from './match-rules.js';

// A plain tap: her finger went down and came up without dragging. The card
// wiggles and nothing else happens: it is not a try and it is not logged.
// moved: the farthest her finger got from where it went down, in units.
export const TAP_SLOP_PX = 12;
export const isPlainTap = (moved, s, px = TAP_SLOP_PX) => moved * s <= px;

// ---------------------------------------------------------------------------
// The board on screen (CSS px)

export const BOARD = { w: 1280, h: 640, left: 136, right: 24, top: 16, bottom: 16 };

// The board fits the space right of the buttons, centred: s px per unit.
// Slice 5Q: on a short screen (a phone held sideways) music sits in the top-right
// corner (src/render.js MUSIC_CORNER). A board that would reach under it moves
// down, out of its way, when there is room below; otherwise it is made narrower
// so it ends left of the corner.
export function boardFit(w, h, b = BOARD) {
  const s = Math.min((w - b.left - b.right) / b.w, (h - b.top - b.bottom) / b.h);
  const fit = { s, left: b.left + (w - b.left - b.right - b.w * s) / 2, top: b.top + (h - b.top - b.bottom - b.h * s) / 2 };
  const corner = musicCorner(w, h);
  if (!corner || fit.left + b.w * s <= corner.x0 || fit.top >= corner.y1) return fit;
  const low = h - Math.min(b.bottom, 8) - b.h * s; // a short screen: the board may sit 8 px from the bottom
  if (low >= corner.y1) return { ...fit, top: low };
  const narrow = Math.min((corner.x0 - b.left) / b.w, (h - b.top - b.bottom) / b.h);
  return { s: narrow, left: b.left + (corner.x0 - b.left - b.w * narrow) / 2, top: b.top + (h - b.top - b.bottom - b.h * narrow) / 2 };
}

// ---------------------------------------------------------------------------
// Follow the path's rules: src/path-rules.js.
export * from './path-rules.js';

// ---------------------------------------------------------------------------
// Missing piece's rules: src/missing-rules.js.
export * from './missing-rules.js';

// ---------------------------------------------------------------------------
// Memory's rules: src/memory-rules.js.
export * from './memory-rules.js';

// ---------------------------------------------------------------------------
// The attempt log: one "game" entry per release. Stroke and find entries keep their format.
//   match games: game, set (1..3), from, to (the cards' labels; to is null when
//                she let go away from every card), ok, ms
//   odd one out: game 'odd-kinds' or 'odd-colors', set (row 1..5), from (the
//                picture she tapped, e.g. 'cup-blue'), ok, ms
//   sort it:     game 'sort-colors' or 'sort-kinds', set (board 1..2), from (the
//                thing), to (the basket's id, or null away from both), ok, ms
//   follow the path: game 'path' or 'path-rooms', road (the animal or the
//                furniture), ok (home reached) or not (left the road), ms.
//   memory:      game 'memory-1' to 'memory-3', set 1 (one board), from and to
//                (the two pictures she turned, in order), ok (a pair), ms.
//                One entry per two cards turned; the first card alone is not logged.
//   the Numbers page: game 'num-feed' and so on (src/numbers.js), set (round 1..5),
//                from (the number she gave or tapped), to (the right one), ok, ms.
//   ms: since the game opened. Jugnu's "show me" is logged as help (below), never as hers.
export function gameLogEntry({ game, set, from, to, road, ok, ms, now = new Date() }) {
  const entry = { type: 'game', time: now.toISOString(), game };
  if (set !== undefined) entry.set = set;
  if (from !== undefined) entry.from = from;
  if (to !== undefined) entry.to = to;
  if (road !== undefined) entry.road = road;
  entry.ok = ok === true;
  entry.ms = Math.max(0, Math.round(ms));
  return entry;
}

export const thingArt = (kind) => THINGS[kind]?.art ?? '';

// ---------------------------------------------------------------------------
// Show me (Slice 5J part 2)
//
// A picture-only button in the left column replays Jugnu's demonstration on
// the current set without making the move for her: a dragged piece slides
// back, and in Odd one out Jugnu points at the different card but she still
// taps it. These pick what he shows. Each only reads the game's state, never
// changes it, and returns null when there is nothing left to show.

// A "show me" goes in the attempt log as help (type 'game-help'), never as one
// of her moves: it has no answer (no ok, from or to) and is never a try.
export function showMeLogEntry({ game, set, ms, now = new Date() }) {
  const entry = { type: 'game-help', help: 'show-me', time: now.toISOString(), game };
  if (set !== undefined) entry.set = set;
  entry.ms = Math.max(0, Math.round(ms));
  return entry;
}
