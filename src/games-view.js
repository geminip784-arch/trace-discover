// games-view.js — the games shelf, a kind's sets and one game's screen (moved out of
// src/screens.js). screens.js decides where she is; this file draws the three
// screens and starts the right game.

import { gamesOf, kindOf, ispyPlace } from './game-list.js';
import { openTo } from './ages.js';
import { MISSING, MEMORY } from './games.js';
import { PATTERN } from './pattern.js';
import { kindStars, gameTile, gameGlow, menuRows } from './game-menu.js';
import { CUBBIES, SHELF_ART } from './rooms.js';
import { drawPicture } from './room-view.js';
import { REWARD_STAR, pipsArt } from './art.js';
import { ISPY_SHELF_ART, PATTERN_SHELF_ART, MENU, CLAY_MENU } from '../data/games.js';
import { QUEST_SHELF_ART } from './quest-art.js';
import {
  readGameStars, saveGameStar, readHowto, saveHowto, readStars, readFinds,
  readMissingRounds, readMemoryBoards, readPatternPlays, readUnlockAll, firstLevel,
} from './storage.js';
import { howtoKind, firstTime, markSeen, HOWTO_DELAY_MS } from './howto.js';
import { setNote } from './notes.js';
import { startScene } from './scene.js';
import { galleryLetter, lastGroupKind } from './finds.js';
import { tileColorOf } from './session.js';
import { isDetective } from './detective.js';
import { playDetective } from './detective-game.js';
import { playMatch, JUGNU_IMG } from './match.js';
import { playPath } from './path.js';
import { playRoads } from './roads-game.js';
import { playRiver } from './river-game.js';
import { playSort } from './sort.js';
import { playOdd } from './odd.js';
import { playMissing } from './missing.js';
import { playMemory } from './memory.js';
import { playDays } from './days-game.js';
import { playSkies } from './skies-game.js';
import { isNumberGame } from './numbers.js';
import { playNumbers } from './numbers-game.js';
import { playCases } from './cases-game.js';
import { playTelling } from './telling-game.js';
import { playPattern } from './pattern-game.js';
import { ROAD_GAMES } from './roads.js';
import { RIVER_GAMES } from './river.js';
import { playQuest } from './quest-game.js';
import { isFlip } from './flip.js';
import { playFlip } from './flip-game.js';

// The games menu's tiles: each game's frame color.
const GAME_COLORS = {
  'quest-duck': '#2E7D32', 'quest-fish': '#1E88E5', 'quest-elephant': '#E8590C', 'quest-chick': '#8E24AA',
  numbers: '#1E88E5', colors: '#FB8C00', letters: '#3949AB', shadows: '#546E7A', shapes: '#8E24AA',
  path: '#43A047', 'path-rooms': '#00897B',
  'road-food': '#E8590C', 'road-hops': '#1E88E5', 'road-loops': '#8E24AA', 'river-numbers': '#00897B', 'river-letters': '#3949AB', 'river-colors': '#C2185B', 'sort-colors': '#E8590C', 'sort-kinds': '#6D4C41',
  'sort-three': '#00897B', 'sort-again': '#1E88E5', 'sort-rule': '#8E24AA',
  'pattern-1': '#E8590C', 'pattern-2': '#1E88E5', 'pattern-3': '#8E24AA', 'pattern-4': '#2E7D32',
  'odd-kinds': '#C2185B', 'odd-colors': '#5E35B1', 'odd-count': '#00897B', 'odd-small': '#E8590C',
  'missing-1': '#D81B60', 'missing-2': '#1E88E5', 'missing-3': '#F9A825', 'missing-4': '#00897B',
  'memory-1': '#3949AB', 'memory-2': '#7B1FA2', 'memory-3': '#00838F',
  // PR E (E5): I spy's places.
  'ispy-kitchen': '#E8590C', 'ispy-living': '#6D4C41', 'ispy-bedroom': '#7B1FA2', 'ispy-study': '#3949AB',
  'ispy-garden': '#43A047', 'ispy-zoo': '#F9A825', 'ispy-sea': '#1E88E5',
};

// What stands on the shelf's top, for the kinds with no cubby in the painting (CUBBIES' `art`).
const SHELF_TOP = { ispy: ISPY_SHELF_ART /* PR E (E5) */, quest: QUEST_SHELF_ART, pattern: PATTERN_SHELF_ART };

// ---- the games shelf (Slice H2): the toy chest's first step, a cubby per kind of game ----
// A cubby glows now and then and wears her stars for that kind; a tap opens its sets.
export function drawGamesShelf(view, { onTap }) {
  const stars = readGameStars();
  drawPicture(view, {
    backdrop: SHELF_ART.backdrop, size: SHELF_ART.size, back: true,
    targets: CUBBIES.map((c) => {
      const n = kindStars(c.kind, stars);
      const art = c.art ? SHELF_TOP[c.kind] : '';
      return { id: c.kind, kind: 'spot', box: c.box, html: art + (n ? `<span class="gm-stars">${REWARD_STAR.repeat(n)}</span>` : '') };
    }),
    onTap,
  });
}

