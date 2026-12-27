// lesson-view.js — one page of a little lesson on screen (rules: src/lessons.js).
// drawLesson(view, state, { scenes, onNext, onBefore }): the page's picture, its words on a
//   clay panel for a grown-up to read aloud, and two buttons: the page before, the page after.
//   On the page after the last (TALK_PAGE) the panel holds the grown-up's notes.

import { FRONTS, LESSON_SCENES } from '../data/lesson-scenes.js';
import { ICONS, NEXT_ARROW } from './art.js';
import { PAGES, TALK_PAGE, lessonOf, wordSize, wordsBeside } from './lessons.js';

const ART = 'assets/art/';

function make(tag, className, parent, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  parent?.appendChild(el);
  return el;
}

function drawPicture(box, { scene, things, up = 0, night = false, rain = false }) {
  box.style.setProperty('--up', `${-up}%`);
  box.classList.toggle('night', night);
  box.classList.toggle('rain', rain);
  const back = make('img', 'ls-scene', box);
  back.src = ART + scene;
  back.alt = '';
  const inOrder = [...things.filter((t) => t.behind), null, ...things.filter((t) => !t.behind)];
  for (const thing of inOrder) {
    if (!thing) {
      // The place's own gate, once more, in front of whoever stands behind it.
      if (!things.some((t) => t.behind)) continue;
      const front = make('img', 'ls-scene', box);
      front.src = ART + scene;
      front.alt = '';
      front.style.clipPath = FRONTS[scene];
      continue;
    }
    const { art, x, w, floor, flip, turn, air, glow } = thing;
    const el = make('span', `ls-thing${air ? ' air' : ''}${glow ? ' glow' : ''}`, box);
    el.style.cssText = `left:${x - w / 2}%;width:${w}%;bottom:${100 - floor}%`;
    const img = make('img', flip ? 'flip' : '', el);
    img.src = ART + art;
    img.alt = '';
    if (turn) img.style.transform = `rotate(${turn}deg)`;
  }
  for (const img of box.querySelectorAll('img')) img.draggable = false;
}

function drawNotes(panel, lesson) {
  const part = (name, text) => {
    const p = make('p', '', panel);
    make('b', '', p, `${name} `);
    p.append(text);
  };
  make('b', '', make('p', '', panel), 'Talk about it');
  const list = make('ul', '', panel);
  for (const q of lesson.talk) make('li', '', list, q);
  part('Try it:', lesson.tryIt);
  part('For you:', lesson.forYou);
}

export function drawLesson(view, state, { scenes = LESSON_SCENES, onNext, onBefore }) {
  const lesson = lessonOf(state.lesson);
  const talk = state.page === TALK_PAGE;
  view.innerHTML = `<div class="ls-page${talk ? ' talk' : ''}"><img class="ls-behind" alt="" draggable="false"><div class="ls-pic"></div><div class="ls-panel"><div class="ls-words"></div></div>`
    + `<button type="button" class="btn ls-before" aria-label="The page before">${ICONS.back}</button>`
    + `<button type="button" class="ls-next" aria-label="The next page">${NEXT_ARROW}</button></div>`;
  const page = view.firstElementChild;
  const panel = page.querySelector('.ls-panel');
  const words = page.querySelector('.ls-words');
  // The grown-up's page keeps the last picture, softly, behind the notes.
  const picture = scenes[lesson.id][Math.min(state.page, PAGES) - 1];
  page.querySelector('.ls-behind').src = ART + picture.scene;
  drawPicture(page.querySelector('.ls-pic'), picture);

  function fit() {
    page.classList.toggle('beside', wordsBeside(view.clientWidth || innerWidth, view.clientHeight || innerHeight));
    const inside = (px) => {
      words.style.fontSize = `${px}px`;
      const room = getComputedStyle(panel);
      return words.offsetHeight <= panel.clientHeight - parseFloat(room.paddingTop) - parseFloat(room.paddingBottom);
    };
    const all = talk ? [null] : lesson.pages;
    const px = wordSize((n) => all.every((text) => { if (text) words.textContent = text; return inside(n); }));
    if (!talk) words.textContent = lesson.pages[state.page - 1];
    words.style.fontSize = `${px}px`;
  }
  if (talk) drawNotes(words, lesson);
  fit();
  // The font can arrive after the first drawing, and is wider than the fallback.
  document.fonts?.ready.then(() => { if (view.contains(page)) fit(); });
  const onResize = () => (view.contains(page) ? fit() : removeEventListener('resize', onResize));
  addEventListener('resize', onResize);
  page.querySelector('.ls-next').addEventListener('click', onNext);
  page.querySelector('.ls-before').addEventListener('click', onBefore);
  return { stop: () => removeEventListener('resize', onResize) };
}
