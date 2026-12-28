// room-view.js — a clay picture screen (Slice H2): a room, the games shelf or
// the world map. The picture fills the screen without stretching (src/rooms.js
// fitPicture: cropped, or letterboxed over a blurred copy of itself, so the
// strips have the room's own colours). The tappable objects are their cut-outs
// (assets/rooms/<room>/<id>.webp), laid exactly over the same pixels of the
// picture, so they look like the room itself (same light, the room's own
// shadows), and they glow now and then; a tap is judged by the object's own
// shape (src/rooms.js hitTest), never by a rectangle. Decor takes a tap too
// (screens.js: a little sound and sparkle), but never glows or moves.
//
// drawPicture(view, { backdrop, size, cell, targets, onTap, back, labels }) where
//   targets: [{ id, kind, box: [x, y, w, h] picture px, keep?, shape?, file?, due?, html? }]
//     kind 'object': a cut-out that glows now and then (and steadily when `due`)
//     kind 'spot':   a place in the picture (a cubby): a soft light now and then; `html` drawn in it
//     kind 'decor':  part of the picture only: taken as an ellipse, no light
//   onTap(id, kind, { x, y }): a tap on a target (screen px).
//   back: the back button shows too (src/rooms.js fitPicture keeps it clear).
//   zoom(w, h): how much closer than filling the screen the picture is (fitPicture).
//   labels: SVG markup in picture px (PR B: the Learn room's code-drawn labels),
//     laid over the picture and its cut-outs; it scales with the picture and takes no tap.
// Returns { fit(), screenBox(id), el(id) }.

import { fitPicture, toScreen, hitTest, decodeShape, keepOf } from './rooms.js';

const PULSE_EVERY = 9; // s: how often an object's light comes round (each starts at its own time)

export function drawPicture(view, { backdrop, size, cell = 8, targets, onTap, back = false, labels = '', zoom = () => 1 }) {
  const [W, H] = size;
  const pct = (v, of) => `${(100 * v) / of}%`;
  const fill = img('pic-fill', backdrop);
  const pic = document.createElement('div');
  pic.className = 'pic';
  pic.appendChild(img('pic-bg', backdrop));
  const els = {};
  const live = targets.filter((t) => t.kind !== 'decor');
  live.forEach((t, i) => {
    const [x, y, w, h] = t.box;
    const el = t.kind === 'object' ? img(`obj obj-${t.id}`, t.file) : document.createElement('div');
    if (t.kind === 'spot') {
      el.className = `spot spot-${t.id}`;
      if (t.html) el.innerHTML = t.html;
    }
    el.dataset.target = t.id;
    el.classList.toggle('due', t.due === true);
    Object.assign(el.style, { left: pct(x, W), top: pct(y, H), width: pct(w, W), height: pct(h, H) });
    el.style.setProperty('--d', `${(i * 2.3 + 1.5) % PULSE_EVERY}s`);
    els[t.id] = el;
    pic.appendChild(el);
  });
  if (labels) pic.insertAdjacentHTML('beforeend', `<svg class="pic-labels" viewBox="0 0 ${W} ${H}" aria-hidden="true">${labels}</svg>`);
  view.append(fill, pic);

  const shaped = targets.map((t) => (t.shape ? { ...t, shape: decodeShape(t.shape) } : t));
  const objects = shaped.filter((t) => t.kind !== 'decor');
  const decor = shaped.filter((t) => t.kind === 'decor');
  const boxes = (objects.length ? objects : targets).map(keepOf);
  let fit = null;
  function place() {
    const r = view.getBoundingClientRect();
    const w = r.width || innerWidth, h = r.height || innerHeight;
    fit = fitPicture(w, h, size, boxes, { back, zoom: zoom(w, h) });
    Object.assign(pic.style, { left: `${fit.x}px`, top: `${fit.y}px`, width: `${W * fit.s}px`, height: `${H * fit.s}px` });
  }
  place();
  const onResize = () => {
    if (!view.isConnected) return window.removeEventListener('resize', onResize);
    place();
  };
  window.addEventListener('resize', onResize);

  view.addEventListener('click', (e) => {
    const r = view.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const id = hitTest(objects, fit, x, y, { cell }) ?? hitTest(decor, fit, x, y, { cell, ellipse: true });
    if (!id) return;
    onTap(id, shaped.find((t) => t.id === id).kind, { x, y });
  });

  return {
    fit: () => fit,
    screenBox: (id) => toScreen(fit, targets.find((t) => t.id === id).box),
    el: (id) => els[id],
  };
}

function img(className, src) {
  const el = document.createElement('img');
  el.className = className;
  el.src = src;
  el.alt = '';
  el.draggable = false;
  return el;
}
