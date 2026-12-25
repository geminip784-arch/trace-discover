// pattern-game.js — Finish the pattern, on screen. src/pattern.js makes the
// rows (each fair) and decides whether a tap is right; this file draws a row and plays it.
// A row of clay pictures stands on a clay plank, one spot empty; three cards
// wait below. She taps the card that belongs. Right: it flies into the spot and
// the whole row plays, thing by thing, each kind with its own note, so she sees
// and hears the rule; then the next row. Wrong: that card wiggles, no sound.
// After 3 wrong taps in a row the right card wiggles once. Five rows make a
// play; a finished play earns the level's star and counts toward the next level.
// Jugnu never taps a card for her: showMe() has him hop along the row to the
// empty spot, then point at the card; the tap is hers (logged as help).
// Child-screen rules: no text but the numbers and the cards' word labels, no
// failure sound, nothing red as feedback, every card at least 88 px (64 on a
// short screen), Jugnu the only character. Everything is in board units.

import {
  PATTERN, patternLevel, patternPlay, patternKey, startPattern, tapPattern, patternNotes, patternBoard, patternBoxes, isCounting,
} from './pattern.js';
import { patternArt } from './pattern-art.js';
import { hitCard, marginUnits, gameLogEntry, showMeLogEntry } from './games.js';
import { mountBoard, svgEl, replay, JUGNU_IMG } from './match.js';
import { patternLayout } from './phone-layout.js';
import { patternNote } from './notes.js';
import { trackSinglePointer } from './input.js';
import { labelItem } from './howto-view.js';
import { logAttempt, readLastPlay, saveLastPlay, addPatternPlay } from './storage.js';
import { chime, letterChime, countTone } from './audio.js';

const FLY_MS = 480;        // the right thing flies into its spot
const BEAT_MS = 260;       // the row plays: one thing each beat
const NEXT_MS = 1100;      // then the next row
const DONE_MS = 1600;      // the last row: everything glows, then back to the menu
const HINT_DELAY_MS = 650; // the hint waits for the wrong card's wiggle to end
const HOP_MS = 480;        // show me: Jugnu hops from thing to thing
const PAUSE_MS = 700;      // he waits at the empty spot
const POINT_MS = 1300;     // and points at the card
const TAP_PX = 20;         // a tap this close to a card counts as on it

const ease = (f) => (f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2);
const middle = (b) => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];

