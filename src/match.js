// match.js — draw a line to match, on screen (Slices 5D and 5F): numbers,
// colors, letters, shadows and shapes all share this one engine. games.js
// decides what is in a set and whether a drop is right; this file draws it and
// plays it. Slice 5M: Jugnu never makes a move for her; every set is hers from
// the start (the instruction line and "show me" help instead).
// Slice 5H: the three sets of a play are drawn at the start, none the same as
// a set of her last play of this game; a plain tap on a card makes it wiggle
// (not a try, not logged).
// Levels 2 and 3 (src/match-levels.js, drawn by src/match-art.js): the level is each child's own
// and moves after a play. There a hint shows another pair's line, never the answer.
// Child-screen rules: no text but the digits, no failure sound, nothing red as
// feedback, every card at least 88 px, Jugnu the only character. Every line and
// card is kept in board units (1280 x 640), so a resize or a rotation only
// rescales the board. Every release goes into the attempt log as a "game" entry.
// Slice 5J part 2: showMe() (the left column's "show me" button) has Jugnu draw
// the line for a pair she has not matched yet; then the line fades, nothing is
// matched, and the log gets a help entry, never one of her moves.

import { makeGroup } from './finds.js';
import {
  BOARD, boardFit, SETS_PER_PLAY, setKey, cardsOf, hitCard, marginUnits, startMatch, dropCard,
  partnerCard, gameLogEntry, isPlainTap, CARD_GAP, matViewBoxes, PAIRS,
  showMeMatch, showMeLogEntry,
} from './games.js';
import {
  colorThingArt, letterArt, clayArt, clayObject, clayGroup,
  clayBlob, clayShapeArt, clayShapeThingArt, clayShadowArt,
} from '../data/games.js';
import { levelPlay, lettersIn, nextMatchLevel, examplePair } from './match-levels.js';
import { cardArt } from './match-art.js';
import { matchNote } from './notes.js';
import { trackSinglePointer } from './input.js';
import { isShort } from './render.js';
import { labelItem } from './howto-view.js';
import { tileColorOf, charFile } from './session.js';
import { phoneArea, matchLayout, MATCH_PHONE, shortBoardFit, tallBoardH } from './phone-layout.js';
import { logAttempt, readLastPlay, saveLastPlay, readMatchLevel, saveMatchLevel } from './storage.js';
import { chime, letterChime } from './audio.js';
import { REWARD_STAR } from './art.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const FADE_MS = 450;      // a wrong line fades
const SPARKLE_MS = 900;   // the star on a right partner
const HINT_DELAY_MS = 650; // the hint wiggle waits for the first wiggle to end
const SET_GLOW_MS = 1500; // all 4 matched: everything glows, then the next set
const CURVE = 190;        // how far a matched curve bows out of each card, in units
const DEMO_MS = 1600;       // show me: Jugnu draws a line
const JUGNU_SIZE = 110;

export const JUGNU_IMG = '<img class="buddy at-left" src="assets/jugnu.svg" alt="" draggable="false">';

// The board both games are drawn on: 1280 x 640 units, scaled to fit the screen
// right of the button column. Returns { el, svg, fit, s, toUnits, onResize, stop }.
// Slice 5S: with `phone: true` (a game with a phone layout, src/phone-layout.js)
// and a short screen, the board is instead the phone's play area, its units CSS
// px when the game starts (`board.phone`: that area, else null); a later resize
// rescales it to the new area.
// PR G: `tall` (the Drawing book): on a short screen the board is taller than
// 640 units where the screen has the room (src/phone-layout.js tallBoardH).
export function mountBoard(view, { phone = false, tall = false } = {}) {
  const el = document.createElement('div');
  el.className = 'gm-board';
  const svg = document.createElementNS(SVG_NS, 'svg');
  const vw0 = view.clientWidth || innerWidth, vh0 = view.clientHeight || innerHeight;
  const area = phone ? phoneArea(vw0, vh0) : null;
  const size = area ? { w: area.w, h: area.h } : { w: BOARD.w, h: tall && isShort(vh0) ? tallBoardH(vw0, vh0) : BOARD.h };
  if (!area && size.h !== BOARD.h) el.style.height = `${size.h}px`;
  // Phone: unit (0, 0) is `pad` px inside the board (index.html .gm-phone moves
  // the pieces there too), so its frame never covers a piece.
  const pad = area ? area.pad : 0;
  svg.setAttribute('viewBox', `${-pad} ${-pad} ${size.w} ${size.h}`);
  svg.classList.add('gm-svg');
  if (area) {
    el.classList.add('gm-phone');
    Object.assign(el.style, { width: `${size.w}px`, height: `${size.h}px` });
  }
  el.appendChild(svg);
  view.appendChild(el);
  const board = { el, svg, s: 1, onResize: null, phone: area ? area.inner : null, w: size.w, h: size.h };
  board.fit = () => {
    const w = view.clientWidth || innerWidth;
    const h = view.clientHeight || innerHeight;
    const now = area ? phoneArea(w, h) : null;
    const { s, left, top } = now
      ? { s: Math.min(now.w / size.w, now.h / size.h), left: now.x, top: now.y }
      : isShort(h) ? shortBoardFit(w, h, size) : boardFit(w, h); // PR G: a phone held sideways: between the slim columns
    board.s = s;
    el.style.setProperty('--bs', String(s)); // PR F (F2): the labels stay 22 px or more on screen
    el.style.transform = `translate(${left}px, ${top}px) scale(${s})`;
  };
  // trackSinglePointer gives CSS px from the board's top-left corner on screen.
  board.toUnits = (p) => [p.x / board.s - pad, p.y / board.s - pad];
  const listening = new AbortController();
  addEventListener('resize', () => { board.fit(); board.onResize?.(); }, { signal: listening.signal });
  board.stop = () => listening.abort();
  board.fit();
  return board;
}

