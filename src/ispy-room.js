// ispy-room.js — I spy's levels 2 and 3 on screen: the whole painted place with many things in it.
// src/ispy-levels.js says who is asked, what stands where and when the level moves; this file draws
// it and plays it. Level 1 is src/scene.js.
// Child-screen rules: no failure sound, nothing red, every thing at least 88 px to tap (64 on a phone).
// A hint lights the first letter of every word in turn, never only the right ones.

import { PAINTING } from '../data/ispy-rooms.js';
import { HOME_ART } from './home-layout.js';
import { findLogEntry } from './finds.js';
import { roomScene, roomLayout, seatThings, hintOrder, isAir, ISPY } from './ispy-levels.js';
import { logAttempt, saveFind } from './storage.js';
import { chime, letterChime, popSound } from './audio.js';
import { tileColorOf } from './session.js';
import { isShort } from './render.js';
import { picture, replay, setWord, fitWord } from './scene.js';
import { cardInto, cardRowsInto, cardSize } from './word-card.js';
import { pointAt } from './howto-view.js';

const FOUND_MS = 1100;  // a found thing glows before it flies
const FLY_MS = 700;     // onto its letter's card
const SHOW_MS = 4600;   // the card in the middle, then done
const IDLE_MS = 15000;  // nothing tapped for this long: the hint, once more each time
const HINT_STEP_MS = 130; // from one word to the next
const HINT_HOLD_MS = 2200; // all first letters stay lit
const WRONG_HINT = 2;   // wrong taps in a row that bring the hint
const WAIT_PICTURES_MS = 2500;
const WORD_PAD = 2;     // a word may be as wide as its thing's box: there is no card's rim to keep clear of
const HINT_INK = '#1565C0';

