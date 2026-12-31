// cases-game.js — Big and small letters on screen, opened from the ABC board's duck tile.
// src/cases.js picks the pairs, says what is right and where things stand; this file plays a round.
// The big duck has the big letter, the little duck the small one; one place on their tray is empty.
// She taps one of three cards. Right: it flies into the empty place and both ducks hop. Wrong: the
// card wiggles with no sound, then every card turns over in turn, left to right, and shows its own
// partner. No card is ever pointed at. After five pairs all of them stand in a row.
// showMe() (the "?"): Jugnu flies along the cards while they turn over.
// All letters are in one ink: a letter's own color would give the pair away.

import {
  CASES, casesPlay, casesAfterPlay, casesNote, casesIds, casesArt, casesRoom, casesLayout,
} from './cases.js';
import { gameLogEntry, showMeLogEntry } from './games.js';
import { LETTER_INK } from '../data/games.js';
import { objectPicture } from './finds.js';
import { charFile, CASES_GAME } from './session.js';
import { REWARD_STAR } from './art.js';
import { JUGNU_IMG, replay } from './match.js';
import { logAttempt, readCases, saveCases, readLastPlay, saveLastPlay } from './storage.js';
import { chime, letterChime, countTone, popSound } from './audio.js';

const WIGGLE_MS = 650;
const TURN_MS = 170;   // half a card's turn (index.html .cs-letters)
const SHOW_MS = 1000;  // its partner shows
const FLY_MS = 560;    // the right card's letter flies into the empty place (.np-thing)
const NEXT_MS = 1300;
const PAIR_MS = 420;   // at the end: one pair after the other
const DONE_MS = 1900;

const img = (src) => `<img src="${src}" alt="" draggable="false">`;

