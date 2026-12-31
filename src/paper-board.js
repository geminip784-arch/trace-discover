// paper-board.js — the Drawing book's paper on screen (PR I). Free drawing and
// the dot-to-dot pictures are drawn on board-paper (the blackboard's clay frame
// with white paper), in nine pieces (src/board.js paperPlace, BOARD_SLICES.paper),
// standing in the soft Play room (room-play blurred behind, as the letter boards
// stand in the Learn room). It fills the screen between the two button columns,
// full height. Her ink goes only on the paper: the board she draws on is the
// paper's own white surface.
//
// mountPaper(view) -> a board with the games' board's shape (src/match.js
// mountBoard): { el, svg, s, w, h, surface, toUnits(p), onResize, addSvg(svg), stop() },
// and look(cam), toBoard(u), cam: a dot-to-dot picture seen from nearer on a phone
// (src/drawing.js nearView). cam is null for the whole paper, or { x, y, z }: the
// unit at the paper's top-left corner, and how many times bigger everything is.
// Units: the paper is 1280 units wide and h units tall (its shape on this screen),
// so everything she draws survives a resize; s px per unit.

import { paperPlace, pieceStyle } from './board.js';
import { BOARD_ART } from '../data/boards.js';
import { svgEl } from './match.js';

export const PAPER_W = 1280;

export function mountPaper(view) {
  const room = document.createElement('div');
  room.className = 'dw-room';
  room.setAttribute('aria-hidden', 'true');
  const frame = document.createElement('div');
  frame.className = 'dw-frame';
  frame.setAttribute('aria-hidden', 'true');
  const el = document.createElement('div');
  el.className = 'gm-board dw-board';
  const svg = svgEl('svg', { class: 'gm-svg' });
  el.appendChild(svg);
  view.prepend(room, frame);
  view.appendChild(el);
  const svgs = [svg];
  const art = BOARD_ART.paper;
  const board = { el, svg, s: 1, w: PAPER_W, h: 640, phone: null, onResize: null, surface: null, cam: null };
  board.addSvg = (s) => { svgs.push(s); s.setAttribute('viewBox', svg.getAttribute('viewBox')); return s; };
  const showUnits = () => {
    const { x, y, z } = board.cam ?? { x: 0, y: 0, z: 1 };
    for (const one of svgs) one.setAttribute('viewBox', `${x} ${y} ${PAPER_W / z} ${board.h / z}`);
  };
  board.look = (cam) => {
    board.cam = cam;
    el.classList.toggle('dw-near', cam !== null); // what is off the paper stays off the frame
    showUnits();
  };
  board.fit = () => {
    const w = view.clientWidth || innerWidth, h = view.clientHeight || innerHeight;
    const lb = paperPlace(w, h);
    frame.innerHTML = lb.pieces.map((p) => `<i class="dw-piece dw-${p.id}"></i>`).join('');
    lb.pieces.forEach((p, i) => {
      const piece = frame.children[i];
      piece.style.backgroundImage = `url(${art.file})`;
      Object.assign(piece.style, pieceStyle(p, art));
    });
    const sf = lb.inner;
    board.surface = sf;
    board.s = sf.w / PAPER_W;
    board.h = Math.round(sf.h / board.s);
    el.style.height = `${board.h}px`;
    el.style.transform = `translate(${sf.x}px, ${sf.y}px) scale(${board.s})`;
    el.style.setProperty('--bs', String(board.s));
    showUnits();
  };
  // trackSinglePointer gives CSS px from the board's top-left corner on screen.
  board.toUnits = (p) => {
    const { x, y, z } = board.cam ?? { x: 0, y: 0, z: 1 };
    return [x + p.x / (board.s * z), y + p.y / (board.s * z)];
  };
  // Where a unit shows in the board's own 1280 x h box (for an element laid over the paper).
  board.toBoard = ([ux, uy]) => {
    const { x, y, z } = board.cam ?? { x: 0, y: 0, z: 1 };
    return [(ux - x) * z, (uy - y) * z];
  };
  const listening = new AbortController();
  addEventListener('resize', () => { board.fit(); board.onResize?.(); }, { signal: listening.signal });
  board.stop = () => listening.abort();
  board.fit();
  return board;
}