// game: 'pattern-1' to 'pattern-4'. onDone(): five rows are done.
// onNote(text): the row's instruction line, for the top of the screen.
// Returns { showMe, stop, pause, resume }.
export function playPattern(view, { game, onDone = () => {}, onNote = () => {}, rand = Math.random }) {
  view.innerHTML = JUGNU_IMG;
  const buddy = view.querySelector('.buddy');
  const board = mountBoard(view, { phone: true });
  board.el.classList.add('pt-board');
  const level = patternLevel(game);
  const rounds = patternPlay(level, readLastPlay(game), rand);
  saveLastPlay(game, rounds.map(patternKey));

  const opened = performance.now();
  let alive = true;
  let paused = false;
  let no = 0;        // the row she is on, from 1
  let round = null;
  let state = null;
  let L = null;      // where things sit in this row
  let boxes = null;
  let parts = [];    // this row's elements
  let things = [];
  let spot = null;
  let cards = [];
  let dots = [];
  let busy = true;   // a thing is flying, the row plays, or Jugnu shows: taps wait

  // Everything timed runs on this clock, which holds still while paused.
  // Resolves false if the game stopped.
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

  function add(cls, b, html = '') {
    const el = document.createElement('div');
    el.className = cls;
    Object.assign(el.style, { left: `${b.x0}px`, top: `${b.y0}px`, width: `${b.x1 - b.x0}px`, height: `${b.y1 - b.y0}px` });
    el.innerHTML = html;
    board.el.appendChild(el);
    parts.push(el);
    return el;
  }

  function nextRow() {
    no += 1;
    round = rounds[no - 1];
    state = startPattern();
    const n = round.row.length;
    L = board.phone ? patternLayout(board.phone, n) : patternBoard(n);
    boxes = patternBoxes(n, L);
    for (const el of parts) el.remove();
    parts = [];
    if (!dots.length) dots = L.dots.xs.map((x) => svgEl('circle', { class: 'od-dot', cx: x, cy: L.dots.y, r: L.dots.r }, board.svg));
    add('pt-plank', boxes.plank);
    things = round.row.map((t, i) => (i === round.blank ? add('pt-spot', boxes.row[i]) : add('pt-thing', boxes.row[i], patternArt(t))));
    spot = things[round.blank];
    cards = round.choices.map((c, i) => {
      const el = add('od-card pt-card', boxes.cards[i], patternArt(c));
      el.setAttribute('role', 'button');
      return isCounting(round.type) ? el : labelItem(el, c.id); // a number is its own label
    });
    onNote(patternNote(round));
    busy = false;
  }

  // The row plays, one thing each beat, each kind of thing with its own note.
  async function playRow() {
    const notes = patternNotes(round);
    for (let i = 0; i < things.length; i++) {
      replay(things[i], 'pt-hop');
      countTone(notes[i]);
      if (!(await tween(BEAT_MS))) return false;
    }
    return true;
  }

  // Found: her thing flies from its card into the empty spot, the row plays, its dot fills.
  async function found(index) {
    busy = true;
    cards[index].classList.add('od-right');
    const from = boxes.cards[index];
    const to = boxes.row[round.blank];
    const flyer = add('pt-thing pt-fly', to, patternArt(round.choices[index]));
    const [ax, ay] = middle(from);
    const [bx, by] = middle(to);
    const k0 = (0.8 * L.card) / L.size;
    const place = (f) => { const e = ease(f); flyer.style.transform = `translate(${(ax - bx) * (1 - e)}px, ${(ay - by) * (1 - e)}px) scale(${k0 + (1 - k0) * e})`; };
    place(0);
    if (!(await tween(FLY_MS, place))) return;
    flyer.style.transform = '';
    spot.classList.add('pt-full');
    things[round.blank] = flyer;
    if (!(await playRow())) return;
    dots[no - 1].classList.add('on');
    chime();
    if (no < PATTERN.rounds) {
      if (await tween(NEXT_MS)) nextRow();
      return;
    }
    addPatternPlay(level);
    if (!(await tween(400))) return;
    board.el.classList.add('gm-glow');
    letterChime();
    if (await tween(DONE_MS)) onDone();
  }

  // Jugnu's demonstration: along the row, a pause at the empty spot, then he points at the card.
  async function demo() {
    const j = document.createElement('img');
    j.className = 'gm-jugnu';
    j.src = 'assets/jugnu.svg';
    j.alt = '';
    board.el.appendChild(j);
    parts.push(j);
    buddy.classList.add('away');
    const at = (b) => [(b.x0 + b.x1) / 2, b.y0 + 0.08 * (b.y1 - b.y0)];
    const put = ([x, y]) => Object.assign(j.style, { left: `${x - L.jugnu / 2}px`, top: `${y - L.jugnu / 2}px`, width: `${L.jugnu}px` });
    const fly = (from, to, ms, height) => tween(ms, (f) => {
      const e = ease(f);
      put([from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e - Math.sin(Math.PI * e) * height]);
    });
    const notes = patternNotes(round);
    let here = [boxes.plank.x0, L.y];
    put(here);
    // The things before the empty spot, and those after it, then back to the spot.
    const stops = [...round.row.keys()].filter((i) => i !== round.blank);
    for (const i of stops) {
      const to = at(boxes.row[i]);
      if (!(await fly(here, to, HOP_MS * 0.6, 0.25 * L.size))) return false;
      here = to;
      replay(things[i], 'pt-hop');
      countTone(notes[i]);
      if (!(await tween(HOP_MS * 0.4))) return false;
    }
    if (!(await fly(here, at(boxes.row[round.blank]), HOP_MS, 0.25 * L.size))) return false;
    here = at(boxes.row[round.blank]);
    spot.classList.add('pt-look');
    if (!(await tween(PAUSE_MS))) return false;
    spot.classList.remove('pt-look');
    if (!(await fly(here, at(boxes.cards[round.right]), 2 * HOP_MS, 0))) return false;
    cards[round.right].classList.add('od-look');
    j.classList.add('gm-point');
    if (!(await tween(POINT_MS))) return false;
    cards[round.right].classList.remove('od-look');
    j.classList.add('gm-fading');
    buddy.classList.remove('away');
    setTimeout(() => j.remove(), 450);
    return true;
  }

  // Show me: the state is untouched; the log gets a help entry.
  async function showMe() {
    if (busy || paused || state.found) return false;
    busy = true;
    logAttempt(showMeLogEntry({ game, set: no, ms: performance.now() - opened }));
    const ok = await demo();
    if (ok) busy = false;
    return ok;
  }

  async function tap(index) {
    const r = tapPattern(state, round, index);
    state = r.state;
    const id = (t) => t.id;
    logAttempt(gameLogEntry({ game, set: no, from: id(round.choices[index]), to: id(round.choices[round.right]), ok: r.ok, ms: performance.now() - opened }));
    if (r.ok) return found(index);
    replay(cards[index], 'wig');
    if (r.hint === null) return;
    const row = no;
    if ((await tween(HINT_DELAY_MS)) && row === no && !state.found) replay(cards[r.hint], 'wig');
  }

  const stopTracking = trackSinglePointer(board.el, {
    onStart: (p) => {
      if (paused || busy) return;
      const card = hitCard(board.toUnits(p), boxes.cards.map((b, index) => ({ ...b, index })), marginUnits(board.s, TAP_PX));
      if (card) tap(card.index);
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
      stopTracking();
      board.stop();
    },
  };
}