// onDone(): five pairs are done. onNote(text): the round's line for a grown-up.
// Returns { showMe, stop, pause, resume }.
export function playCases(view, { onDone = () => {}, onNote = () => {}, rand = Math.random }) {
  view.classList.add('np', 'cs');
  view.innerHTML = `${img('assets/art/backdrops/scene-flower-field.webp')}${JUGNU_IMG}`;
  view.firstElementChild.className = 'np-painting';
  const buddy = view.querySelector('.buddy');
  const saved = readCases();
  const rounds = casesPlay(saved, readLastPlay(CASES_GAME), rand);
  saveLastPlay(CASES_GAME, rounds.map((r) => r.item));

  const opened = performance.now();
  const ms = () => performance.now() - opened;
  const listening = new AbortController();
  const chars = {};     // the letters' files, by id: the same shapes she traces
  const results = [];   // { item, first, helped } per round
  let alive = true;
  let paused = false;
  let busy = true;      // something is moving: taps wait
  let no = 0;
  let round = null;
  let slips = 0;        // wrong taps and calls for help in this play
  let inRow = 0;
  let parts = [];
  let cards = [];
  let place = () => {};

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

  function add(cls, html = '') {
    const el = document.createElement('div');
    el.className = cls;
    el.innerHTML = html;
    view.appendChild(el);
    parts.push(el);
    return el;
  }
  const put = (el, b) => Object.assign(el.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
  const layout = () => casesLayout(view.clientWidth || innerWidth, view.clientHeight || innerHeight, round?.word);
  const dots = Array.from({ length: CASES.rounds }, () => {
    const el = document.createElement('i');
    el.className = 'np-dot';
    view.appendChild(el);
    return el;
  });
  const putDots = (L) => dots.forEach((el, i) => put(el, { x: L.dots[i].x - L.dots[i].r, y: L.dots[i].y - L.dots[i].r, w: 2 * L.dots[i].r, h: 2 * L.dots[i].r }));

  const charsOf = (item, big) => casesIds(item, big).map((id) => chars[id]);
  const letters = (item, big, space) => `<span class="cs-letters">${casesArt(charsOf(item, big), space, LETTER_INK)}</span>`;

  function clear() {
    for (const el of parts) el.remove();
    parts = [];
    cards = [];
  }
  // New things stand at once; only later moves glide.
  function settle() {
    view.classList.add('np-still');
    place();
    void view.offsetWidth;
    requestAnimationFrame(() => view.classList.remove('np-still'));
  }

  function nextRound() {
    no += 1;
    round = rounds[no - 1];
    results.push({ item: round.item, first: true, helped: false });
    inRow = 0;
    clear();
    const { item, toBig, choices } = round;
    const space = casesRoom(choices.flatMap((c) => [charsOf(c, true), charsOf(c, false)]));
    round.space = space;
    const tray = add('np-plate');
    const ducks = ['cs-big', 'cs-little'].map((c) => add(`np-who ${c}`, img(objectPicture('duck'))));
    const slots = [true, false].map((big) => (big === toBig ? add('np-slot') : add('cs-given', letters(item, big, space))));
    cards = choices.map((c, i) => {
      const el = add('od-card np-card', letters(c, toBig, space));
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', casesIds(c, toBig).join(''));
      el.addEventListener('click', () => { if (alive && !paused && !busy) tap(i); }, { signal: listening.signal });
      return el;
    });
    let flyer = null; // the letter that filled the empty place
    place = () => {
      const L = layout();
      putDots(L);
      put(tray, L.tray);
      ducks.forEach((el, i) => put(el, L.ducks[i]));
      slots.forEach((el, i) => put(el, L.slots[i]));
      cards.forEach((el, i) => put(el, L.cards[i]));
      if (flyer) put(flyer, L.slots[toBig ? 0 : 1]);
    };
    round.fly = async (index) => {
      flyer = add('np-thing cs-given', letters(item, toBig, space));
      put(flyer, layout().cards[index]);
      void view.offsetWidth;
      cards[index].classList.add('cs-empty');
      put(flyer, layout().slots[toBig ? 0 : 1]);
      if (!(await wait(FLY_MS))) return false;
      tray.classList.add('od-right');
      ducks.forEach((el) => replay(el, 'np-hop'));
      return true;
    };
    onNote(casesNote(round));
    settle();
    // For the checks (tools/case-shots.cjs): the round, and what is right in it.
    view.dataset.round = `${no}:${item}`;
    view.dataset.right = round.right;
    busy = false;
  }

  // One card turns over: other letters are on its back.
  async function turn(card, html) {
    card.classList.add('cs-turn');
    if (!(await wait(TURN_MS))) return false;
    card.innerHTML = html;
    card.classList.remove('cs-turn');
    return wait(TURN_MS);
  }
  // Every card in turn, left to right, shows its own partner, all alike. visit(i): Jugnu comes along.
  async function showPartners(visit = () => {}) {
    const { choices, toBig, space } = round;
    for (const [i, card] of cards.entries()) {
      visit(i);
      card.classList.add('cs-back');
      if (!(await turn(card, letters(choices[i], !toBig, space))) || !(await wait(SHOW_MS))) return false;
      card.classList.remove('cs-back');
      if (!(await turn(card, letters(choices[i], toBig, space)))) return false;
    }
    return true;
  }

  async function tap(index) {
    const ok = index === round.right;
    const id = (i) => casesIds(round.choices[i], round.toBig).join('');
    logAttempt(gameLogEntry({ game: CASES_GAME, set: no, from: id(index), to: id(round.right), ok, ms: ms() }));
    popSound();
    busy = true;
    if (!ok) {
      slips += 1;
      inRow += 1;
      results.at(-1).first = false;
      replay(cards[index], 'wig');
      if (!(await wait(WIGGLE_MS))) return;
      if (inRow >= CASES.hintAfter) {
        inRow = 0;
        if (!(await showPartners())) return;
      }
      busy = false;
      return;
    }
    if (!(await round.fly(index))) return;
    dots[no - 1].classList.add('on');
    chime();
    if (!(await wait(NEXT_MS))) return;
    if (no < CASES.rounds) nextRound();
    else finish();
  }

  // All five pairs in a row, one after the other.
  async function finish() {
    saveCases(casesAfterPlay(saved, results, slips));
    clear();
    const pairs = rounds.map(({ item }) => {
      const big = charsOf(item, true), small = charsOf(item, false);
      const { width, bottom } = casesRoom([big, small]);
      return add('cs-pair np-wait', letters(item, true, { width, bottom: 1 }) + letters(item, false, { width, bottom }));
    });
    place = () => { const L = layout(); putDots(L); pairs.forEach((el, i) => put(el, L.pairs[i])); };
    settle();
    for (const [i, el] of pairs.entries()) {
      el.classList.remove('np-wait');
      countTone(i + 1);
      if (!(await wait(PAIR_MS))) return;
    }
    view.classList.add('np-done');
    letterChime();
    if (await wait(DONE_MS)) onDone();
  }

  async function demo() {
    const j = add('cs-jugnu', img('assets/jugnu.svg'));
    buddy.classList.add('away');
    const at = (i) => {
      const L = layout();
      const c = L.cards[i];
      put(j, { x: c.x + c.w / 2 - L.jugnu / 2, y: c.y - L.jugnu * 0.7, w: L.jugnu, h: L.jugnu });
    };
    const ok = await showPartners(at);
    j.remove();
    buddy.classList.remove('away');
    return ok;
  }

  addEventListener('resize', () => { if (alive) place(); }, { signal: listening.signal });
  const ids = [...new Set(rounds.flatMap((r) => r.choices.flatMap((c) => [...casesIds(c, true), ...casesIds(c, false)])))];
  Promise.all(ids.map(async (id) => { chars[id] = await (await fetch(`data/chars/${charFile(id)}.json`)).json(); }))
    .then(() => { if (alive) nextRound(); });

  return {
    // The "?": the cards turn over, and Jugnu visits each. It counts as a slip, so the level waits.
    async showMe() {
      if (busy || paused || !alive) return false;
      busy = true;
      slips += 1;
      results.at(-1).helped = true;
      logAttempt(showMeLogEntry({ game: CASES_GAME, set: no, ms: ms() }));
      if (await demo()) busy = false;
      return true;
    },
    pause() { paused = true; },
    resume() { paused = false; place(); },
    stop() { alive = false; listening.abort(); },
  };
}

// The tile that opens it, on the ABC board: the big duck and the little one. onTap(tile).
// star: null before a play is finished, else { fresh } (fresh: she has just earned it).
export function casesTile(onTap, star = null) {
  const el = document.createElement('div');
  el.className = 'tile bright cases-tile';
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', 'big and small letters');
  el.innerHTML = img(objectPicture('duck')).repeat(2) + (star ? `<span class="star${star.fresh ? ' new' : ''}">${REWARD_STAR}</span>` : '');
  el.addEventListener('click', () => onTap(el));
  return el;
}
