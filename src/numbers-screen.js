// numbers-screen.js — the school's Numbers page (from the 123 board): six picture
// tiles in the clay Learn room, one per activity (src/numbers.js), a star on each she has finished.
// Fill the ten is faint, with its pips, until three of the others are finished.

import { NUMBER_GAMES, numberLock, lookSpots } from './numbers.js';
import { REWARD_STAR, pipsArt } from './art.js';
import { storyArt } from './quest-art.js';
import { objectPicture } from './finds.js';
import { readGameStars, readUnlockAll } from './storage.js';

const pic = (src, x, y, w, extra = '') => `<img src="${src}" alt="" draggable="false" style="left:${x}%;top:${y}%;width:${w}%;${extra}">`;
const ob = (id, x, y, w) => pic(objectPicture(id), x, y, w);
const num = (n, x, y) => `<b style="left:${x}%;top:${y}%">${n}</b>`;
const LABEL = { 'num-feed': 'feed the rabbit', 'num-train': 'number train', 'num-more': 'who has more', 'num-ducks': 'one more duck', 'num-look': 'quick look', 'num-ten': 'fill the ten' };

// Each tile's little picture: the activity's painting and its things (x, y, width in %).
const PICTURE = {
  'num-feed': ['scene-farm-gate', pic(storyArt('rabbit', 1), 8, 10, 32) + [0, 1, 2].map((i) => ob('carrot', 42 + i * 17, 56, 20)).join('') + num(3, 50, 12)],
  'num-train': ['week-train', num(1, 9, 8) + num(2, 38, 8) + num('?', 67, 8)],
  'num-more': ['number-path', pic('assets/art/avatars/avatar-bear.webp', 12, 5, 27) + pic('assets/art/avatars/avatar-cat.webp', 60, 5, 27)
    + [0, 1, 2, 3].map((i) => ob('strawberry', 6 + (i % 2) * 19, 45 + Math.floor(i / 2) * 25, 20)).join('') + [0, 1].map((i) => ob('cookie', 55 + i * 19, 55, 20)).join('')],
  'num-ducks': ['scene-river', [0, 1].map((i) => ob('duck', 6 + i * 24, 44, 27)).join('') + ob('duck', 70, 24, 27)],
  'num-look': ['scene-snow-evening', lookSpots(5).map(([x, y]) => pic('assets/art/jugnu/jugnu-front.webp', 20 + x * 42, 4 + y * 58, 17)).join('')],
  'num-ten': ['scene-farm-gate', `<i class="np-mini-tray"></i>${Array.from({ length: 7 }, (_, i) => ob('orange', 9 + (i % 5) * 16.5, 26 + Math.floor(i / 5) * 25, 15)).join('')}`],
};

// pick(tile, event): an open tile was tapped; onLocked(tile, glowTiles): the locked one (its pips hop,
// and those she has not finished glow).
export function drawNumbers(view, { newGameStar, pick, onLocked }) {
  view.innerHTML = '<div class="nm-room" aria-hidden="true"></div><div class="nm-menu"></div>';
  const menu = view.querySelector('.nm-menu');
  const stars = readGameStars();
  const all = readUnlockAll();
  for (const id of NUMBER_GAMES) {
    const lock = numberLock(id, stars, all);
    const [painting, things] = PICTURE[id];
    const el = document.createElement('div');
    el.className = `nm-tile${lock ? ' locked' : ''}`;
    el.dataset.game = id;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', LABEL[id]);
    el.innerHTML = `<div class="nm-pic" style="background-image:url(assets/art/backdrops/${painting}.webp)">${things}</div>${lock ? pipsArt(lock) : ''}`;
    if (stars.includes(id)) el.insertAdjacentHTML('beforeend', `<span class="star${id === newGameStar ? ' new' : ''}">${REWARD_STAR}</span>`);
    el.addEventListener('click', () => (lock
      ? onLocked(el, [...menu.children].filter((t) => t !== el && !stars.includes(t.dataset.game)))
      : pick(el, { type: 'openNumberGame', game: id, open: true })));
    menu.appendChild(el);
  }
}

// The tile that opens the page, on the 123 board: the clay rabbit and its carrot. onTap(tile).
export function numbersTile(onTap) {
  const el = document.createElement('div');
  el.className = 'tile bright numbers-tile';
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', 'number games');
  el.innerHTML = `<img src="${storyArt('rabbit', 1)}" alt="" draggable="false"><img src="${objectPicture('carrot')}" alt="" draggable="false">`;
  el.addEventListener('click', () => onTap(el));
  return el;
}
