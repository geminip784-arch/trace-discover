// flip-game.js — a flip book, on screen (rules: src/flip.js; places: src/flip-layout.js).
// Steps 1, 3 and 4: a clay picture card, a ring-bound book with a page or two that flip over its rings, and a
// green tick for when she is sure. Step 5: the same with a scene, and a sentence of three pages. Step 2: the
// book shows a word above three picture cards.
// Right: the pages hop in turn, a chime, a dot fills, the next round. Wrong: no sound; what she made stands
// there with its own picture, and the parts both share glow. The asked picture has no word under it, unlike
// the other games' things: here the word is the answer.
// No voice yet: the line at the top says what the grown-up beside her says. The ids of the recordings to
// come are on the pages and the pictures (data-clip).
// Everything is in board units (src/match.js mountBoard).

import {
  FLIP, flipLevel, flipPlay, startFlip, flipPage, canCheck, checkFlip, pickPicture, sharedParts, madeWord, flips, flipWord,
  partClips, wordClip, flipAfterPlay, flipIsNew,
} from './flip.js';
import { flipBoard1, flipBoard2, flipBoard5 } from './flip-layout.js';
import { sceneSvg } from '../data/flip-scenes.js';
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
const WORD_MS = 300;   // (a sentence is said a little faster: six words)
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
// A word under its picture, part by part; glow: the parts it shares with the asked word.
const label = (parts, glow = []) => `<span class="fl-word">${parts.map((t, i) => `<b class="${i % 2 ? 'odd' : ''}${glow[i] ? ' glow' : ''}">${t}</b>`).join('')}</span>`;
const partsOf = (r) => r.slots.map((s) => s.text);

