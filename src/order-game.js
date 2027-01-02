// order-game.js — a row of pictures in their order, on screen: day and night (src/skies-game.js) and
// the seasons (src/seasons-game.js), from the Explore room's everyday shelf. The topic makes the
// rows, says what is right and where things stand; this file plays them.
// The whole row goes by once, a note higher for each picture, and the wall takes its color; then
// some windows are empty. The one asked for glows, and she taps the picture that belongs there: it flies
// in. A wrong card wiggles with no sound, then the row lights up in order, from its first window, and
// stops at the one asked for. After two wrong cards for one window the whole row goes by again.
// No card is ever pointed at. showMe() (the "?"): Jugnu flies along while the whole row goes by.
// A row can have things: then its pictures all stand there, the cards are what belongs to each of
// them, and a hint never shows a thing that is still missing.
//
// A topic: { game, cls (on the view), items: [{ id, name, wall }] in order, art(i), play(level, rand),
// nextLevel(level, slips), layout(w, h, rows), note(row), wholeNote, doneNote, again (wrong cards
// before the whole row goes by again), read(), save(level), thingArt(thing) }.

import { nextCards } from './days.js';
import { gameLogEntry, showMeLogEntry } from './games.js';
import { JUGNU_IMG, replay } from './match.js';
import { logAttempt } from './storage.js';
import { chime, letterChime, countTone, popSound } from './audio.js';

const WIGGLE_MS = 650;
const ITEM_MS = 750;    // one picture, as the row goes by
const LIGHT_MS = 560;  // one window, as a hint lights the row
const HOLD_MS = 700;   // the whole row stands
const FLY_MS = 520;    // a picture on its way to its window (index.html .sk-fly)
const NEXT_MS = 1300;
const DONE_MS = 2200;

