// scene.js — the find and count scenes on screen (Slices 5C and 5G). finds.js decides
// what is in a scene; this file draws it and plays it.
// Child-screen rules: no text but the words under objects and the numbers,
// no failure sound, nothing red, every target at least 88 px, Jugnu the only
// character and on the left. Every tap on an object, a group or an item goes
// into the attempt log as a "find" entry.

import { clayGroup } from '../data/games.js';
import { glyphOf } from './session.js';
import {
  HINT_MS, WORD_MS, letterScene, numberScene, groupArt, groupWord, startCount, tapCount,
  startCountOn, tapTens, nextFrame, countStep, sceneFit, groupScale, countScale, COUNT_BOX, matBox, findLogEntry,
  TILE_FINDS, wordTileLayout, hasClay, objectPicture,
} from './finds.js';
import { HOME_ART } from './home-layout.js';
import { logAttempt, saveFind } from './storage.js';
import { pointAt } from './howto-view.js';
import { chime, letterChime, popSound, countTone, goldTone } from './audio.js';
import { isShort } from './render.js';
import { countMats, countPlace, countRows, COUNT_PHONE } from './phone-layout.js';
import { fitLabel, WORD_MIN } from './word-fit.js';
import { wordInto, cardInto, cardSize } from './word-card.js';

const FOUND_MS = 1500;   // a found object glows and plays before it flies
const FLY_MS = 700;      // into the card (Slice 5T; was the basket)
const SHOW_MS = 4200;    // the card shows her letter, its pictures and their words, big, then back to the board
const MOVE_MS = 800;     // the chosen group moves to the middle
const COUNTED_MS = 2600; // the word shows, then back to the board

const JUGNU_IMG = '<img class="buddy at-left" src="assets/jugnu.svg" alt="" draggable="false">';

// PR D (D1): a picture word's picture: its clay object (assets/art/objects/),
// or its drawing where there is no clay one yet (src/finds.js CLAY_MISSING).
export const picture = (o) => (hasClay(o.id) ? `<img class="clay" src="${objectPicture(o.id)}" alt="" draggable="false">` : o.art);

