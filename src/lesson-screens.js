// lesson-screens.js — the little lessons' screens for the shell (src/screens.js).
// drawLessons(view, state, { pick, open }): draws the screen `state` is on: 'lessons', the bookcase with every
//   ready lesson, or 'lesson', one page (src/lesson-view.js).
//   pick(el, event): the tapped book pops, then its event is played; open(event): it is played at once.
// Returns what the shell stops ({ stop }), or null.

import { drawPicture } from './room-view.js';
import { drawLesson } from './lesson-view.js';
import { CASE, shelfPlaces, shelfZoom } from './bookshelf.js';
import { lessonsReady } from './lessons.js';
import { BOOKS } from '../data/lesson-books.js';

const pct = (v, of) => `${(100 * v) / of}%`;

export function drawLessons(view, state, { pick, open }) {
  if (state.screen === 'lesson') {
    return drawLesson(view, state, { onNext: () => open({ type: 'lessonPage', to: 'next' }), onBefore: () => open({ type: 'lessonPage', to: 'before' }) });
  }
  const pic = drawPicture(view, {
    ...CASE, back: true, zoom: shelfZoom,
    targets: shelfPlaces(lessonsReady().map((l) => l.id), BOOKS).map(({ id, place: [x, y, w, h], box: [bx, by, bw, bh] }) => ({
      id, kind: 'spot', box: [x, y, w, h],
      html: `<img class="ls-book" src="assets/lesson-books/${id}.webp" alt="" draggable="false" style="left:${pct(bx - x, w)};top:${pct(by - y, h)};width:${pct(bw, w)};height:${pct(bh, h)}">`,
    })),
    onTap: (id) => pick(pic.el(id), { type: 'openLesson', id }),
  });
  return null;
}
