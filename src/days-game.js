// days-game.js — the days of the week on screen, opened from the Explore room's everyday shelf.
// src/days.js makes the trains, says what is right and where things stand; this file plays them.
// The week rolls by once, a note higher for each day; then some names come off the train. The wagon
// asked for glows, and she taps the day that belongs there: it flies onto the train. A wrong card
// wiggles with no sound, then the days that are on the train light up in order, from the engine, and
// stop at the wagon asked for. After two wrong cards for one wagon the whole week rolls by again.
// No card is ever pointed at. At the end today's wagon glows.
// showMe() (the "?"): Jugnu flies along while the whole week rolls by.

import {
  DAYS, DAYS_GAME, WEEK, daysPlay, nextCards, nextDaysLevel, daysLayout, daySize, daysNote, WEEK_NOTE, todayNote, todayOf,
} from './days.js';
import { gameLogEntry, showMeLogEntry } from './games.js';
import { JUGNU_IMG, replay } from './match.js';
import { logAttempt, readDaysLevel, saveDaysLevel } from './storage.js';
import { chime, letterChime, countTone, popSound } from './audio.js';

const WIGGLE_MS = 650;
const DAY_MS = 560;    // one day of the week, as it rolls by
const HOLD_MS = 700;   // the whole week stands
const FLY_MS = 520;    // a day on its way to its wagon (index.html .np-thing)
const NEXT_MS = 1300;
const DONE_MS = 2600;  // today's wagon glows

const img = (src) => `<img src="${src}" alt="" draggable="false">`;
const name = (d) => `<b class="dy-name">${DAYS[d]}</b>`;

