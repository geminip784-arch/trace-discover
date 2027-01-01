// memory.js — Memory, on screen (Slice 5N). games.js deals the board (no two
// look-alike pictures, never her last board's set) and decides what a tap
// does; this file draws the cards and plays them.
// Cards face down in a grid: 3 pairs (2 x 3), 6 pairs (3 x 4) or 8 pairs
// (4 x 4), 10 pairs (4 x 5); at level 5, 6 pairs of a picture and the capital
// letter it starts with (src/memory-rules.js). She taps two.
// A pair that matches glows gold with a chime and stays face up; two that do not match stay face up for about 1.2 seconds, then turn
// back, with no sound, and taps wait meanwhile. When every pair is found the
// board glows, the level's finished boards go up by one (td.memory: 3 open the
// next level) and the game ends. One board makes a play.
// No text and no move counter. Everything is in board units (1280 x 640), so a
// resize only rescales the board. Every two cards she turns go into the
// attempt log as one "game" entry.
// Show me (src/memory-rules.js memoryHint): Jugnu turns a pair and turns it back;
// once she has found a pair, level 4's face-down cards peek for 1.5 seconds and
// level 5 points at the found pair again. Nothing is found for her, and the log
// gets a help entry.
// Slice 5M: Jugnu never turns a card for her; the board is hers from the start.
// Upright, the turn-back and the peek wait, and taps wait too.
// Child-screen rules: no text, no failure sound, nothing red as feedback,
// every card at least 120 px on her tablet, Jugnu the only character.

import {
  MEMORY, memoryLevel, memoryPlay, memoryKey, startMemory, flipCard, hideMismatch,
  memoryHint, memoryCardName, gameLogEntry, showMeLogEntry,
} from './games.js';
import { memoryCards, hitMemory } from './memory-cards.js';
import { clayObject, letterArt } from '../data/games.js';
import { mountBoard, JUGNU_IMG, loadLetters, replay } from './match.js';
import { memoryLayout } from './phone-layout.js';
import { trackSinglePointer } from './input.js';
import { itemWord } from './howto.js';
import { pointAt, watchWord } from './howto-view.js';
import { logAttempt, readLastPlay, saveLastPlay, addMemoryBoard } from './storage.js';
import { chime, letterChime } from './audio.js';

const DONE_MS = 1800; // every pair found: the board glows, then back to the menu

