// road-board.js — what the one-road games and Cross the river share on screen:
// a clock that holds still while paused, pictures put on the board, Jugnu's
// flight, and the three dots that fill as boards are done.

import { clayArt, clayObject } from '../data/games.js';
import { mountBoard, svgEl, JUGNU_IMG } from './match.js';

const FADE_MS = 450;
export const ease = (f) => (f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2);
// A thing's clay picture: the games' own (with the animals' homes), or the find library's.
export const pictureOf = (id) => clayArt(id, 120, { shadow: true }) ?? clayObject(id, 120);

export function roadBoard(view, { boards, onDone }) {
  view.innerHTML = JUGNU_IMG;
  const buddy = view.querySelector('.buddy');
  const board = mountBoard(view, { phone: true });
  board.el.classList.add('rd-board');
  let alive = true;
  let paused = false;
  let parts = [];

  // On a phone the dots stand in the free corner, bottom right.
  const size = board.phone ? { x: (board.phone.corner.x0 + board.phone.w) / 2, y: board.phone.h - 10, r: 4, gap: 14 } : { x: 640, y: 628, r: 10, gap: 36 };
  const dots = Array.from({ length: boards }, (_, i) => svgEl('circle', { class: 'od-dot rd-dot', cx: size.x + (i - (boards - 1) / 2) * size.gap, cy: size.y, r: size.r }, board.svg));

  // f goes 0..1 in ms of unpaused time. Resolves false if the game stopped.
  const tween = (ms, onFrame = () => {}) => new Promise((resolve) => {
    let t = 0;
    let last = null;
    const step = (now) => {
      if (!alive) return resolve(false);
      if (last !== null && !paused) t += now - last;
      last = now;
      const f = Math.min(1, t / ms);
      onFrame(f);
      if (f < 1) requestAnimationFrame(step);
      else resolve(true);
    };
    requestAnimationFrame(step);
  });
  const place = (el, [x, y], w, h = w) => Object.assign(el.style, { left: `${x - w / 2}px`, top: `${y - h / 2}px`, width: `${w}px`, height: `${h}px` });
  const add = (cls, at, w, html = '', h = w) => {
    const el = document.createElement('div');
    el.className = cls;
    el.innerHTML = html;
    place(el, at, w, h);
    board.el.appendChild(el);
    parts.push(el);
    return el;
  };
  const line = (cls, attrs = {}) => {
    const el = svgEl('path', { class: cls, d: '', ...attrs }, board.svg);
    parts.push(el);
    return el;
  };
  // Jugnu flies: at(f) is where he is. He shows the way and makes no move of hers.
  async function fly(at, ms, w, onFrame = () => {}) {
    const j = document.createElement('img');
    j.className = 'gm-jugnu';
    j.src = 'assets/jugnu.svg';
    j.alt = '';
    place(j, at(0), w);
    board.el.appendChild(j);
    buddy.classList.add('away');
    const ok = await tween(ms, (f) => { place(j, at(ease(f)), w); onFrame(ease(f)); });
    j.classList.add('gm-fading');
    buddy.classList.remove('away');
    setTimeout(() => j.remove(), FADE_MS);
    return ok;
  }
  const clear = () => { for (const el of parts) el.remove(); parts = []; };
  return {
    board, tween, place, add, line, fly, clear, dots,
    drop(el) { el.classList.add('gm-fading'); setTimeout(() => el.remove(), FADE_MS); },
    ready: () => alive && !paused,
    pause() { paused = true; },
    resume() { paused = false; },
    stop() { if (!alive) return false; alive = false; board.stop(); return true; },
    async finish(ms) { board.el.classList.add('gm-glow'); if (await tween(ms)) onDone(); },
  };
}
