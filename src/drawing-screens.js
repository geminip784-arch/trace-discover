// drawing-screens.js — the Drawing book's screens for the shell (src/screens.js).
// drawDrawing(view, state, { newDrawStar, pick, open, lockedTap, busy, here }): draws the screen `state` is on:
//   'drawing', the menu (src/drawing-menu.js), 'dots', a dot-to-dot picture, or 'paper', free drawing.
//   pick(el, event): the tapped tile pops, then its event is played; open(event, extra): it is played at once;
//   here(): the screen is still the one drawn.
// Returns what the shell stops and pauses ({ stop, pause, resume }), or null.

import { playDots } from './dots.js';
import { playPaper } from './paper.js';
import { pictureId } from './drawing.js';
import { drawDrawingMenu } from './drawing-menu.js';
import { readDrawStars, saveDrawStar, readUnlockAll } from './storage.js';

export const DRAWING_SCREENS = ['drawing', 'dots', 'paper'];

export function drawDrawing(view, state, { newDrawStar, pick, open, lockedTap, busy, here }) {
  if (state.screen === 'paper') return playPaper(view);
  if (state.screen === 'dots') {
    const { level, picture } = state;
    // The tick earns its star; back to the menu.
    return playDots(view, {
      level,
      picture,
      onDone: () => {
        if (!here()) return;
        const id = pictureId(level, picture);
        const fresh = !readDrawStars().includes(id);
        saveDrawStar(id);
        open({ type: 'pictureDone' }, { newDrawStar: fresh ? id : null });
      },
    });
  }
  drawDrawingMenu(view, {
    newDrawStar,
    stars: readDrawStars(),
    all: readUnlockAll(), // Slice 5R: the parent's switch
    busy,
    lockedTap,
    pick,
  });
  return null;
}