// onDone(): the play is over. onNote(text): the line for a grown-up.
// Returns { showMe, stop, pause, resume }.
export function playOrder(view, topic, { onDone = () => {}, onNote = () => {}, rand = Math.random }) {
  const { items } = topic;
  const ALL = items.map((_, i) => i);
  const face = (item) => `<img src="${topic.art(item)}" alt="" draggable="false"><b>${items[item].name}</b>`;
  const thingFace = (thing) => `<span class="sk-thing sk-of-${thing.many ?? 1}">${`<img src="${topic.thingArt(thing)}" alt="" draggable="false">`.repeat(thing.many ?? 1)}</span>`;
  view.classList.add('np', 'sk', ...(topic.cls ? [topic.cls] : []));
  view.innerHTML = JUGNU_IMG;
  const buddy = view.querySelector('.buddy');
  const level = topic.read();
  const rows = topic.play(level, rand);

  const opened = performance.now();
  const ms = () => performance.now() - opened;
  const listening = new AbortController();
  let alive = true;
  let paused = false;
  let busy = true;      // something is moving: taps wait
  let no = 0;
  let round = null;
  let order = ALL; // the picture at each window
  let left = [];        // those still to put back, in order
  let slips = 0;        // wrong cards and calls for help in this play
  let inRow = 0;        // wrong cards for this window
  let at = 0;           // the window Jugnu is at
  let cards = [];       // [{ el, item }], or null for a place that is free
  let jugnu = null;
  let opening = false;  // the row goes by for the first time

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
  const layout = () => topic.layout(view.clientWidth || innerWidth, view.clientHeight || innerHeight, rows.length);

  const plank = add('sk-plank');
  const windows = order.map(() => add('sk-window', '<i class="sk-ring"></i><i class="sk-hole"></i><span class="sk-sky"></span>'));
  const dots = rows.map(() => {
    const el = document.createElement('i');
    el.className = 'np-dot';
    view.appendChild(el);
    return el;
  });
  const show = (i, on) => windows[i].classList.toggle('sk-off', !on);
  const wall = (item = null) => view.style.setProperty('--wall', item === null ? '' : items[item].wall);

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
  const things = () => round?.things ?? null;
  const nameOf = (item) => (things() ? things()[item] : items[item]).name;
  const cardFace = (item) => (things() ? `${thingFace(things()[item])}<b>${nameOf(item)}</b>` : face(item));
  function setOrder(next) {
    order = next;
    view.classList.toggle('sk-things', !!things());
    order.forEach((item, i) => { windows[i].querySelector('.sk-sky').innerHTML = face(item) + (things() ? thingFace(things()[item]) : ''); });
  }

  // Jugnu leaves his corner and flies along the windows, or goes back.
  function guide(on) {
    if (on === !!jugnu) return;
    if (!on) jugnu.remove();
    jugnu = on ? add('sk-jugnu', '<img src="assets/jugnu.svg" alt="" draggable="false">') : null;
    buddy.classList.toggle('away', on);
    place();
  }
  // The whole row, from its first window: every picture shows, whether it is missing or not (a thing does not).
  async function wholeRow() {
    windows.forEach((el, i) => { el.classList.remove('sk-ask'); if (!things()) show(i, false); });
    for (const [i, item] of order.entries()) {
      at = i;
      place();
      wall(item);
      if (!things()) show(i, true);
      replay(windows[i], 'np-hop');
      countTone(i + 1);
      if (!(await wait(ITEM_MS))) return false;
    }
    if (!(await wait(HOLD_MS))) return false;
    wall();
    return true;
  }
  // Those that are missing go, and the window asked for glows.
  function ask() {
    const spot = order.indexOf(left[0]);
    order.forEach((item, i) => {
      show(i, !left.includes(item));
      windows[i].classList.toggle('sk-ask', i === spot);
    });
    // For the checks (tools/sky-shots.cjs): the right card's name, the row, and the window asked for.
    view.dataset.right = nameOf(left[0]);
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
    cards = next.map((item, i) => {
      if (item === null) return null;
      if (cards[i]?.item === item) return cards[i];
      const el = add('sk-card np-wait', cardFace(item));
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', nameOf(item));
      el.addEventListener('click', () => { if (alive && !paused && !busy) tap(cards.findIndex((c) => c?.el === el)); }, { signal: listening.signal });
      put(el, L.cards[i]);
      void el.offsetWidth;
      el.classList.remove('np-wait');
      return { el, item };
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
      onNote(topic.wholeNote);
      opening = true;
      const ok = await wholeRow();
      opening = false;
      guide(false);
      if (!ok) return;
    }
    onNote(topic.note(round));
    setOrder(round.order);
    deal(round.cards);
    ask();
    if (!(await wait(350))) return;
    busy = false;
  }

  async function tap(index) {
    const { el, item } = cards[index];
    const ok = item === left[0];
    logAttempt(gameLogEntry({ game: topic.game, set: no, from: items[item].id, to: items[left[0]].id, ok, ms: ms() }));
    popSound();
    busy = true;
    if (!ok) {
      slips += 1;
      inRow += 1;
      replay(el, 'wig');
      if (!(await wait(WIGGLE_MS))) return;
      if (inRow >= topic.again) {
        inRow = 0;
        if (!(await wholeRow())) return;
      } else if (!(await upToHere())) return;
      ask();
      busy = false;
      return;
    }
    const spot = order.indexOf(item);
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
      deal(nextCards(left, cards.map((c) => c?.item ?? null), rand));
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
    topic.save(topic.nextLevel(level, slips));
    onNote(topic.doneNote);
    view.classList.add('np-done');
    letterChime();
    if (await wait(DONE_MS)) onDone();
  }

  addEventListener('resize', () => { if (alive) place(); }, { signal: listening.signal });
  setOrder(ALL);
  windows.forEach((_, i) => show(i, false));
  place();
  nextRow();

  return {
    // The "?": the whole row again, with Jugnu. It counts as a slip, so the level waits.
    // While the row goes by at the start he joins it: that is the first-time demo, and no slip.
    async showMe() {
      if (opening && !paused && alive) { guide(true); return true; }
      if (busy || paused || !alive) return false;
      busy = true;
      slips += 1;
      logAttempt(showMeLogEntry({ game: topic.game, set: no, ms: ms() }));
      guide(true);
      const ok = await wholeRow();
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
