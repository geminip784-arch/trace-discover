// world-view.js — the world map on screen: the Explore room's board, close up
// (rules: src/explore.js; the picture and the continents' shapes: data/rooms.js WORLD_ART).
//
// drawWorld(view, { open, tap, soon }): the clay map fills the screen. A continent with a
//   country to see glows; a tap on it brings it close, then opens it: open(continent id).
//   A quiet continent: soon(view, box, el), Jugnu's gentle "coming soon". With one lit
//   continent there is nothing to choose: she sees the map, then it comes close by itself,
//   or at once when she taps anywhere. tap(): the sound of a tap that opens.
//   Returns { stop, pause, resume } for the shell.

import { drawPicture } from './room-view.js';
import { litContinents } from './explore.js';
import { WORLD_ART } from '../data/rooms.js';

const LOOK_MS = 1300; // the map alone, before the only lit continent comes close
const ZOOM_MS = 700;  // index.html .view-world .pic
const MOST = 2.6;     // the closest it comes

export function drawWorld(view, { open, tap, soon }) {
  const lit = litContinents();
  const only = lit.length === 1 ? lit[0] : null;
  const pic = drawPicture(view, {
    backdrop: WORLD_ART.backdrop, size: WORLD_ART.size, cell: WORLD_ART.cell, back: true,
    targets: WORLD_ART.objects.map((o) => ({ ...o, kind: 'object', due: lit.includes(o.id) })),
    onTap: (id) => {
      if (going || only) return;
      if (lit.includes(id)) zoom(id);
      else soon(view, pic.screenBox(id), pic.el(id));
    },
  });
  for (const o of WORLD_ART.objects) pic.el(o.id).classList.toggle('quiet', !lit.includes(o.id));
  let going = null; // the continent coming close
  let timer = 0;
  const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms); };

  function zoom(id) {
    going = id;
    tap();
    const b = pic.screenBox(id);
    const w = view.clientWidth, h = view.clientHeight;
    const k = Math.max(1.2, Math.min(MOST, (0.8 * w) / b.w, (0.8 * h) / b.h));
    const { x, y } = pic.fit();
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const el = view.querySelector('.pic');
    el.style.transformOrigin = `${cx - x}px ${cy - y}px`;
    el.style.transform = `translate(${w / 2 - cx}px, ${h / 2 - cy}px) scale(${k})`;
    view.classList.add('zooming');
    later(() => open(id), ZOOM_MS);
  }
  if (only) {
    view.addEventListener('click', () => { if (!going) zoom(only); });
    later(() => zoom(only), LOOK_MS);
  }
  return {
    stop: () => clearTimeout(timer),
    // A phone turned upright: the "turn me" picture lies over it, and the map waits.
    pause: () => clearTimeout(timer),
    resume: () => { if (going) open(going); else if (only) later(() => zoom(only), LOOK_MS); },
  };
}
