// words-menu.js — the words to trace (src/words.js), from the flip books' page: six pictures with their
// words, then a tile that turns to the next six. All always open: the word that suits her glows softly.
// Also the picture card that comes up once a word is written.

import { WORD_PAGES, wordId, wordArt, wordsPart, wordSuggested } from './words.js';
import { readStars, readGameStars } from './storage.js';
import { REWARD_STAR, NEXT_PAGE } from './art.js';
import { JUGNU_IMG } from './match.js';
import { TILE_COLORS } from './session.js';

// state: the screen's. pick(tile, event): the tapped tile pops, then its event is played.
export function drawWordsMenu(view, { state, newGameStar, pick }) {
  const stars = readGameStars();
  const known = readStars();
  const part = wordsPart(state, known, stars);
  const next = wordSuggested(known, stars);
  view.innerHTML = `${JUGNU_IMG}<div class="gm-menu"></div>`;
  const menu = view.querySelector('.gm-menu');
  menu.style.setProperty('--n', 4); // two rows: four tiles, then three
  menu.style.setProperty('--rows', 2);
  const add = (cls, id, label, color, html, event) => {
    const el = document.createElement('div');
    el.className = `gm-tile ${cls}`;
    el.dataset.game = id;
    el.style.setProperty('--c', color);
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', label);
    el.innerHTML = html;
    el.addEventListener('click', () => pick(el, event));
    menu.appendChild(el);
  };
  WORD_PAGES[part].forEach((word, i) => {
    const id = wordId(word);
    if (i === 4) menu.insertAdjacentHTML('beforeend', '<div class="gm-break"></div>');
    add(word === next ? 'fl-next' : '', id, `trace ${word}`, TILE_COLORS[i],
      `<svg viewBox="0 0 100 100" class="art" aria-hidden="true"><image href="${wordArt(word)}" width="100" height="100"/></svg><span class="sh-word">${word}</span>`
      + (stars.includes(id) ? `<span class="star${id === newGameStar ? ' new' : ''}">${REWARD_STAR}</span>` : ''),
      { type: 'openWord', id });
  });
  const pips = WORD_PAGES.map((_, i) => `<i${i === part ? ' class="on"' : ''}></i>`).join('');
  add('wt-more', 'more', 'more words', '#C99A5E', `${NEXT_PAGE}<span class="wt-pips">${pips}</span>`, { type: 'wordsPage', part: (part + 1) % WORD_PAGES.length });
}

// The card after a word: its picture, and the word under it.
export function wordCard(word) {
  const card = document.createElement('div');
  card.className = 'wt-card';
  card.innerHTML = `<img src="${wordArt(word)}" alt="" draggable="false"><span>${word}</span>`;
  return card;
}