// game: 'memory-1' to 'memory-5'. onDone(): every pair is found.
// Returns { showMe, stop, pause, resume }.
export function playMemory(view, { game, onDone = () => {}, rand = Math.random }) {
  view.innerHTML = JUGNU_IMG;
  const board = mountBoard(view, { phone: true });
  board.el.classList.add('mm-board');
  const level = memoryLevel(game);
  // Slice 5S: on a phone, the level's phone grid (level 3: 7 pairs, not 8) sized for its screen.
  const phone = board.phone ? memoryLayout(board.phone, level) : null;
  const boxes = phone ? phone.slots.map((b, slot) => ({ slot, ...b })) : memoryCards(level);

  // The board, dealt now so it can be saved: the next play of this level avoids its pictures.
  const deal = phone ? memoryPlay(level, readLastPlay(game), rand, phone.pairs) : memoryPlay(level, readLastPlay(game), rand);
  saveLastPlay(game, [memoryKey(deal)]);

  const letters = deal.cards.map((c) => c.letter).filter(Boolean); // level 5's letter cards
  if (letters.length) board.el.classList.add('mm-letters');       // a picture's word waits for its pair (index.html)

  const opened = performance.now();
  let alive = true;
  let paused = false;
  let state = null;
  let cardEls = [];
  let busy = true; // two that do not match are showing, the cards peek, or the board is done: taps wait
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms);
    timers.add(t);
  };

  // A wait that holds still while the tablet is upright. Resolves false if the game stopped.
  function wait(ms) {
    return new Promise((resolve) => {
      let t = 0;
      let last = null;
      const step = (now) => {
        if (!alive) return resolve(false);
        if (last !== null && !paused) t += now - last;
        last = now;
        if (t >= ms) return resolve(true);
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  // Every card face down: its back (the same for all) and its face behind it.
  // chars: the letters' files, for level 5's letter cards.
  function newBoard(chars = {}) {
    state = startMemory();
    cardEls = boxes.map((box) => {
      const el = document.createElement('div');
      el.className = 'mm-card';
      el.setAttribute('role', 'button');
      Object.assign(el.style, { left: `${box.x0}px`, top: `${box.y0}px`, width: `${box.x1 - box.x0}px`, height: `${box.y1 - box.y0}px` });
      // PR H: the clay card (box.face wide, src/memory-cards.js) centred in its place; --ch: its height, for its frame (index.html).
      el.style.setProperty('--side', `${(box.x1 - box.x0 - box.face) / 2}px`);
      el.style.setProperty('--ch', `${box.y1 - box.y0}px`);
      const { pic, letter } = deal.cards[box.slot];
      el.innerHTML = `<div class="mm-inner"><div class="mm-back"></div>` // PR D: the clay card back and front (CSS)
        + `<div class="mm-face">${letter ? letterArt(chars[letter]) : `${clayObject(pic)}<span class="mm-word"></span>`}</div></div>`;
      if (letter) el.classList.add('mm-letter');
      else el.querySelector('.mm-word').textContent = itemWord(pic); // PR F (F2): its word, when face up
      if (!letter) watchWord(el.querySelector('.mm-word')); // PR G: never wider than its card
      board.el.appendChild(el);
      return el;
    });
    busy = false;
  }

  // Every pair found: the board glows, the finished board is counted, then the game ends.
  function finish() {
    busy = true;
    addMemoryBoard(level);
    later(() => { board.el.classList.add('gm-glow'); letterChime(); }, 500);
    later(onDone, DONE_MS);
  }

  // Two that do not match: they stay face up a moment, then turn back, silently.
  async function turnBack(a, b) {
    busy = true;
    if (!(await wait(MEMORY.mismatchMs))) return;
    state = hideMismatch(state);
    cardEls[a].classList.remove('up');
    cardEls[b].classList.remove('up');
    busy = false;
  }

  function tap(slot) {
    const r = flipCard(state, deal, slot);
    if (!r.turned) return;
    state = r.state;
    cardEls[slot].classList.add('up');
    if (!r.pair) return;
    const { a, b, ok } = r.pair;
    logAttempt(gameLogEntry({ game, set: 1, from: memoryCardName(deal.cards[a]), to: memoryCardName(deal.cards[b]), ok, ms: performance.now() - opened }));
    if (!ok) return turnBack(a, b);
    cardEls[a].classList.add('matched');
    cardEls[b].classList.add('matched');
    chime();
    if (r.done) finish();
  }

  // Show me: never her move: the state is untouched, and the log gets a help
  // entry. A card she has just turned stays up.
  async function showMe() {
    if (busy || paused) return false;
    const hint = memoryHint(deal, state);
    if (!hint) return false;
    busy = true;
    logAttempt(showMeLogEntry({ game, set: 1, ms: performance.now() - opened }));
    // Small enough on a phone's cards that he does not cover the letter or the picture.
    const jugnuSize = Math.min(96, (boxes[0].y1 - boxes[0].y0) * 0.55);
    const els = hint.slots.map((s) => cardEls[s]);
    const turnUp = (el) => el.classList.add('up', 'peek');
    // PR F (F2): Jugnu turns two that go together, one after the other. Once she has found a
    // pair at level 5 he points at that one again instead.
    if (hint.kind === 'peek') els.forEach(turnUp);
    else {
      for (const el of els) {
        const pointing = pointAt(board.el, el, { ms: 900, size: jugnuSize });
        if (hint.kind === 'pair') turnUp(el);
        else replay(el, 'wig');
        await pointing;
        if (!alive) return false;
      }
    }
    if (hint.kind === 'peek' && !(await wait(MEMORY.peekMs))) return false;
    if (hint.kind === 'pair' && !(await wait(MEMORY.peekMs / 2))) return false;
    if (hint.kind !== 'found') for (const el of els) el.classList.remove('up', 'peek');
    busy = false;
    return true;
  }

  const stopTracking = trackSinglePointer(board.el, {
    onStart: (p) => {
      if (paused || busy) return;
      const slot = hitMemory(board.toUnits(p), level, boxes);
      if (slot !== null) tap(slot);
    },
    onMove: () => {},
    onEnd: () => {},
  });

  if (letters.length) loadLetters(letters).then((chars) => { if (alive) newBoard(chars); });
  else newBoard();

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