// onDone(slips): all found. Returns { scene, stop, pause, resume, showMe }.
export function startRoom(view, { place, level, stars = [], last = [], onDone = () => {}, rand = Math.random }) {
  const width = () => view.clientWidth || innerWidth;
  const height = () => view.clientHeight || innerHeight;
  const scene = roomScene(place, level, { stars, last, rand, count: isShort(height()) ? ISPY.thingsShort : ISPY.things });
  const opened = performance.now();
  const listening = new AbortController();
  const timers = new Set();
  let alive = true;
  const later = (fn, ms) => {
    const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms);
    timers.add(t);
    return t;
  };

  view.classList.add('sc-tiles', 'ir-view');
  view.innerHTML = `<img class="ir-paint" src="assets/art/scenes/scene-${place}.webp" alt="" draggable="false"><div class="ir-things"></div><img class="wt-jugnu" src="${HOME_ART.jugnu}" alt="" draggable="false">`;
  const paint = view.querySelector('.ir-paint');
  const stage = view.querySelector('.ir-things');

  // ---- her letters' card: each letter with an empty hollow for each thing to find ----
  const card = document.createElement('div');
  card.className = 'sc-card ir-card';
  const slotOf = new Map();
  for (const { letter, targets } of scene.asks) {
    const part = document.createElement('div');
    part.className = 'ir-ask';
    part.innerHTML = `<div class="sc-letter">${letter}</div><div class="sc-slots">${targets.map(() => '<div class="sc-slot ir-hollow"></div>').join('')}</div>`;
    card.append(part);
    slotOf.set(letter, [...part.querySelectorAll('.sc-slot')]);
  }
  view.append(card);

  // ---- the things ----
  const items = scene.items.map((o) => {
    const el = document.createElement('div');
    el.className = 'sc-obj ir-thing';
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', o.word);
    el.innerHTML = `<div class="wt-pic">${picture(o)}</div><div class="sc-word show"></div>`;
    stage.append(el);
    const it = { ...o, el, label: el.lastElementChild, found: false, pad: WORD_PAD, shows: { word: o.word, letter: o.letter, color: null } };
    el.addEventListener('click', (e) => { e.stopPropagation(); if (alive) tap(it); }, { signal: listening.signal });
    return it;
  });

  let seats = [];
  function fit() {
    const L = roomLayout(place, width(), height(), items.length, items.filter(isAir).length);
    if (!L) return;
    Object.assign(paint.style, { left: `${L.fit.x}px`, top: `${L.fit.y}px`, width: `${PAINTING.w * L.fit.s}px`, height: `${PAINTING.h * L.fit.s}px` });
    seats = seatThings(items, L.slots);
    items.forEach((it, i) => {
      const s = seats[i];
      it.el.dataset.on = s.kind;
      Object.assign(it.el.style, { left: `${s.x}px`, top: `${s.y}px`, width: `${s.w}px`, height: `${s.h}px`, zIndex: it.found ? '999' : String(Math.max(0, Math.round(s.y / 10))) });
      it.el.style.setProperty('--label', `${L.label}px`);
      fitWord(it);
    });
    card.style.setProperty('--tag', `${L.tag.h}px`);
    card.style.top = `${L.tag.y}px`;
    fitCard();
  }
  fit();
  addEventListener('resize', fit, { signal: listening.signal });
  // No thing ever shows blank: all at once, when the pictures are there.
  stage.style.visibility = 'hidden';
  Promise.race([
    Promise.all([paint, ...stage.querySelectorAll('img')].map((img) => img.decode().catch(() => {}))),
    new Promise((resolve) => setTimeout(resolve, WAIT_PICTURES_MS)),
  ]).then(() => { if (alive) { stage.style.visibility = ''; items.forEach(fitWord); } });

  // ---- play ----
  const goal = items.filter((it) => it.right).length;
  let found = 0;
  let landed = 0;
  let slips = 0;
  let wrong = 0; // in a row
  let idle = null;
  const armIdle = () => {
    clearTimeout(idle);
    timers.delete(idle);
    if (found < goal) idle = later(() => { hint(); armIdle(); }, IDLE_MS);
  };

  function tap(it) {
    if (it.found || found >= goal) return;
    const asked = it.right ? it.letter : scene.asks.find((a) => items.some((o) => o.right && !o.found && o.letter === a.letter)).letter;
    logAttempt(findLogEntry({ char: asked, scene: 'letter', step: 'find', word: it.word, ok: it.right, ms: performance.now() - opened }));
    armIdle();
    if (!it.right) {
      slips += 1;
      wrong += 1;
      replay(it.el, 'wig');
      if (wrong % WRONG_HINT === 0) later(hint, 500);
      return;
    }
    wrong = 0;
    it.found = true;
    found += 1;
    saveFind({ o: it.id });
    setWord(it, it.letter, tileColorOf(it.letter));
    it.el.classList.add('found');
    it.el.style.zIndex = '999';
    chime();
    const slot = slotOf.get(it.letter).shift();
    later(() => fly(it, slot), FOUND_MS);
  }

  // Onto its letter's card; its place in the room stays empty.
  function fly(it, slot) {
    const from = it.el.querySelector('.wt-pic').getBoundingClientRect();
    const to = slot.getBoundingClientRect();
    const at = (r) => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    const ghost = document.createElement('div');
    ghost.className = 'sc-ghost';
    ghost.innerHTML = picture(it);
    Object.assign(ghost.style, at(from));
    view.append(ghost);
    it.el.classList.add('gone');
    void ghost.offsetWidth;
    Object.assign(ghost.style, at(to));
    popSound();
    later(() => {
      ghost.remove();
      slot.innerHTML = `<div class="sc-got">${picture(it)}</div>`;
      slot.classList.add('got');
      landed += 1;
      if (landed === goal) finish();
    }, FLY_MS);
  }

  function finish() {
    view.classList.add('sc-done');
    letterChime();
    later(() => {
      const groups = scene.asks.map(({ letter, targets }) => ({ char: letter, items: targets, color: tileColorOf(letter), picture }));
      if (groups.length === 1) cardInto(card, groups[0]);
      else cardRowsInto(card, groups);
      fitCard();
      card.classList.add('show');
    }, 300);
    later(() => onDone(slips), SHOW_MS);
  }
  function fitCard() {
    if (!card.classList.contains('words')) return;
    card.style.setProperty('--wc', '100px');
    card.style.setProperty('--wc', `${cardSize(width(), height() * (scene.asks.length > 1 ? 0.62 : 1), card.offsetWidth / 100)}px`);
  }

  // ---- the hint ----
  let hinting = false;
  function hint() {
    if (hinting || found >= goal) return false;
    hinting = true;
    const order = hintOrder(seats, items.map((it, i) => i).filter((i) => !items[i].found));
    order.forEach((i, k) => later(() => {
      const it = items[i];
      if (it.found) return;
      setWord(it, it.letter, HINT_INK);
      replay(it.label, 'ir-lit');
    }, k * HINT_STEP_MS));
    later(() => {
      hinting = false;
      for (const it of items) {
        it.label.classList.remove('ir-lit');
        if (!it.found) setWord(it, it.letter, null);
      }
    }, order.length * HINT_STEP_MS + HINT_HOLD_MS);
    return true;
  }
  // The "?": Jugnu points at her letters, and every word's first letter lights up.
  function showMe() {
    if (stage.style.visibility || !hint()) return false;
    slips += 1;
    pointAt(view, card, { ms: 1800, size: Math.min(110, card.offsetHeight * 1.2), over: true });
    return true;
  }

  armIdle();
  return {
    scene,
    showMe,
    pause: () => { clearTimeout(idle); timers.delete(idle); },
    resume: armIdle,
    stop() {
      if (!alive) return;
      alive = false;
      for (const t of timers) clearTimeout(t);
      timers.clear();
      listening.abort();
    },
  };
}
