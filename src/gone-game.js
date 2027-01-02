// gone-game.js — What's missing?, on screen. src/gone.js makes the rounds and says
// what is right; this file plays them, on Finish the pattern's plank and cards.
// The things come onto the plank one by one, each with its note, and stay while she
// looks. A clay cloth comes down, something stirs under it, and it goes up: one thing
// is gone (level 4: two). Three cards come up; she taps what went away. Right: it flies
// back to its own place (things that had moved go back to theirs first), and the whole
// row hops. Wrong: the card wiggles, no sound, and then she may look again: the cards
// go, the cloth brings the whole row back for a moment, and she chooses again.
// No card is ever pointed at. showMe() (the "?"): the same look again, with Jugnu
// flying along the row. While the row is still there the first time, he joins it: that
// is the first-time demo. Five rounds make a play; the level is the child's own.
// Child-screen rules: no text but the cards' words, no failure sound, nothing red as
// feedback, Jugnu the only character. Everything is in board units.

import {
  GONE, GONE_GAME, gonePlay, goneKey, tapGone, nextGoneLevel, goneLookNote, goneNote, GONE_AGAIN,
} from './gone.js';
import { patternBoard, patternBoxes } from './pattern.js';
import { patternArt } from './pattern-art.js';
import { hitCard, marginUnits, gameLogEntry, showMeLogEntry } from './games.js';
import { mountBoard, svgEl, replay, JUGNU_IMG } from './match.js';
import { patternLayout } from './phone-layout.js';
import { trackSinglePointer } from './input.js';
import { labelItem } from './howto-view.js';
import { logAttempt, readLastPlay, saveLastPlay, readGoneLevel, saveGoneLevel } from './storage.js';
import { chime, letterChime, countTone, popSound } from './audio.js';

const COME_MS = 380;       // one thing comes onto the plank
const CLOTH_MS = 560;      // the cloth goes down, or up (index.html .gn-cloth)
const STIR_MS = 800;       // something stirs under it
const CARDS_MS = 350;      // the cards come up
const HINT_DELAY_MS = 650; // the look again waits for the wrong card's wiggle to end
const BACK_MS = 520;       // things go back to their own places (index.html .gn-thing)
const FLY_MS = 480;
const BEAT_MS = 200;       // the full row hops
const NEXT_MS = 1000;
const DONE_MS = 1600;
const TAP_PX = 20;         // a tap this close to a card counts as on it

const ease = (f) => (f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2);
const middle = (b) => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
const art = (id) => patternArt({ id, art: `objects/${id}` });