// Restart a one-shot CSS animation class.
export function replay(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

// view: the screen's element. char: 'E' or '4'. color: her character's color.
// lastKind: the kind of her last counted group. onDone(): back to the board.
// Returns { stop, pause, resume }, or null when the character has no scene.
// backdrop (PR E, E5): a painting's path for the room behind the tiles in place of
// the Learn room (I spy: that place's own scene painting, soft behind the tiles).
const NUMBER_PAINTING = 'assets/art/backdrops/number-path.webp';

// words (PR F, F2: I spy): every picture's word shows under it from the start.
// onSlip (I spy's levels): a wrong picture, or the demo from the "?".
// PR G: on a short screen (a phone held sideways) a word is never wider than its
// tile: its text shrinks to fit (WORD_FIT.pad px of the tile kept free). PR H:
// never under WORD_MIN px (src/word-fit.js); a word that still does not fit goes
// onto two lines inside its tile. Taller screens keep PR F's labels.
export const WORD_FIT = { pad: 12, min: WORD_MIN };
const WAIT_PICTURES_MS = 2500;
// A label's word is kept apart from what it shows, so fitting it again (a tap, a
// resize) never loses the word or the color of her letter in it.
export function setWord(it, letter, color) {
  it.shows = { word: it.word, letter, color };
  fitWord(it);
}
export function fitWord(it) {
  const { label, shows } = it;
  if (!shows) return;
  label.style.fontSize = '';
  const paint = (text) => wordInto(label, text, shows.letter, shows.color);
  paint(shows.word);
  label.classList.remove('wrap');
  if (!isShort(window.innerHeight)) return;
  const max = it.el.clientWidth - (it.pad ?? WORD_FIT.pad);
  const need = label.offsetWidth;
  if (!(max > 0) || need <= max) return;
  const base = parseFloat(getComputedStyle(label).fontSize);
  const cs = getComputedStyle(label);
  // The scene may be drawn a little scaled: WORD_FIT.min is px on screen.
  const k = label.getBoundingClientRect().width / need || 1;
  const frame = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
  // The text's own width (its padding does not shrink with it).
  const lineNeed = (lines) => {
    const w = Math.max(...lines.map((t) => { label.textContent = t; return label.offsetWidth; }));
    paint(shows.word);
    return Math.max(1, w - frame);
  };
  const fit = fitLabel({ need: need - frame, avail: max - frame, base, word: shows.word, lineNeed, min: WORD_FIT.min / k });
  label.style.fontSize = `${Math.max(WORD_FIT.min / k, Math.floor(base * fit.scale * 10) / 10)}px`;
  if (fit.lines) {
    label.classList.add('wrap');
    paint(fit.lines.join('\n'));
  }
}
export function startScene(view, { char, color, lastKind = null, onDone = () => {}, rand = Math.random, place = null, backdrop = null, words = false, onSlip = () => {} }) {
  const isNumber = /^\d+$/.test(char); // 1 to 9, and 10 to 20 (Slice 9B part 3)
  // PR D (D1): a letter's picture words are six clay tiles (TILE_FINDS); place: I spy's (src/games-view.js).
  const scene = isNumber ? numberScene(Number(char), { lastKind, rand }) : letterScene(char, rand, undefined, place, TILE_FINDS);
  if (!scene) return null;

  const opened = performance.now();
  let alive = true;
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms);
    timers.add(t);
    return t;
  };
  const cancel = (t) => { clearTimeout(t); timers.delete(t); };
  const log = (fields) => logAttempt(findLogEntry({ char, scene: isNumber ? 'number' : 'letter', ...fields, ms: performance.now() - opened }));

  // PR D (D1): a letter's picture words stand on six cream clay tiles in the
  // Learn room (soft behind them), Jugnu in the bottom-right corner; a number's
  // groups still stand in their room.
  // PR E (E3): a number's groups stand in the clay meadow of the number path
  // painting (assets/art/backdrops/number-path.webp), on cream clay mats, each
  // thing its clay object (data/games.js clayGroup). The scene's room still
  // decides which things are counted; only the picture behind them changes.
  if (isNumber) view.innerHTML = `<div class="sc-stage"><img class="sc-painting" src="${NUMBER_PAINTING}" alt="" draggable="false"></div>${JUGNU_IMG}`;
  else {
    view.classList.add('sc-tiles');
    view.innerHTML = `<div class="wt-room" aria-hidden="true"></div><div class="sc-stage wt-grid"></div><img class="wt-jugnu" src="${HOME_ART.jugnu}" alt="" draggable="false">`;
    if (backdrop) view.querySelector('.wt-room').style.backgroundImage = `url(${backdrop})`;
  }
  const stage = view.querySelector('.sc-stage');
  if (isNumber) stage.firstElementChild.classList.add('sc-backdrop');
  let placeTiles = null; // set by playLetter
  let placeGroups = null; // set by playNumber

  function fit() {
    if (!isNumber) return placeTiles?.();
    const { s, left, top } = sceneFit(view.clientWidth || innerWidth, view.clientHeight || innerHeight);
    stage.style.transform = `translate(${left}px, ${top}px) scale(${s})`;
    placeGroups?.();
  }
  fit();
  const listening = new AbortController();
  let placeCount = null; // set once a group is in the middle
  addEventListener('resize', () => { fit(); placeCount?.(); }, { signal: listening.signal });

  // A tap: pointerup on the same element as the pointerdown, so a palm or a
  // slide never counts. Every target ignores the other fingers.
  const onTap = (el, fn) => el.addEventListener('click', (e) => { e.stopPropagation(); if (alive) fn(e); }, { signal: listening.signal });

  const hooks = { pause: () => {}, resume: () => {}, showMe: () => false };
  if (isNumber) playNumber();
  else playLetter();

  // ---- letters: find 3 (or 2) ----
  // Slice 5T: the card in the top-right corner shows her letter, big, beside
  // the grey shadows of the pictures to find (the basket and the lights before).
  // Each picture she finds flies into its own shadow on the card. When all are
  // found, the card comes to the middle and shows the letter with all its
  // pictures for a moment, then back to the board. One letter-and-word
  // activity: the tracing page no longer shows a picture beside the letter.
  function playLetter() {
    const goal = scene.targets; // 3, or 2 for a letter with only 2 pictures
    const urdu = String(char).startsWith('ur-');
    const card = document.createElement('div');
    card.className = `sc-card${urdu ? ' ur' : ''}`; // PR D: a green clay tag above the tiles (index.html)
    if (urdu) card.dir = 'rtl'; // her letter first on the right, the pictures to its left
    const big = document.createElement('div');
    big.className = 'sc-letter';
    big.textContent = glyphOf(char); // PR D: cream-white on the green clay tag (index.html), not her letter's colour
    const slots = document.createElement('div');
    slots.className = 'sc-slots';
    const targets = scene.items.filter((o) => o.right).slice(0, goal);
    const slotOf = new Map(targets.map((o) => {
      const slot = document.createElement('div');
      slot.className = 'sc-slot';
      slot.innerHTML = `<div class="sc-shadow">${picture(o)}</div>`;
      slots.appendChild(slot);
      return [o.id, slot];
    }));
    card.append(big, slots);
    view.append(card); // in the top-right corner, clear of every spot
    let found = 0;
    let hint = null;
    const armHint = () => {
      if (hint) cancel(hint);
      hint = later(() => {
        for (const it of items) if (it.right && !it.found) replay(it.el, 'wig');
        armHint();
      }, HINT_MS);
    };

    // One picture per tile: its clay object, scaled to fill the tile the same way.
    const items = scene.items.map((o) => {
      const el = document.createElement('div');
      el.className = 'sc-obj wt-tile';
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', o.word);
      el.innerHTML = `<div class="wt-pic">${picture(o)}</div>`;
      const label = document.createElement('div');
      // Slice 10E: an Urdu picture's word is right to left, in the Naskh font.
      label.className = `sc-word${o.letter?.startsWith('ur-') ? ' ur' : ''}`;
      if (o.letter?.startsWith('ur-')) label.dir = 'rtl';
      if (words) label.classList.add('show', 'stay');
      el.appendChild(label);
      stage.appendChild(el);
      const it = { ...o, el, label, found: false, wordTimer: null, shows: words ? { word: o.word, letter: char, color: null } : null };
      onTap(el, () => tapObject(it));
      return it;
    });
    placeTiles = () => {
      const L = wordTileLayout(view.clientWidth || innerWidth, view.clientHeight || innerHeight);
      items.forEach((it, i) => Object.assign(it.el.style, { left: `${L.tiles[i].x}px`, top: `${L.tiles[i].y}px`, width: `${L.size}px`, height: `${L.size}px` }));
      items.forEach(fitWord);
      card.style.setProperty('--tag', `${L.tag.h}px`);
      card.style.top = `${L.tag.y}px`;
      fitCard();
    };
    placeTiles();
    // PR G: the pictures are loaded before the tiles show, so no tile is ever
    // blank (at most WAIT_PICTURES_MS: a picture that has not come by then shows when it does).
    stage.style.visibility = 'hidden';
    Promise.race([
      Promise.all([...stage.querySelectorAll('img')].map((img) => img.decode().catch(() => {}))),
      new Promise((resolve) => setTimeout(resolve, WAIT_PICTURES_MS)),
    ]).then(() => { if (alive) stage.style.visibility = ''; });

    function tapObject(it) {
      if (it.found || found >= goal) return;
      log({ step: 'find', word: it.word, ok: it.right });
      if (!it.right) {
        onSlip();
        // Wiggle and say its own name (on screen) for a moment. No sound.
        replay(it.el, 'wig');
        setWord(it, char, null);
        it.label.classList.add('show');
        if (it.wordTimer) cancel(it.wordTimer);
        if (!words) it.wordTimer = later(() => it.label.classList.remove('show'), WORD_MS);
        return;
      }
      it.found = true;
      found += 1;
      saveFind({ o: it.id });
      if (it.wordTimer) cancel(it.wordTimer);
      setWord(it, char, color);
      it.label.classList.add('show');
      it.el.classList.add('found', `rw-${it.reward}`);
      chime();
      if (found < goal) armHint();
      else if (hint) cancel(hint);
      const k = found;
      later(() => flyToCard(it, k), FOUND_MS);
    }

    // The found picture flies into its own shadow on the card.
    function flyToCard(it, k) {
      const slot = slotOf.get(it.id);
      const from = it.el.querySelector('.wt-pic').getBoundingClientRect();
      const to = slot.getBoundingClientRect();
      const ghost = document.createElement('div');
      ghost.className = 'sc-ghost';
      ghost.innerHTML = picture(it);
      Object.assign(ghost.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
      view.appendChild(ghost);
      it.el.classList.add('gone');
      void ghost.offsetWidth;
      Object.assign(ghost.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
      popSound();
      later(() => {
        ghost.remove();
        slot.innerHTML = `<div class="sc-got">${picture(it)}</div>`;
        slot.classList.add('got');
        if (k === goal) finish();
        else replay(card, 'wig'); // the last one: the card comes to the middle instead
      }, FLY_MS);
    }

    function finish() {
      view.classList.add('sc-done');
      letterChime();
      // The card comes to the middle: her letter with all the pictures she found,
      // each word below its picture with her letter colored (src/word-card.js).
      later(() => {
        cardInto(card, { char, items: targets, color, picture });
        fitCard();
        card.classList.add('show');
      }, 300);
      later(onDone, SHOW_MS);
    }

    function fitCard() {
      if (!card.classList.contains('words')) return;
      const [w, h] = [view.clientWidth || innerWidth, view.clientHeight || innerHeight];
      card.style.setProperty('--wc', '100px');
      card.style.setProperty('--wc', `${cardSize(w, h, card.offsetWidth / 100)}px`);
    }

    // PR F (F2): the demo (I spy's "?"): Jugnu flies onto one picture that starts
    // with her letter; it wiggles and its first letter lights in her colour, then
    // it goes back as it was. Never a find of hers: nothing is counted or saved.
    let showing = false;
    hooks.showMe = () => {
      const it = items.find((o) => o.right && !o.found);
      if (!it || showing || found >= goal) return false;
      showing = true;
      onSlip();
      replay(it.el, 'wig');
      setWord(it, char, color);
      it.label.classList.add('show');
      pointAt(view, it.el, { ms: 1500, size: 130, over: true }).then(() => {
        showing = false;
        if (it.found) return;
        setWord(it, char, null);
        if (!words) it.label.classList.remove('show');
      });
      return true;
    };

    armHint();
    hooks.pause = () => { if (hint) cancel(hint); hint = null; };
    hooks.resume = () => { if (found < goal) armHint(); };
  }

  // ---- numbers: pick the group, then count ----
  function playNumber() {
    let chosen = false;
    const groups = scene.groups.map((g, i) => {
      const el = document.createElement('div');
      el.className = 'sc-group';
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', String(g.count));
      stage.appendChild(el);
      const it = { ...g, el, art: null, gapY: null, index: i };
      onTap(el, () => tapGroup(it));
      return it;
    });

    // Its picture (10 to 20: ten-frames), as clay things on a cream clay mat (PR E, E3).
    function draw(it, gapY = 32) {
      if (it.gapY === gapY) return;
      it.gapY = gapY;
      const flat = groupArt(it.kind, it.count, it.gold, gapY);
      it.art = { ...flat, svg: clayGroup(flat.svg, it.kind) };
      it.el.innerHTML = it.art.svg;
    }

    // Where the mats wait: their spots on the painting, or on a phone held
    // sideways between the buttons, whole and as big as fits (phone-layout.js countMats).
    placeGroups = () => {
      if (chosen) return;
      const w = view.clientWidth || innerWidth;
      const h = view.clientHeight || innerHeight;
      const phone = countRows(w, h);
      for (const it of groups) draw(it, phone ? COUNT_PHONE.gapY : undefined);
      const spots = countMats(w, h, groups.map((it) => it.art));
      const { s, left, top } = sceneFit(w, h); // the stage's own scale: phone px back into its units
      groups.forEach((it, i) => {
        const { art, spot } = it;
        if (spots) {
          const m = spots.mats[i];
          const y = m.top - matBox(art.H, it.gapY).top * spots.k;
          Object.assign(it.el.style, { left: `${(m.left - left) / s}px`, top: `${(y - top) / s}px`, width: `${m.w / s}px` });
          return;
        }
        const k = Math.min(groupScale(art.W, spot.maxW), spot.maxH ? spot.maxH / art.H : Infinity);
        Object.assign(it.el.style, { left: `${spot.x - (art.W * k) / 2}px`, top: `${spot.bottom - art.H * k}px`, width: `${art.W * k}px` });
      });
    };
    placeGroups();

    function tapGroup(it) {
      if (chosen) return;
      log({ step: 'group', count: it.count, ok: it.index === scene.right });
      if (it.index !== scene.right) {
        replay(it.el, 'wig');
        return;
      }
      chosen = true;
      popSound();
      for (const g of groups) if (g !== it) g.el.classList.add('gone');
      moveToMiddle(it);
    }

    // The chosen group leaves the room and grows in the middle of the screen.
    function moveToMiddle(it) {
      const from = it.el.getBoundingClientRect();
      const el = it.el;
      el.classList.add('sc-counting');
      draw(it); // the counting numbers need their room above each row
      const veil = document.createElement('div');
      veil.className = 'sc-veil'; // the room fades back a little, so the group stands out
      view.appendChild(veil);
      view.appendChild(el);
      Object.assign(el.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px` });
      const word = document.createElement('div');
      word.className = 'sc-count-word';
      view.appendChild(word);
      placeCount = () => {
        const w = view.clientWidth || innerWidth;
        const h = view.clientHeight || innerHeight;
        const p = countPlace(w, h, it.art, !!scene.frames);
        word.style.fontSize = p ? `${COUNT_PHONE.word}px` : '';
        if (p) {
          Object.assign(el.style, { left: `${p.left}px`, top: `${p.top}px`, width: `${it.art.W * p.k}px` });
          Object.assign(word.style, { left: `${w / 2}px`, top: `${p.wordTop}px` });
          return;
        }
        const k = countScale(it.art.W, it.art.H, w, h);
        const gw = it.art.W * k;
        const gh = it.art.H * k;
        const left = COUNT_BOX.left + (w - COUNT_BOX.left - COUNT_BOX.right - gw) / 2;
        const top = COUNT_BOX.top + (h - COUNT_BOX.top - COUNT_BOX.bottom - gh) / 2;
        Object.assign(el.style, { left: `${left}px`, top: `${top}px`, width: `${gw}px` });
        Object.assign(word.style, { left: `${left + gw / 2}px`, top: `${top + gh + 16}px` });
      };
      void el.offsetWidth;
      placeCount();
      later(() => startCounting(it, word), MOVE_MS);
    }

    function startCounting(it, word) {
      if (scene.frames) return startCountingOn(it, word);
      let state = startCount(it.count);
      it.el.classList.add('ready');
      for (const cell of it.el.querySelectorAll('.cnt')) {
        const i = Number(cell.dataset.i);
        cell.addEventListener('click', (e) => {
          e.stopPropagation();
          if (!alive) return;
          const r = tapCount(state, i);
          if (r.number === null) {
            if (!state.done) log({ step: 'count', count: state.order.indexOf(i) + 1, ok: false });
            return;
          }
          state = r.state;
          log({ step: 'count', count: r.number, ok: true });
          cell.querySelector('.num').textContent = String(r.number);
          cell.classList.add('counted');
          countTone(r.number);
          if (cell.classList.contains('gold')) goldTone();
          if (state.done) counted(it, word);
        }, { signal: listening.signal });
      }
    }

    // 10 to 20 (Slice 9B part 3): counting on. One tap on a full ten-frame
    // counts ten (it glows and shows 10), then each extra counts on from 11.
    function startCountingOn(it, word) {
      let state = startCountOn(it.count);
      it.el.classList.add('ready', 'counting-on');
      const frameEls = [...it.el.querySelectorAll('.frame')];
      const full = (f) => f < state.tens;
      frameEls.forEach((fr, f) => { if (full(f)) fr.classList.add('full'); });
      const tap = (target) => {
        if (!alive) return;
        const r = tapTens(state, target);
        if (r.number === null) {
          if (state.done) return;
          // An extra before the ten: it does not count, and the frame to tap pulses.
          const f = nextFrame(state);
          if (f !== null && f !== undefined) replay(frameEls[f], 'pulse');
          log({ step: 'count', count: state.frames.length * 10 + state.order.length, ok: false });
          return;
        }
        state = r.state;
        log({ step: 'count', count: r.number, ok: true });
        countTone(countStep(r.number, it.count));
        if (r.frame !== null) {
          const fr = frameEls[r.frame];
          fr.classList.add('counted-ten');
          if (fr.querySelector('.gold')) goldTone();
        } else {
          const cell = it.el.querySelector(`.cnt[data-i="${target.item}"]`);
          cell.querySelector('.num').textContent = String(r.number);
          cell.classList.add('counted');
          if (cell.classList.contains('gold')) goldTone();
        }
        if (state.done) counted(it, word);
      };
      frameEls.forEach((fr, f) => {
        if (!full(f)) return;
        fr.addEventListener('click', (e) => { e.stopPropagation(); tap({ frame: f }); }, { signal: listening.signal });
      });
      for (const cell of it.el.querySelectorAll('.cnt')) {
        const i = Number(cell.dataset.i);
        if (i < 10 * state.tens) continue; // a thing in a full frame: the frame takes the tap
        cell.addEventListener('click', (e) => { e.stopPropagation(); tap({ item: i }); }, { signal: listening.signal });
      }
    }

    function counted(it, word) {
      const text = groupWord(it.kind, it.count);
      const sp = text.indexOf(' ');
      const b = document.createElement('b');
      b.style.color = color;
      b.textContent = text.slice(0, sp);
      word.replaceChildren(b, text.slice(sp));
      word.classList.add('show');
      it.el.classList.add('cheer');
      saveFind({ g: it.kind, n: it.count, gold: it.gold >= 0 });
      later(() => { view.classList.add('sc-done'); letterChime(); }, 250);
      later(onDone, COUNTED_MS);
    }
  }

  return {
    scene,
    // The tablet is upright: no hint while the picture covers the scene.
    pause: () => hooks.pause(),
    resume: () => hooks.resume(),
    showMe: () => hooks.showMe(),
    stop() {
      if (!alive) return;
      alive = false;
      for (const t of timers) clearTimeout(t);
      timers.clear();
      listening.abort();
    },
  };
}
