// howto-view.js — PR F (F2): Jugnu points at a thing on a game screen, for the
// games whose demo had no Jugnu (Memory, Count's counting, I spy). The rules are
// in src/howto.js. He never makes her move: the state of the game is untouched.

import { itemWord } from './howto.js';
import { isShort, isNarrow } from './render.js';
import { fitLabel } from './word-fit.js';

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

// PR G: on a short screen (a phone held sideways; PR I: or a small tablet,
// src/render.js isNarrow) shrink a word label to its thing's width, WORD_ROOM px of it kept free; taller screens keep PR F's labels.
// A CSS label (.has-word::after) is measured with the font it is drawn in; a
// real one (Memory's .mm-word) by its own width. Kept up to date as sizes change.
// PR H: never below WORD_MIN px on screen (src/word-fit.js); a word that still
// does not fit goes onto two lines inside its card (.wrap: a CSS label shows
// data-lines, a real one its two lines).
export const WORD_ROOM = 6;
let pen = null;
export function fitWordLabel(el) {
  const label = el.matches('.has-word') ? null : el;
  const card = label ? (el.closest('.mm-face') ?? el.parentElement) : el;
  if (label) label.dataset.word ??= label.textContent;
  const word = el.dataset.word ?? '';
  el.style.setProperty('--wf', '1');
  if (el.classList.contains('wrap')) {
    el.classList.remove('wrap');
    if (label) label.textContent = word;
    else delete el.dataset.lines;
  }
  if (!isShort(window.innerHeight) && !isNarrow(window.innerWidth)) return; // PR I: a small tablet too
  const avail = card.offsetWidth - WORD_ROOM;
  if (!card.offsetWidth) return;
  const cs = getComputedStyle(el, label ? null : '::after');
  if (!label && cs.content === 'none') return;
  pen ??= document.createElement('canvas').getContext('2d');
  pen.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  // The padding shrinks with the text (index.html --wf); the border does not.
  const border = parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
  const frame = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + border;
  const need = (label ? label.offsetWidth : pen.measureText(word).width + frame) - border;
  const lineNeed = (lines) => Math.max(...lines.map((t) => pen.measureText(t).width)) + frame - border;
  // Its normal size on screen: Memory's 22 px, the others' 24 px (index.html).
  const fit = fitLabel({ need, avail: avail - border, base: label ? 22 : 24, word, lineNeed });
  if (fit.scale < 1) el.style.setProperty('--wf', String(fit.scale));
  if (!fit.lines) return;
  el.classList.add('wrap');
  if (label) label.textContent = fit.lines.join('\n');
  else el.dataset.lines = fit.lines.join('\n');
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