// onDone(): the play is over. onNote(text): the line for a grown-up.
// Returns { showMe, stop, pause, resume }.
export function playGone(view, { onDone = () => {}, onNote = () => {}, rand = Math.random }) {
  view.innerHTML = JUGNU_IMG;
  const buddy = view.querySelector('.buddy');
  const board = mountBoard(view, { phone: true });
  board.el.classList.add('gn-board');
  const level = readGoneLevel();
  const rounds = gonePlay(level, readLastPlay(GONE_GAME), rand);
  saveLastPlay(GONE_GAME, rounds.map(goneKey));
  const n = GONE.row[level].things;
  const L = board.phone ? patternLayout(board.phone, n) : patternBoard(n);
  const boxes = patternBoxes(n, L);

  const opened = performance.now();
  const ms = () => performance.now() - opened;
  let alive = true;
  let paused = false;
  let no = 0;          // the round she is on, from 1
  let round = null;
  let found = [];      // the cards she has found
  let slips = 0;       // wrong cards and calls for help in this play
  let things = new Map(); // id -> its element
  let spots = [];      // the empty places on show
  let cards = [];
  let busy = true;     // something is moving, or she is looking: taps wait
  const setBusy = (on) => { busy = on; board.el.classList.toggle('gn-busy', on); };
  let looking = false; // the row is there for the first time
  let jugnu = null;

  // Everything timed runs on this clock, which holds still while paused.
  // Resolves false if the game stopped.
  function tween(time, onFrame = () => {}) {
    return new Promise((resolve) => {
      let t = 0;
      let last = null;
      const step = (now) => {
        if (!alive) return resolve(false);
        if (last !== null && !paused) t += now - last;
        last = now;
        const f = Math.min(1, t / time);
        onFrame(f);
        if (f < 1) requestAnimationFrame(step);
        else resolve(true);
      };
      requestAnimationFrame(step);
    });
  }
  const put = (el, b) => Object.assign(el.style, { left: `${b.x0}px`, top: `${b.y0}px`, width: `${b.x1 - b.x0}px`, height: `${b.y1 - b.y0}px` });
  function add(cls, b, html = '') {
    const el = document.createElement('div');
    el.className = cls;
    put(el, b);
    el.innerHTML = html;
    board.el.appendChild(el);
    return el;
  }

  const dots = L.dots.xs.slice(0, GONE.rounds).map((x) => svgEl('circle', { class: 'od-dot', cx: x, cy: L.dots.y, r: L.dots.r }, board.svg));
  add('pt-plank', boxes.plank);
  // The cloth hangs over the whole plank, a little wider; rolled up when it is not needed.
  const rim = 0.06 * L.size;
  const cloth = add('gn-cloth', { x0: boxes.plank.x0 - rim, x1: boxes.plank.x1 + rim, y0: boxes.plank.y0 - rim, y1: boxes.plank.y1 + rim });

  // ---- the row ----
  const foundIds = () => found.map((i) => round.cards[i]);
  // Every thing in its own place.
  function wholeRow() {
    clearSpots();
    round.row.forEach((id, i) => { things.get(id).classList.remove('gn-away'); put(things.get(id), boxes.row[i]); });
  }
  function clearSpots() { for (const el of spots) el.remove(); spots = []; }
  // What is there once the cloth is up. Things that changed places stand close together in
  // the middle, with no empty place; after her first find on level 4 they stand in their own again.
  function afterRow() {
    const moved = GONE.row[level].move && !found.length;
    const away = round.gone.filter((id) => !foundIds().includes(id));
    wholeRow();
    for (const id of away) things.get(id).classList.add('gn-away');
    if (moved) {
      const places = patternBoxes(round.after.length, L).row;
      round.after.forEach((id, i) => put(things.get(id), places[i]));
    } else spots = away.map((id) => add('pt-spot', boxes.row[round.row.indexOf(id)]));
  }

  // The cloth comes down, `change` happens under it, and it goes up.
  async function behindCloth(change, stir = STIR_MS) {
    cloth.classList.add('gn-down');
    if (!(await tween(CLOTH_MS))) return false;
    change();
    replay(cloth, 'gn-stir');
    if (!(await tween(stir))) return false;
    cloth.classList.remove('gn-down', 'gn-stir');
    return tween(CLOTH_MS);
  }

  function showCards(on) { for (const c of cards) c.classList.toggle('gn-wait', !on); }

  // Jugnu leaves his corner and flies along the row while she looks, or goes back.
  function guide(on) {
    if (on === !!jugnu) return;
    if (!on) { jugnu.remove(); jugnu = null; } else {
      jugnu = document.createElement('img');
      jugnu.className = 'gm-jugnu';
      jugnu.src = 'assets/jugnu.svg';
      jugnu.alt = '';
      board.el.appendChild(jugnu);
      fly(0);
    }
    buddy.classList.toggle('away', on);
  }
  function fly(f) {
    if (!jugnu) return;
    const [a, b] = [boxes.row[0], boxes.row[n - 1]].map((q) => middle(q)[0]);
    const x = a + (b - a) * f;
    const y = boxes.row[0].y0 - 0.1 * L.size - Math.abs(Math.sin(Math.PI * f * n)) * 0.14 * L.size;
    Object.assign(jugnu.style, { left: `${x - L.jugnu / 2}px`, top: `${y - L.jugnu / 2}px`, width: `${L.jugnu}px` });
  }

  async function nextRound() {
    no += 1;
    round = rounds[no - 1];
    found = [];
    setBusy(true);
    clearSpots();
    for (const el of [...things.values(), ...cards]) el.remove();
    cards = [];
    onNote(goneLookNote(round));
    things = new Map(round.row.map((id, i) => [id, add('pt-thing gn-thing gn-away', boxes.row[i], art(id))]));
    cards = round.cards.map((id, i) => {
      const el = add('od-card pt-card gn-wait', boxes.cards[i], art(id));
      el.setAttribute('role', 'button');
      return labelItem(el, id);
    });
    looking = no === 1;
    if (!(await tween(CARDS_MS))) return;
    for (const [i, id] of round.row.entries()) {
      things.get(id).classList.remove('gn-away');
      replay(things.get(id), 'pt-hop');
      countTone(i + 1);
      if (!(await tween(COME_MS))) return;
    }
    if (!(await tween(GONE.lookMs * n, fly))) return;
    looking = false;
    guide(false);
    if (!(await behindCloth(afterRow))) return;
    await ask();
  }

  async function ask() {
    onNote(goneNote(round, found.length));
    showCards(true);
    if (await tween(CARDS_MS)) setBusy(false);
  }

  // The hint: the cards go, the whole row is back for a moment, and then it is as before.
  async function lookAgain() {
    onNote(GONE_AGAIN);
    showCards(false);
    if (!(await behindCloth(wholeRow, STIR_MS / 2))) return false;
    if (!(await tween(GONE.againMs * n, fly))) return false;
    guide(false);
    if (!(await behindCloth(afterRow, STIR_MS / 2))) return false;
    await ask();
    return alive;
  }

  async function tap(index) {
    setBusy(true);
    const r = tapGone(round, found, index);
    const id = round.cards[index];
    const want = round.gone.find((g) => !foundIds().includes(g));
    logAttempt(gameLogEntry({ game: GONE_GAME, set: no, from: id, to: r.ok ? id : want, ok: r.ok, ms: ms() }));
    popSound();
    if (!r.ok) {
      slips += 1;
      replay(cards[index], 'wig');
      if (await tween(HINT_DELAY_MS)) await lookAgain();
      return;
    }
    const first = !found.length;
    cards[index].classList.add('od-right');
    found = r.found;
    // Things that had changed places go back to their own, so she sees where it stood.
    if (first && GONE.row[level].move) {
      const at = round.row.indexOf(id);
      afterRow();
      things.get(id).classList.add('gn-away');
      spots.push(add('pt-spot', boxes.row[at]));
      if (!(await tween(BACK_MS))) return;
    }
    const place = round.row.indexOf(id);
    const el = things.get(id);
    const [ax, ay] = middle(boxes.cards[index]);
    const [bx, by] = middle(boxes.row[place]);
    const k0 = (0.8 * L.card) / L.size;
    const go = (f) => { const e = ease(f); el.style.transform = `translate(${(ax - bx) * (1 - e)}px, ${(ay - by) * (1 - e)}px) scale(${k0 + (1 - k0) * e})`; };
    put(el, boxes.row[place]);
    go(0);
    el.classList.add('pt-fly');
    el.classList.remove('gn-away');
    if (!(await tween(FLY_MS, go))) return;
    el.style.transform = '';
    el.classList.remove('pt-fly');
    clearSpots();
    countTone(place + 1);
    if (!r.done) {
      afterRow();
      await ask();
      return;
    }
    for (const [i, t] of round.row.entries()) {
      replay(things.get(t), 'pt-hop');
      countTone(i + 1);
      if (!(await tween(BEAT_MS))) return;
    }
    dots[no - 1].classList.add('on');
    chime();
    if (!(await tween(NEXT_MS))) return;
    if (no < rounds.length) { nextRound(); return; }
    saveGoneLevel(nextGoneLevel(level, slips));
    board.el.classList.add('gm-glow');
    letterChime();
    if (await tween(DONE_MS)) onDone();
  }

  const stopTracking = trackSinglePointer(board.el, {
    onStart: (p) => {
      if (paused || busy) return;
      const card = hitCard(board.toUnits(p), boxes.cards.map((b, index) => ({ ...b, index })), marginUnits(board.s, TAP_PX));
      if (card && !found.includes(card.index)) tap(card.index);
    },
    onMove: () => {},
    onEnd: () => {},
  });

  nextRound();

  return {
    async showMe() {
      if (looking && !paused && alive) { guide(true); return true; }
      if (busy || paused || !alive) return false;
      setBusy(true);
      slips += 1;
      logAttempt(showMeLogEntry({ game: GONE_GAME, set: no, ms: ms() }));
      guide(true);
      await lookAgain();
      return true;
    },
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
