// flip-menu.js — the flip books' five steps (src/flip.js), from the Learn room's toy blocks. All are always
// open: the step that suits her glows softly, and a grown-up can tap any other. After them, the words to
// trace (src/words.js).
//   pick(el, event): the tapped tile pops, then its event is played.

import { FLIP_LEVELS, flipSuggested, flipWord } from './flip.js';
import { readFlip, readGameStars } from './storage.js';
import { REWARD_STAR } from './art.js';
import { JUGNU_IMG } from './match.js';
import { START_GREEN } from './render.js';
import { sceneSvg } from '../data/flip-scenes.js';

const page = (x, w, text, color) => `<rect x="${x}" y="20" width="${w}" height="50" rx="7" fill="#F8EDD6" stroke="#D9C2A0" stroke-width="2"/>`
  + `<text x="${x + w / 2}" y="57" font-family="Fredoka, sans-serif" font-weight="600" font-size="34" text-anchor="middle" fill="${color}">${text}</text>`;
const rings = [16, 30, 48, 66, 80].map((x) => `<path d="M${x} 24V11" stroke="#8D93A6" stroke-width="4" stroke-linecap="round"/>`).join('');
const back = '<rect x="2" y="12" width="96" height="65" rx="11" fill="#D9A04A"/>';
const pic = (word, x, y, size) => `<image href="${flipWord(word).art}" x="${x}" y="${y}" width="${size}" height="${size}"/>`;
const svg = (inner) => `<svg viewBox="0 0 100 124" class="art clay-made" aria-hidden="true">${inner}</svg>`;
// A page on its way over the rings, x to x + w.
const over = (x, w) => `<path d="M${x + 1} 21 L${x + w - 1} 21 L${x + w + 4} -6 L${x - 4} -6 Z" fill="#FFF6E2" stroke="#D9C2A0" stroke-width="2" stroke-linejoin="round"/>`;
const three = (texts) => texts.map((t, i) => page(7 + i * 29.5, 27, t, i % 2 ? BLUE : BROWN)).join('');
const BLUE = '#1F6FB0', BROWN = '#4A2F1B';
const low = (inner) => `<g transform="translate(6 45) scale(0.88)">${inner}</g>`;
// Steps 1, 3 and 4: a picture, and a book with its first, last or middle page on its way over. Step 2: a word,
// and pictures to choose from. Step 5: a small scene, and three words.
const TILES = {
  'flip-1': svg(`${low(`${back}${page(8, 36, '', '')}${over(8, 36)}${page(48, 44, 'at', BLUE)}${rings}`)}${pic('cat', 45, 6, 37)}`),
  'flip-2': svg(`${back}${page(8, 36, 'c', BROWN)}${page(48, 44, 'at', BLUE)}${rings}${pic('hat', 1, 84, 32)}${pic('cat', 34, 82, 36)}${pic('bat', 69, 84, 30)}`),
  'flip-3': svg(`${low(`${back}${page(8, 44, 'bu', BROWN)}${page(56, 36, '', '')}${over(56, 36)}${rings}`)}${pic('bug', 8, 8, 40)}`),
  'flip-4': svg(`${low(`${back}${three(['h', '', 't'])}${over(36.5, 27)}${rings}`)}${pic('hat', 0, 10, 34)}${pic('hut', 66, 8, 34)}`),
  'flip-5': svg(`<svg x="9" y="2" width="82" height="61.5" viewBox="0 0 100 75">${sceneSvg(['cat', 'on', 'box'])}</svg><rect x="0" y="72" width="100" height="46" rx="10" fill="#D9A04A"/>`
    + [['cat', 5, 32], ['on', 40, 23], ['box', 66, 30]].map(([t, x, w], i) => `<rect x="${x}" y="80" width="${w}" height="31" rx="5" fill="#F8EDD6" stroke="#D9C2A0" stroke-width="2"/>`
      + `<text x="${x + w / 2}" y="101" font-family="Fredoka, sans-serif" font-weight="600" font-size="17" text-anchor="middle" fill="${i % 2 ? BLUE : BROWN}">${t}</text>`
      + [0.25, 0.75].map((f) => `<path d="M${x + w * f} 83V75" stroke="#8D93A6" stroke-width="3" stroke-linecap="round"/>`).join('')).join('')),
};
const COLORS = { 'flip-1': '#E8590C', 'flip-2': '#1E88E5', 'flip-3': '#2E9E5B', 'flip-4': '#8E5BD0', 'flip-5': '#E0A100' };

// The words to trace: a picture, and its word in chalk on a little blackboard, a green dot where to start.
const TRACE_TILE = svg(`${pic('sun', 27, 0, 46)}<rect x="2" y="54" width="96" height="62" rx="11" fill="#C98B4B"/><rect x="9" y="61" width="82" height="48" rx="6" fill="#3F6B57"/>`
  + `<text x="50" y="96" font-family="Fredoka, sans-serif" font-weight="600" font-size="38" text-anchor="middle" fill="#fff" fill-opacity="0.75">sun</text>`
  + `<circle cx="34" cy="77" r="4.5" fill="${START_GREEN.color}" stroke="${START_GREEN.ring}" stroke-width="2"/>`);

export function drawFlipMenu(view, { newGameStar, pick }) {
  view.innerHTML = `${JUGNU_IMG}<div class="gm-menu"></div>`;
  const menu = view.querySelector('.gm-menu');
  menu.style.setProperty('--n', FLIP_LEVELS.length + 1);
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
  const trace = document.createElement('div');
  trace.className = 'gm-tile';
  trace.dataset.game = 'words';
  trace.style.setProperty('--c', '#00838F');
  trace.setAttribute('role', 'button');
  trace.setAttribute('aria-label', 'trace words');
  trace.innerHTML = TRACE_TILE;
  trace.addEventListener('click', () => pick(trace, { type: 'openWords' }));
  menu.appendChild(trace);
}
