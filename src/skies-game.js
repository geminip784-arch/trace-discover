// skies-game.js — day and night on screen, opened from the Explore room's everyday shelf:
// the skies of src/skies.js, played by src/order-game.js.

import { SKIES, SKIES_GAME, DAY, skyArt, skiesPlay, nextSkiesLevel, skiesLayout, skiesNote, DAY_NOTE, DAY_DONE } from './skies.js';
import { playOrder } from './order-game.js';
import { readSkiesLevel, saveSkiesLevel } from './storage.js';

const TOPIC = {
  game: SKIES_GAME, items: SKIES, art: skyArt, play: skiesPlay, nextLevel: nextSkiesLevel, layout: skiesLayout,
  note: skiesNote, wholeNote: DAY_NOTE, doneNote: DAY_DONE, again: DAY.dayAfter, read: () => readSkiesLevel(), save: (level) => saveSkiesLevel(level),
};
export const playSkies = (view, hooks) => playOrder(view, TOPIC, hooks);
