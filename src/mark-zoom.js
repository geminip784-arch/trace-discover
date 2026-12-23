// mark-zoom.js — a small Urdu mark made big enough for a finger.
// The ṭ of ڑ is about 58 px tall on the tablet and 35 px or less on a phone:
// too small to draw a stick and a loop with a fingertip. While she is on that
// step the whole page (board, lines, letter, her ink) comes nearer, as if she
// leaned in, until the mark is MARK_ZOOM.px tall; then it goes back. Her pen,
// the start dot and Jugnu keep their size, so they do not hide the mark.
// Nothing is judged more loosely: the mark's shape is read at its own size
// (src/mark-shape.js). Screens where the mark is large enough do not zoom.

import { moveLayout } from './practice.js';
import { letterToPx, isShort } from './render.js';
import { SIZE, ANCHOR } from './jugnu.js';
import { boxCentre, markSize } from './mark-shape.js';

export const MARK_ZOOM = { px: 110, room: 78, note: 28, ms: 420 }; // room: px kept round the mark's middle, for her finger and Jugnu;
// note: more at the top of a short screen, where the grown-up's line sits over the page

// Pure: { s, tx, ty } that brings `points` (letter units) to MARK_ZOOM.px, about
// its own place, moved only as far as it must to stand clear of `edges` ({ left,
// right, top, bottom }: px kept at each side of the w x h area). null: big enough.
export function zoomFor(points, layout, offset, w, h, edges, z = MARK_ZOOM) {
  const px = markSize(points) * layout.unit;
  if (px >= z.px) return null;
  const s = z.px / px;
  const [x, y] = letterToPx(layout, offset)(boxCentre(points));
  const within = (v, a, b) => (a > b ? (a + b) / 2 : Math.min(b, Math.max(a, v)));
  const cx = within(x, edges.left + z.room, w - edges.right - z.room);
  const cy = within(y, edges.top + z.room, h - edges.bottom - z.room);
  return { s, tx: cx - x * s, ty: cy - y * s };
}

// The room kept clear on a w x h screen: the button columns, and the line at the top of a short one.
export const zoomEdges = (w, h, left, right) => ({ left, right, top: isShort(h) ? MARK_ZOOM.note : 0, bottom: 0 });

// Pure: where Jugnu perches beside the mark's start dots, close up: on the side
// away from the mark, so its whole shape stays in sight. { points, by } (line units).
export function besideMark(points, layout, pen) {
  const k = pen / layout.unit; // his size and the dot's do not grow with the page
  const side = points[0][0] < boxCentre(points)[0] ? -1 : 1;
  return { points, by: [side * (SIZE / 2 + 0.07) * k, (ANCHOR[1] - 0.5) * SIZE * k] };
}

// Pure: part of the way there (f: 0 not at all, 1 all of it).
export const zoomPart = (z, f) => ({ s: 1 + (z.s - 1) * f, tx: z.tx * f, ty: z.ty * f });

// Pure: the page's layout, and its board, seen through a zoom. The pen keeps its size on screen.
// (`near`: the line unit before the zoom, the size of everything that does not grow with the page.)
export const zoomLayout = (layout, pen, z, w, h) => ({ ...moveLayout(layout, z.s, z.tx, z.ty, w, h), pen, near: layout.unit });
export const sizeUnit = (layout) => layout.near ?? layout.unit;
export function zoomBoard(board, z) {
  const rect = (r) => ({ ...r, x: z.tx + r.x * z.s, y: z.ty + r.y * z.s, w: r.w * z.s, h: r.h * z.s });
  return { ...board, image: rect(board.image), frame: rect(board.frame), surface: rect(board.surface) };
}

// The zoom's way in and out. apply(): the screen lays itself out again (it reads
// amount()). to(on): resolves when it has arrived, at once if it is there already.
// settle(): all the way there now (her finger is down: the page must not move under it).
export function createMarkZoom(apply) {
  let f = 0;
  let goal = 0;
  let raf = 0;
  let done = null;
  const arrive = () => { cancelAnimationFrame(raf); raf = 0; const d = done; done = null; d?.(); };
  return {
    amount: () => f,
    to(on) {
      const next = on ? 1 : 0;
      if (next === goal && !raf) return Promise.resolve();
      arrive();
      goal = next;
      const from = f;
      let start = null;
      return new Promise((resolve) => {
        done = resolve;
        const step = (now) => {
          start ??= now;
          const t = Math.min(1, (now - start) / MARK_ZOOM.ms);
          f = t === 1 ? goal : from + (goal - from) * t * t * (3 - 2 * t);
          apply();
          if (t < 1) raf = requestAnimationFrame(step);
          else arrive();
        };
        raf = requestAnimationFrame(step);
      });
    },
    settle() {
      if (!raf) return;
      f = goal;
      apply();
      arrive();
    },
    stop: arrive,
  };
}
