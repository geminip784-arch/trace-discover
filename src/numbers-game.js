// numbers-game.js — the school's six number activities on screen, opened from the
// 123 board's Numbers page. src/numbers.js makes the rounds and says what is right;
// src/numbers-layout.js says where things stand; this file draws a round and plays it.
// Right: the scene answers (the animal eats, the duck joins, the box fills), one more
// star dot fills, and the next round comes. Wrong: a wiggle and no sound; she tries again.
// After two wrong tries in a row, and when she taps the "?", a hint: the train's
// numbers hop in order, the ducks hop one by one, the fireflies come back. The hint never
// shows which answer is right.
// Child-screen rules: numbers are the only text for her, no failure sound, nothing red
// as feedback, every target at least 88 px (64 on a short screen).

import { NUMBERS, numberPlay, nextLevel, numberKey, lookSpots, numberNote } from './numbers.js';
import { feedLayout, trainLayout, moreLayout, pondLayout, lookLayout, tenLayout } from './numbers-layout.js';
import { gameLogEntry, showMeLogEntry } from './games.js';
import { storyArt } from './quest-art.js';
import { objectPicture } from './finds.js';
import { tileColorOf } from './session.js';
import { JUGNU_IMG, replay } from './match.js';
import { logAttempt, readNumberLevels, saveNumberLevel } from './storage.js';
import { chime, letterChime, countTone, popSound } from './audio.js';

const NEXT_MS = 1300;  // the scene has answered: then the next round
const DONE_MS = 1700;  // the last round, then back to the page
const COUNT_MS = 330;  // one thing counted
const MOVE_MS = 520;   // a thing on its way (index.html .np-thing)
const LOOK_ART = 'assets/art/jugnu/jugnu-front.webp';
const ANIMALS = ['avatar-bear', 'avatar-cat'].map((a) => `assets/art/avatars/${a}.webp`);
const PAINTING = {
  'num-feed': 'scene-farm-gate', 'num-train': 'week-train', 'num-more': 'number-path',
  'num-ducks': 'scene-river', 'num-look': 'scene-snow-evening', 'num-ten': 'scene-farm-gate',
};

const img = (src) => `<img src="${src}" alt="" draggable="false">`;
const digit = (n) => `<span class="np-num" style="color:${tileColorOf(String(n)) ?? '#1D2B8F'}">${n}</span>`;

