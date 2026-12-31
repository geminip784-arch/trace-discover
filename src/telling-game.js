// telling-game.js — Telling the time on screen, opened from the 123 board's clock tile.
// src/telling.js picks the hours, says what is right and where things stand; this file plays a round.
// The long hand always points at 12 (whole hours). Right: the numbers light up from 1 to the hour,
// a note each, as a clock strikes. Wrong: a wiggle, no sound, and the hour she chose shows on the
// clock, so she sees what it was. After two wrong tries in a row, and from the "?", a hint: the short
// hand moves while the long one fades, then all twelve numbers light up in order. They stay for the
// round. No answer is ever pointed at. The end: her five clocks in a row.

import {
  TELLING, HOURS, tellingPlay, tellingAfterPlay, tellingNote, tellingLayout, tellingEnd, hourSpot, angleAt, hourAt, nearTurn, later,
} from './telling.js';
import { gameLogEntry, showMeLogEntry } from './games.js';
import { LETTER_INK } from '../data/games.js';
import { TELLING_GAME } from './session.js';
import { REWARD_STAR } from './art.js';
import { JUGNU_IMG, replay } from './match.js';
import { logAttempt, readTelling, saveTelling, readLastPlay, saveLastPlay } from './storage.js';
import { chime, letterChime, countTone, popSound } from './audio.js';

const WIGGLE_MS = 650;
const SHOWN_MS = 900;   // the hour she chose shows on the clock
const STRIKE_MS = 170;  // one number of a right answer
const ROUND_MS = 280;   // one number of the hint
const LOOK_MS = 1250;   // the short hand moves (index.html .tt-look)
const TURN_MS = 700;    // the hint turns the hand on and back
const NEXT_MS = 1200;
const END_MS = 420;     // at the end: one clock after the other
const DONE_MS = 1900;

const img = (src, cls = '') => `<img class="${cls}" src="${src}" alt="" draggable="false">`;
const written = (text) => `<span class="np-num" style="color:${LETTER_INK}">${text}</span>`;
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19.5 7" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// The clay clock at an hour, with these numbers on it.
function clockArt(hour, numbers = []) {
  const spots = HOURS.map((h) => { const s = hourSpot(h); return `<b class="${numbers.includes(h) ? 'on' : ''}" style="left:${(s.x * 100).toFixed(2)}%;top:${(s.y * 100).toFixed(2)}%">${h}</b>`; });
  return `${img('assets/art/ui/clock-face.webp', 'tt-face')}${spots.join('')}`
    + `<span style="--a:0deg">${img('assets/art/objects/clock-hand-long.webp', 'tt-hand tt-long')}</span>`
    + `<span class="tt-hour" style="--a:${hour * 30}deg">${img('assets/art/objects/clock-hand-short.webp', 'tt-hand tt-short')}</span>`;
}

