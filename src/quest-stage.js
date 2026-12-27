// quest-stage.js — the board each step of the jungle adventure is played on: the
// place's painting behind it (dark in the mazes), a clock that holds still while
// the game is paused, and the clay figures that stand on it.

import { mountBoard, JUGNU_IMG } from './match.js';

// The painting behind a step. night: the place's evening over it.
// look: the place (src/quest-worlds.js WORLDS).
export function addBackdrop(view, look, night) {
  const back = document.createElement('div');
  back.className = `qs-back${night ? ' night' : ''}`;
  back.dataset.look = look;
  view.prepend(back);
}

// A fresh board in `view`. { el, svg, w, h, s, corner, board, tween, wait, alive,
// paused, add, stop }: w x h is the room in units; corner: a phone's music corner.
export function createStage(view, { look, night = false }) {
  view.innerHTML = JUGNU_IMG;
  addBackdrop(view, look, night);
  const buddy = view.querySelector('.buddy');
  const board = mountBoard(view, { phone: true });
  board.el.classList.add('qs-board');
  const stage = {
    board, buddy, el: board.el, svg: board.svg, alive: true, paused: false,
    w: board.phone?.w ?? board.w, h: board.phone?.h ?? board.h, s: board.s, corner: board.phone?.corner ?? null,
  };
  // An animation that holds still while paused. f goes 0..1; resolves false if the step ended first.
  stage.tween = (ms, onFrame = () => {}) => new Promise((resolve) => {
    let t = 0;
    let last = null;
    const step = (now) => {
      if (!stage.alive) return resolve(false);
      if (last !== null && !stage.paused) t += now - last;
      last = now;
      const f = Math.min(1, t / ms);
      onFrame(f);
      if (f < 1) requestAnimationFrame(step);
      else resolve(true);
    };
    requestAnimationFrame(step);
  });
  stage.wait = (ms) => stage.tween(ms);
  // A piece on the board, centred on [x, y], w x h units.
  stage.add = (cls, html, [x, y], w, h = w, parent = board.el) => {
    const el = document.createElement('div');
    el.className = cls;
    el.innerHTML = html;
    Object.assign(el.style, { left: `${x - w / 2}px`, top: `${y - h / 2}px`, width: `${w}px`, height: `${h}px` });
    parent.appendChild(el);
    return el;
  };
  stage.stop = () => { stage.alive = false; board.stop(); };
  return stage;
}

export const picture = (src) => `<img src="${src}" alt="" draggable="false">`;
export const smooth = (f) => (f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2);
