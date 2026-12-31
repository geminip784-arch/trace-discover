// shapes-menu.js — the Learn room's shape sorter: a circle, a square and a triangle to trace
// (src/shapes.js), then Match's shapes set. All always open; a star on each she has finished.

import { TRACE_SHAPES, shapeName, shapeChar } from './shapes.js';
import { REWARD_STAR } from './art.js';
import { JUGNU_IMG } from './match.js';
import { readGameStars } from './storage.js';
import { START_GREEN } from './render.js';
import { clayShapeArt, CLAY_MENU } from '../data/games.js';

const COLORS = { 'shape-circle': '#E066B3', 'shape-square': '#2F74D9', 'shape-triangle': '#E09A00', shapes: '#8E24AA' };

// The clay shape with a dotted path inside its edge and a green start dot: something to trace.
function traceArt(id) {
  const char = shapeChar(id);
  const pts = (char.plans?.[0].strokes ?? char.strokes)[0].points; // all the way round
  const s = 44, dx = 50 - (char.width / 2) * s, dy = (id === 'shape-triangle' ? 58 : 50) - s / 2;
  const at = ([x, y]) => [dx + x * s, dy + y * s].map((v) => Math.round(v * 10) / 10);
  const [x, y] = at(pts[0]);
  return `<svg viewBox="0 0 100 100" class="art clay-made" aria-hidden="true">${clayShapeArt(shapeName(id))}`
    + `<path d="M${pts.map((p) => at(p).join(' ')).join('L')}Z" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0.1 9.2"/>`
    + `<circle cx="${x}" cy="${y}" r="6" fill="${START_GREEN.color}" stroke="${START_GREEN.ring}" stroke-width="2.5"/></svg>`;
}

// pick(tile, event): the tapped tile pops, then its event is played.
export function drawShapesMenu(view, { newGameStar, pick }) {
  view.innerHTML = `${JUGNU_IMG}<div class="gm-menu"></div>`;
  const menu = view.querySelector('.gm-menu');
  menu.style.setProperty('--n', TRACE_SHAPES.length + 1);
  const stars = readGameStars();
  const add = (id, art, label, event) => {
    const el = document.createElement('div');
    el.className = 'gm-tile';
    el.dataset.game = id;
    el.style.setProperty('--c', COLORS[id]);
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', label);
    el.innerHTML = art + (stars.includes(id) ? `<span class="star${id === newGameStar ? ' new' : ''}">${REWARD_STAR}</span>` : '');
    el.addEventListener('click', () => pick(el, event));
    menu.appendChild(el);
  };
  for (const id of TRACE_SHAPES) add(id, `${traceArt(id)}<span class="sh-word">${shapeName(id)}</span>`, `trace a ${shapeName(id)}`, { type: 'openShape', id });
  add('shapes', CLAY_MENU.shapes, 'match the shapes', { type: 'openShapeMatch' });
}
