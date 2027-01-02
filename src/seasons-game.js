// seasons-game.js — the seasons on screen, opened from the Explore room's everyday shelf:
// the year of src/seasons.js, played by src/order-game.js.

import { SEASONS, SEASONS_GAME, YEAR, seasonArt, thingArt, seasonsPlay, nextSeasonsLevel, seasonsLayout, seasonsNote, YEAR_NOTE, YEAR_DONE } from './seasons.js';
import { playOrder } from './order-game.js';
import { readSeasonsLevel, saveSeasonsLevel } from './storage.js';

const TOPIC = {
  game: SEASONS_GAME, cls: 'ss', items: SEASONS, art: seasonArt, thingArt, play: seasonsPlay, nextLevel: nextSeasonsLevel, layout: seasonsLayout,
  note: seasonsNote, wholeNote: YEAR_NOTE, doneNote: YEAR_DONE, again: YEAR.yearAfter, read: () => readSeasonsLevel(), save: (level) => saveSeasonsLevel(level),
};
export const playSeasons = (view, hooks) => playOrder(view, TOPIC, hooks);
