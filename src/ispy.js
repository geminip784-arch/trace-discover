// ispy.js — I spy (moved out of src/games-view.js): one place's find scene, played as a game.

import { ispyPlace } from './game-list.js';
import { galleryLetter, lastGroupKind } from './finds.js';
import { startScene } from './scene.js';
import { tileColorOf } from './session.js';
import { readStars, readFinds } from './storage.js';

// ---- I spy (PR E, E5): the find-the-things scene of one place, as a game ----
// The same play as the find scene (a letter's things among six, her finds
// kept), for one of her starred letters whose things live in that place (any
// letter that fits, before she has one: src/finds.js galleryLetter), with the
// place's own painting soft behind the tiles. Done: the set's star, back to its menu.
export function playIspy(view, { game: id, onDone, note }) {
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