// game: one of NUMBER_GAMES. onDone(): five rounds are done. onNote(text): the round's line for a grown-up.
// Returns { showMe, stop, pause, resume }.
export function playNumbers(view, { game, onDone = () => {}, onNote = () => {}, rand = Math.random }) {
  view.classList.add('np', `np-${game.slice(4)}`);
  view.innerHTML = `${img(`assets/art/backdrops/${PAINTING[game]}.webp`)}${JUGNU_IMG}`;
  const painting = view.firstElementChild;
  painting.className = 'np-painting';
  const level = readNumberLevels()[game] ?? 1;
  const rounds = numberPlay(game, level, rand);

  const opened = performance.now();
  const listening = new AbortController();
  let alive = true;
  let paused = false;
  let no = 0;
  let round = null;
  let wrong = 0;    // wrong tries in this play
  let inRow = 0;    // and in a row, in this round
  let busy = true;  // the scene is moving: taps wait
  let place = () => {};   // puts this round's things where they stand (again after a resize)
  let hint = async () => true;
  let parts = [];
  const ms = () => performance.now() - opened;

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

  function add(cls, html = '', onTap = null) {
    const el = document.createElement('div');
    el.className = cls;
    el.innerHTML = html;
    if (onTap) {
      el.setAttribute('role', 'button');
      el.addEventListener('click', (e) => { e.stopPropagation(); if (alive && !paused && !busy) onTap(el); }, { signal: listening.signal });
    }
    view.appendChild(el);
    parts.push(el);
    return el;
  }
  const put = (el, b) => Object.assign(el.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px`, fontSize: `${b.h * 0.6}px` });
  const size = () => [view.clientWidth || innerWidth, view.clientHeight || innerHeight];
  const thing = (id, cls = '') => add(`np-thing ${cls}`, img(objectPicture(id)));

  const dots = Array.from({ length: NUMBERS.rounds }, () => {
    const el = document.createElement('i');
    el.className = 'np-dot';
    view.appendChild(el);
    return el;
  });
  const putDots = (L) => dots.forEach((el, i) => put(el, { x: L.dots[i].x - L.dots[i].r, y: L.dots[i].y - L.dots[i].r, w: 2 * L.dots[i].r, h: 2 * L.dots[i].r }));

  // One by one, each with the next counting note; show(i): what each does.
  async function countUp(els, show = (el) => replay(el, 'np-hop'), first = 1) {
    for (let i = 0; i < els.length; i++) {
      show(els[i], first + i);
      countTone((first + i) / 2 + 1);
      if (!(await wait(COUNT_MS))) return false;
    }
    return true;
  }

  const log = (from, to, ok) => logAttempt(gameLogEntry({ game, set: no, from: String(from), to: String(to), ok, ms: ms() }));

  // A try was wrong: no sound; the second in a row brings the hint.
  async function missed() {
    wrong += 1;
    inRow += 1;
    busy = true;
    if (!(await wait(650))) return;
    if (inRow >= NUMBERS.hintAfter && !(await hint())) return;
    busy = false;
  }

  // The round is right: its dot fills, then the next round, or the end of the play.
  async function solved() {
    dots[no - 1].classList.add('on');
    chime();
    if (no < NUMBERS.rounds) {
      if (await wait(NEXT_MS)) nextRound();
      return;
    }
    saveNumberLevel(game, nextLevel(level, wrong));
    if (!(await wait(450))) return;
    view.classList.add('np-done');
    letterChime();
    if (await wait(DONE_MS)) onDone();
  }

  // The three number cards. answer(index, card): the scene's answer to a right card, before the round is solved;
  // no(index, card): what a wrong one does besides its wiggle.
  function numberCards({ answer = async () => true, tried = async () => true } = {}) {
    const cards = round.choices.map((n, i) => add('od-card np-card', digit(n), async (el) => {
      const ok = i === round.right;
      log(n, round.answer, ok);
      popSound();
      busy = true;
      if (!ok) {
        replay(el, 'wig');
        if (await tried(n)) missed();
        return;
      }
      el.classList.add('od-right');
      if (await answer(n)) solved();
    }));
    return cards;
  }

  const SCENES = {
    // She taps the food one by one onto the plate (or back), then the tick.
    'num-feed': () => {
      const { ask, pile, who, food } = round;
      const card = add('od-card np-ask', digit(ask));
      const animal = add('np-who', img(storyArt(who, 1)));
      const plate = add('np-plate np-tap', '', () => { if (on.pop()) move(); });
      plate.setAttribute('aria-label', 'plate');
      const heap = add('np-heap', '', () => { const el = things.findLast((t) => !on.includes(t)); if (el) { on.push(el); move(); } });
      heap.setAttribute('aria-label', food);
      const things = Array.from({ length: pile }, () => thing(food));
      const on = []; // those on the plate, in the order she gave them
      const tick = add('np-tick', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19.5 7" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>', give);
      tick.setAttribute('aria-label', 'done');
      let L = null;
      function settle() {
        on.forEach((el, i) => put(el, L.on[i]));
        things.forEach((el, i) => { if (!on.includes(el)) put(el, L.pile[i]); });
        tick.classList.toggle('faint', !on.length);
      }
      function move() { popSound(); settle(); }
      // What is on the plate is counted aloud and with its numbers, right or wrong: she sees how many she gave.
      const count = () => countUp(on, (el, n) => { el.querySelector('b')?.remove(); el.insertAdjacentHTML('beforeend', `<b>${n}</b>`); replay(el, 'np-hop'); });
      const clear = () => { for (const el of on) el.querySelector('b')?.remove(); };
      async function give() {
        if (!on.length) return;
        busy = true;
        const ok = on.length === ask;
        log(on.length, ask, ok);
        clear();
        if (!(await count())) return;
        if (!ok) {
          replay(plate, 'wig');
          replay(card, 'np-pulse');
          wrong += 1;
          if (!(await wait(1100))) return;
          clear();
          busy = false;
          return;
        }
        card.classList.add('od-right');
        animal.innerHTML = img(storyArt(who, 5));
        replay(animal, 'np-hop');
        solved();
      }
      hint = async () => {
        replay(card, 'np-pulse');
        if (!(await wait(700))) return false;
        const one = things.findLast((t) => !on.includes(t));
        on.push(one);
        move();
        if (!(await wait(1100))) return false;
        on.splice(on.indexOf(one), 1);
        move();
        if (!(await wait(700))) return false;
        replay(tick, 'np-pulse');
        return wait(700);
      };
      place = () => {
        L = feedLayout(...size(), pile);
        putDots(L);
        put(card, L.card); put(animal, L.who); put(plate, L.plate); put(heap, L.pileRoom); put(tick, L.tick);
        settle();
      };
      busy = false;
    },

    'num-train': () => {
      const tags = round.values.map((n, i) => add(`np-tag${i === round.gap ? ' np-gap' : ''}`, i === round.gap ? '<b>?</b>' : `<b>${n}</b>`));
      const cards = numberCards({
        answer: async () => {
          tags[round.gap].innerHTML = `<b>${round.answer}</b>`;
          tags[round.gap].classList.remove('np-gap');
          return countUp(tags, (el) => replay(el, 'np-hop'));
        },
      });
      // The numbers hop in order, up to the gap and past it: she hears where it belongs.
      hint = () => countUp(tags);
      place = () => {
        const L = trainLayout(...size());
        put(painting, L.picture);
        putDots(L);
        tags.forEach((el, i) => { put(el, L.tags[i]); el.style.fontSize = `${L.tags[i].h * 0.72}px`; });
        cards.forEach((el, i) => put(el, L.cards[i]));
      };
      busy = false;
    },

    'num-more': () => {
      const { counts, things: kinds, digits, right } = round;
      const heads = ANIMALS.map((a) => add('np-who', img(a)));
      const plates = counts.map((n, i) => add('np-plate np-tap', digits ? digit(n) : '', async (el) => {
        const ok = i === right;
        log(n, counts[right], ok);
        popSound();
        if (!ok) { replay(el, 'wig'); return missed(); }
        busy = true;
        el.classList.add('od-right');
        replay(heads[i], 'np-hop');
        if (await matchUp(true)) solved();
      }));
      const groups = counts.map((n, i) => (digits ? [] : Array.from({ length: n }, () => thing(kinds[i]))));
      // One from each plate, together, until one plate has no more; what is left over glows (only once she has answered).
      async function matchUp(leftOver) {
        if (digits) return wait(400);
        const pairs = Math.min(...counts);
        for (let i = 0; i < pairs; i++) {
          replay(groups[0][i], 'np-hop');
          replay(groups[1][i], 'np-hop');
          countTone(i / 2 + 1);
          if (!(await wait(COUNT_MS))) return false;
        }
        if (leftOver) for (const el of groups[right].slice(pairs)) el.classList.add('np-extra');
        return wait(500);
      }
      hint = async () => {
        if (!digits) return matchUp(false);
        for (const el of plates) { replay(el, 'np-pulse'); if (!(await wait(600))) return false; }
        return true;
      };
      place = () => {
        const L = moreLayout(...size(), digits ? [1, 1] : counts, round.big);
        putDots(L);
        heads.forEach((el, i) => put(el, L.heads[i]));
        plates.forEach((el, i) => { put(el, L.plates[i]); el.style.fontSize = `${Math.min(L.plates[i].h * 0.7, L.plates[i].w * 0.5)}px`; });
        groups.forEach((g, i) => g.forEach((el, k) => put(el, L.things[i][k])));
      };
      busy = false;
    },

    'num-ducks': () => {
      const { before, change } = round;
      const ducks = Array.from({ length: Math.max(before, round.answer) }, () => thing('duck', 'np-duck'));
      const cards = numberCards({ answer: () => countUp(ducks.slice(0, round.answer)) });
      let moved = false;
      const onBank = (i) => (change > 0 ? i >= before && !moved : i >= round.answer && moved);
      place = () => {
        const L = pondLayout(...size());
        putDots(L);
        ducks.forEach((el, i) => { put(el, onBank(i) ? L.bank[i - Math.min(before, round.answer)] : L.spots[i]); el.classList.toggle('np-left', change > 0 && i >= before); });
        cards.forEach((el, i) => put(el, L.cards[i]));
      };
      hint = () => countUp(ducks.slice(0, round.answer));
      for (const el of cards) el.classList.add('np-wait');
      (async () => {
        if (!(await wait(1300))) return;
        moved = true;
        popSound();
        place();
        if (!(await wait(MOVE_MS + 300))) return;
        if (change < 0) for (const el of ducks.slice(round.answer)) el.classList.add('np-gone');
        for (const el of cards) el.classList.remove('np-wait');
        busy = false;
      })();
    },

    'num-look': () => {
      const spots = lookSpots(round.n);
      const flies = spots.map(() => add('np-thing np-fly', img(LOOK_ART)));
      const again = add('np-again', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" fill="none" stroke="#9A5B1E" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.2" fill="#9A5B1E"/></svg>', async () => { if (await look()) busy = false; });
      again.setAttribute('aria-label', 'look again');
      const cards = numberCards({ answer: async () => { again.classList.add('np-wait'); view.classList.add('np-lit'); return countUp(flies); } });
      // They light up for a moment, then hide; the cards wait until then.
      async function look() {
        busy = true;
        for (const el of cards) el.classList.add('np-wait');
        again.classList.add('np-wait');
        view.classList.add('np-lit');
        if (!(await wait(NUMBERS.lookMs[level]))) return false;
        view.classList.remove('np-lit');
        if (!(await wait(350))) return false;
        for (const el of [...cards, again]) el.classList.remove('np-wait');
        return true;
      }
      hint = look;
      place = () => {
        const L = lookLayout(...size(), spots);
        putDots(L);
        flies.forEach((el, i) => put(el, L.flies[i]));
        cards.forEach((el, i) => put(el, L.cards[i]));
        put(again, L.again);
      };
      view.classList.remove('np-lit');
      for (const el of [...cards, again]) el.classList.add('np-wait');
      wait(700).then(async (ok) => { if (ok && (await look())) busy = false; });
    },

    'num-ten': () => {
      const { size: places, have, thing: kind, answer } = round;
      const tray = add('np-plate');
      const slots = Array.from({ length: places }, () => add('np-slot'));
      const there = Array.from({ length: have }, () => thing(kind));
      const cards = numberCards({ answer: () => fill(answer), tried: (n) => fill(n) });
      let L = null;
      // As many as she said fly in, counted: too few leave a place empty, too many have nowhere to go. A wrong number flies out again.
      async function fill(n) {
        const from = L.cards[round.choices.indexOf(n)];
        const extra = Array.from({ length: Math.min(n, answer + 1) }, () => thing(kind));
        extra.forEach((el) => put(el, { ...from, w: L.slots[0].w, h: L.slots[0].h }));
        void view.offsetWidth;
        for (const [i, el] of extra.entries()) {
          const slot = L.slots[have + i];
          put(el, slot ?? { ...L.slots[places - 1], y: L.tray.y - L.slots[0].h * 0.45 });
          countTone((have + i + 1) / 2 + 1);
          if (!(await wait(COUNT_MS))) return false;
        }
        if (n === answer) { tray.classList.add('od-right'); return wait(500); }
        for (const el of slots.slice(have + n)) replay(el, 'np-pulse');
        if (n > answer) replay(extra.at(-1), 'wig');
        if (!(await wait(1000))) return false;
        for (const el of extra) el.remove();
        parts = parts.filter((el) => !extra.includes(el));
        return true;
      }
      hint = async () => countUp(slots.slice(have), (el) => replay(el, 'np-pulse'), have + 1);
      place = () => {
        L = tenLayout(...size(), places);
        putDots(L);
        put(tray, L.tray);
        slots.forEach((el, i) => put(el, L.slots[i]));
        there.forEach((el, i) => put(el, L.slots[i]));
        cards.forEach((el, i) => put(el, L.cards[i]));
      };
      busy = false;
    },
  };

  function nextRound() {
    no += 1;
    round = rounds[no - 1];
    inRow = 0;
    busy = true;
    for (const el of parts) el.remove();
    parts = [];
    view.classList.add('np-still'); // the new round's things stand at once; only later moves glide
    onNote(numberNote(game, round));
    SCENES[game]();
    place();
    void view.offsetWidth;
    requestAnimationFrame(() => view.classList.remove('np-still'));
    // For the checks (tools/number-shots.cjs): the round, and what is right in it.
    view.dataset.round = `${no}:${numberKey(game, round)}`;
    view.dataset.right = round.right ?? round.ask;
  }

  addEventListener('resize', () => { if (alive) place(); }, { signal: listening.signal });
  nextRound();

  return {
    // The "?": the same hint; false while the scene is moving.
    async showMe() {
      if (busy || paused || !alive) return false;
      busy = true;
      logAttempt(showMeLogEntry({ game, set: no, ms: ms() }));
      if (await hint()) busy = false;
      return true;
    },
    pause() { paused = true; },
    resume() { paused = false; place(); },
    stop() { alive = false; listening.abort(); },
  };
}
