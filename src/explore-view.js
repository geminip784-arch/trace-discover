// explore-view.js — Explore by country on screen (PR K; rules: src/explore.js).
// Behind every screen, soft: the world map, close to her continent; for a surprise from
// the globe, the Explore room. The map itself: src/world-view.js.
//
// drawPicker(view, state, onPick): a continent's, a country's or a region's tiles, one
//   even set of clay cards; onPick(el, id) when she taps one. The small names are for the parent.
// drawLandmark(view, state, { tap, music, again }): the landmark big, with one clay "next"
//   button: each tap gives the next line, 1, 2, 3, then 1 again; the first plays on
//   arrival. A line with a voice file is played, its words small beside it; one
//   without shows its words in a calm panel for the parent to read aloud.
//   tap(): the button's sound; music(on): the tune rests while a voice speaks.
//   again(el): a surprise from the globe has a small globe beside "next": another surprise.
//   Returns { stop, pause, resume } for the shell.

import { continentOf, exploreTiles, landmarkOf, hasVoice, nextLine, tileFile, tileGrid } from './explore.js';
import { createVoice } from './explore-voice.js';
import { NEXT_ARROW } from './art.js';
import { ROOMS_ART, WORLD_ART } from '../data/rooms.js';

// The picture behind (index.html .ex-room, .ex-map): the map is CLOSE times the screen's
// height, moved so the middle of the continent is about the middle of the screen.
const CLOSE = 2.3;
function behind(state) {
  const place = WORLD_ART.objects.find((o) => o.id === continentOf(state));
  if (!place) return '<div class="ex-room" aria-hidden="true"></div>';
  const at = (from, size, of) => Math.round(100 * Math.max(0, Math.min(1, ((CLOSE * (from + size / 2)) / of - 0.5) / (CLOSE - 1))));
  const [x, y, w, h] = place.box;
  return `<div class="ex-room ex-map" style="background-size:auto ${CLOSE * 100}%;background-position:${at(x, w, WORLD_ART.size[0])}% ${at(y, h, WORLD_ART.size[1])}%" aria-hidden="true"></div>`;
}
const GLOBE = ROOMS_ART.explore.objects.find((o) => o.id === 'globe').file;
const JUGNU_IMG = '<img class="buddy at-left" src="assets/jugnu.svg" alt="" draggable="false">';

function make(tag, className, parent) {
  const el = document.createElement(tag);
  el.className = className;
  parent?.appendChild(el);
  return el;
}
function picture(src, parent) {
  const img = make('img', 'ex-pic', parent);
  img.src = src;
  img.alt = '';
  img.draggable = false;
  return img;
}

export function drawPicker(view, state, onPick) {
  view.innerHTML = `${behind(state)}${JUGNU_IMG}<div class="ex-grid"></div>`;
  const grid = view.querySelector('.ex-grid');
  const tiles = exploreTiles(state);
  const flags = state.screen === 'countries';
  for (const t of tiles) {
    const el = make('button', 'ex-tile', grid);
    el.type = 'button';
    el.dataset.id = t.id;
    el.setAttribute('aria-label', t.name);
    // A flag is its country's own design, whole and unchanged: only its clay edge is ours.
    picture(t.file, flags ? make('span', 'ex-flag', el) : el);
    make('span', 'ex-name', el).textContent = t.name;
    el.addEventListener('click', () => onPick(el, t.id));
  }
  const fit = () => {
    const g = tileGrid(tiles.map((t) => t.name), view.clientWidth || innerWidth, view.clientHeight || innerHeight, { flags });
    for (const [k, v] of Object.entries({ side: g.side, tall: g.tall, card: g.card, wide: g.cols * g.card + (g.cols - 1) * g.gap, font: g.font, name: g.name, gap: g.gap })) grid.style.setProperty(`--${k}`, `${v}px`);
  };
  const onResize = () => (view.isConnected ? fit() : removeEventListener('resize', onResize));
  addEventListener('resize', onResize);
  fit();
}

export function drawLandmark(view, state, { tap, music, again }) {
  const { country, region, landmark: id, surprise } = state;
  const landmark = landmarkOf(country, region, id);
  view.innerHTML = `${behind(state)}${JUGNU_IMG}<div class="ex-page"><div class="ex-big"></div><div class="ex-side"><div class="ex-panel"><p class="ex-title"></p><div class="ex-lines"></div></div><div class="ex-dots" aria-hidden="true"></div><div class="ex-buttons">${surprise ? `<button type="button" class="ex-again" aria-label="Another surprise"><img src="${GLOBE}" alt="" draggable="false"></button>` : ''}<button type="button" class="ex-next" aria-label="Next">${NEXT_ARROW}</button></div></div></div>`;
  picture(tileFile(landmark), view.querySelector('.ex-big'));
  view.querySelector('.ex-title').textContent = landmark.name;
  const panel = view.querySelector('.ex-panel');
  // All three lines are laid in one place and one shows, so the panel is always as
  // tall as the longest and the button under it never moves.
  const words = landmark.lines.map((line) => {
    const p = make('p', `ex-line${hasVoice(line.id) ? ' spoken' : ''}`, view.querySelector('.ex-lines'));
    p.textContent = line.text;
    return p;
  });
  // Three small clay dots under the panel: the green one is the line she is on.
  const dots = landmark.lines.map(() => make('i', 'ex-dot', view.querySelector('.ex-dots')));
  const voice = createVoice({ onStart: () => music(false), onEnd: () => music(true) });
  let at = 0;
  function show() {
    const line = landmark.lines[at];
    words.forEach((p, i) => p.classList.toggle('on', i === at));
    dots.forEach((d, i) => d.classList.toggle('on', i === at));
    panel.dataset.line = line.id;
    voice.play(line.id);
  }
  view.querySelector('.ex-next').addEventListener('click', () => {
    tap();
    at = nextLine(at);
    show();
  });
  view.querySelector('.ex-again')?.addEventListener('click', (e) => again(e.currentTarget));
  // Another app on top, or the screen off: silence.
  const onHide = () => { if (document.hidden) voice.stop(); };
  document.addEventListener('visibilitychange', onHide);
  show();
  return {
    stop() { document.removeEventListener('visibilitychange', onHide); voice.stop(); },
    pause: () => voice.stop(),
    resume: () => voice.play(landmark.lines[at].id),
  };
}
