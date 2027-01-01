// skies-game.js — day and night on screen, opened from the Explore room's everyday shelf.
// src/skies.js makes the rows, says what is right and where things stand; this file plays them.
// The whole day goes by once, a note higher for each sky, and the wall takes that time's color; then
// some windows are empty. The one asked for glows, and she taps the sky that belongs there: it flies
// in. A wrong card wiggles with no sound, then the row lights up in order, from its first window, and
// stops at the one asked for. After two wrong cards for one window the whole day goes by again.
// No card is ever pointed at. showMe() (the "?"): Jugnu flies along while the whole day goes by.

import { SKIES, SKIES_GAME, DAY, skyArt, skiesPlay, nextSkiesLevel, skiesLayout, skiesNote, DAY_NOTE, DAY_DONE } from './skies.js';
import { nextCards } from './days.js';
import { gameLogEntry, showMeLogEntry } from './games.js';
import { JUGNU_IMG, replay } from './match.js';
import { logAttempt, readSkiesLevel, saveSkiesLevel } from './storage.js';
import { chime, letterChime, countTone, popSound } from './audio.js';

const WIGGLE_MS = 650;
const SKY_MS = 750;    // one sky, as the day goes by
const LIGHT_MS = 560;  // one window, as a hint lights the row
const HOLD_MS = 700;   // the whole day stands
const FLY_MS = 520;    // a sky on its way to its window (index.html .sk-fly)
const NEXT_MS = 1300;
const DONE_MS = 2200;
const MORNING_TO_NIGHT = SKIES.map((_, i) => i);

const face = (sky) => `<img src="${skyArt(sky)}" alt="" draggable="false"><b>${SKIES[sky].name}</b>`;

