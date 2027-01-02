// weather-game.js — the weather on screen, opened from the Explore room's everyday shelf.
// src/weather.js makes the questions, says what is right and where things stand; this file plays
// them, and makes the weather: a clay field where the sun shines, drops or flakes fall, or leaves fly.
// A wrong card wiggles with no sound, then the weather comes stronger (levels 1 and 2) or goes by
// again (levels 3 and 4). No card is ever pointed at. showMe() (the "?") does the same, with Jugnu.

import {
  WEATHERS, WEATHER_GAME, THING_NAMES, objectArt, weatherPlay, rowCards, nextWeatherLevel, weatherLayout, weatherNote, WEATHER_NOTE, WEATHER_DONE, WATCH_NOTE,
} from './weather.js';
import { gameLogEntry, showMeLogEntry } from './games.js';
import { JUGNU_IMG, replay } from './match.js';
import { logAttempt, readWeatherLevel, saveWeatherLevel } from './storage.js';
import { chime, letterChime, countTone, popSound } from './audio.js';

const WIGGLE_MS = 650;
const NAME_MS = 1150;  // one weather, as they all go by with their names
const PASS_MS = 1700;  // one weather of a row to remember
const CALM_MS = 450;   // the calm field between two of them
const STRONG_MS = 1500;
const FLY_MS = 520;    // a card on its way (index.html .wx-fly)
const NEXT_MS = 1300;
const DONE_MS = 2600;

const img = (name, cls = '') => `<img${cls && ` class="${cls}"`} src="${objectArt(name)}" alt="" draggable="false">`;
const DROP = '<svg viewBox="0 0 20 30" aria-hidden="true"><path d="M10 1C12 8 19 13 19 20a9 9 0 0 1-18 0C1 13 8 8 10 1Z" fill="#5DB4E0"/><path d="M15.5 21a6 6 0 0 1-6 5.4" fill="none" stroke="#3B8FC0" stroke-width="2.4" stroke-linecap="round"/><path d="M6.6 14.5c-1.2 1.6-2 3.2-2 5" fill="none" stroke="#C4E8F8" stroke-width="2.6" stroke-linecap="round"/></svg>';
// What moves in each weather: [how many, what one is]. They are spread evenly, each a little different.
const BITS = { rainy: [30, DROP], snowy: [24, img('weather-snow')], windy: [14, img('autumn-leaf')], cloudy: [5, img('weather-cloud')] };
const bits = (id) => {
  const [n, one] = BITS[id] ?? [0, ''];
  return Array.from({ length: n }, (_, i) => `<i style="--x:${((i * 61.8) % 100).toFixed(1)}%;--d:${((i * 0.7549) % 1).toFixed(3)};--s:${(0.75 + ((i * 7) % 5) * 0.12).toFixed(2)}">${one}</i>`).join('');
};
const SCENES = WEATHERS.map(({ id }) => `<div class="wx-air wx-${id}">${id === 'sunny' ? img('sun') : ''}${bits(id)}</div>`).join('');