// game: 'flip-1' to 'flip-5'. onDone(): five rounds are done. onNote(text): the grown-up's line.
// Returns { showMe, stop, pause, resume }.
export function playFlip(view, { game, onDone = () => {}, onNote = () => {}, rand = Math.random }) {
  view.innerHTML = JUGNU_IMG;
  const buddy = view.querySelector('.buddy');
  const board = mountBoard(view, { phone: true });
  board.el.classList.add('fl-board');
  const level = flipLevel(game);
  const picks = level === 2; // she picks a picture; in the other steps she flips, then taps the tick
  const area = board.phone ?? { w: board.w, h: board.h };
  const rounds = flipPlay(level, { last: readLastPlay(game), isNew: flipIsNew(readFlip(), level) }, rand);
  const layout = (r) => (level === 5 ? flipBoard5(area) : picks ? flipBoard2(area) : flipBoard1(area, partsOf(r)));
  saveLastPlay(game, rounds.map((r) => r.word));

  const opened = performance.now();
  let alive = true;
  let paused = false;
  let no = 0;         // the round she is on, from 1
  let first = 0;      // rounds right on the first try
  let round = null;
  let state = null;
  let busy = true;    // the word is said, or Jugnu shows: taps wait
  let L = layout(rounds[0]); // where this round's things stand
  let targets = [];   // and which of them she can tap
  let parts = [];     // this round's elements
  let pages = [];     // the book's pages
  let said = [];      // what hops as it is said, in reading order
  let asked = null, made = null, tick = null, cards = [];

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

  // A page: its letters or its word (in the first sentences with its small picture), or nothing yet.
  function showPage(i, text) {
    const el = pages[i];
    const small = text && round.pictures && flipWord(text);
    el.innerHTML = `<div class="fl-leaf">${text ? `<span>${text}</span>` : ''}${small ? picture(small) : ''}${el.classList.contains('turns') ? TURN : ''}</div>${RINGS}`;
    el.classList.toggle('blank', !text);
    if (text) el.dataset.clip = partClips(level, text).join(' ');
  }

  function nextRound() {
    no += 1;
    round = rounds[no - 1];
    state = startFlip(round);
    L = layout(round);
    for (const el of parts) el.remove();
    parts = [];
    made = null;
    add('fl-book', L.book);
    pages = round.slots.map((s, i) => {
      const turns = flips(s);
      const el = add(`fl-page${turns ? ' turns' : ''}${i % 2 ? ' odd' : ''}${level === 5 ? ' fl-words' : ''}${round.pictures && flipWord(s.text) ? ' pictured' : ''}`, L.pages[i]);
      if (turns) {
        el.setAttribute('role', 'button');
        el.setAttribute('aria-label', 'flip the page');
      }
      return el;
    });
    round.slots.forEach((s, i) => showPage(i, state.at[i]));
    said = pages;
    if (level === 5) {
      const [the, is, then] = ['The', 'is', 'the'].map((w) => add('fl-print', L.words[w], `<span>${w}</span>`, wordClip(w.toLowerCase())));
      said = [the, pages[0], is, pages[1], then, pages[2]];
    }
    if (picks) {
      cards = round.cards.map((w, i) => {
        const el = add('fl-card fl-pick', L.cards[i], picture(w), wordClip(w.word));
        el.setAttribute('role', 'button');
        return el;
      });
      targets = L.cards.map((b, id) => ({ ...b, id }));
    } else {
      asked = level === 5 ? add('fl-card fl-asked fl-shows', L.one, sceneSvg(partsOf(round))) : add('fl-card fl-asked', L.one, picture(round), wordClip(round.word));
      asked.dataset.word = round.word;
      tick = add('fl-tick', L.tick, TICK);
      tick.setAttribute('role', 'button');
      tick.setAttribute('aria-label', 'I am sure');
      targets = [...round.slots.flatMap((s, i) => (flips(s) ? [{ ...L.pages[i], id: `page-${i}`, page: i }] : [])), { ...L.tick, id: 'tick' }];
    }
    draw();
    busy = false;
  }

  // The screen after a tap: the tick, what she made, what glows, Jugnu and the grown-up's line.
  function draw() {
    const wrong = state.made !== null;
    const shared = picks ? round.slots.map((s, i) => wrong && i > 0) : sharedParts(state, round);
    pages.forEach((el, i) => el.classList.toggle('glow', !!shared[i]));
    pose(state.won ? HOME_ART.jugnuCheer : wrong ? HOME_ART.jugnuThink : 'assets/jugnu.svg');
    if (picks) {
      cards.forEach((el, i) => {
        const w = round.cards[i];
        if (!state.off.includes(w.word) || el.classList.contains('off')) return;
        el.classList.add('off', 'worded');
        el.insertAdjacentHTML('beforeend', label([w.letter, w.end], [false, true]));
      });
    } else {
      tick.classList.toggle('off', !canCheck(state));
      put(asked, wrong ? L.two[0] : L.one);
      if (!wrong) { made?.remove(); made = null; }
      else if (!made) {
        const word = madeWord(level, state.made);
        made = level === 5 ? add('fl-card fl-made fl-shows', L.two[1], sceneSvg(state.made))
          : add('fl-card fl-made worded', L.two[1], picture(flipWord(word)) + label(state.made, shared), wordClip(word));
        made.dataset.word = word;
      }
    }
    say();
  }

  // The page goes up over the rings; the next one is already under it.
  function turnPage(i, text) {
    const over = pages[i].querySelector('.fl-leaf').cloneNode(true);
    showPage(i, text);
    over.classList.add('fl-over');
    pages[i].appendChild(over);
    setTimeout(() => over.remove(), FLIP_MS + 60);
    popSound();
  }

  async function found() {
    busy = true;
    if (state.misses === 0) first += 1;
    draw();
    const right = picks ? cards[round.cards.findIndex((w) => w.word === round.word)] : asked;
    right.classList.add('fl-right');
    if (level !== 5) { // (a sentence is under its scene already)
      right.classList.add('worded');
      right.insertAdjacentHTML('beforeend', label(partsOf(round)));
    }
    // The word, part by part, then whole; or the sentence, word by word: where the recordings will play.
    for (const [i, el] of said.entries()) {
      replay(el, 'fl-hop');
      countTone(level === 5 ? i : 2 * i);
      if (!(await tween(level === 5 ? WORD_MS : HOP_MS))) return;
    }
    for (const el of [...said, right]) replay(el, 'fl-hop');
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

  function tap({ id, page }) {
    if (page !== undefined) {
      state = flipPage(state, page);
      turnPage(page, state.at[page]);
      draw();
      return;
    }
    if (id === 'tick') {
      if (!canCheck(state)) { // flip first: the pages that are still empty lift, or all of them
        const empty = state.at.map((t, i) => (t === null ? i : -1)).filter((i) => i >= 0);
        for (const i of empty.length ? empty : round.slots.map((s, k) => (flips(s) ? k : -1)).filter((k) => k >= 0)) replay(pages[i], 'fl-nudge');
        return;
      }
      log(madeWord(level, state.at));
      state = checkFlip(state, round);
    } else {
      const { word } = round.cards[id];
      if (state.off.includes(word)) return;
      log(word);
      state = pickPicture(state, round, word);
    }
    if (state.won) { found(); return; }
    draw();
  }

  // Jugnu's demonstration; her round is untouched. He flips each page once, turns it back and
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
    if (!picks) {
      for (const [i, s] of round.slots.entries()) {
        if (!flips(s)) continue;
        if (!(await fly(L.pages[i]))) return false;
        turnPage(i, flipPage(state, i).at[i]);
        if (!(await tween(LOOK_MS + FLIP_MS))) return false;
        turnPage(i, state.at[i]);
        if (!(await tween(FLIP_MS))) return false;
      }
      if (!(await look(tick, L.tick, 1100))) return false;
    } else {
      for (const [i, el] of pages.entries()) if (!(await look(el, L.pages[i]))) return false;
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

  const stopTracking = trackSinglePointer(board.el, {
    onStart: (p) => {
      if (paused || busy) return;
      const hit = hitCard(board.toUnits(p), targets, marginUnits(board.s, TAP_PX));
      if (hit) tap(hit);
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