export function svgEl(tag, attrs, parent) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  parent?.appendChild(el);
  return el;
}

export function replay(el, cls) {
  el.classList.remove(cls);
  void el.getBoundingClientRect();
  el.classList.add(cls);
}

const curve = ([ax, ay], [bx, by], bow = CURVE) => `M${ax} ${ay} C${ax + bow} ${ay} ${bx - bow} ${by} ${bx} ${by}`;

// A phone's digit size, in units: as large as the widest number of the set lets it be inside the card.
const digitSize = (c, set) => Math.floor(Math.min(104, (c.y1 - c.y0) * 0.85, (c.x1 - c.x0 - 20) / (0.64 * Math.max(...set.pairs.map((p) => p.left.label.length)))));

// The letters of a play, for the letter cards (data/chars/<id>.json: the
// same files she traces).
export async function loadLetters(ids) {
  const out = {};
  await Promise.all(ids.map(async (id) => {
    const res = await fetch(`data/chars/${encodeURIComponent(charFile(id))}.json`);
    out[id] = await res.json();
  }));
  return out;
}

// game: a match tile's id ('numbers', 'colors', 'letters', 'shadows', 'shapes').
// onDone(): three sets are done. onNote(line): the grown-up's line for levels 2 and 3. Returns { stop, pause, resume }.
export function playMatch(view, { game, onDone = () => {}, onNote = () => {}, rand = Math.random }) {
  view.innerHTML = JUGNU_IMG;
  const buddy = view.querySelector('.buddy');
  const board = mountBoard(view, { phone: true });
  // Slice 5S: on a phone, 3 rows of cards laid out for its screen (src/phone-layout.js).
  const L = board.phone ? matchLayout(board.phone) : null;
  const pairs = L ? MATCH_PHONE.pairs : PAIRS;
  const bow = L ? L.curve : CURVE;
  const jugnuSize = L ? L.jugnu : JUGNU_SIZE;
  const lines = svgEl('g', { class: 'gm-lines' }, board.svg);
  const live = svgEl('path', { class: 'gm-live', d: '' }, board.svg);
  const layer = document.createElement('div');
  layer.className = 'gm-cards';
  board.el.appendChild(layer);

  // The whole play, drawn now so it can be saved: the next play avoids it.
  const level = readMatchLevel(game);
  const plan = levelPlay(game, level, readLastPlay(game), rand, pairs);
  saveLastPlay(game, plan.map(setKey));
  const line = matchNote(game, level);
  if (line) onNote(line);

  const opened = performance.now();
  let alive = true;
  let paused = false;
  let setNo = 0;
  let slips = 0;          // lines to a wrong card, and taps on the "?"
  let set = null;
  let cards = [];
  let state = null;
  let drag = null;        // { card, end, mine } (mine: hers, not Jugnu's)
  let busy = true;        // a set is glowing, or Jugnu is drawing: no new lines
  let letters = null;     // the letter and word cards' characters (letters only)
  let mats = null;        // numbers: each pair's placemat, all at one scale
  let framePending = false;
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms);
    timers.add(t);
  };
  const log = (fields) => logAttempt(gameLogEntry({ game, set: setNo, ...fields, ms: performance.now() - opened }));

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

  function cardHTML(side, pair) {
    if (pair[side].show) return cardArt(pair[side].show, { set, chars: letters, colorOf: tileColorOf }); // levels 2 and 3
    if (game === 'letters') return side === 'left' ? letterArt(letters[pair.left.letter]) : clayObject(pair.right.object); // PR D: clay
    // PR E (E1): the thing's clay picture and its shadow in plum-grey clay, made from that same picture.
    if (game === 'shadows') return side === 'left' ? clayObject(pair.left.object) : clayShadowArt(pair.right.shadow);
    // PR E (E1): the shapes and their things keep their drawn outlines, filled with clay in code.
    if (game === 'shapes') return side === 'left' ? clayShapeArt(pair.left.shape) : clayShapeThingArt(pair.right.thing);
    if (game === 'numbers') {
      if (side === 'left') return `<span class="gm-digit" style="color:${tileColorOf(String(pair.left.digit))}">${pair.left.digit}</span>`;
      return mats[set.pairs.indexOf(pair)];
    }
    return side === 'left' ? clayBlob(pair.left.color) : clayArt(pair.right.thing, 60, { forColor: true }) ?? colorThingArt(pair.right.thing);
  }

  // PR F (F2): the word under a card's picture: the thing, the color or the shape.
  // A letter or a digit is its own label; a shadow has none (its word would be the answer).
  function cardWord(side, pair) {
    if (pair[side].show) return pair[side].word;
    if (game === 'letters') return side === 'right' ? pair.right.object : null;
    if (game === 'shadows') return side === 'left' ? pair.left.object : null;
    if (game === 'shapes') return side === 'left' ? pair.left.shape : pair.right.thing;
    if (game === 'colors') return side === 'left' ? pair.left.color : pair.right.thing;
    return null;
  }

  // Numbers: every placemat in rows of five (up to 9: two rows), each in a
  // viewBox the size of the set's biggest, so all four share one scale.
  function makeMats() {
    const groups = set.pairs.map((p) => makeGroup(p.right.kind, p.right.count, -1, CARD_GAP));
    const boxes = matViewBoxes(groups);
    return groups.map((g, i) => clayGroup(g.svg, set.pairs[i].right.kind, { mat: false }).replace(`viewBox="0 0 ${g.W} ${g.H}"`, `viewBox="${boxes[i]}"`));
  }

  function newSet() {
    setNo += 1;
    set = plan[setNo - 1];
    if (game === 'numbers' && level === 1) mats = makeMats();
    state = startMatch();
    cards = cardsOf(set, L ?? undefined);
    lines.replaceChildren();
    layer.replaceChildren();
    board.el.classList.remove('gm-glow');
    for (const c of cards) {
      const el = document.createElement('div');
      el.className = `gm-card gm-${c.side} gm-${game}`;
      if (L && game === 'numbers') el.style.setProperty('--digit', `${digitSize(c, set)}px`); // a phone's card is smaller
      el.dataset.pair = set.pairs[c.pair].key;
      Object.assign(el.style, { left: `${c.x0}px`, top: `${c.y0}px`, width: `${c.x1 - c.x0}px`, height: `${c.y1 - c.y0}px` });
      el.innerHTML = cardHTML(c.side, set.pairs[c.pair]);
      labelItem(el, cardWord(c.side, set.pairs[c.pair])); // PR F (F2): its word under it
      el.setAttribute('role', 'button');
      layer.appendChild(el);
      c.el = el;
    }
    busy = false;
  }

  // Jugnu draws the line from the left card of `pair` to its partner. Resolves
  // { from, to } when he arrives, or null if the game stopped.
  async function drawDemo(pair) {
    const from = cards.find((c) => c.side === 'left' && c.pair === pair);
    const to = partnerCard(cards, from);
    const j = document.createElement('img');
    j.className = 'gm-jugnu';
    j.src = 'assets/jugnu.svg';
    j.alt = '';
    board.el.appendChild(j);
    buddy.classList.add('away');
    from.el.classList.add('gm-lift');
    const place = ([x, y]) => Object.assign(j.style, { left: `${x - jugnuSize / 2}px`, top: `${y - jugnuSize * 0.75}px`, width: `${jugnuSize}px` });
    await tween(DEMO_MS, (f) => {
      const e = f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2;
      const p = [from.anchor[0] + (to.anchor[0] - from.anchor[0]) * e, from.anchor[1] + (to.anchor[1] - from.anchor[1]) * e];
      place(p);
      drag = { card: from, end: p };
      drawLive();
    });
    if (!alive) return null;
    from.el.classList.remove('gm-lift');
    j.classList.add('gm-fading');
    later(() => { j.remove(); buddy.classList.remove('away'); }, FADE_MS);
    return { from, to };
  }

  // Show me (Slice 5J part 2): Jugnu draws the line for the first pair she has
  // not matched, then it fades. Nothing is matched; state is untouched. On levels 2
  // and 3 it is a pair she has already joined, once there is one (examplePair).
  async function showMe() {
    if (busy || paused || drag) return false;
    const pair = level > 1 ? examplePair(set, state) : showMeMatch(set, state);
    if (pair === null) return false;
    slips += 1;
    logAttempt(showMeLogEntry({ game, set: setNo, ms: performance.now() - opened }));
    return drawExample(pair);
  }

  async function drawExample(pair) {
    busy = true;
    const demo = await drawDemo(pair);
    if (!demo) return false;
    fadeLine();
    later(() => { busy = false; }, FADE_MS);
    return true;
  }

  const label = (c) => (c ? set.pairs[c.pair][c.side].label : null);

  function drawLive() {
    framePending = false;
    live.setAttribute('d', drag ? `M${drag.card.anchor[0]} ${drag.card.anchor[1]} L${drag.end[0]} ${drag.end[1]}` : '');
  }
  const requestDraw = () => {
    if (!framePending) {
      framePending = true;
      requestAnimationFrame(drawLive);
    }
  };

  // A wrong line: a copy fades away while the live line clears at once.
  function fadeLine() {
    const ghost = live.cloneNode();
    ghost.setAttribute('class', 'gm-live gm-fading');
    board.svg.appendChild(ghost);
    later(() => ghost.remove(), FADE_MS);
    drag = null;
    drawLive();
  }

  function sparkle(c) {
    const el = document.createElement('div');
    el.className = 'gm-sparkle';
    el.innerHTML = REWARD_STAR;
    Object.assign(el.style, { left: `${(c.x0 + c.x1) / 2 - 45}px`, top: `${(c.y0 + c.y1) / 2 - 45}px` });
    layer.appendChild(el);
    later(() => el.remove(), SPARKLE_MS);
  }

  function release() {
    const d = drag;
    if (!d?.mine) return; // Jugnu's line is his own
    if (isPlainTap(d.moved, board.s)) {
      // A tap, not a drag: the card wiggles. Not a try, not logged.
      d.card.el.classList.remove('gm-lift');
      drag = null;
      drawLive();
      replay(d.card.el, 'wig');
      return;
    }
    const to = hitCard(d.end, cards, marginUnits(board.s));
    const r = dropCard(state, d.card, to, pairs);
    state = r.state;
    if (!r.ok && to && to !== d.card) slips += 1;
    log({ from: label(d.card), to: label(to), ok: r.ok });
    d.card.el.classList.remove('gm-lift');
    if (!r.ok) {
      fadeLine();
      replay(d.card.el, 'wig');
      if (r.hint !== null && level > 1) {
        const pair = examplePair(set, state, r.hint);
        busy = true;
        later(() => drawExample(pair), HINT_DELAY_MS);
      } else if (r.hint !== null) {
        const partner = partnerCard(cards, d.card);
        later(() => replay(partner.el, 'wig'), HINT_DELAY_MS);
      }
      return;
    }
    matched(d.card, r);
  }

  // A right line: it stays, glowing, and both cards light up.
  function matched(card, r) {
    drag = null;
    drawLive();
    const partner = partnerCard(cards, card);
    const [a, b] = card.side === 'left' ? [card.anchor, partner.anchor] : [partner.anchor, card.anchor];
    svgEl('path', { class: 'gm-halo', d: curve(a, b, bow) }, lines);
    svgEl('path', { class: 'gm-core', d: curve(a, b, bow) }, lines);
    card.el.classList.add('gm-matched');
    partner.el.classList.add('gm-matched');
    sparkle(partner);
    chime();
    if (r.done) {
      busy = true;
      later(() => { board.el.classList.add('gm-glow'); letterChime(); }, 300);
      if (setNo >= SETS_PER_PLAY) saveMatchLevel(game, nextMatchLevel(level, slips));
      later(() => (setNo >= SETS_PER_PLAY ? onDone() : newSet()), SET_GLOW_MS);
    }
  }

  const stopTracking = trackSinglePointer(board.el, {
    onStart: (p) => {
      if (paused || busy || drag) return;
      const u = board.toUnits(p);
      const card = hitCard(u, cards, marginUnits(board.s));
      if (!card || state.matched.includes(card.pair)) return;
      drag = { card, end: u, mine: true, down: u, moved: 0 };
      card.el.classList.add('gm-lift');
      requestDraw();
    },
    onMove: (points) => {
      if (!drag?.mine) return;
      for (const p of points) {
        const u = board.toUnits(p);
        drag.moved = Math.max(drag.moved, Math.hypot(u[0] - drag.down[0], u[1] - drag.down[1]));
      }
      drag.end = board.toUnits(points[points.length - 1]);
      requestDraw();
    },
    onEnd: () => release(),
  });

  // A line she was drawing is dropped, not scored (the tablet turned upright).
  function dropDrag() {
    if (!drag?.mine) return;
    drag.card.el.classList.remove('gm-lift');
    drag = null;
    drawLive();
  }
  board.onResize = dropDrag;

  if (game === 'letters') {
    loadLetters(lettersIn(plan)).then((chars) => { if (!alive) return; letters = chars; newSet(); });
  } else {
    newSet();
  }

  return {
    showMe,
    pause() { paused = true; dropDrag(); },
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

