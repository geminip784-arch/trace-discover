// pattern-game.js — Finish the pattern, on screen. src/pattern.js makes the
// rows (each fair) and decides whether a tap is right; this file draws a row and plays it.
// A row of clay pictures stands on a clay plank, one spot empty (or two, filled
// left to right); three cards wait below. She taps the card that belongs. Right:
// it flies into the spot, and once the row is full it plays, thing by thing,
// each kind with its own note, so she sees and hears the rule; then the next row.
// Wrong: that card wiggles, no sound, and then the row shows its rule: each turn
// lights up as one group (a counting row: what is new in each group glows). It
// stays lit while she thinks. No hint ever points at a card or sounds the
// missing note. Five rows make a play; a finished play earns the level's star
// and counts toward the next level.
// showMe(): Jugnu hops along the row while it shows its rule, stops at the empty
// spot, and all three cards lift together: the choice and the tap are hers.
// Child-screen rules: no text but the numbers and the cards' word labels, no
// failure sound, nothing red as feedback, every card at least 88 px (64 on a
// short screen), Jugnu the only character. Everything is in board units.

import {
  PATTERN, patternLevel, patternPlay, patternKey, startPattern, tapPattern, patternNotes, patternTurns, patternBoard, patternBoxes, isCounting,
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
const RULE_MS = 320;       // the row shows its rule: one thing each beat, and a rest after each group
const HOP_MS = 290;        // show me: Jugnu hops from thing to thing
const PAUSE_MS = 700;      // he waits at the empty spot
const CARDS_MS = 1300;     // then all three cards lift: it is one of these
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
  let bands = [];    // the groups that are lit
  let cards = [];
  let dots = [];
  let busy = true;   // a thing is flying, the row plays or shows its rule: taps wait
  const setBusy = (on) => { busy = on; board.el.classList.toggle('pt-busy', on); };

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
    bands = [];
    if (!dots.length) dots = L.dots.xs.map((x) => svgEl('circle', { class: 'od-dot', cx: x, cy: L.dots.y, r: L.dots.r }, board.svg));
    add('pt-plank', boxes.plank);
    things = round.row.map((t, i) => (round.blanks.includes(i) ? add('pt-spot', boxes.row[i]) : add('pt-thing', boxes.row[i], patternArt(t))));
    nextSpot();
    cards = round.choices.map((c, i) => {
      const el = add('od-card pt-card', boxes.cards[i], patternArt(c));
      el.setAttribute('role', 'button');
      return isCounting(round.type) ? el : labelItem(el, c.id); // a number is its own label
    });
    onNote(patternNote(round));
    setBusy(false);
  }

  // The spot she fills now stands out from one that waits its turn.
  function nextSpot() {
    round.blanks.forEach((b, k) => { if (k >= state.at) things[b].classList.toggle('pt-later', k > state.at); });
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

  // The row shows its rule: each turn lights up as a group while its things hop
  // and sound; in a counting row, what is new in each group glows. An empty spot
  // only looks up, silent. visit(i): Jugnu goes along (show me).
  async function showRule(visit = async () => true) {
    const notes = patternNotes(round);
    const turns = patternTurns(round);
    const rim = (L.plank - L.size) / 6;
    for (let i = 0; i < things.length; i++) {
      const g = turns.findIndex(([a]) => a === i);
      if (g >= 0) {
        const [a, b] = turns[g].map((k) => boxes.row[k]);
        bands[g] ??= add(`pt-band${g % 2 ? ' pt-other' : ''}`, { x0: a.x0 - 0.3 * L.gap, x1: b.x1 + 0.3 * L.gap, y0: boxes.plank.y0 + rim, y1: boxes.plank.y1 - rim });
        replay(bands[g], 'pt-lit');
      }
      if (!(await visit(i))) return false;
      if (round.blanks.indexOf(i) >= state.at) replay(things[i], 'pt-look');
      else {
        replay(things[i], 'pt-hop');
        countTone(notes[i]);
        if (i > 0 && isCounting(round.type)) things[i].classList.add('pt-grown');
      }
      if (!(await tween(turns.some(([, b]) => b === i) ? 2 * RULE_MS : RULE_MS))) return false;
    }
    return true;
  }

  // Found: her thing flies from its card into the empty spot. A full row plays, and its dot fills.
  async function found(index, place) {
    setBusy(true);
    cards[index].classList.add('od-right');
    const from = boxes.cards[index];
    const to = boxes.row[place];
    const flyer = add('pt-thing pt-fly', to, patternArt(round.choices[index]));
    const [ax, ay] = middle(from);
    const [bx, by] = middle(to);
    const k0 = (0.8 * L.card) / L.size;
    const fly = (f) => { const e = ease(f); flyer.style.transform = `translate(${(ax - bx) * (1 - e)}px, ${(ay - by) * (1 - e)}px) scale(${k0 + (1 - k0) * e})`; };
    fly(0);
    if (!(await tween(FLY_MS, fly))) return;
    flyer.style.transform = '';
    things[place].classList.add('pt-full');
    things[place] = flyer;
    if (!state.found) { // another spot is still empty
      countTone(patternNotes(round)[place]);
      cards[index].classList.remove('od-right');
      nextSpot();
      return setBusy(false);
    }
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

  // Jugnu's demonstration: along the row as it shows its rule, back to the empty
  // spot, and then all three cards lift. Which one is right stays hers to find.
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
    let here = [boxes.plank.x0, L.y];
    put(here);
    const flyTo = async (i, ms) => {
      const from = here;
      const to = at(boxes.row[i]);
      here = to;
      return tween(ms, (f) => {
        const e = ease(f);
        put([from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e - Math.sin(Math.PI * e) * 0.25 * L.size]);
      });
    };
    if (!(await showRule((i) => flyTo(i, HOP_MS)))) return false;
    const spot = round.blanks[state.at];
    if (!(await flyTo(spot, 2 * HOP_MS))) return false;
    replay(things[spot], 'pt-look');
    if (!(await tween(PAUSE_MS))) return false;
    for (const c of cards) c.classList.add('od-look');
    if (!(await tween(CARDS_MS))) return false;
    for (const c of cards) c.classList.remove('od-look');
    j.classList.add('gm-fading');
    buddy.classList.remove('away');
    setTimeout(() => j.remove(), 450);
    return true;
  }

  // Show me: the state is untouched; the log gets a help entry.
  async function showMe() {
    if (busy || paused || state.found) return false;
    setBusy(true);
    logAttempt(showMeLogEntry({ game, set: no, ms: performance.now() - opened }));
    const ok = await demo();
    if (ok) setBusy(false);
    return ok;
  }

  async function tap(index) {
    const { at } = state;
    const r = tapPattern(state, round, index);
    state = r.state;
    const id = (t) => t.id;
    logAttempt(gameLogEntry({ game, set: no, from: id(round.choices[index]), to: id(round.choices[round.rights[at]]), ok: r.ok, ms: performance.now() - opened }));
    if (r.ok) return found(index, round.blanks[at]);
    replay(cards[index], 'wig');
    if (!r.hint) return;
    setBusy(true); // she watches the row, then chooses again
    if ((await tween(HINT_DELAY_MS)) && (await showRule())) setBusy(false);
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
