// games-view.js — the games shelf and one game's screen (moved out of src/screens.js).
// screens.js decides where she is; this file draws the two screens and starts the
// right game.

import { kindStars, kindOf, COUNT_GAMES, ispyPlace } from './games.js';
import { CUBBIES, SHELF_ART } from './rooms.js';
import { drawPicture } from './room-view.js';
import { REWARD_STAR } from './art.js';
import { ISPY_SHELF_ART, QUEST_SHELF_ART } from '../data/games.js';
import { readGameStars, saveGameStar, readHowto, saveHowto, readStars, readFinds } from './storage.js';
import { howtoKind, firstTime, markSeen, HOWTO_DELAY_MS } from './howto.js';
import { setNote } from './notes.js';
import { startScene } from './scene.js';
import { galleryLetter, lastGroupKind } from './finds.js';
import { tileColorOf } from './session.js';
import { isDetective } from './detective.js';
import { playDetective } from './detective-game.js';
import { playMatch } from './match.js';
import { playPath } from './path.js';
import { playSort } from './sort.js';
import { playOdd } from './odd.js';
import { playMissing } from './missing.js';
import { playMemory } from './memory.js';
import { playCount } from './count.js';
import { playQuest } from './quest-game.js';

// What stands on the shelf's top, for the kinds with no cubby in the painting (CUBBIES' `art`).
const SHELF_TOP = { ispy: ISPY_SHELF_ART /* PR E (E5) */, quest: QUEST_SHELF_ART };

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
  const play = COUNT_GAMES.includes(id) ? playCount // Slice 5N: in Match, but its own screen
    : isDetective(id) ? playDetective // Slice 10F: from the Urdu board
      : { path: playPath, sort: playSort, odd: playOdd, match: playMatch, missing: playMissing, memory: playMemory, ispy: playIspy, quest: playQuest }[kindOf(id)];
  // onNote: Odd one out's line per row (Slice 5M); Dot Detective's reason, then its own line again (noteLine).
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