// onDone(): the play is over. onNote(text): the line for a grown-up.
// Returns { showMe, stop, pause, resume }.
export function playSkies(view, { onDone = () => {}, onNote = () => {}, rand = Math.random }) {
  view.classList.add('np', 'sk');
  view.innerHTML = JUGNU_IMG;
  const buddy = view.querySelector('.buddy');
  const level = readSkiesLevel();
  const rows = skiesPlay(level, rand);

  const opened = performance.now();
  const ms = () => performance.now() - opened;
  const listening = new AbortController();
  let alive = true;
  let paused = false;
  let busy = true;      // something is moving: taps wait
  let no = 0;
  let round = null;
  let order = MORNING_TO_NIGHT; // the sky at each window
  let left = [];        // the skies still to put back, in order
  let slips = 0;        // wrong cards and calls for help in this play
  let inRow = 0;        // wrong cards for this window
  let at = 0;           // the window Jugnu is at
  let cards = [];       // [{ el, sky }], or null for a place that is free
  let jugnu = null;
  let opening = false;  // the day goes by for the first time

  // Everything timed runs on this clock, which holds still while paused. Resolves false once stopped.
  function wait(time) {
    return new Promise((resolve) => {
      let t = 0;
      let last = null;
      const step = (now) => {
        if (!alive) return resolve(false);
        if (last !== null && !paused) t += now - last;
        last = now;
        if (t < time) requestAnimationFrame(step);
        else resolve(true);
      };
      requestAnimationFrame(step);
    });
  }
  function add(cls, html = '') {
    const el = document.createElement('div');
    el.className = cls;
    el.innerHTML = html;
    view.appendChild(el);
    return el;
  }
  const put = (el, b) => Object.assign(el.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
  const layout = () => skiesLayout(view.clientWidth || innerWidth, view.clientHeight || innerHeight, rows.length);

  const plank = add('sk-plank');
  const windows = order.map(() => add('sk-window', '<i class="sk-ring"></i><i class="sk-hole"></i><span class="sk-sky"></span>'));
  const dots = rows.map(() => {
    const el = document.createElement('i');
    el.className = 'np-dot';
    view.appendChild(el);
    return el;
  });
  const show = (i, on) => windows[i].classList.toggle('sk-off', !on);
  const wall = (sky = null) => view.style.setProperty('--wall', sky === null ? '' : SKIES[sky].wall);

  function place() {
    const L = layout();
    view.style.setProperty('--word', `${L.word.h}px`);
    view.style.setProperty('--word-size', `${L.word.size}px`);
    put(plank, L.plank);
    windows.forEach((el, i) => put(el, L.windows[i]));
    dots.forEach((el, i) => put(el, L.dots[i]));
    cards.forEach((c, i) => { if (c) put(c.el, L.cards[i]); });
    if (jugnu) {
      const b = L.windows[at];
      put(jugnu, { x: b.x + b.w / 2 - L.jugnu / 2, y: b.y - L.jugnu * 0.7, w: L.jugnu, h: L.jugnu });
    }
  }
  function setOrder(next) {
    order = next;
    order.forEach((sky, i) => { windows[i].querySelector('.sk-sky').innerHTML = face(sky); });
  }

  // Jugnu leaves his corner and flies along the windows, or goes back.
  function guide(on) {
    if (on === !!jugnu) return;
    if (!on) jugnu.remove();
    jugnu = on ? add('sk-jugnu', '<img src="assets/jugnu.svg" alt="" draggable="false">') : null;
    buddy.classList.toggle('away', on);
    place();
  }
  // The whole row, from its first window: every sky shows, whether it is missing or not.
  async function wholeDay() {
    windows.forEach((el, i) => { el.classList.remove('sk-ask'); show(i, false); });
    for (const [i, sky] of order.entries()) {
      at = i;
      place();
      wall(sky);
      show(i, true);
      replay(windows[i], 'np-hop');
      countTone(i + 1);
      if (!(await wait(SKY_MS))) return false;
    }
    if (!(await wait(HOLD_MS))) return false;
    wall();
    return true;
  }
  // The skies that are missing go, and the window asked for glows.
  function ask() {
    const spot = order.indexOf(left[0]);
    order.forEach((sky, i) => {
      show(i, !left.includes(sky));
      windows[i].classList.toggle('sk-ask', i === spot);
    });
    // For the checks (tools/sky-shots.cjs): the row, and the window asked for.
    view.dataset.ask = `${no}:${spot}`;
  }
  // The row lights up in order and stops at the window asked for, which stays empty.
  async function upToHere() {
    const last = order.indexOf(left[0]);
    for (let i = 0; i <= last; i++) {
      replay(windows[i], 'sk-lit');
      if (i < last) countTone(i + 1);
      if (!(await wait(LIGHT_MS))) return false;
    }
    return true;
  }

  // Puts the cards on their places; a new one comes up from below.
  function deal(next) {
    const L = layout();
    cards = next.map((sky, i) => {
      if (sky === null) return null;
      if (cards[i]?.sky === sky) return cards[i];
      const el = add('sk-card np-wait', face(sky));
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', SKIES[sky].name);
      el.addEventListener('click', () => { if (alive && !paused && !busy) tap(cards.findIndex((c) => c?.el === el)); }, { signal: listening.signal });
      put(el, L.cards[i]);
      void el.offsetWidth;
      el.classList.remove('np-wait');
      return { el, sky };
    });
  }

  async function nextRow() {
    no += 1;
    round = rows[no - 1];
    left = [...round.missing];
    inRow = 0;
    busy = true;
    cards = [];
    if (no === 1) {
      onNote(DAY_NOTE);
      opening = true;
      const ok = await wholeDay();
      opening = false;
      guide(false);
      if (!ok) return;
    }
    onNote(skiesNote(round));
    setOrder(round.order);
    deal(round.cards);
    ask();
    if (!(await wait(350))) return;
    busy = false;
  }

  async function tap(index) {
    const { el, sky } = cards[index];
    const ok = sky === left[0];
    logAttempt(gameLogEntry({ game: SKIES_GAME, set: no, from: SKIES[sky].id, to: SKIES[left[0]].id, ok, ms: ms() }));
    popSound();
    busy = true;
    if (!ok) {
      slips += 1;
      inRow += 1;
      replay(el, 'wig');
      if (!(await wait(WIGGLE_MS))) return;
      if (inRow >= DAY.dayAfter) {
        inRow = 0;
        if (!(await wholeDay())) return;
      } else if (!(await upToHere())) return;
      ask();
      busy = false;
      return;
    }
    const spot = order.indexOf(sky);
    inRow = 0;
    cards[index] = null;
    el.classList.add('sk-fly');
    put(el, layout().windows[spot]);
    if (!(await wait(FLY_MS))) return;
    left.shift();
    show(spot, true);
    el.remove();
    windows[spot].classList.remove('sk-ask');
    replay(windows[spot], 'np-hop');
    countTone(spot + 1);
    if (left.length) {
      deal(nextCards(left, cards.map((c) => c?.sky ?? null), rand));
      ask();
      if (!(await wait(300))) return;
      busy = false;
      return;
    }
    dots[no - 1].classList.add('on');
    chime();
    if (!(await wait(NEXT_MS))) return;
    if (no < rows.length) nextRow();
    else finish();
  }

  async function finish() {
    saveSkiesLevel(nextSkiesLevel(level, slips));
    onNote(DAY_DONE);
    view.classList.add('np-done');
    letterChime();
    if (await wait(DONE_MS)) onDone();
  }

  addEventListener('resize', () => { if (alive) place(); }, { signal: listening.signal });
  setOrder(MORNING_TO_NIGHT);
  windows.forEach((_, i) => show(i, false));
  place();
  nextRow();

  return {
    // The "?": the whole day again, with Jugnu. It counts as a slip, so the level waits.
    // While the day goes by at the start he joins it: that is the first-time demo, and no slip.
    async showMe() {
      if (opening && !paused && alive) { guide(true); return true; }
      if (busy || paused || !alive) return false;
      busy = true;
      slips += 1;
      logAttempt(showMeLogEntry({ game: SKIES_GAME, set: no, ms: ms() }));
      guide(true);
      const ok = await wholeDay();
      guide(false);
      if (!ok) return true;
      ask();
      busy = false;
      return true;
    },
    pause() { paused = true; },
    resume() { paused = false; place(); },
    stop() { alive = false; listening.abort(); },
  };
}
