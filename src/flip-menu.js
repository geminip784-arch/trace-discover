// flip-menu.js — the flip books' two steps (src/flip.js), from the Learn room's toy blocks. Both are always
// open: the step that suits her glows softly, and a grown-up can tap the other.
//   pick(el, event): the tapped tile pops, then its event is played.

import { FLIP_LEVELS, flipSuggested, flipWord } from './flip.js';
import { readFlip, readGameStars } from './storage.js';
import { REWARD_STAR } from './art.js';
import { JUGNU_IMG } from './match.js';

const page = (x, w, text, color) => `<rect x="${x}" y="20" width="${w}" height="50" rx="7" fill="#F8EDD6" stroke="#D9C2A0" stroke-width="2"/>`
  + `<text x="${x + w / 2}" y="57" font-family="Fredoka, sans-serif" font-weight="600" font-size="34" text-anchor="middle" fill="${color}">${text}</text>`;
const rings = [16, 30, 48, 66, 80].map((x) => `<path d="M${x} 24V11" stroke="#8D93A6" stroke-width="4" stroke-linecap="round"/>`).join('');
const back = '<rect x="2" y="12" width="96" height="65" rx="11" fill="#D9A04A"/>';
const pic = (word, x, y, size) => `<image href="${flipWord(word).art}" x="${x}" y="${y}" width="${size}" height="${size}"/>`;
const svg = (inner) => `<svg viewBox="0 0 100 124" class="art clay-made" aria-hidden="true">${inner}</svg>`;
// Step 1: a picture, and a book whose first page is on its way over. Step 2: a word, and pictures to choose from.
const TILES = {
  'flip-1': svg(`<g transform="translate(6 45) scale(0.88)">${back}${page(8, 36, '', '')}<path d="M9 21 L43 21 L48 -6 L4 -6 Z" fill="#FFF6E2" stroke="#D9C2A0" stroke-width="2" stroke-linejoin="round"/>${page(48, 44, 'at', '#1F6FB0')}${rings}</g>${pic('cat', 45, 6, 37)}`),
  'flip-2': svg(`${back}${page(8, 36, 'c', '#4A2F1B')}${page(48, 44, 'at', '#1F6FB0')}${rings}${pic('hat', 1, 84, 32)}${pic('cat', 34, 82, 36)}${pic('bat', 69, 84, 30)}`),
};
const COLORS = { 'flip-1': '#E8590C', 'flip-2': '#1E88E5' };

export function drawFlipMenu(view, { newGameStar, pick }) {
  view.innerHTML = `${JUGNU_IMG}<div class="gm-menu"></div>`;
  const menu = view.querySelector('.gm-menu');
  menu.style.setProperty('--n', FLIP_LEVELS.length);
  const stars = readGameStars();
  const next = flipSuggested(readFlip());
  for (const id of FLIP_LEVELS) {
    const el = document.createElement('div');
    el.className = `gm-tile${id === next ? ' fl-next' : ''}`;
    el.dataset.game = id;
    el.style.setProperty('--c', COLORS[id]);
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', id);
    el.innerHTML = TILES[id] + (stars.includes(id) ? `<span class="star${id === newGameStar ? ' new' : ''}">${REWARD_STAR}</span>` : '');
    el.addEventListener('click', () => pick(el, { type: 'openFlip', game: id }));
    menu.appendChild(el);
  }
}