// ---- a kind's sets (Slices 5D, 5F and 5H; the two-step menu) ----
// One tile per set, with a gold star on each she has finished. Missing piece
// has a tile per level: a level opens after 3 finished rounds of the one
// before; Memory (Slice 5N) too, after 2 finished boards, and Finish the
// pattern's levels after 2 finished plays. A locked tile is faint and wears progress
// pips (Slice 5R): tapped, its pips hop and the open level before it glows. The
// parent's "Unlock all levels" switch opens them all.
// onPick(tile, game): an open tile was tapped; onLocked(tile, glowTile): a locked one.
export function drawKindMenu(view, { kind, newGameStar, onPick, onLocked }) {
  view.innerHTML = `${JUGNU_IMG}<div class="gm-menu"></div>`;
  const menu = view.querySelector('.gm-menu');
  const stars = readGameStars();
  const rounds = openTo(readMissingRounds(), firstLevel('missing'), MISSING.unlockAfter); // her age opens the first ones (src/ages.js)
  const boards = openTo(readMemoryBoards(), firstLevel('memory'), MEMORY.unlockAfter); // Slice 5N: Memory's levels open like Missing piece's
  const levelOpts = { patterns: openTo(readPatternPlays(), firstLevel('pattern'), PATTERN.unlockAfter), all: readUnlockAll() }; // Slice 5R
  const ids = gamesOf(kind);
  // PR E (E5): more than five sets take two rows (src/game-menu.js menuRows): a break after the first row.
  const { rows, perRow } = menuRows(innerWidth, innerHeight, ids.length);
  menu.style.setProperty('--n', perRow);
  menu.style.setProperty('--rows', rows);
  ids.forEach((id, i) => {
    if (rows > 1 && i === perRow) menu.insertAdjacentHTML('beforeend', '<div class="gm-break"></div>');
    addSet(gameTile(id, stars, rounds, boards, levelOpts), () => gameGlow(id, rounds, boards, levelOpts));
  });

  function tile(color, art, label) {
    const el = document.createElement('div');
    el.className = 'gm-tile';
    el.style.setProperty('--c', color);
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', label);
    el.innerHTML = art;
    menu.appendChild(el);
    return el;
  }
  function addSet({ id, locked, star, pips }, glow) {
    const el = tile(GAME_COLORS[id], CLAY_MENU[id] ?? MENU[id], id); // PR E (E2): the tile's clay picture
    el.dataset.game = id;
    if (locked) {
      el.classList.add('locked');
      el.insertAdjacentHTML('beforeend', pipsArt(pips));
    }
    if (star) {
      const s = document.createElement('span');
      s.className = `star${id === newGameStar ? ' new' : ''}`;
      s.innerHTML = REWARD_STAR;
      el.appendChild(s);
    }
    el.addEventListener('click', () => {
      if (locked) return onLocked(el, menu.querySelector(`[data-game="${glow()}"]`));
      onPick(el, id);
    });
  }
}

// One game. id: its set. note: the grown-up's line (#note); onNote(text): writes it.
// here(): she is still on this screen; isUpright(): the tablet is upright;
// setGame(game): screens.js keeps the running game (it stops, pauses and resumes it).
// onDone(fresh): finished, its star saved; fresh: the star is new.
export function playGame(view, { id, note, onNote, here, isUpright, setGame, onDone }) {
  const finish = () => {
    if (!here()) return;
    const fresh = !readGameStars().includes(id);
    saveGameStar(id);
    onDone(fresh);
  };
  const play = isNumberGame(id) ? playNumbers // from the school's Numbers page
    : id === 'cases' ? playCases // from the ABC board
    : id === 'telling' ? playTelling // from the 123 board
    : ROAD_GAMES.includes(id) ? playRoads // one road, or one that forks
    : RIVER_GAMES.includes(id) ? playRiver // the stepping stones
    : isFlip(id) ? playFlip // from the Learn room's toy blocks
    : id === 'days' ? playDays // from the Explore room's everyday shelf
    : id === 'skies' ? playSkies // and day and night
    : isDetective(id) ? playDetective // Slice 10F: from the Urdu board
      : { path: playPath, sort: playSort, odd: playOdd, match: playMatch, missing: playMissing, memory: playMemory, ispy: playIspy, pattern: playPattern, quest: playQuest }[kindOf(id)];
  // onNote: a line per row for Odd one out (Slice 5M) and Finish the pattern, per board for Sort it, and per round for the Numbers page; Dot Detective's reason, then its own line again (noteLine).
  const game = play(view, { game: id, onDone: finish, onNote, noteLine: setNote(id, kindOf(id)), note });
  setGame(game);
  if (isUpright()) game.pause();
  // PR F (F2): the first time she opens this kind of game, Jugnu shows how to
  // play once (the "?" button shows it again), under the game's line.
  const kind = howtoKind(id);
  const seen = readHowto();
  if (!firstTime(seen, kind)) return;
  const tryDemo = (left) => {
    if (!here()) return;
    const again = () => { if (left > 0) setTimeout(() => tryDemo(left - 1), HOWTO_DELAY_MS); };
    if (isUpright()) return again();
    // A game that is busy (a board still coming in) says no: try again a little later.
    Promise.resolve(game.showMe?.()).then((shown) => (shown === false ? again() : saveHowto(markSeen(readHowto(), kind))));
  };
  setTimeout(() => tryDemo(8), HOWTO_DELAY_MS);
}

// ---- I spy (PR E, E5): the find-the-things scene of one place, as a game ----
// The same play as the find scene (a letter's things among six, her finds
// kept), for one of her starred letters whose things live in that place (any
// letter that fits, before she has one: src/finds.js galleryLetter), with the
// place's own painting soft behind the tiles. Done: the set's star, back to its menu.
function playIspy(view, { game: id, onDone, note }) {
  const place = ispyPlace(id);
  const char = galleryLetter(place, readStars());
  const scene = char && startScene(view, {
    char, place, onDone,
    color: tileColorOf(char),
    lastKind: lastGroupKind(readFinds()),
    backdrop: `assets/art/scenes/scene-${place}.webp`,
    words: true, // PR F (F2): every picture's word under it
  });
  if (!scene) { setTimeout(onDone, 0); return { stop() {}, pause() {}, resume() {} }; }
  note?.classList.add('low');
  return { ...scene, stop() { note?.classList.remove('low'); scene.stop(); } };
}