// onDone(): the play is over. onNote(text): the line for a grown-up. now: the tablet's day.
// Returns { showMe, stop, pause, resume }.
export function playDays(view, { onDone = () => {}, onNote = () => {}, rand = Math.random, now = new Date() }) {
  view.classList.add('np', 'dy');
  view.innerHTML = `${img('assets/art/backdrops/week-train.webp')}${JUGNU_IMG}`;
  const painting = view.firstElementChild;
  painting.className = 'np-painting';
  const buddy = view.querySelector('.buddy');
  const level = readDaysLevel();
  const trains = daysPlay(level, rand);

  const opened = performance.now();
  const ms = () => performance.now() - opened;
  const listening = new AbortController();
  let alive = true;
  let paused = false;
  let busy = true;      // something is moving: taps wait
  let no = 0;
  let round = null;
  let left = [];        // the wagons still to fill, in order
  let slips = 0;        // wrong cards and calls for help in this play
  let inRow = 0;        // wrong cards for this wagon
  let at = 0;           // the wagon in the middle, where the whole train does not fit
  let cards = [];       // [{ el, day }], or null for a place that is free
  let days = [];        // the day on each of the three places
  let jugnu = null;
  let opening = false;  // the week rolls by for the first time

  // Everything timed runs on this clock, which holds still while paused. Resolves false once stopped.
  function wait(time) {
    return new Promise((resolve) => {
      let t = 0;
      let last = null;
      const step = (time2) => {
        if (!alive) return resolve(false);
        if (last !== null && !paused) t += time2 - last;
        last = time2;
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
  const put = (el, b) => Object.assign(el.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px`, fontSize: `${daySize(b)}px` });
  const layout = () => daysLayout(view.clientWidth || innerWidth, view.clientHeight || innerHeight, { at, trains: trains.length });

  const tags = DAYS.map((_, d) => add('np-tag dy-tag', name(d)));
  const dots = trains.map(() => {
    const el = document.createElement('i');
    el.className = 'np-dot';
    view.appendChild(el);
    return el;
  });
  const showTag = (d, on) => tags[d].classList.toggle('dy-off', !on);

  function place() {
    const L = layout();
    put(painting, L.picture);
    tags.forEach((el, i) => put(el, L.tags[i]));
    dots.forEach((el, i) => put(el, L.dots[i]));
    cards.forEach((c, i) => { if (c) put(c.el, L.cards[i]); });
    if (jugnu) {
      const t = L.tags[at];
      put(jugnu, { x: t.x + t.w / 2 - L.jugnu / 2, y: t.y - L.jugnu * 1.15, w: L.jugnu, h: L.jugnu });
    }
  }
  function lookAt(d) {
    at = d;
    place();
  }

  // Jugnu leaves his corner and flies along the wagons, or goes back.
  function guide(on) {
    if (on === !!jugnu) return;
    if (!on) jugnu.remove();
    jugnu = on ? add('dy-jugnu', img('assets/jugnu.svg')) : null;
    buddy.classList.toggle('away', on);
    place();
  }
  // The whole week, from the engine on: every day shows, whether it is missing or not.
  async function week() {
    tags.forEach((el) => el.classList.remove('dy-ask'));
    DAYS.forEach((_, d) => showTag(d, false));
    for (const d of DAYS.keys()) {
      lookAt(d);
      showTag(d, true);
      replay(tags[d], 'np-hop');
      countTone(d + 1);
      if (!(await wait(DAY_MS))) return false;
    }
    return wait(HOLD_MS);
  }
  // The names that are missing come off, and the wagon asked for glows.
  function ask() {
    DAYS.forEach((_, d) => showTag(d, !round.empty.includes(d) || !(left.includes(d) || round.level === 4)));
    tags.forEach((el, d) => el.classList.toggle('dy-ask', d === left[0]));
    // Level 4: the day the question is about stands out too.
    tags.forEach((el, d) => el.classList.toggle('dy-given', d === round.given));
    lookAt(round.level === 4 ? round.given : left[0]);
    // For the checks (tools/day-shots.cjs): the wagon asked for, and the place of the right card.
    view.dataset.ask = `${no}:${left[0]}`;
    view.dataset.right = days.indexOf(left[0]);
  }
  // The days on the train light up in order and stop at the wagon asked for, which stays empty.
  async function upToHere() {
    const last = left[0];
    const from = layout().whole ? 0 : Math.max(0, last - 3);
    // Level 4 asks for the wagon before the day that is left: then the train is counted from its end.
    const row = Array.from({ length: last - from + 1 }, (_, i) => from + i);
    for (const d of round.side === 'before' ? [round.given, last] : row) {
      lookAt(d);
      replay(tags[d], 'dy-lit');
      if (!tags[d].classList.contains('dy-off')) countTone(d + 1);
      if (!(await wait(DAY_MS))) return false;
    }
    return true;
  }

  // Puts the days' cards on their places; a new one comes up from below.
  function deal(next) {
    const L = layout();
    days = next;
    cards = next.map((d, i) => {
      if (d === null) return null;
      if (cards[i]?.day === d) return cards[i];
      const el = add('od-card np-card dy-card np-wait', name(d));
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', DAYS[d]);
      el.addEventListener('click', () => { if (alive && !paused && !busy) tap(cards.findIndex((c) => c?.el === el)); }, { signal: listening.signal });
      put(el, L.cards[i]);
      void el.offsetWidth;
      el.classList.remove('np-wait');
      return { el, day: d };
    });
  }
  function clearCards() {
    for (const c of cards) c?.el.remove();
    cards = [];
    days = [];
  }

  async function nextTrain() {
    no += 1;
    round = trains[no - 1];
    left = [...round.ask];
    inRow = 0;
    busy = true;
    clearCards();
    onNote(no === 1 ? WEEK_NOTE : daysNote(round));
    if (no === 1) {
      opening = true;
      const ok = await week();
      opening = false;
      guide(false);
      if (!ok) return;
    }
    onNote(daysNote(round));
    deal(round.cards);
    ask();
    if (!(await wait(350))) return;
    busy = false;
  }

  async function tap(index) {
    const { el, day } = cards[index];
    const ok = day === left[0];
    logAttempt(gameLogEntry({ game: DAYS_GAME, set: no, from: DAYS[day], to: DAYS[left[0]], ok, ms: ms() }));
    popSound();
    busy = true;
    if (!ok) {
      slips += 1;
      inRow += 1;
      replay(el, 'wig');
      if (!(await wait(WIGGLE_MS))) return;
      if (inRow >= WEEK.weekAfter) {
        inRow = 0;
        if (!(await week())) return;
      } else if (!(await upToHere())) return;
      ask();
      busy = false;
      return;
    }
    inRow = 0;
    cards[index] = null;
    days = days.map((d, i) => (i === index ? null : d));
    el.classList.add('dy-fly');
    put(el, layout().tags[day]);
    if (!(await wait(FLY_MS))) return;
    left.shift();
    showTag(day, true);
    el.remove();
    tags[day].classList.remove('dy-ask');
    replay(tags[day], 'np-hop');
    countTone(day + 1);
    if (left.length) {
      // Three days gone: the two cards stay where they are. The whole week: a new day takes the free place.
      deal(round.level === 3 ? nextCards(left, days, rand) : days);
      ask();
      if (!(await wait(300))) return;
      busy = false;
      return;
    }
    clearCards();
    dots[no - 1].classList.add('on');
    chime();
    tags.forEach((t) => t.classList.remove('dy-given'));
    if (!(await wait(round.level === 4 ? 500 : NEXT_MS))) return;
    // Level 4: the rest of the week comes back for a moment, so she sees the answer among its neighbors.
    if (round.level === 4) {
      DAYS.forEach((_, d) => showTag(d, true));
      if (!(await wait(NEXT_MS))) return;
    }
    if (no < trains.length) nextTrain();
    else finish();
  }

  // The week is whole, and today's wagon glows.
  async function finish() {
    saveDaysLevel(nextDaysLevel(level, slips));
    const today = todayOf(now);
    lookAt(today);
    tags[today].classList.add('dy-today');
    onNote(todayNote(today));
    view.classList.add('np-done');
    letterChime();
    if (await wait(DONE_MS)) onDone();
  }

  addEventListener('resize', () => { if (alive) place(); }, { signal: listening.signal });
  // Things stand at once; only later moves glide.
  view.classList.add('np-still');
  DAYS.forEach((_, d) => showTag(d, false));
  place();
  void view.offsetWidth;
  requestAnimationFrame(() => view.classList.remove('np-still'));
  nextTrain();

  return {
    // The "?": the whole week again, with Jugnu. It counts as a slip, so the level waits.
    // While the week rolls by at the start he joins it: that is the first-time demo, and no slip.
    async showMe() {
      if (opening && !paused && alive) { guide(true); return true; }
      if (busy || paused || !alive) return false;
      busy = true;
      slips += 1;
      logAttempt(showMeLogEntry({ game: DAYS_GAME, set: no, ms: ms() }));
      guide(true);
      const ok = await week();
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
