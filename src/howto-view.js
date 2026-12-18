// howto-view.js — PR F (F2): Jugnu points at a thing on a game screen, for the
// games whose demo had no Jugnu (Memory, Count's counting, I spy). The rules are
// in src/howto.js. He never makes her move: the state of the game is untouched.

import { itemWord } from './howto.js';

const FADE_MS = 400;

// Jugnu flies onto `el` (inside `host`, which may be scaled by a transform), stays
// `ms`, then fades. Resolves when he has gone. size: his width in host px.
// over: on the thing's middle (a big tile), else just above it.
export function pointAt(host, el, { ms = 1300, size = 96, over = false } = {}) {
  const hr = host.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const k = host.offsetWidth ? hr.width / host.offsetWidth : 1;
  const x = (r.left + r.width / 2 - hr.left) / k;
  const y = (over ? r.top + r.height / 2 - hr.top : r.top - hr.top) / k + (over ? size * 0.2 : 0);
  const j = document.createElement('img');
  j.className = 'gm-jugnu gm-point howto-jugnu';
  j.src = 'assets/jugnu.svg';
  j.alt = '';
  Object.assign(j.style, { position: 'absolute', left: `${x - size / 2}px`, top: `${y - size * 0.7}px`, width: `${size}px`, zIndex: 30, pointerEvents: 'none' });
  host.appendChild(j);
  return new Promise((resolve) => {
    setTimeout(() => {
      j.classList.add('gm-fading');
      setTimeout(() => { j.remove(); resolve(); }, FADE_MS);
    }, ms);
  });
}

// PR F (F2): a thing she has to recognize gets its short word under its picture
// (index.html .has-word: a cream clay label, never smaller than 22 px on screen).
export function labelItem(el, id) {
  if (!el || id === null || id === undefined) return el;
  el.dataset.word = itemWord(id);
  el.classList.add('has-word');
  return el;
}