// onDone(): the play is over. onNote(text): the line for a grown-up.
// Returns { showMe, stop, pause, resume }.
export function playWeather(view, { onDone = () => {}, onNote = () => {}, rand = Math.random }) {
  view.classList.add('np', 'wx');
  view.innerHTML = `<div class="wx-field"><i class="wx-tint"></i></div><div class="wx-sky">${SCENES}</div>${JUGNU_IMG}`;
  const buddy = view.querySelector('.buddy');
  const airs = [...view.querySelectorAll('.wx-air')];
  const level = readWeatherLevel();
  const rounds = weatherPlay(level, rand);
  const inRows = Boolean(rounds[0].row);

  const opened = performance.now();
  const ms = () => performance.now() - opened;
  const listening = new AbortController();
  let alive = true;
  let paused = false;
  let busy = true;      // something is moving: taps wait
  let opening = true;   // every weather goes by with its name
  let no = 0;
  let round = null;
  let spot = 0;         // levels 3 and 4: the place asked for
  let slips = 0;        // wrong cards and calls for help in this play
  let cards = [];       // [{ el, id }]
  let gift = null;      // level 2: what Jugnu got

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
    return el;
  }
  const put = (el, b) => Object.assign(el.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
  const layout = () => weatherLayout(view.clientWidth || innerWidth, view.clientHeight || innerHeight, { rounds: rounds.length, places: inRows ? rounds[0].row.length : 0 });

  const plank = inRows ? add('sk-plank wx-plank') : null;
  const places = inRows ? rounds[0].row.map(() => add('wx-place', '<i class="wx-hole"></i>')) : [];
  const dots = rounds.map(() => {
    const el = document.createElement('i');
    el.className = 'np-dot';
    view.appendChild(el);
    return el;
  });
  const sign = add('wx-sign');
  const jugnu = add('wx-jugnu', '<img src="assets/jugnu.svg" alt="" draggable="false">');

  function place() {
    const L = layout();
    view.style.setProperty('--word', `${L.word.h}px`);
    view.style.setProperty('--word-size', `${L.word.size}px`);
    view.style.setProperty('--sign', `${L.word.size * 1.7}px`);
    if (plank) put(plank, L.plank);
    places.forEach((el, i) => put(el, L.places[i]));
    dots.forEach((el, i) => put(el, L.dots[i]));
    cards.forEach((c, i) => put(c.el, L.cards[i]));
    put(jugnu, L.jugnu);
    if (gift) put(gift, L.gift);
    // The name stands where the cards come later.
    put(sign, { x: L.stage.x, y: L.cards[0].y, w: L.stage.w, h: L.cards[0].h });
  }

  // The weather on the field: an index into WEATHERS, or null for a calm day.
  function weather(w) {
    view.dataset.weather = w === null ? '' : WEATHERS[w].id;
    airs.forEach((el, i) => el.classList.toggle('on', i === w));
  }
  async function strong() {
    view.classList.add('wx-strong');
    const ok = await wait(STRONG_MS);
    view.classList.remove('wx-strong');
    return ok;
  }
  function guide(on) {
    view.classList.toggle('wx-guide', on);
    buddy.classList.toggle('away', on || view.classList.contains('wx-with'));
  }
  // Every weather once, with its name.
  async function names() {
    for (const [i, w] of WEATHERS.entries()) {
      weather(i);
      sign.innerHTML = `<b>${w.name}</b>`;
      replay(sign, 'np-pulse');
      countTone(i + 1);
      if (!(await wait(NAME_MS))) return false;
    }
    sign.innerHTML = '';
    weather(null);
    return wait(CALM_MS);
  }
  // Levels 3 and 4: the row goes by. Its places hop, and stay empty.
  async function goBy() {
    onNote(WATCH_NOTE);
    places.forEach((el) => el.classList.remove('wx-ask'));
    weather(null);
    if (!(await wait(CALM_MS))) return false;
    for (const [i, w] of round.row.entries()) {
      weather(w);
      replay(places[i], 'np-hop');
      countTone(i + 1);
      if (!(await wait(PASS_MS))) return false;
      weather(null);
      if (!(await wait(CALM_MS))) return false;
    }
    onNote(weatherNote(round));
    return true;
  }

  const nameOf = (id) => (level === 2 ? THING_NAMES[id] : WEATHERS[id].name);
  const artOf = (id) => (level === 2 ? id : WEATHERS[id].art);
  const right = () => (round.row ? round.row[spot] : round.right);
  const clear = () => { for (const c of cards) c.el.remove(); cards = []; };
  function deal(ids) {
    clear();
    const L = layout();
    cards = ids.map((id, i) => {
      const el = add('wx-card np-wait', `${img(artOf(id))}<b>${nameOf(id)}</b>`);
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', nameOf(id));
      el.addEventListener('click', () => { if (alive && !paused && !busy) tap(id, el); }, { signal: listening.signal });
      put(el, L.cards[i]);
      void el.offsetWidth;
      el.classList.remove('np-wait');
      return { el, id };
    });
  }
  // Opens the question: the cards are there and the place asked for glows.
  function ask() {
    places.forEach((el, i) => el.classList.toggle('wx-ask', i === spot));
    // For the checks (tools/weather-shots.cjs): the right card's name and the question.
    view.dataset.right = nameOf(right());
    view.dataset.ask = `${no}:${spot}`;
    busy = false;
  }

  async function nextRound() {
    no += 1;
    round = rounds[no - 1];
    spot = 0;
    gift?.remove();
    gift = null;
    places.forEach((el) => { el.querySelector('.wx-in')?.remove(); });
    if (round.row) {
      if (!(await goBy())) return;
      deal(rowCards(round.row, 0, rand));
    } else {
      onNote(weatherNote(round));
      weather(round.weather);
      if (!(await wait(CALM_MS))) return;
      deal(round.cards);
    }
    if (!(await wait(350))) return;
    ask();
  }

  async function tap(id, el) {
    const ok = id === right();
    const key = (x) => (level === 2 ? x : WEATHERS[x].id);
    logAttempt(gameLogEntry({ game: WEATHER_GAME, set: no, from: key(id), to: key(right()), ok, ms: ms() }));
    popSound();
    busy = true;
    if (!ok) {
      slips += 1;
      replay(el, 'wig');
      if (!(await wait(WIGGLE_MS))) return;
      if (!(await (round.row ? goBy() : strong()))) return;
      ask();
      return;
    }
    const L = layout();
    el.classList.add('wx-fly');
    view.classList.add('wx-got');
    put(el, round.row ? L.places[spot] : level === 2 ? L.gift : L.jugnu);
    if (!(await wait(FLY_MS))) return;
    view.classList.remove('wx-got');
    cards = cards.filter((c) => c.el !== el);
    el.remove();
    if (round.row) {
      places[spot].insertAdjacentHTML('beforeend', img(WEATHERS[id].art, 'wx-in'));
      places[spot].classList.remove('wx-ask');
      replay(places[spot], 'np-hop');
      countTone(spot + 1);
      spot += 1;
      if (spot < round.row.length) {
        deal(rowCards(round.row, spot, rand));
        if (!(await wait(300))) return;
        ask();
        return;
      }
    } else if (level === 2) {
      gift = add('wx-gift', img(id));
      put(gift, L.gift);
      replay(jugnu, 'np-hop');
    }
    clear();
    dots[no - 1].classList.add('on');
    chime();
    if (!(await (round.row ? wait(NEXT_MS) : strong()))) return;
    if (no < rounds.length) nextRound();
    else finish();
  }

  async function finish() {
    saveWeatherLevel(nextWeatherLevel(level, slips));
    onNote(WEATHER_DONE);
    gift?.remove();
    gift = null;
    weather(0);
    view.classList.add('np-done');
    letterChime();
    if (await wait(DONE_MS)) onDone();
  }

  async function start() {
    onNote(WEATHER_NOTE);
    place();
    const ok = await names();
    opening = false;
    guide(false);
    if (!ok) return;
    if (level === 2) { view.classList.add('wx-with'); buddy.classList.add('away'); } // he stands on the field
    nextRound();
  }
  addEventListener('resize', () => { if (alive) place(); }, { signal: listening.signal });
  start();

  return {
    // The "?": the weather again, with Jugnu. It counts as a slip, so the level waits.
    // While the names go by at the start he joins in: that is the first-time demo, and no slip.
    async showMe() {
      if (opening && !paused && alive) { guide(true); return true; }
      if (busy || paused || !alive) return false;
      busy = true;
      slips += 1;
      logAttempt(showMeLogEntry({ game: WEATHER_GAME, set: no, ms: ms() }));
      guide(true);
      const ok = await (round.row ? goBy() : strong());
      guide(false);
      if (ok) ask();
      return true;
    },
    pause() { paused = true; view.classList.add('wx-still'); },
    resume() { paused = false; view.classList.remove('wx-still'); place(); },
    stop() { alive = false; listening.abort(); },
  };
}
