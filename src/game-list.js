// game-list.js — pure functions only. No DOM, no storage, no audio.
// The kinds of game and their sets (moved out of src/games.js, which exports them too).

// The menu: one row of picture tiles per kind of game, one tile per set. Each
// tile is its own game: it earns its own star and its id goes in the log.
export const GAME_ROWS = [
  { kind: 'match', games: ['numbers', 'colors', 'letters', 'shadows', 'shapes'] },
  // One road at a time (src/roads.js) and Cross the river (src/river.js) beside the two sets of crossing roads.
  { kind: 'path', games: ['path', 'path-rooms', 'road-food', 'road-hops', 'road-loops', 'river-numbers', 'river-letters', 'river-colors'] },
  { kind: 'sort', games: ['sort-colors', 'sort-kinds', 'sort-three', 'sort-again', 'sort-rule'] },
  { kind: 'odd', games: ['odd-kinds', 'odd-colors', 'odd-count', 'odd-small'] },
  { kind: 'missing', games: ['missing-1', 'missing-2', 'missing-3', 'missing-4', 'missing-5', 'missing-6'] }, // Slice 5H: one tile per level
  // Memory (src/memory.js): cards face down, two at a time.
  { kind: 'memory', games: ['memory-1', 'memory-2', 'memory-3', 'memory-4', 'memory-5'] }, // Slice 5N: one tile per level
  // PR E (E5): I spy, the find-the-things scenes as a game: one tile per place
  // (src/rooms.js GALLERY_PLACES order), the clay glasses on top of the shelf.
  { kind: 'ispy', games: ['ispy-kitchen', 'ispy-living', 'ispy-bedroom', 'ispy-study', 'ispy-garden', 'ispy-zoo', 'ispy-sea'] },
  // Finish the pattern (src/pattern.js): one tile per level, on top of the shelf.
  { kind: 'pattern', games: ['pattern-1', 'pattern-2', 'pattern-3', 'pattern-4'] },
  // The maze adventures (src/quest-worlds.js): one tile per place, all open.
  { kind: 'quest', games: ['quest-duck', 'quest-fish', 'quest-elephant', 'quest-chick'] },
  // What's missing? (src/gone.js): one set, so the bears' cubby opens it at once.
  { kind: 'gone', games: ['gone'] },
];
// The menu has two steps: the games shelf, a cubby per kind of game (GAME_KINDS,
// src/rooms.js CUBBIES; Slice H2), then that kind's sets in one row of tiles.
export const GAME_KINDS = GAME_ROWS.map((r) => r.kind);
export const gamesOf = (kind) => GAME_ROWS.find((r) => r.kind === kind)?.games ?? [];
export const GAMES = GAME_ROWS.flatMap((r) => r.games);
export const MATCH_GAMES = gamesOf('match'); // the draw-a-line sets
export const ISPY_GAMES = gamesOf('ispy'); // PR E (E5)
// An I spy set's place (src/finds.js PLACES id): 'ispy-zoo' -> 'zoo'.
export const ispyPlace = (game) => (ISPY_GAMES.includes(game) ? game.slice(5) : null);
export const kindOf = (game) => GAME_ROWS.find((r) => r.games.includes(game))?.kind ?? null;
