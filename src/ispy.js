// ispy.js — I spy (moved out of src/games-view.js): one place, played as a game, at the child's level.

import { ispyPlace } from './game-list.js';
import { galleryLetter, lastGroupKind } from './finds.js';
import { afterIspy } from './ispy-levels.js';
import { startRoom } from './ispy-room.js';
import { ispyNote } from './notes.js';
import { startScene } from './scene.js';
import { tileColorOf } from './session.js';
import { readStars, readFinds, readIspy, saveIspy, readLastPlay, saveLastPlay } from './storage.js';

// The level is her own, the same in every place (src/ispy-levels.js); it moves when a play is done.
// Done: the set's star, back to its menu. The grown-up's line is under the things (#note.low).
export function playIspy(view, { game: id, onDone, onNote = () => {}, note }) {
  const place = ispyPlace(id);
  const saved = readIspy();
  const done = (slips) => { saveIspy(afterIspy(saved, slips)); onDone(); };
  const scene = saved.level > 1 ? playRoom() : playTiles();
  if (!scene) { setTimeout(onDone, 0); return { stop() {}, pause() {}, resume() {} }; }
  note?.classList.add('low');
  return { ...scene, stop() { note?.classList.remove('low'); scene.stop(); } };

  // Level 1 (PR E, E5): the find scene (a letter's things among six, her finds
  // kept), for one of her starred letters whose things live in that place (any
  // letter that fits, before she has one: src/finds.js galleryLetter), with the
  // place's own painting soft behind the tiles.
  function playTiles() {
    const char = galleryLetter(place, readStars());
    let slips = 0;
    return char && startScene(view, {
      char, place, onDone: () => done(slips), onSlip: () => { slips += 1; },
      color: tileColorOf(char),
      lastKind: lastGroupKind(readFinds()),
      backdrop: `assets/art/scenes/scene-${place}.webp`,
      words: true, // PR F (F2): every picture's word under it
    });
  }

  // Levels 2 and 3: the whole painted place.
  function playRoom() {
    const room = startRoom(view, { place, level: saved.level, stars: readStars(), last: readLastPlay(id), onDone: done });
    const letters = room.scene.asks.map((a) => a.letter);
    saveLastPlay(id, letters);
    onNote(ispyNote(saved.level, letters));
    return room;
  }
}
