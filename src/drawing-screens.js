// drawing-screens.js — the Drawing book's screens for the shell (src/screens.js).
// drawDrawing(view, state, { newDrawStar, pick, open, lockedTap, busy, here }): draws the screen `state` is on:
//   'drawing', the menu (src/drawing-menu.js), 'dots', a dot-to-dot picture, 'paper', free drawing,
//   or 'drawings', her shelf of free drawings (src/drawing-shelf.js).
//   pick(el, event): the tapped tile pops, then its event is played; open(event, extra): it is played at once;
//   here(): the screen is still the one drawn.
// Returns what the shell stops and pauses ({ stop, pause, resume }), or null.

import { playDots } from './dots.js';
import { playPaper } from './paper.js';
import { pictureId } from './drawing.js';
import { drawDrawingMenu } from './drawing-menu.js';
import { drawDrawingShelf } from './drawing-shelf.js';
import { worthKeeping } from './my-drawings.js';
import { readDrawStars, saveDrawStar, readUnlockAll, firstLevel, readPapers, readPaper, savePaper } from './storage.js';

export const DRAWING_SCREENS = ['drawing', 'drawings', 'dots', 'paper'];

// Free drawing has a shelf to go through only once something is on it.
export const hasDrawings = () => readPapers().length > 0;

// Free drawing saves itself after every stroke, once there is more than a stray touch.
function drawPaper(view, id) {
  const drawing = id ? readPaper(id) : null;
  let mine = drawing ? id : null;
  return playPaper(view, {
    drawing,
    onChange: (now) => { if (mine !== null || worthKeeping(now.strokes)) mine = savePaper(mine, now); },
    onNewSheet: () => { mine = null; },
  });
}

export function drawDrawing(view, state, { newDrawStar, pick, open, lockedTap, busy, here }) {
  if (state.screen === 'paper') return drawPaper(view, state.drawing);
  if (state.screen === 'drawings') return drawDrawingShelf(view, { papers: readPapers().reverse(), read: readPaper, pick, busy });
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
    start: firstLevel('drawing'), // the levels her age opens
    busy,
    lockedTap,
    pick: (el, event) => pick(el, event.type === 'openPaper' ? { ...event, shelf: hasDrawings() } : event),
  });
  return null;
}
