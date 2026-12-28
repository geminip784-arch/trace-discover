// odd.js — Odd one out, on screen. games.js makes the rows (each fair: exactly
// one picture stands alone) and decides whether a tap is right; this file
// draws a row and plays it.
// A row of four cards; she taps the one that is different. Right: it glows
// gold with a chime, then the next row. Wrong: that card wiggles, no sound.
// After 3 wrong taps in a row the odd one wiggles once. The first row is the
// easiest, a warm-up. Five dots along the top fill as the rows are done. Five
// rows make a play. Everything is in board units (1280 x 640). Every tap on a
// card goes into the attempt log as a "game" entry.
// Slice 5M: Jugnu never taps a card for her; every row is hers.
// Slice 5H: no row repeats a row of her last play. (Here a tap is her answer,
// so a plain tap is played as one, unlike the drag games.)
// Child-screen rules: no text, no failure sound, nothing red as feedback, every
// card at least 88 px, Jugnu the only character.
// Slice 5J part 2: Jugnu's demonstration is slower (about 5 s, games.js
// ODD_DEMO); she taps the different card herself (logged as help, never her move).
// Slice 5M, made clear: each row has its own instruction line (src/notes.js
// ODD_NOTES, sent to the shell through onNote) and a picture of its rule above
// the row: a paint drop in the three's color, a fruit bowl, the toy box, a paw
// print or a clothes hanger. showMe() has Jugnu hop onto the three that match
// only; a gold outline on each and a gold band join them to the rule picture;
// then he points at the different one. A right answer shows the same band, so
// she sees why. A wrong tap stays silent, as before.

import { marginUnits, gameLogEntry, showMeLogEntry } from './games.js';
import {
  ODD, oddPlay, oddKey, oddCards, hitOdd, startOdd, tapOdd,
  ODD_DEMO, oddDemoSteps, showMeOdd, oddRule, oddRuleColor, oddRuleBox, oddBand,
} from './odd-rules.js';
import { oddThingArt, clayRuleArt, clayArt } from '../data/games.js';
import { oddNote } from './notes.js';
import { mountBoard, svgEl, replay, JUGNU_IMG } from './match.js';
import { oddLayout } from './phone-layout.js';
import { trackSinglePointer } from './input.js';
import { labelItem } from './howto-view.js';
import { logAttempt, readLastPlay, saveLastPlay } from './storage.js';
import { chime, letterChime } from './audio.js';

const NEXT_MS = 2000;     // a right answer glows and the band shows why, then the next row
const HINT_DELAY_MS = 650; // the hint waits for the wrong card's wiggle to end
const POINT_MS = 1300;    // show me: Jugnu points at the odd one this long, then she taps
const JUGNU_SIZE = 110;
const DONE_MS = 1600;     // the last row: everything glows, then back to the menu

