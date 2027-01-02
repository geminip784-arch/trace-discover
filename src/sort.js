// sort.js — Sort it, on screen. sort-rules.js makes the boards and decides whether a
// drop is right; this file draws them and plays them.
// Six things wait in a row along the top; two or three baskets below, each
// showing on its front what it takes. She drags a thing into a basket: the right
// one takes it with a chime; a wrong one sends it bouncing gently back to its
// place, with no sound. Letting go away from them, it floats back. Everything
// is in board units (1280 x 640). Every release goes into the attempt log as a
// "game" entry. Slice 5M: Jugnu never sorts a thing for her.
// Sort it again: when the six are sorted they come back out, to be sorted another way.
// A hint shows the idea, never the answer (Usman, Dec 28): after two wrong
// baskets in a row, each basket in turn lights up and what belongs in it hops.
// Slice 5H: no board repeats a board of her last play; a plain tap on a
// thing makes it wiggle (not a try, not logged).
// Child-screen rules: no text, no failure sound, nothing red as feedback,
// every thing at least 88 px (64 on a short screen), Jugnu the only character.
// showMe() (the "?" button): Jugnu goes along the baskets as each shows what it
// takes, then lifts a thing in front of them all, and all the baskets hop. Which
// one is right stays hers to find; the log gets a help entry, never one of her moves.

import { isPlainTap, marginUnits, gameLogEntry, showMeLogEntry } from './games.js';
import {
  SORT, sortKey, sortTable, thingHome, hitBasket, hitThing, basketSlot, startSort, dropThing, showMeSort,
} from './sort-rules.js';
import { sortLevelPlay } from './sort-levels.js';
import { nextGameLevel } from './game-levels.js';
import { sortArt, sortBasketArt } from './sort-art.js';
import { mountBoard, replay, JUGNU_IMG } from './match.js';
import { sortLayout, sortRowLayout } from './phone-layout.js';
import { trackSinglePointer } from './input.js';
import { labelItem } from './howto-view.js';
import { sortNote } from './notes.js';
import { logAttempt, readLastPlay, saveLastPlay, readGameLevel, saveGameLevel } from './storage.js';
import { chime, letterChime, countTone } from './audio.js';

const DROP_MS = 320;      // a thing settles into its basket
const BOUNCE_MS = 650;    // a wrong basket: the thing bounces back to its place
const FLOAT_MS = 380;     // let go away from both baskets: it floats back
const HINT_DELAY_MS = 500; // the hint waits until the thing is nearly back
const SHOW_MS = 800;      // a basket shows what it takes
const FLY_MS = 420;       // show me: Jugnu flies from basket to basket
const LIFT_MS = 900;      // then lifts a thing in front of them all
const CHOOSE_MS = 1100;   // and all the baskets hop
const OUT_MS = 800;       // Sort it again: the things come back out
const SLIDE_BACK_MS = 700; // show me: the thing slides back to its place
const BOARD_GLOW_MS = 1600; // all 6 sorted: everything glows, then the next board
const JUGNU_SIZE = 110;

const easeInOut = (f) => (f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2);
const easeOutBack = (f) => 1 + 2.2 * (f - 1) ** 3 + 1.2 * (f - 1) ** 2;

