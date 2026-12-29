// flip-game.js — a flip book, on screen (rules: src/flip.js; places: src/flip-layout.js).
// Step 1, flip-1: a clay picture card, a ring-bound book whose first page flips over its rings, and a
// green tick for when she is sure. Step 2, flip-2: the book shows a word above three picture cards.
// Right: the pages hop in turn, a chime, a dot fills, the next round. Wrong: no sound; the word she made
// stands there with its own picture, and the part both words share glows. The asked picture has no word
// under it, unlike the other games' things: here the word is the answer.
// No voice yet: the line at the top says what the grown-up beside her says. The ids of the recordings to
// come are on the pages and the pictures (data-clip).
// Everything is in board units (src/match.js mountBoard).

import {
  FLIP, flipLevel, flipPlay, startFlip, flipPage, canCheck, checkFlip, pickPicture, flipWord, flipClips, flipAfterPlay, flipIsNew,
} from './flip.js';
import { flipBoard1, flipBoard2 } from './flip-layout.js';
import { hitCard, marginUnits, gameLogEntry, showMeLogEntry } from './games.js';
import { mountBoard, svgEl, replay, JUGNU_IMG } from './match.js';
import { HOME_ART } from './home-layout.js';
import { flipNote } from './notes.js';
import { trackSinglePointer } from './input.js';
import { localDay } from './session.js';
import { logAttempt, readLastPlay, saveLastPlay, readFlip, saveFlip } from './storage.js';
import { chime, letterChime, countTone, popSound } from './audio.js';

const FLIP_MS = 420;   // a page goes over the rings (index.html .fl-over)
const HOP_MS = 420;    // the word is said: one page each beat
const NEXT_MS = 1500;  // then the next round
const DONE_MS = 1600;  // the last round: everything glows, then back to the two steps
const FLY_MS = 600;    // show me: Jugnu's flight
const LOOK_MS = 800;   // and his stay
const TAP_PX = 20;     // a tap this close counts

const ease = (f) => (f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2);
const RINGS = `<div class="fl-rings">${'<i></i>'.repeat(5)}</div>`;
const TURN = '<svg class="fl-turn" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 34V8M9 18 20 7l11 11" fill="none" stroke="#9A5F28" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const TICK = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 34 27 48 53 17" fill="none" stroke="#FFF6E0" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const picture = (w) => `<img src="${w.art}" alt="" draggable="false">`;
// A word under its picture, in its two parts; `glow`: the ending is what it shares with the asked word.
const label = (w, glow = false) => `<span class="fl-word"><b>${w.letter}</b><i${glow ? ' class="glow"' : ''}>${w.end}</i></span>`;

