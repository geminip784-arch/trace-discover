// howto-view.js — PR F (F2): Jugnu points at a thing on a game screen, for the
// games whose demo had no Jugnu (Memory, Count's counting, I spy). The rules are
// in src/howto.js. He never makes her move: the state of the game is untouched.

import { itemWord } from './howto.js';
import { isShort } from './render.js';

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
// PR G: a label is never wider than its thing: its text (and its padding)
// shrink to fit (index.html --wf), on any screen; one that fits is untouched.
export function labelItem(el, id) {
  if (!el || id === null || id === undefined) return el;
  el.dataset.word = itemWord(id);
  el.classList.add('has-word');
  watchWord(el);
  return el;
}

// PR G: on a short screen (a phone held sideways) shrink a word label to its
// thing's width, WORD_ROOM px of it kept free; taller screens keep PR F's labels.
// A CSS label (.has-word::after) is measured with the font it is drawn in; a
// real one (Memory's .mm-word) by its own width. Kept up to date as sizes change.
export const WORD_ROOM = 6;
let pen = null;
export function fitWordLabel(el) {
  const label = el.matches('.has-word') ? null : el;
  const card = label ? (el.closest('.mm-face') ?? el.parentElement) : el;
  el.style.setProperty('--wf', '1');
  if (!isShort(window.innerHeight)) return;
  const avail = card.offsetWidth - WORD_ROOM;
  if (!card.offsetWidth) return;
  let need;
  if (label) need = label.offsetWidth;
  else {
    const cs = getComputedStyle(el, '::after');
    if (cs.content === 'none') return;
    pen ??= document.createElement('canvas').getContext('2d');
    pen.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    need = pen.measureText(el.dataset.word ?? '').width + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)
      + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
  }
  if (need > avail && avail > 0) el.style.setProperty('--wf', String(Math.floor((avail / need) * 1000) / 1000));
}
let watching = null;
export function watchWord(el) {
  if (typeof ResizeObserver === 'undefined') return;
  watching ??= new ResizeObserver((entries) => {
    for (const e of entries) {
      const t = e.target;
      if (t.isConnected) for (const w of t.matches('.has-word') ? [t] : t.querySelectorAll('.mm-word')) fitWordLabel(w);
    }
  });
  watching.observe(el.matches('.mm-word') ? (el.closest('.mm-face') ?? el.parentElement) : el);
  document.fonts?.ready.then(() => { if (el.isConnected) fitWordLabel(el); });
}