// onDone(): five hours are done. onNote(text): the round's line for a grown-up.
// Returns { showMe, stop, pause, resume }.
export function playTelling(view, { onDone = () => {}, onNote = () => {}, rand = Math.random }) {
  view.classList.add('np', 'tt');
  view.innerHTML = `${img('assets/art/backdrops/inside-learn.webp', 'np-painting')}${JUGNU_IMG}`;
  const buddy = view.querySelector('.buddy');
  const saved = readTelling();
  const rounds = tellingPlay(saved, readLastPlay(TELLING_GAME).map(Number), rand);
  saveLastPlay(TELLING_GAME, rounds.map((r) => String(r.hour)));

  const opened = performance.now();
  const ms = () => performance.now() - opened;
  const listening = new AbortController();
  const { signal } = listening;
  const missed = [];   // the hours not right at the first try
  let alive = true;
  let paused = false;
  let busy = true;     // something is moving: taps wait
  let no = 0;
  let round = null;
  let slips = 0;       // wrong tries and calls for help in this play
  let inRow = 0;
  let parts = [];
  let clocks = [];
  let place = () => {};
  let hand = null;     // in a set round: the short hand she turns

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

  function add(cls, html = '', onTap = null, label = '') {
    const el = document.createElement('div');
    el.className = cls;
    el.innerHTML = html;
    if (onTap) {
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', label);
      el.addEventListener('click', () => { if (alive && !paused && !busy) onTap(el); }, { signal });
    }
    view.appendChild(el);
    parts.push(el);
    return el;
  }
  const put = (el, b, text = 0.6) => Object.assign(el.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px`, fontSize: `${b.h * text}px` });
  const size = () => [view.clientWidth || innerWidth, view.clientHeight || innerHeight];
  const dots = Array.from({ length: TELLING.rounds }, () => {
    const el = document.createElement('i');
    el.className = 'np-dot';
    view.appendChild(el);
    return el;
  });
  const putDots = (L) => dots.forEach((el, i) => put(el, { x: L.dots[i].x - L.dots[i].r, y: L.dots[i].y - L.dots[i].r, w: 2 * L.dots[i].r, h: 2 * L.dots[i].r }));
  const numberOn = (clock, h) => clock.querySelectorAll('b')[h - 1];

  function clear() {
    for (const el of parts) el.remove();
    parts = [];
    clocks = [];
    hand = null;
  }

  function nextRound() {
    no += 1;
    round = rounds[no - 1];
    inRow = 0;
    clear();
    const { kind, hour, numbers, choices } = round;
    let cards = [];
    let ask = null;
    let tick = null;
    if (kind === 'pick') {
      clocks = choices.map((h, i) => add('tt-clock tt-pick', clockArt(h, numbers), () => answer(h, clocks[i], clocks[i]), 'clock'));
    } else {
      clocks = [add('tt-clock', clockArt(kind === 'set' ? round.start : hour, numbers))];
    }
    if (kind === 'read') cards = choices.map((h, i) => add('od-card np-card', written(h), () => answer(h, cards[i], clocks[0]), String(h)));
    else ask = add('np-plate tt-ask', written(round.written));
    if (kind === 'set') {
      tick = add('np-tick faint', TICK, () => { if (hand.moved) answer(hand.hour, clocks[0], clocks[0]); }, 'done');
      hand = turnable(clocks[0], round.start, tick);
    }
    place = () => {
      const L = tellingLayout(...size(), kind);
      putDots(L);
      clocks.forEach((el, i) => put(el, L.clocks[i]));
      cards.forEach((el, i) => put(el, L.cards[i]));
      if (ask) put(ask, L.ask, kind === 'set' && round.written.length > 2 ? 0.44 : 0.66);
      if (tick) put(tick, L.tick);
    };
    round.card = (h) => cards[choices.indexOf(h)];
    onNote(tellingNote(round));
    place();
    // For the checks (tools/telling-shots.cjs): the round, and what is right in it.
    view.dataset.round = `${no}:${kind}-${hour}`;
    view.dataset.right = round.right ?? hour;
    busy = false;
    if (kind === 'set') look(clocks); // this one can be turned
  }

  // The short hand follows her finger round the clock, wherever on it she puts it down, and rests at the nearest hour.
  function turnable(clock, start, tick) {
    clock.classList.add('tt-turn');
    const el = clock.querySelector('.tt-hour');
    const me = { hour: start, deg: start * 30, moved: false };
    let finger = null;
    me.go = (deg) => { me.deg = nearTurn(me.deg, deg); el.style.setProperty('--a', `${me.deg}deg`); };
    const follow = (e) => {
      const b = clock.getBoundingClientRect();
      me.go(angleAt((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height));
    };
    clock.addEventListener('pointerdown', (e) => {
      if (finger !== null || busy || paused || !alive) return;
      finger = e.pointerId;
      clock.setPointerCapture(finger);
      clock.classList.remove('tt-look');
      follow(e); // glides there; from the first move on it stays under her finger
    }, { signal });
    clock.addEventListener('pointermove', (e) => { if (e.pointerId === finger) { clock.classList.add('tt-drag'); follow(e); } }, { signal });
    const rest = (e) => {
      if (e.pointerId !== finger) return;
      finger = null;
      clock.classList.remove('tt-drag');
      me.hour = hourAt(me.deg);
      me.go(me.hour * 30);
      me.moved = true;
      tick.classList.remove('faint');
      popSound();
    };
    clock.addEventListener('pointerup', rest, { signal });
    clock.addEventListener('pointercancel', rest, { signal });
    return me;
  }

  // el: what wiggles or glows; clock: where the hour shows.
  async function answer(h, el, clock) {
    const { hour, kind } = round;
    const ok = h === hour;
    logAttempt(gameLogEntry({ game: TELLING_GAME, set: no, from: `${kind} ${h}`, to: String(hour), ok, ms: ms() }));
    popSound();
    busy = true;
    if (!ok) {
      slips += 1;
      inRow += 1;
      missed.push(hour);
      replay(el, 'wig');
      numberOn(clock, h).classList.add('lit');
      if (!(await wait(WIGGLE_MS + SHOWN_MS))) return;
      numberOn(clock, h).classList.remove('lit');
      if (inRow >= TELLING.hintAfter) {
        inRow = 0;
        if (!(await hint())) return;
      }
      busy = false;
      return;
    }
    el.classList.add('od-right');
    clock.classList.add('od-right');
    for (let n = 1; n <= hour; n++) {
      if (n > 1) numberOn(clock, n - 1).classList.remove('lit');
      numberOn(clock, n).classList.add('lit');
      countTone(n / 2 + 1);
      if (!(await wait(STRIKE_MS))) return;
    }
    dots[no - 1].classList.add('on');
    chime();
    if (!(await wait(NEXT_MS))) return;
    if (no < TELLING.rounds) nextRound();
    else finish();
  }

  // Which hand to look at: the short one moves, the long one fades. The same on every clock.
  function look(els) {
    for (const el of els) replay(el, 'tt-look');
    return wait(LOOK_MS).then((ok) => { for (const el of els) el.classList.remove('tt-look'); return ok; });
  }
  // How a clock is read. visit(h): Jugnu comes along the numbers.
  async function hint(visit = () => {}) {
    if (!(await look(clocks))) return false;
    if (hand) { // the hand can be turned: one hour on and back, never to the asked one
      const { hour, moved } = hand;
      const on = later(hour, 1) === round.hour ? -1 : 1;
      hand.go((hour + on) * 30);
      if (!(await wait(TURN_MS))) return false;
      hand.go(hour * 30);
      if (!(await wait(TURN_MS))) return false;
      hand.moved = moved;
    }
    for (const h of HOURS) {
      visit(h);
      for (const c of clocks) { numberOn(c, h).classList.add('on', 'lit'); if (h > 1) numberOn(c, h - 1).classList.remove('lit'); }
      countTone(h / 2 + 1);
      if (!(await wait(ROUND_MS))) return false;
    }
    for (const c of clocks) numberOn(c, 12).classList.remove('lit');
    return true;
  }

  async function demo() {
    const j = add('cs-jugnu', img('assets/jugnu.svg'));
    buddy.classList.add('away');
    const L = tellingLayout(...size(), round.kind);
    // Round the clock, just inside its numbers; with three clocks he waits beside the written time.
    const at = (h) => {
      const c = L.clocks[0];
      const s = hourSpot(h, 0.2);
      const x = round.kind === 'pick' ? L.ask.x - L.jugnu * 0.6 : c.x + s.x * c.w;
      const y = round.kind === 'pick' ? L.ask.y + L.ask.h / 2 : c.y + s.y * c.h;
      put(j, { x: x - L.jugnu / 2, y: y - L.jugnu / 2, w: L.jugnu, h: L.jugnu });
    };
    at(12);
    const ok = await hint(at);
    j.remove();
    buddy.classList.remove('away');
    return ok;
  }

  // Her five clocks in a row, each over its hour, one after the other.
  async function finish() {
    saveTelling(tellingAfterPlay(saved, missed, slips));
    onNote('Say the hours together');
    clear();
    const all = rounds.map((r) => [add('tt-clock tt-end np-wait', clockArt(r.hour, HOURS)), add('np-plate tt-end np-wait', written(r.written))]);
    place = () => { const L = tellingEnd(...size()); putDots(L); all.forEach(([c, t], i) => { put(c, L.clocks[i]); put(t, L.tags[i]); }); };
    place();
    void view.offsetWidth;
    for (const [i, pair] of all.entries()) {
      for (const el of pair) el.classList.remove('np-wait');
      countTone(i + 1);
      if (!(await wait(END_MS))) return;
    }
    view.classList.add('np-done');
    letterChime();
    if (await wait(DONE_MS)) onDone();
  }

  addEventListener('resize', () => { if (alive) place(); }, { signal });
  nextRound();

  return {
    // The "?": the same hint, with Jugnu. It counts as a slip, so the level waits.
    async showMe() {
      if (busy || paused || !alive) return false;
      busy = true;
      slips += 1;
      logAttempt(showMeLogEntry({ game: TELLING_GAME, set: no, ms: ms() }));
      if (await demo()) busy = false;
      return true;
    },
    pause() { paused = true; },
    resume() { paused = false; place(); },
    stop() { alive = false; listening.abort(); },
  };
}

// The tile that opens it, on the 123 board: the clay clock at 3 o'clock. onTap(tile).
// star: null before a play is finished, else { fresh } (fresh: she has just earned it).
export function tellingTile(onTap, star = null) {
  const el = document.createElement('div');
  el.className = 'tile bright telling-tile';
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', 'telling the time');
  el.innerHTML = `<div class="tt-clock">${clockArt(3)}</div>${star ? `<span class="star${star.fresh ? ' new' : ''}">${REWARD_STAR}</span>` : ''}`;
  el.addEventListener('click', () => onTap(el));
  return el;
}
