// explore-screens.js — Explore's screens for the shell (src/screens.js).
// drawExplore(view, state, { pick, open, tap, music, soon }): draws the screen `state` is on.
//   pick(el, event): a tapped tile pops, then its event is played; open(event): it is played at once;
//   tap(): the button's sound; music(on): the tune rests while a voice speaks;
//   soon(view, box, el): Jugnu's gentle "coming soon".
// Returns what the shell stops and pauses ({ stop, pause, resume }), or null.

import { surprisePlace } from './explore.js';
import { drawPicker, drawLandmark } from './explore-view.js';
import { drawWorld } from './world-view.js';

// The landmarks she has seen since the app opened: the globe shows her new ones first.
const seen = new Set();
// Where the globe takes her now (a tap on it in the Explore room, or on the landmark's small globe).
export const nextSurprise = (now = null) => surprisePlace(seen, now);

export function drawExplore(view, state, { pick, open, tap, music, soon }) {
  if (state.screen === 'world') return drawWorld(view, { tap, soon, open: (id) => open({ type: 'openPlace', id }) });
  if (state.screen === 'landmark') {
    seen.add(state.landmark);
    return drawLandmark(view, state, { tap, music, again: (el) => pick(el, { type: 'openSurprise', place: nextSurprise(state.landmark) }) });
  }
  drawPicker(view, state, (el, id) => pick(el, { type: 'openPlace', id }));
  return null;
}