// game: 'odd-kinds' or 'odd-colors'. onDone(): five rows are done.
// onNote(text): the row's instruction line, for the top of the screen.
// Returns { showMe, stop, pause, resume }.
export function playOdd(view, { game, onDone = () => {}, onNote = () => {}, rand = Math.random }) {
  view.innerHTML = JUGNU_IMG;
  const buddy = view.querySelector('.buddy');
  const board = mountBoard(view, { phone: true });
  // Slice 5S: on a phone, the 4 cards as big as its screen allows (src/phone-layout.js).
  const O = board.phone ? { ...ODD, ...oddLayout(board.phone) } : ODD;
  const jugnuSize = board.phone ? O.jugnu : JUGNU_SIZE;
  board.el.classList.add('od-board');
  const rows = oddPlay(game, rand, readLastPlay(game));
  saveLastPlay(game, rows.map(oddKey));

  // The progress dots: one per row, filled when it is done.
  const dots = O.dots.xs.map((x) => svgEl('circle', { class: 'od-dot', cx: x, cy: O.dots.y, r: O.dots.r ?? 14 }, board.svg));

  // The rule picture above the row, and the gold band that joins the three to it.
  const rb = oddRuleBox(O.rule);
  const ruleEl = document.createElement('div');
  ruleEl.className = 'od-rule';
  Object.assign(ruleEl.style, { left: `${rb.x0}px`, top: `${rb.y0}px`, width: `${rb.x1 - rb.x0}px`, height: `${rb.y1 - rb.y0}px` });
  board.el.appendChild(ruleEl);
  const bandEl = svgEl('path', { class: 'od-band', d: '' }, board.svg);

  const opened = performance.now();
  let alive = true;
  let paused = false;
  let rowNo = 0;
  let row = null;
  let state = null;
  let cardEls = [];
  let busy = true;   // a row is glowing, or Jugnu is flying: taps wait
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms);
    timers.add(t);
  };

  // An animation that holds still while paused. f goes 0..1.
  function tween(ms, onFrame) {
    return new Promise((resolve) => {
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
  }

  function nextRow() {
    rowNo += 1;
    row = rows[rowNo - 1];
    state = startOdd();
    for (const el of cardEls) el.remove();
    cardEls = oddCards(O).map((c, i) => {
      const el = document.createElement('div');
      el.className = 'od-card';
      el.setAttribute('role', 'button');
      Object.assign(el.style, { left: `${c.x0}px`, top: `${c.y0}px`, width: `${c.x1 - c.x0}px`, height: `${c.y1 - c.y0}px` });
      el.innerHTML = clayArt(row.items[i].id) ?? oddThingArt(row.items[i].id); // PR D: its clay picture
      labelItem(el, row.items[i].id); // PR F (F2)
      board.el.appendChild(el);
      return el;
    });
    const rule = oddRule(row);
    ruleEl.innerHTML = clayRuleArt(rule, oddRuleColor(row)); // PR E (E1): the rule badge in clay
    ruleEl.dataset.rule = rule;
    ruleEl.classList.remove('on');
    bandEl.setAttribute('d', oddBand(row, O).d);
    bandEl.classList.remove('on');
    onNote(oddNote(rule));
    busy = false;
  }

  // The three that match: a gold outline on each, and the band to the rule picture.
  function showGroup() {
    for (const { place } of oddBand(row, O).drops) cardEls[place].classList.add('od-group');
    bandEl.classList.add('on');
    ruleEl.classList.add('on');
  }

  // Found: the odd one glows with a chime, the three that match join the rule
  // picture with the gold band (why it is different), its dot fills, then the next row.
  function found() {
    cardEls[row.odd].classList.add('od-right');
    showGroup();
    dots[rowNo - 1].classList.add('on');
    chime();
    busy = true;
    if (rowNo >= ODD.rows) {
      later(() => { board.el.classList.add('gm-glow'); letterChime(); }, 400);
      later(onDone, DONE_MS);
    } else {
      later(nextRow, NEXT_MS);
    }
  }

  // Jugnu's demonstration on the current row (games.js oddDemoSteps): he hops
  // onto each of the three that match, each lifting a little while he looks;
  // the band joins them to the rule picture; he pauses, then flies to the
  // different one and points at it; she taps it herself. The band stays until
  // the row ends.
  // Resolves false if the game stopped.
  async function demo() {
    const cards = oddCards(O);
    const top = (place) => [(cards[place].x0 + cards[place].x1) / 2, cards[place].y0 + 10];
    const j = document.createElement('img');
    j.className = 'gm-jugnu';
    j.src = 'assets/jugnu.svg';
    j.alt = '';
    board.el.appendChild(j);
    buddy.classList.add('away');
    const place = ([x, y]) => Object.assign(j.style, { left: `${x - jugnuSize / 2}px`, top: `${y - jugnuSize / 2}px`, width: `${jugnuSize}px` });
    const ease = (f) => (f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2);
    const fly = (from, to, ms, height) => tween(ms, (f) => {
      const e = ease(f);
      place([from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e - Math.sin(Math.PI * e) * height]);
    });
    let at = [board.phone ? 0 : 60, O.y];
    place(at);
    let looking = null;
    const done = () => { looking?.classList.remove('od-look'); };
    for (const step of oddDemoSteps(row)) {
      if (step.kind === 'look') {
        // A short hop onto the card (most of the step), then he looks while it lifts.
        const to = top(step.place);
        if (!(await fly(at, to, ODD_DEMO.hopMs * 0.55, 50))) { done(); return false; }
        at = to;
        done();
        looking = cardEls[step.place];
        looking.classList.add('od-look');
        if (!(await tween(ODD_DEMO.hopMs * 0.45, () => {}))) { done(); return false; }
      } else if (step.kind === 'ring') {
        done();
        showGroup();
        if (!(await tween(ODD_DEMO.ringMs, () => {}))) return false;
      } else if (step.kind === 'pause') {
        if (!(await tween(ODD_DEMO.pauseMs, () => {}))) { done(); return false; }
        done();
      } else {
        const to = top(step.place);
        if (!(await fly(at, to, ODD_DEMO.flyMs, 120))) return false;
      }
    }
    // He points (the card lifts and he bobs over it); the tap is hers.
    cardEls[row.odd].classList.add('od-look');
    j.classList.add('gm-point');
    if (!(await tween(POINT_MS, () => {}))) return false;
    cardEls[row.odd]?.classList.remove('od-look');
    j.classList.add('gm-fading');
    later(() => { j.remove(); buddy.classList.remove('away'); }, 450);
    return true;
  }

  // Show me (Slice 5J part 2): the demonstration again on this row, ending with
  // Jugnu pointing at the different card. Never her move: state is untouched,
  // and the log gets a help entry.
  async function showMe() {
    if (busy || paused || showMeOdd(row, state) === null) return false;
    busy = true;
    logAttempt(showMeLogEntry({ game, set: rowNo, ms: performance.now() - opened }));
    const ok = await demo();
    if (ok) busy = false;
    return ok;
  }

  function tap(place) {
    const r = tapOdd(state, row, place);
    state = r.state;
    logAttempt(gameLogEntry({ game, set: rowNo, from: row.items[place].id, ok: r.ok, ms: performance.now() - opened }));
    if (r.ok) return found();
    replay(cardEls[place], 'wig');
    if (r.hint !== null) later(() => replay(cardEls[r.hint], 'wig'), HINT_DELAY_MS);
  }

  const stopTracking = trackSinglePointer(board.el, {
    onStart: (p) => {
      if (paused || busy) return;
      const place = hitOdd(board.toUnits(p), marginUnits(board.s, 20), O);
      if (place !== null) tap(place);
    },
    onMove: () => {},
    onEnd: () => {},
  });

  nextRow();

  return {
    showMe,
    pause() { paused = true; },
    resume() { paused = false; },
    stop() {
      if (!alive) return;
      alive = false;
      for (const t of timers) clearTimeout(t);
      timers.clear();
      stopTracking();
      board.stop();
    },
  };
}