// game: 'flip-1' or 'flip-2'. onDone(): five rounds are done. onNote(text): the grown-up's line.
// Returns { showMe, stop, pause, resume }.
export function playFlip(view, { game, onDone = () => {}, onNote = () => {}, rand = Math.random }) {
  view.innerHTML = JUGNU_IMG;
  const buddy = view.querySelector('.buddy');
  const board = mountBoard(view, { phone: true });
  board.el.classList.add('fl-board');
  const level = flipLevel(game);
  const L = (level === 1 ? flipBoard1 : flipBoard2)(board.phone ?? { w: board.w, h: board.h });
  const saved = readFlip();
  const rounds = flipPlay(level, { last: readLastPlay(game), isNew: flipIsNew(saved) }, rand);
  saveLastPlay(game, rounds.map((r) => r.word));

  const opened = performance.now();
  let alive = true;
  let paused = false;
  let no = 0;         // the round she is on, from 1
  let first = 0;      // rounds right on the first try
  let round = null;
  let state = null;
  let busy = true;    // the word is said, or Jugnu shows: taps wait
  let parts = [];     // this round's elements
  let asked = null, made = null, firstPage = null, endPage = null, tick = null, cards = [];

  // Everything timed runs on this clock, which holds still while paused. Resolves false if the game stopped.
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

  const put = (el, b) => Object.assign(el.style, { left: `${b.x0}px`, top: `${b.y0}px`, width: `${b.x1 - b.x0}px`, height: `${b.y1 - b.y0}px` });
  function add(cls, b, html = '', clip = null) {
    const el = document.createElement('div');
    el.className = cls;
    put(el, b);
    el.style.setProperty('--u', `${(b.y1 - b.y0) / 100}px`);
    el.innerHTML = html;
    if (clip) el.dataset.clip = clip;
    board.el.appendChild(el);
    parts.push(el);
    return el;
  }

  const dots = L.dots.xs.map((x) => svgEl('circle', { class: 'od-dot', cx: x, cy: L.dots.y, r: L.dots.r }, board.svg));
  const pose = (src) => { if (buddy.getAttribute('src') !== src) buddy.src = src; };
  const say = () => onNote(flipNote(level, round, state));

  // What the first page shows: its letter, or nothing yet.
  const pageHtml = (word) => `<div class="fl-leaf">${word ? flipWord(word).letter : ''}${level === 1 ? TURN : ''}</div>${RINGS}`;
  function showPage(word) {
    firstPage.innerHTML = pageHtml(word);
    firstPage.classList.toggle('blank', !word);
    if (word) firstPage.dataset.clip = flipClips(flipWord(word))[0];
  }

  function nextRound() {
    no += 1;
    round = rounds[no - 1];
    state = startFlip(round);
    for (const el of parts) el.remove();
    parts = [];
    made = null;
    const [, endClip, wordClip] = flipClips(round);
    add('fl-book', L.book);
    firstPage = add(`fl-page fl-first${level === 1 ? ' turns' : ''}`, L.pages[0]);
    endPage = add('fl-page fl-end', L.pages[1], `<div class="fl-leaf">${round.end}</div>${RINGS}`, endClip);
    if (level === 1) {
      showPage(null);
      firstPage.setAttribute('role', 'button');
      firstPage.setAttribute('aria-label', 'flip the page');
      asked = add('fl-card fl-asked', L.one, picture(round), wordClip);
      tick = add('fl-tick', L.tick, TICK);
      tick.setAttribute('role', 'button');
      tick.setAttribute('aria-label', 'I am sure');
    } else {
      showPage(round.word);
      cards = round.pages.map((w, i) => {
        const el = add('fl-card fl-pick', L.cards[i], picture(w), flipClips(w)[2]);
        el.setAttribute('role', 'button');
        return el;
      });
    }
    draw();
    busy = false;
  }

  // The screen after a tap: the tick, the word she made, what glows, Jugnu and the grown-up's line.
  function draw() {
    const wrong = state.made && flipWord(state.made);
    endPage.classList.toggle('glow', !!wrong);
    pose(state.won ? HOME_ART.jugnuCheer : wrong ? HOME_ART.jugnuThink : 'assets/jugnu.svg');
    if (level === 1) {
      tick.classList.toggle('off', !canCheck(state));
      put(asked, wrong ? L.two[0] : L.one);
      if (!wrong) { made?.remove(); made = null; }
      else if (!made) made = add('fl-card fl-made worded', L.two[1], picture(wrong) + label(wrong, true), flipClips(wrong)[2]);
    } else {
      cards.forEach((el, i) => {
        const w = round.pages[i];
        if (!state.off.includes(w.word) || el.classList.contains('off')) return;
        el.classList.add('off', 'worded');
        el.insertAdjacentHTML('beforeend', label(w, true));
      });
    }
    say();
  }

  // The page goes up over the rings; the next one is already under it.
  function turnPage(word) {
    const over = firstPage.querySelector('.fl-leaf').cloneNode(true);
    showPage(word);
    over.classList.add('fl-over');
    firstPage.appendChild(over);
    setTimeout(() => over.remove(), FLIP_MS + 60);
    popSound();
  }

  async function found() {
    busy = true;
    if (state.misses === 0) first += 1;
    draw();
    const right = level === 1 ? asked : cards[round.pages.findIndex((w) => w.word === round.word)];
    right.classList.add('fl-right', 'worded');
    right.insertAdjacentHTML('beforeend', label(round));
    // The word, part by part, then whole: where its three recordings will play.
    for (const [i, page] of [firstPage, endPage].entries()) {
      replay(page, 'fl-hop');
      countTone(2 * i);
      if (!(await tween(HOP_MS))) return;
    }
    for (const el of [firstPage, endPage, right]) replay(el, 'fl-hop');
    dots[no - 1].classList.add('on');
    chime();
    if (no < FLIP.rounds) {
      if (await tween(NEXT_MS)) nextRound();
      return;
    }
    saveFlip(flipAfterPlay(readFlip(), { level, first, day: localDay(new Date()) }));
    if (!(await tween(700))) return;
    board.el.classList.add('gm-glow');
    letterChime();
    if (await tween(DONE_MS)) onDone();
  }

  const log = (word) => logAttempt(gameLogEntry({ game, set: no, from: word, to: round.word, ok: word === round.word, ms: performance.now() - opened }));

  function tap(id) {
    if (id === 'page') {
      state = flipPage(state);
      turnPage(state.at);
      draw();
      return;
    }
    if (id === 'tick') {
      if (!canCheck(state)) return replay(firstPage, 'fl-nudge'); // flip first
      log(state.at);
      state = checkFlip(state, round);
    } else {
      const { word } = round.pages[id];
      if (state.off.includes(word)) return;
      log(word);
      state = pickPicture(state, round, word);
    }
    if (state.won) return found();
    draw();
  }

  // Jugnu's demonstration; her round is untouched. Step 1: he flips the page once, turns it back and
  // points at the tick. Step 2: he looks at the word, part by part, then along all three pictures.
  async function demo() {
    const j = document.createElement('img');
    j.className = 'gm-jugnu';
    j.src = 'assets/jugnu.svg';
    j.alt = '';
    board.el.appendChild(j);
    parts.push(j);
    buddy.classList.add('away');
    const top = (b) => [(b.x0 + b.x1) / 2, b.y0 + 0.12 * (b.y1 - b.y0)];
    const at = ([x, y]) => Object.assign(j.style, { left: `${x - L.jugnu / 2}px`, top: `${y - L.jugnu / 2}px`, width: `${L.jugnu}px` });
    let here = [L.book.x0, L.book.y0];
    at(here);
    const fly = async (b) => {
      const from = here, to = top(b);
      here = to;
      return tween(FLY_MS, (f) => at([from[0] + (to[0] - from[0]) * ease(f), from[1] + (to[1] - from[1]) * ease(f)]));
    };
    const look = async (el, b, ms = LOOK_MS) => {
      if (!(await fly(b))) return false;
      el.classList.add('fl-look');
      const ok = await tween(ms);
      el.classList.remove('fl-look');
      return ok;
    };
    if (level === 1) {
      if (!(await fly(L.pages[0]))) return false;
      turnPage(flipPage(state).at);
      if (!(await tween(LOOK_MS + FLIP_MS))) return false;
      turnPage(state.at);
      if (!(await tween(FLIP_MS)) || !(await look(tick, L.tick, 1100))) return false;
    } else {
      for (const [i, el] of [firstPage, endPage].entries()) if (!(await look(el, L.pages[i]))) return false;
      for (const [i, el] of cards.entries()) if (!(await look(el, L.cards[i], 500))) return false;
    }
    j.classList.add('gm-fading');
    buddy.classList.remove('away');
    setTimeout(() => j.remove(), 450);
    return true;
  }
  async function showMe() {
    if (busy || paused || state.won) return false;
    busy = true;
    logAttempt(showMeLogEntry({ game, set: no, ms: performance.now() - opened }));
    const ok = await demo();
    if (ok) busy = false;
    return ok;
  }

  const targets = level === 1
    ? [{ ...L.pages[0], id: 'page' }, { ...L.tick, id: 'tick' }]
    : L.cards.map((b, id) => ({ ...b, id }));
  const stopTracking = trackSinglePointer(board.el, {
    onStart: (p) => {
      if (paused || busy) return;
      const hit = hitCard(board.toUnits(p), targets, marginUnits(board.s, TAP_PX));
      if (hit) tap(hit.id);
    },
    onMove: () => {},
    onEnd: () => {},
  });

  nextRound();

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
