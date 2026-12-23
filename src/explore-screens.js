// explore-screens.js — Explore's screens for the shell (moved out of src/screens.js).
// drawExplore(view, state, { pick, tap, music }): draws the screen `state` is on.
//   pick(el, event): a tapped tile pops, then its event is played (screens.js pick);
//   tap(): the button's sound; music(on): the tune rests while a voice speaks.
// Returns what the shell stops and pauses ({ stop, pause, resume }), or null.

import { drawPicker, drawLandmark } from './explore-view.js';

export function drawExplore(view, state, { pick, tap, music }) {
  if (state.screen === 'landmark') return drawLandmark(view, state, { tap, music });
  drawPicker(view, state, (el, id) => pick(el, { type: 'openPlace', id }));
  return null;
}