// game: one of the 'sort-' sets. onDone(): its boards are all sorted.
// onNote(text): the board's instruction line, for the top of the screen.
// Returns { stop, pause, resume }.
export function playSort(view, { game, onDone = () => {}, onNote = () => {}, rand = Math.random }) {
  view.innerHTML = JUGNU_IMG;
  const buddy = view.querySelector('.buddy');
  const board = mountBoard(view, { phone: true });
  // Slice 5S: on a phone, sized for its screen (src/phone-layout.js): the things in one row, or on the narrowest in 2.
  const rowOf = (b) => (board.phone ? sortRowLayout(board.phone, b.baskets.length, !(b.seeded || b.mixed || b.free)) : null);
  const placesOf = (b) => (board.phone ? rowOf(b) ?? sortLayout(board.phone, b.baskets.length) : sortTable(b));
  let G = null;           // where this board's things and baskets are
  const jugnuSize = () => (board.phone ? G.jugnu : JUGNU_SIZE);
  board.el.classList.add('st-board');

  // Every board, made now so they can be saved: the next play avoids them.
  const level = readGameLevel(game); // her own in this set (src/game-levels.js)
  const plan = sortLevelPlay(game, level, readLastPlay(game), rand);
  saveLastPlay(game, plan.map(sortKey));

  const opened = performance.now();
  let alive = true;
  let paused = false;
  let boardNo = 0;
  let slips = 0;          // wrong baskets, and taps on the "?"
  let sb = null;          // this board: { baskets, things, by, again }
  let state = null;
  let basketEls = [];
  let inBasket = [];      // how many things each basket holds
  let drag = null;        // { t, offset: [dx, dy] }
  let busy = true;        // a board is glowing, or the baskets show what they take: no new drags
  const moving = new Set(); // spots of things gliding somewhere: not draggable
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms);
    timers.add(t);
  };
  const log = (t, to, ok) => logAttempt(gameLogEntry({
    game, set: boardNo, from: t.id, to: to === null ? null : sb.baskets[to].id, ok, ms: performance.now() - opened,
  }));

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

  // A thing's element is centred on [x, y] at the given size, in units.
  const place = (el, [x, y], size = G.size, tall = size) => Object.assign(el.style, {
    left: `${x - size / 2}px`, top: `${y - tall / 2}px`, width: `${size}px`, height: `${tall}px`,
  });

  function newBoard() {
    boardNo += 1;
    for (const el of board.el.querySelectorAll('.st-thing, .st-basket')) el.remove();
    board.el.classList.remove('gm-glow');
    sb = plan[boardNo - 1];
    G = placesOf(sb);
    board.el.classList.toggle('st-row', Boolean(rowOf(sb)));
    state = startSort();
    inBasket = sb.baskets.map(() => 0);
    moving.clear();
    basketEls = sb.baskets.map((b, i) => {
      const el = document.createElement('div');
      el.className = 'st-basket';
      el.innerHTML = sortBasketArt(b);
      if (!sb.free && !sb.mixed && !b.seeds) labelItem(el, b.id); // PR F (F2): what it takes: red, blue, fruit, toys
      const bs = typeof G.basket === 'number' ? { w: G.basket, h: G.basket } : G.basket;
      place(el, [G.baskets[i].x, G.baskets[i].y], bs.w, bs.h);
      board.el.appendChild(el);
      return el;
    });
    for (const t of sb.things) {
      const el = document.createElement('div');
      el.className = 'st-thing';
      el.setAttribute('role', 'button');
      el.dataset.to = t.basket; // for tools/sort-odd-shots.cjs
      el.innerHTML = sortArt(t);
      labelItem(el, t.thing ?? t.id); // PR F (F2); a painted thing by its short name: 'car'
      place(el, thingHome(t, G));
      board.el.appendChild(el);
      t.el = el;
    }
    onNote(sortNote(game, sb));
    busy = false;
  }

  // Glide a thing from where it is to `to` (and to `size`) with an easing.
  async function glide(t, to, ms, ease, size = G.size) {
    const from = [parseFloat(t.el.style.left) + parseFloat(t.el.style.width) / 2, parseFloat(t.el.style.top) + parseFloat(t.el.style.height) / 2];
    const fromSize = parseFloat(t.el.style.width);
    moving.add(t.spot);
    const ok = await tween(ms, (f) => {
      const e = ease(f);
      place(t.el, [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e], fromSize + (size - fromSize) * Math.min(1, e));
    });
    moving.delete(t.spot);
    return ok;
  }

  // The right basket: the thing settles on its rim, with a chime.
  async function intoBasket(t, r) {
    const slot = basketSlot(t.basket, inBasket[t.basket], G, sb.things.filter((o) => o.basket === t.basket).length);
    inBasket[t.basket] += 1;
    t.el.classList.remove('st-lift');
    t.el.classList.add('st-in');
    chime();
    replay(basketEls[t.basket], 'st-take');
    await glide(t, slot, DROP_MS, easeInOut, G.inSize);
    if (!alive || !r.done) return;
    busy = true;
    later(() => { board.el.classList.add('gm-glow'); letterChime(); }, 250);
    later(() => {
      if (boardNo >= plan.length) {
        saveGameLevel(game, nextGameLevel(game, level, slips, plan.length * SORT.things));
        return onDone();
      }
      return plan[boardNo].again ? comeBackOut() : newBoard();
    }, BOARD_GLOW_MS);
  }

  // Sort it again: the same six come back to their places, and the baskets change.
  async function comeBackOut() {
    board.el.classList.remove('gm-glow');
    for (const el of basketEls) el.classList.add('st-gone');
    const back = await Promise.all(sb.things.map((t) => {
      t.el.classList.remove('st-in');
      return glide(t, thingHome(t, G), OUT_MS, easeInOut);
    }));
    if (back.every(Boolean)) newBoard();
  }

  // The baskets show what they take, one after the other: the basket lights up,
  // and what it shows and what is already in it hops, all with one note. Every
  // basket gets the same, so none is marked. visit(i): Jugnu goes along (show me).
  async function showBaskets(visit = async () => true) {
    for (let i = 0; i < basketEls.length; i++) {
      if (!(await visit(i))) return false;
      replay(basketEls[i], 'st-show');
      for (const t of sb.things) if (t.basket === i && state.placed.includes(t.spot)) replay(t.el, 'pt-hop');
      countTone(i * 3);
      if (!(await tween(SHOW_MS))) return false;
    }
    return true;
  }
  async function hint() {
    busy = true;
    if ((await tween(HINT_DELAY_MS)) && (await showBaskets())) busy = false;
  }

  // Show me: Jugnu flies along the baskets as each shows what it takes, then
  // lifts the leftmost waiting thing in front of them all while they all hop, and
  // it slides back. Nothing is sorted; the state is untouched.
  async function demo(t) {
    const j = document.createElement('img');
    j.className = 'gm-jugnu';
    j.src = 'assets/jugnu.svg';
    j.alt = '';
    board.el.appendChild(j);
    buddy.classList.add('away');
    const size = jugnuSize();
    const put = ([x, y]) => Object.assign(j.style, { left: `${x - size / 2}px`, top: `${y - size / 2}px`, width: `${size}px` });
    const tall = typeof G.basket === 'number' ? G.basket : G.basket.h;
    const home = thingHome(t, G);
    const above = [home[0], home[1] - 0.45 * G.size];
    let here = above;
    put(here);
    const fly = async (to, ms, onMove = () => {}) => {
      const from = here;
      here = to;
      return tween(ms, (f) => {
        const e = easeInOut(f);
        const p = [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e];
        put(p);
        onMove(p);
      });
    };
    if (!(await showBaskets((i) => fly([G.baskets[i].x, G.baskets[i].y - 0.42 * tall], FLY_MS)))) return false;
    if (!(await fly(above, FLY_MS))) return false;
    t.el.classList.add('st-lift');
    const xs = G.baskets.map((b) => b.x);
    const middle = [(xs[0] + xs[xs.length - 1]) / 2, G.baskets[0].y - 0.62 * tall];
    if (!(await fly(middle, LIFT_MS, ([x, y]) => place(t.el, [x, y + 0.45 * G.size])))) return false;
    for (const el of basketEls) replay(el, 'st-show');
    if (!(await tween(CHOOSE_MS))) return false;
    t.el.classList.remove('st-lift');
    j.classList.add('gm-fading');
    later(() => { j.remove(); buddy.classList.remove('away'); }, 450);
    return glide(t, home, SLIDE_BACK_MS, easeInOut);
  }

  async function showMe() {
    if (busy || paused || drag || moving.size) return false;
    const t = showMeSort(sb, state);
    if (!t) return false;
    busy = true;
    slips += 1;
    logAttempt(showMeLogEntry({ game, set: boardNo, ms: performance.now() - opened }));
    const ok = await demo(t);
    if (ok) busy = false;
    return ok;
  }

  function release() {
    const d = drag;
    if (!d) return;
    drag = null;
    const { t } = d;
    if (isPlainTap(d.moved, board.s)) {
      // A tap, not a drag: the thing wiggles in its place. Not a try, not logged.
      t.el.classList.remove('st-lift');
      place(t.el, thingHome(t, G));
      replay(t.el, 'wig');
      return;
    }
    const center = [parseFloat(t.el.style.left) + G.size / 2, parseFloat(t.el.style.top) + G.size / 2];
    const to = hitBasket(center, marginUnits(board.s), G);
    const r = dropThing(state, t, to);
    state = r.state;
    log(t, to, r.ok);
    if (r.ok) return intoBasket(t, r);
    t.el.classList.remove('st-lift');
    if (!r.counted) return glide(t, thingHome(t, G), FLOAT_MS, easeInOut);
    slips += 1;
    // A wrong basket: bounce gently back to its place, no sound.
    glide(t, thingHome(t, G), BOUNCE_MS, easeOutBack);
    if (r.hint) hint();
  }

  const stopTracking = trackSinglePointer(board.el, {
    onStart: (p) => {
      if (paused || busy || drag) return;
      const u = board.toUnits(p);
      const t = hitThing(u, sb.things, [...state.placed, ...moving], marginUnits(board.s), G);
      if (!t) return;
      const [x, y] = thingHome(t, G);
      drag = { t, offset: [x - u[0], y - u[1]], down: u, moved: 0 };
      t.el.classList.add('st-lift');
    },
    onMove: (points) => {
      if (!drag) return;
      for (const p of points) {
        const q = board.toUnits(p);
        drag.moved = Math.max(drag.moved, Math.hypot(q[0] - drag.down[0], q[1] - drag.down[1]));
      }
      const u = board.toUnits(points[points.length - 1]);
      place(drag.t.el, [u[0] + drag.offset[0], u[1] + drag.offset[1]]);
    },
    onEnd: () => release(),
  });

  // A thing she was dragging goes straight back, not logged (a resize, or the tablet upright).
  function dropDrag() {
    if (!drag) return;
    const { t } = drag;
    drag = null;
    t.el.classList.remove('st-lift');
    place(t.el, thingHome(t, G));
  }
  board.onResize = dropDrag;

  newBoard();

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
