// explore-view.js — Explore by country on screen (PR K; rules: src/explore.js).
// Every screen stands in the Explore room, soft behind it.
//
// drawPicker(view, state, onPick): the countries, a region's or a country's tiles, one
//   even set of clay cards; onPick(el, id) when she taps one. The small names are for the parent.
// drawLandmark(view, state, { tap, music }): the landmark big, with one clay "next"
//   button: each tap gives the next line, 1, 2, 3, then 1 again; the first plays on
//   arrival. A line with a voice file is played, its words small beside it; one
//   without shows its words in a calm panel for the parent to read aloud.
//   tap(): the button's sound; music(on): the tune rests while a voice speaks.
//   Returns { stop, pause, resume } for the shell.

import { exploreTiles, landmarkOf, hasVoice, nextLine, tileFile, tileGrid } from './explore.js';
import { createVoice } from './explore-voice.js';
import { NEXT_ARROW } from './art.js';

const ROOM = '<div class="ex-room" aria-hidden="true"></div>';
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
  view.innerHTML = `${ROOM}${JUGNU_IMG}<div class="ex-grid"></div>`;
  const grid = view.querySelector('.ex-grid');
  const tiles = exploreTiles(state);
  for (const t of tiles) {
    const el = make('button', 'ex-tile', grid);
    el.type = 'button';
    el.dataset.id = t.id;
    el.setAttribute('aria-label', t.name);
    picture(t.file, el);
    make('span', 'ex-name', el).textContent = t.name;
    el.addEventListener('click', () => onPick(el, t.id));
  }
  const fit = () => {
    const g = tileGrid(tiles.map((t) => t.name), view.clientWidth || innerWidth, view.clientHeight || innerHeight);
    for (const [k, v] of Object.entries({ side: g.side, font: g.font, name: g.name, gap: g.gap })) grid.style.setProperty(`--${k}`, `${v}px`);
    grid.style.setProperty('--cols', String(g.cols));
  };
  const onResize = () => (view.isConnected ? fit() : removeEventListener('resize', onResize));
  addEventListener('resize', onResize);
  fit();
}

export function drawLandmark(view, { country, region, landmark: id }, { tap, music }) {
  const landmark = landmarkOf(country, region, id);
  view.innerHTML = `${ROOM}${JUGNU_IMG}<div class="ex-page"><div class="ex-big"></div><div class="ex-side"><div class="ex-panel"><p class="ex-title"></p><div class="ex-lines"></div></div><div class="ex-dots" aria-hidden="true"></div><button type="button" class="ex-next" aria-label="Next">${NEXT_ARROW}</button></div></div>`;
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
