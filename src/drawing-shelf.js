// drawing-shelf.js — her shelf of free drawings on screen: a new sheet first, then
// her drawings, the newest first, on clay planks in the soft Play room. A tap opens
// one on the paper, to look at or draw on. What is kept and where things stand:
// src/my-drawings.js.
//
// drawDrawingShelf(view, { papers, read, pick, busy }) -> { stop, pause, resume }
//   papers: the list, newest first (storage readPapers); read(id): one drawing;
//   pick(el, event): the tapped card pops, then its event is played.

import { PAPER_TILE } from '../data/drawings.js';
import { NEXT_PAGE } from './art.js';
import { shelfLayout } from './my-drawings.js';
import { canvasSize, replay } from './strokes.js';
import { popSound } from './audio.js';
import { nextPageOf } from './phone-layout.js';
import { PAPER_W } from './paper-board.js';

const INSIDE = 0.8; // the card's height left for the sheet, inside its clay rim

// The whole drawing, small, on a white sheet of its own shape.
function sheet({ h, strokes }, tile) {
  const s = Math.min((tile.w - tile.h * (1 - INSIDE)) / PAPER_W, (tile.h * INSIDE) / h);
  const canvas = document.createElement('canvas');
  const size = canvasSize(s, globalThis.devicePixelRatio || 1, { w: PAPER_W, h });
  canvas.width = size.width;
  canvas.height = size.height;
  canvas.style.width = `${PAPER_W * s}px`;
  canvas.style.height = `${h * s}px`;
  replay(canvas.getContext('2d'), strokes, size);
  return canvas;
}

export function drawDrawingShelf(view, { papers, read, pick, busy }) {
  view.innerHTML = '<div class="dw-room" aria-hidden="true"></div><div class="pp-shelf"></div>';
  const shelf = view.querySelector('.pp-shelf');
  // A drawing that cannot be read has no card, so every card opens something.
  const drawings = papers.map(({ id }) => ({ id, drawing: read(id) })).filter((d) => d.drawing);
  let page = 0;

  const card = (label, art, onTap) => {
    const el = document.createElement('div');
    el.className = 'pp-tile';
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', label);
    if (typeof art === 'string') el.innerHTML = art; else el.appendChild(art);
    el.addEventListener('click', () => onTap(el));
    return el;
  };

  function draw() {
    const l = shelfLayout(view.clientWidth || innerWidth, view.clientHeight || innerHeight, drawings.length);
    page = Math.min(page, l.pages - 1);
    Object.assign(shelf.style, { left: `${l.left}px`, width: `${l.width}px`, top: `${l.edge}px`, bottom: `${l.edge}px` });
    for (const [name, px] of [['--w', l.tile.w], ['--h', l.tile.h], ['--plank', l.plank]]) shelf.style.setProperty(name, `${px}px`);
    const cards = [card('new drawing', PAPER_TILE, (el) => pick(el, { type: 'openPaper' }))];
    for (const { id, drawing } of drawings.slice(page * l.perPage, (page + 1) * l.perPage)) {
      cards.push(card(`drawing ${id}`, sheet(drawing, l.tile), (el) => pick(el, { type: 'openDrawing', id })));
    }
    const places = l.rows * l.cols;
    const empty = () => Object.assign(document.createElement('div'), { className: 'pp-tile empty' });
    if (l.pages > 1) {
      while (cards.length < places - 1) cards.push(empty());
      const pips = Array.from({ length: l.pages }, (_, i) => `<i class="pip${i === page ? ' on' : ''}"></i>`).join('');
      cards.push(card('next page', `${NEXT_PAGE}<span class="pips page-pips" aria-hidden="true">${pips}</span>`, () => {
        if (busy()) return;
        popSound();
        page = nextPageOf(page, l.pages);
        draw();
      }));
    }
    while (cards.length < places) cards.push(empty());
    shelf.replaceChildren(...Array.from({ length: l.rows }, (_, r) => {
      const row = document.createElement('div');
      row.className = 'pp-row';
      row.append(...cards.slice(r * l.cols, (r + 1) * l.cols));
      return row;
    }));
  }

  draw();
  const listening = new AbortController();
  addEventListener('resize', draw, { signal: listening.signal });
  return { stop: () => listening.abort(), pause() {}, resume() {} };
}
