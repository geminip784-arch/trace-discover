// src/board.js — pure: the practice pages' clay boards (Slice A2).
// English letters, numbers and her name are written on the clay blackboard,
// Urdu letters on the cream takhti. The board is a picture (assets/art/boards/),
// never stretched: it is scaled as one so its whole frame fits the screen, and
// only its measured writing surface (data/boards.js, from `npm run art`) holds
// the page: the lines, the guide, the model and the start dots. Where the
// screen is wider or taller than the picture, the classroom wall colour from
// room-learn fills the rest (WALL). Her ink is drawn anywhere she writes, as
// before: the whole screen stays writable. No DOM, no storage.

import { BOARD_ART, WALL } from '../data/boards.js';
import { moveLayout } from './practice.js';

export { WALL };
// px between the board's frame and the screen's edges.
export const BOARD_MARGIN = 4;
// Line units of room kept round the page inside the surface (start dots, glows),
// and from the ends of the lines to the surface's edges.
export const SURFACE_PAD = { box: 0.16, lines: 0.06 };

// Which board a page is written on: the takhti for Urdu, the blackboard otherwise.
export const boardFor = (script) => (script === 'urdu' ? 'takhti' : 'chalk');

// A share box [x, y, w, h] of the picture -> px { x, y, w, h } for a picture at (ix, iy), scale s.
const fromShares = ([x, y, w, h], art, ix, iy, s) => ({
  x: ix + x * art.width * s, y: iy + y * art.height * s, w: w * art.width * s, h: h * art.height * s,
});

// Where a board sits on a w x h screen: its frame as large as fits within
// `margin` of the edges, centred. Returns, in CSS px, the whole picture
// (`image`, which may run past the screen), the `frame` and the writing
// `surface`, plus the picture's file and the wall colour.
export function placeBoard(kind, w, h, { art = BOARD_ART[kind], margin = BOARD_MARGIN } = {}) {
  const [, , fw, fh] = art.frame;
  const s = Math.min((w - 2 * margin) / (fw * art.width), (h - 2 * margin) / (fh * art.height));
  const fwPx = fw * art.width * s, fhPx = fh * art.height * s;
  const fx = (w - fwPx) / 2, fy = (h - fhPx) / 2;
  const ix = fx - art.frame[0] * art.width * s, iy = fy - art.frame[1] * art.height * s;
  return {
    kind,
    file: art.file,
    wall: WALL,
    scale: s,
    image: { x: ix, y: iy, w: art.width * s, h: art.height * s },
    frame: fromShares(art.frame, art, ix, iy, s),
    surface: fromShares(art.surface, art, ix, iy, s),
  };
}

// The surface's shape (width / height): a page is laid out first for a screen
// of this shape (src/practice-pages.js), then put on the surface with onSurface.
export const surfaceAspect = (kind, art = BOARD_ART[kind]) => (art.surface[2] * art.width) / (art.surface[3] * art.height);

// What a page draws, in its own layout's px: the letters' box (`letters`:
// [minX, minY, maxX, maxY] in letter units, at `offset`), the lines' heights
// (`ys`: [top, bottom] in units, every row included) and the model card if
// any. Returns { x0, y0, x1, y1 } with SURFACE_PAD.box units of room round it.
export function pageBox(layout, offset, { letters, ys }) {
  const u = layout.unit;
  const pad = SURFACE_PAD.box;
  const X = (x) => layout.originX + (offset + x) * u;
  const Y = (y) => layout.top + y * u;
  let x0 = X(letters[0] - pad), x1 = X(letters[2] + pad);
  let y0 = Y(Math.min(ys[0], letters[1]) - pad), y1 = Y(Math.max(ys[1], letters[3]) + pad);
  if (layout.card) {
    const c = layout.card;
    x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x + c.w);
    y0 = Math.min(y0, c.y); y1 = Math.max(y1, c.y + c.h);
  }
  return { x0, y0, x1, y1 };
}

// Put a page on the board's surface: the page's box (pageBox) scaled as one,
// as large as fits in the surface, and centred there; then the writing lines
// run from one edge of the surface to the other (the letters stay where they
// are: `offset` moves with the lines' start). w x h: the screen. `left`: the
// letters stay right of it (the button column, BUTTONS_RIGHT in src/render.js),
// where the surface reaches under the buttons; the lines still run under them.
// Returns { layout, offset }.
export function onSurface(layout, offset, box, surface, w, h, { left = 0 } = {}) {
  const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
  const rx = Math.max(surface.x, left), rw = surface.x + surface.w - rx;
  const s = Math.min(rw / bw, surface.h / bh);
  const tx = rx + (rw - bw * s) / 2 - box.x0 * s;
  const ty = surface.y + (surface.h - bh * s) / 2 - box.y0 * s;
  const moved = moveLayout(layout, s, tx, ty, w, h);
  const inset = SURFACE_PAD.lines * moved.unit;
  const originX = surface.x + inset;
  const lineEnd = surface.x + surface.w - inset;
  const out = { ...moved, originX, lineEnd };
  // The card's lines (page 3) stop at its own edge, as before: unchanged by the move.
  return { layout: out, offset: offset + (moved.originX - originX) / moved.unit };
}

// A whole page on a board, for a w x h screen (src/practice-pages.js uses it):
// the page is laid out by `raw(vw, vh)` ({ layout, offset }) for a screen of the
// surface's shape, as tall as the real one with `left` px of button column
// beside it, then put on the surface (pageBox, onSurface).
// Returns { layout, offset, board }.
export function pageOnBoard(kind, w, h, raw, { letters, ys, left = 0 }) {
  const board = placeBoard(kind, w, h);
  const v = virtualScreen(kind, w, h, left);
  const r = raw(v.w, v.h);
  const box = pageBox(r.layout, r.offset, { letters, ys });
  return { ...onSurface(r.layout, r.offset, box, board.surface, w, h, { left }), board };
}
// The screen a page is first laid out for: the surface's shape, as tall as the real one.
export const virtualScreen = (kind, w, h, left = 0) => ({ w: Math.round(h * surfaceAspect(kind)) + left, h });

// A rect { x, y, w, h } on a w0 x h0 screen, moved as fitPage moves a page to w x h
// (src/practice.js): the board stays under the page when the screen changes size.
export function fitRect(r, w0, h0, w, h) {
  const s = Math.min(w / w0, h / h0);
  const tx = (w - w0 * s) / 2, ty = (h - h0 * s) / 2;
  return { x: tx + r.x * s, y: ty + r.y * s, w: r.w * s, h: r.h * s };
}
// A whole placement moved the same way.
export function fitBoard(place, w0, h0, w, h) {
  return { ...place, image: fitRect(place.image, w0, h0, w, h), frame: fitRect(place.frame, w0, h0, w, h), surface: fitRect(place.surface, w0, h0, w, h) };
}
