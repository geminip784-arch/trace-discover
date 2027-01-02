// odd.js — Odd one out, on screen. odd-rules.js makes the rows (each fair: exactly
// one picture stands alone) and decides whether a tap is right; this file
// draws a row and plays it.
// A row of four cards; she taps the one that is different. Right: it glows
// gold with a chime, the three that match join the rule picture with a gold
// band (why it is different), then the next row. Wrong: that card wiggles, no
// sound, and then the row shows what to look at. Five dots along the top fill
// as the rows are done. Five rows make a play. Everything is in board units
// (1280 x 640). Every tap on a card goes into the attempt log as a "game" entry.
// A hint shows the idea, never the answer (Usman, Dec 28): the rule picture
// lights up and all four cards take their turn, alike: each lifts, or (a
// different number) its things hop one by one, to be counted.
// Slice 5M: Jugnu never taps a card for her; every row is hers. Each row has its
// own instruction line (src/notes.js, sent to the shell through onNote). By kind
// and by color, the rule's picture stands above the row from the start (a paint
// drop, a fruit bowl, the toy box...). In the two newer sets the rule is hers to
// find: its picture comes with the first hint, or when she has the card.
// Slice 5H: no row repeats a row of her last play. (Here a tap is her answer,
// so a plain tap is played as one, unlike the drag games.)
// Child-screen rules: no text but the numbers of a counted row once it is found, no
// failure sound, nothing red as feedback, every card at least 88 px (64 on a
// short screen), Jugnu the only character.
// showMe() (the "?" button): Jugnu hops along the four cards while the row shows
// what to look at, then all four lift together. Which one is hers to find; the
// log gets a help entry, never one of her moves.

import { marginUnits, gameLogEntry, showMeLogEntry } from './games.js';
import {
  ODD, oddKey, oddCards, hitOdd, startOdd, tapOdd, ODD_SHOW, oddBeats,
  oddRule, oddRuleColor, oddRuleHidden, oddRuleBox, oddBand,
} from './odd-rules.js';
import { oddLevelPlay } from './odd-levels.js';
import { nextGameLevel } from './game-levels.js';
import { oddCardArt, oddRulePicture } from './odd-art.js';
import { oddNote, oddLook, setNote } from './notes.js';
import { mountBoard, svgEl, replay, JUGNU_IMG } from './match.js';
import { oddLayout } from './phone-layout.js';
import { trackSinglePointer } from './input.js';
import { labelItem } from './howto-view.js';
import { logAttempt, readLastPlay, saveLastPlay, readGameLevel, saveGameLevel } from './storage.js';
import { chime, letterChime, countTone } from './audio.js';

