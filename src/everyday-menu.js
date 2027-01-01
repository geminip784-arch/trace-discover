// everyday-menu.js — the everyday shelf's page (src/everyday.js) on screen: one big clay tile a
// topic, its name under the picture for the grown-up, and a star once it has been finished.

import { TOPICS } from './everyday.js';
import { DAYS_GAME } from './days.js';
import { SKIES_GAME, skyArt } from './skies.js';
import { WEATHER_GAME, objectArt } from './weather.js';
import { SEASONS_GAME, seasonArt } from './seasons.js';
import { REWARD_STAR } from './art.js';
import { JUGNU_IMG } from './match.js';
import { readGameStars } from './storage.js';

// The engine and its first two wagons, a part of the train's own painting (1920 x 1051).
const TRAIN = '<svg viewBox="80 440 640 370" class="art" aria-hidden="true"><defs><clipPath id="ev-train"><rect x="80" y="440" width="640" height="370" rx="56"/></clipPath></defs>'
  + '<image href="assets/art/backdrops/week-train.webp" width="1920" height="1051" clip-path="url(#ev-train)"/></svg>';
const SKY = `<svg viewBox="0 0 150 100" class="art" aria-hidden="true"><image href="${skyArt(1)}" x="4" y="2" width="68" height="96"/><image href="${skyArt(4)}" x="78" y="2" width="68" height="96"/></svg>`;
const pair = (a, b) => `<svg viewBox="0 0 150 100" class="art" aria-hidden="true">${a}${b}</svg>`;
const WEATHER = pair(`<image href="${objectArt('sun')}" x="62" y="2" width="82" height="82"/>`, `<image href="${objectArt('weather-rain')}" x="4" y="14" width="80" height="84"/>`);
const YEAR = pair(`<image href="${seasonArt(0)}" x="0" y="4" width="76" height="92"/>`, `<image href="${seasonArt(2)}" x="74" y="4" width="76" height="92"/>`);
const LOOKS = {
  [DAYS_GAME]: { art: TRAIN, color: '#2F74D9' }, [SKIES_GAME]: { art: SKY, color: '#E09A00' },
  [WEATHER_GAME]: { art: WEATHER, color: '#3B8FC0' }, [SEASONS_GAME]: { art: YEAR, color: '#4E9A3B' },
};

// pick(tile, event): the tapped tile pops, then its event is played.
export function drawEverydayMenu(view, { newGameStar, pick }) {
  view.innerHTML = `${JUGNU_IMG}<div class="gm-menu"></div>`;
  const menu = view.querySelector('.gm-menu');
  menu.style.setProperty('--n', TOPICS.length);
  const stars = readGameStars();
  for (const { game, name } of TOPICS) {
    const el = document.createElement('div');
    el.className = 'gm-tile';
    el.dataset.game = game;
    el.style.setProperty('--c', LOOKS[game].color);
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', name);
    el.innerHTML = `${LOOKS[game].art}<span class="sh-word">${name}</span>${stars.includes(game) ? `<span class="star${game === newGameStar ? ' new' : ''}">${REWARD_STAR}</span>` : ''}`;
    el.addEventListener('click', () => pick(el, { type: 'openTopic', game }));
    menu.appendChild(el);
  }
}
