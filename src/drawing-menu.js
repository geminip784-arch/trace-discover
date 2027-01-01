// drawing-menu.js — the Drawing book's menu on screen (Slice 5E; moved out of
// src/screens.js in PR I). Free drawing (always open), then a row per level,
// marked with 1, 2 or 3 dots. A level opens after 3 pictures of the one before
// it; locked tiles are faint and wiggle. A finished picture shows in color with a star.
//
// drawDrawingMenu(view, { newDrawStar, stars, all, start, pick, lockedTap, busy })
//   stars: the finished pictures (storage readDrawStars); all: the parent's
//   "unlock all" switch (Slice 5R); start: the levels her age opens (src/ages.js); pick(el, event): a tile opens (the shell's
//   pop and navigation); lockedTap: a locked tile wiggles and the level to play glows;
//   busy(): an opening animation is playing.

import { LEVELS, levelPictures, levelLockOf, levelGlow, pictureId } from './drawing.js';
import { pictureSVG, previewSVG, LEVEL_MARK, PAPER_TILE } from '../data/drawings.js';
import { STAR, pipsArt } from './art.js';

const JUGNU_IMG = '<img class="buddy at-left" src="assets/jugnu.svg" alt="" draggable="false">';

export function drawDrawingMenu(view, { newDrawStar, stars, all, start = 1, pick, lockedTap, busy }) {
  view.innerHTML = `${JUGNU_IMG}
      <div class="dw-menu"><div class="dw-free" role="button" aria-label="paper">${PAPER_TILE}</div><div class="dw-levels"></div></div>`;
  const free = view.querySelector('.dw-free');
  free.addEventListener('click', () => pick(free, { type: 'openPaper' }));
  const levels = view.querySelector('.dw-levels');
  for (const level of LEVELS) {
    const lock = levelLockOf(level, stars, all, start);
    const open = lock === null;
    const row = document.createElement('div');
    row.className = `dw-level${open ? '' : ' locked'}`;
    row.dataset.level = level;
    row.innerHTML = `<span class="dw-mark">${LEVEL_MARK(level)}</span><div class="dw-row"></div>`;
    for (const p of levelPictures(level)) {
      const id = pictureId(level, p.id);
      const done = stars.includes(id);
      const el = document.createElement('div');
      el.className = `dw-tile${p.things.length > 1 ? ' wide' : ''}`;
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', id);
      el.innerHTML = p.things.map((t) => `<span>${done ? pictureSVG(t) : previewSVG(t)}</span>`).join('');
      if (done) {
        const star = document.createElement('span');
        star.className = `star${id === newDrawStar ? ' new' : ''}`;
        star.innerHTML = STAR;
        el.appendChild(star);
      }
      if (!open) el.insertAdjacentHTML('beforeend', pipsArt(lock));
      el.addEventListener('click', () => {
        if (!open) return busy() || lockedTap(el, [...levels.querySelectorAll(`.dw-level[data-level="${levelGlow(level, stars, all, start)}"] .dw-tile`)]);
        pick(el, { type: 'openPicture', level, picture: p.id });
      });
      row.querySelector('.dw-row').appendChild(el);
    }
    levels.appendChild(row);
  }
}