const NEXT_MS = 2000;     // a right answer glows and the band shows why, then the next row
const HINT_DELAY_MS = 650; // the hint waits for the wrong card's wiggle to end
const FLY_MS = 380;       // show me: Jugnu hops from card to card
const CHOOSE_MS = 1200;   // then all four cards lift: it is one of these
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
  const level = readGameLevel(game); // her own in this set (src/game-levels.js)
  const rows = oddLevelPlay(game, level, readLastPlay(game), rand);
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
  let slips = 0;     // wrong cards, and taps on the "?"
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
  function tween(ms, onFrame = () => {}) {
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
      el.innerHTML = oddCardArt(row, i);
      if (!oddRuleHidden(row)) labelItem(el, row.items[i].id); // PR F (F2); in the newer sets the look or the number is what counts
      board.el.appendChild(el);
      return el;
    });
    const rule = oddRule(row);
    ruleEl.innerHTML = oddRulePicture(rule, oddRuleColor(row)); // PR E (E1): the rule badge in clay
    ruleEl.dataset.rule = rule;
    board.el.dataset.odd = row.odd; // for tools/sort-odd-shots.cjs
    ruleEl.classList.remove('on');
    ruleEl.classList.toggle('od-hidden', oddRuleHidden(row));
    bandEl.setAttribute('d', oddBand(row, O).d);
    bandEl.classList.remove('on');
    onNote(oddRuleHidden(row) ? setNote(game, 'odd') : oddNote(rule));
    busy = false;
  }

  // The three that match: a gold outline on each, and the band to the rule picture.
  function showGroup() {
    for (const { place } of oddBand(row, O).drops) cardEls[place].classList.add('od-group');
    bandEl.classList.add('on');
    ruleEl.classList.remove('od-hidden');
    ruleEl.classList.add('on');
  }

  // Found: the odd one glows with a chime, the three that match join the rule
  // picture with the gold band (why it is different), its dot fills, then the next row.
  function found() {
    cardEls[row.odd].classList.add('od-right');
    showGroup();
    if (row.by === 'count') cardEls.forEach((el, i) => el.insertAdjacentHTML('beforeend', `<b class="od-number">${row.items[i].n}</b>`));
    dots[rowNo - 1].classList.add('on');
    chime();
    busy = true;
    if (rowNo >= ODD.rows) {
      saveGameLevel(game, nextGameLevel(game, level, slips, ODD.rows));
      later(() => { board.el.classList.add('gm-glow'); letterChime(); }, 400);
      later(onDone, DONE_MS);
    } else {
      later(nextRow, NEXT_MS);
    }
  }

  // The row shows what to look at: the rule picture lights up, then the four cards
  // take their turn, left to right, all alike. visit(i): Jugnu goes along (show me).
  async function showRule(visit = async () => true) {
    const rule = oddRule(row);
    ruleEl.classList.remove('od-hidden');
    replay(ruleEl, 'od-hint');
    onNote(oddLook(rule));
    for (let i = 0; i < cardEls.length; i++) {
      if (!(await visit(i))) return false;
      cardEls[i].classList.add('od-look');
      const beats = oddBeats(row, i);
      if (beats) {
        const things = cardEls[i].querySelectorAll('.od-one');
        for (let k = 0; k < beats; k++) {
          replay(things[k], 'od-hop');
          countTone(k);
          if (!(await tween(ODD_SHOW.thingMs))) return false;
        }
      }
      if (!(await tween(beats ? ODD_SHOW.restMs : ODD_SHOW.cardMs))) return false;
      cardEls[i].classList.remove('od-look');
    }
    return true;
  }
  async function hint() {
    busy = true; // she watches the row, then chooses again
    if ((await tween(HINT_DELAY_MS)) && (await showRule())) busy = false;
  }

  // Jugnu's demonstration: along the four cards as the row shows what to look
  // at, then all four lift together. Which one is different stays hers to find.
  async function demo() {
    const cards = oddCards(O);
    const top = (place) => [(cards[place].x0 + cards[place].x1) / 2, cards[place].y0 + 10];
    const j = document.createElement('img');
    j.className = 'gm-jugnu';
    j.src = 'assets/jugnu.svg';
    j.alt = '';
    board.el.appendChild(j);
    buddy.classList.add('away');
    const put = ([x, y]) => Object.assign(j.style, { left: `${x - jugnuSize / 2}px`, top: `${y - jugnuSize / 2}px`, width: `${jugnuSize}px` });
    let here = [board.phone ? 0 : 60, O.y];
    put(here);
    const fly = (to, ms, height) => {
      const from = here;
      here = to;
      return tween(ms, (f) => {
        const e = f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2;
        put([from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e - Math.sin(Math.PI * e) * height]);
      });
    };
    if (!(await showRule((i) => fly(top(i), FLY_MS, 40)))) return false;
    if (!(await fly([(cards[0].x0 + cards[3].x1) / 2, cards[0].y0 - 0.2 * O.card], FLY_MS, 40))) return false;
    for (const el of cardEls) el.classList.add('od-look');
    if (!(await tween(CHOOSE_MS))) return false;
    for (const el of cardEls) el.classList.remove('od-look');
    j.classList.add('gm-fading');
    later(() => { j.remove(); buddy.classList.remove('away'); }, 450);
    return true;
  }

  // Show me: never her move: state is untouched, and the log gets a help entry.
  async function showMe() {
    if (busy || paused || state.found) return false;
    busy = true;
    slips += 1;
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
    slips += 1;
    replay(cardEls[place], 'wig');
    if (r.hint) hint();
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
