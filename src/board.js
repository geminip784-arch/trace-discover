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
import { CARD, BUTTONS_RIGHT, isShort, leftRoom, rightRoom } from './render.js';
import { shortColumn, SHORT_SIZES } from './rooms.js';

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
// PR E (E4): `room` ({ left, right, top, bottom } px, from boardRoom) stands the
// board in the Learn room: its frame within those edges instead (centred there).
export function placeBoard(kind, w, h, { art = BOARD_ART[kind], margin = BOARD_MARGIN, room = null } = {}) {
  const [, , fw, fh] = art.frame;
  const e = { ...(room ?? { left: margin, right: margin, top: margin, bottom: margin }), ...(kind === 'takhti' ? TAKHTI_ROOM : {}) };
  const aw = w - e.left - e.right, ah = h - e.top - e.bottom;
  const s = Math.min(aw / (fw * art.width), ah / (fh * art.height));
  const fwPx = fw * art.width * s, fhPx = fh * art.height * s;
  const fx = e.left + (aw - fwPx) / 2, fy = e.top + (ah - fhPx) / 2;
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

// The takhti lies on its side, its handle on the left (on a phone: fillBoard): the
// handle reaches behind the button column, almost to the screen's edge, so that
// the writing surface gets the width (its board starts right of the buttons),
// and its right rim comes near the stars (they end 66 px from the edge).
export const TAKHTI_ROOM = { left: 6, right: 78 };

// PR G: on a short screen (a phone held sideways) the writing surface fills the
// screen's height but for a thin `rim` px of the frame above and below it (the
// rest of the frame and the ledge run past the edges, as a picture behind the
// page), centred across: the letters get the whole height.
export const SHORT_BOARD = { rim: 6 };
export function fillBoard(kind, w, h, { art = BOARD_ART[kind], rim = SHORT_BOARD.rim } = {}) {
  const [sx, sy, sw, sh] = art.surface;
  const s = (h - 2 * rim) / (sh * art.height);
  const ix = w / 2 - (sx + sw / 2) * art.width * s, iy = rim - sy * art.height * s;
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

// PR E (E4): the practice pages' board stands in the soft Learn room, as the
// letter boards do (mock-up panels 2 and 3): right of the button column, clear
// of the stars on the right (and Jugnu's corner under them), with the room
// showing above and below. A small screen (a phone held sideways) keeps the
// board as large as it fits (null: BOARD_MARGIN all round).
export const BOARD_ROOM = { left: 124, right: 100, top: 18, bottom: 18, minW: 900, minH: 560 };
export const boardRoom = (w, h, r = BOARD_ROOM) => (w >= r.minW && h >= r.minH ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom } : null);

// PR E (E4): the board's own outline in the picture (picture px, as an SVG for a
// CSS mask): its box with the rounded corners of BOARD_SLICES, and the takhti's
// handle. In the room the wall round the board in its picture is left out.
// The blackboard's own edge is measured on its picture by hand (BOARD_SLICES' box
// reaches past its right side, into the wall, for the nine pieces); the takhti's is its box.
export const BOARD_OUTLINE = { chalk: { box: [120, 38, 1804, 1004], radius: 42, bottom: 70 } };
export function boardOutline(kind, art = BOARD_ART[kind], sl = BOARD_SLICES[kind]) {
  const [x0, y0, x1, y1] = BOARD_OUTLINE[kind]?.box ?? sl.box;
  const r = BOARD_OUTLINE[kind]?.radius ?? sl.radius;
  const b = BOARD_OUTLINE[kind]?.bottom ?? r; // the bottom corners' radius (the blackboard's posts round off into the ledge)
  const parts = [`<path d="M${x0 + r} ${y0} H${x1 - r} A${r} ${r} 0 0 1 ${x1} ${y0 + r} V${y1 - b} A${b} ${b} 0 0 1 ${x1 - b} ${y1} H${x0 + b} A${b} ${b} 0 0 1 ${x0} ${y1 - b} V${y0 + r} A${r} ${r} 0 0 1 ${x0 + r} ${y0} Z"/>`];
  for (const p of sl.props) {
    if (p.mask) parts.push(`<path fill-rule="evenodd" transform="translate(${p.src[0]} ${p.src[1]})" d="${p.mask}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${art.width} ${art.height}" preserveAspectRatio="none"><g fill="#000">${parts.join('')}</g></svg>`;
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
// `right` (PR E): the letters also stay this many px clear of the screen's right
// edge (a short screen's music corner, for the rounds).
// PR G: on a short screen (a phone held sideways) `clip` stops the lines at the
// two button columns too (nothing sits on them), and `top` px at the surface's
// top are kept for the grown-up's line (NOTE_ROOM), above the top line.
// `lead` px more are kept free left of the letters (not of the lines): Jugnu's
// perch beside the first start dot, clear of the button column.
// `start` (px): the writing lines and the letters begin right of it (the takhti's letter card).
export function onSurface(layout, offset, box, surface, w, h, { left = 0, right = 0, clip = false, top = 0, lead = 0, start = 0 } = {}) {
  const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
  const rx = Math.max(surface.x, left + lead, start), rw = Math.min(surface.x + surface.w, w - right) - rx;
  const sy = surface.y + top, sh = surface.h - top;
  const s = Math.min(rw / bw, sh / bh);
  const tx = rx + (rw - bw * s) / 2 - box.x0 * s;
  const ty = sy + (sh - bh * s) / 2 - box.y0 * s;
  const moved = moveLayout(layout, s, tx, ty, w, h);
  const inset = SURFACE_PAD.lines * moved.unit;
  const originX = Math.max(surface.x + inset, clip ? left : 0, start);
  const lineEnd = clip ? Math.min(surface.x + surface.w - inset, w - right) : surface.x + surface.w - inset;
  const out = { ...moved, originX, lineEnd };
  // The card's lines (page 3) stop at its own edge, as before: unchanged by the move.
  return { layout: out, offset: offset + (moved.originX - originX) / moved.unit };
}

// A whole page on a board, for a w x h screen (src/practice-pages.js uses it):
// the page is laid out by `raw(vw, vh)` ({ layout, offset }) for a screen of the
// surface's shape, as tall as the real one with `left` px of button column
// beside it, then put on the surface (pageBox, onSurface).
// `card`: the takhti's letter card stands on the board's left (board.card, null
// where it has no room), the letters and lines right of it.
// Returns { layout, offset, board }.
export function pageOnBoard(kind, w, h, raw, { letters, ys, left = 0, right = 0, room = null, clip = false, top = 0, fill = false, lead = 0, card = false }) {
  const board = fill ? fillBoard(kind, w, h) : placeBoard(kind, w, h, { room });
  board.card = card ? letterCardBox(board, left) : null;
  const start = board.card ? board.card.x + board.card.w + LETTER_CARD.gap : 0;
  const v = virtualScreen(kind, w, h, left);
  const r = raw(v.w, v.h);
  const box = pageBox(r.layout, r.offset, { letters, ys });
  return { ...onSurface(r.layout, r.offset, box, board.surface, w, h, { left, right, clip, top, lead, start }), board };
}
// PR G: the room kept at a writing board's top for the grown-up's line (index.html
// #note) on a short screen, in px, and where that line then sits (its top, px).
export const NOTE_ROOM = 32;
// PR G: px kept between a short screen's left column and the first letter, for
// Jugnu perched at its start dot (his practice picture is PRACTICE_JUGNU.px wide).
export const JUGNU_LEAD = 56;
export const noteTop = (board) => Math.round(board.surface.y + 2);
// PR H: on a taller screen (the tablet, the iPads) the grown-up's line sits inside
// the board too, centred in the room between the surface's top and the top
// writing line (`lineTop`, px), never on the frame. NOTE_H: the line's height
// (index.html #note: 16 px text, 1.3 line height, 4 px padding); where that room
// is tight (the iPad mini) the compact line (#note.tight: 15 px text, 2 px
// padding, NOTE_H_TIGHT tall) is used. null when even that does not fit: the
// line then keeps its place at the screen's top.
export const NOTE_H = 30;
export const NOTE_H_TIGHT = 23;
const NOTE_GAP = 2; // px kept clear above and below it
export function tallNotePlace(board, lineTop) {
  const room = lineTop - board.surface.y;
  for (const [h, tight] of [[NOTE_H, false], [NOTE_H_TIGHT, true]]) {
    if (room >= h + 2 * NOTE_GAP) return { top: Math.round(board.surface.y + (room - h) / 2), tight };
  }
  return null;
}
// The writing screens' room on a w x h screen (pageOnBoard's left, right, clip
// and top): right of the button column on the tablet, as before; on a short
// screen between the two slim columns, the lines stopping at them, the
// grown-up's line kept above the top line, and the surface filling the height (fillBoard).
export const writingRoom = (h) => (isShort(h)
  ? { left: leftRoom(h), right: rightRoom(h), clip: true, top: NOTE_ROOM, fill: true, lead: JUGNU_LEAD }
  : { left: BUTTONS_RIGHT, right: 0 });
// The screen a page is first laid out for: the surface's shape, as tall as the real one.
export const virtualScreen = (kind, w, h, left = 0) => ({ w: Math.round(h * surfaceAspect(kind)) + left, h });

// PR E (E3): the copy round's model card (src/render.js modelCard), moved with
// its page onto the board (pageOnBoard moves layout.card): its own mapping into
// the letter's units again, and the writing lines stopping short of it.
// Returns { layout, offset, card } (card null when the page has none).
export function cardOnBoard(layout, offset, gap = CARD.gap, scale = CARD.scale) {
  const { card: c, ...rest } = layout;
  if (!c) return { layout: rest, offset, card: null };
  const unit = rest.unit;
  const toMain = ([px, py]) => [
    (c.origin[0] - rest.originX) / unit - offset + px * scale,
    (c.origin[1] - rest.top) / unit + py * scale,
  ];
  const lineEnd = c.x - gap * unit;
  return { layout: { ...rest, lineEnd }, offset, card: { ...c, lineEnd, toMain } };
}

// A rect { x, y, w, h } on a w0 x h0 screen, moved as fitPage moves a page to w x h
// (src/practice.js): the board stays under the page when the screen changes size.
export function fitRect(r, w0, h0, w, h) {
  const s = Math.min(w / w0, h / h0);
  const tx = (w - w0 * s) / 2, ty = (h - h0 * s) / 2;
  return { x: tx + r.x * s, y: ty + r.y * s, w: r.w * s, h: r.h * s };
}
// A whole placement moved the same way.
export function fitBoard(place, w0, h0, w, h) {
  return { ...place, image: fitRect(place.image, w0, h0, w, h), frame: fitRect(place.frame, w0, h0, w, h), surface: fitRect(place.surface, w0, h0, w, h), card: place.card ? fitRect(place.card, w0, h0, w, h) : null };
}

// ---------------------------------------------------------------------------
// PR C (C3): the letter boards. The ABC and 123 boards are the clay blackboard,
// the Urdu board the takhti: the same pictures as the practice pages, cut into
// nine pieces so a board can fill any screen. The four corners keep their
// shape (scaled as one), the four rims are stretched only along their length,
// and the middle (the chalk, or the takhti's cream clay) is the middle of the
// picture, scaled as one and cropped, never stretched. The small things on
// the picture (the chalk and the duster on the blackboard's ledge, the
// takhti's handle) are drawn whole, on top. The boxes are measured by hand on
// the pictures (assets/art/boards/, 1920 px wide), in picture px:
//   box: the board's outer edge [x0, y0, x1, y1] (the ledge's shadow included);
//   rim: how far each rim reaches in from that edge;
//   edges: for a rim, the stretch of it that is copied (clear of the props);
//   props: [x, y, w, h] and where each sits: 'bl' / 'br' (from a bottom corner)
//   or 'left' (outside the left rim, centred on it: the takhti's handle).
export const BOARD_SLICES = {
  chalk: {
    box: [118, 36, 1882, 1000],
    rim: { left: 100, top: 96, right: 166, bottom: 86 },
    radius: 40,
    edges: { bottom: [520, 1420] },
    props: [
      { id: 'chalk', src: [280, 884, 210, 60], at: 'bl' },
      { id: 'duster', src: [1455, 866, 205, 76], at: 'br' },
    ],
  },
  // PR I: the Drawing book's paper: the blackboard's frame with white paper
  // (board-paper), measured by hand on its picture: the box is the frame's own
  // edge (no wall); the bottom rim is the ledge, stretched only along its plain middle.
  paper: {
    box: [112, 35, 1810, 1006],
    rim: { left: 107, top: 100, right: 90, bottom: 81 },
    radius: 64,
    edges: { bottom: [520, 1420] },
    props: [],
  },
  takhti: {
    box: [361, 149, 1724, 950],
    rim: { left: 62, top: 56, right: 62, bottom: 58 },
    radius: 26,
    // The handle, with the small hole through it (`mask`: its outline in the
    // prop's own px; the hole and the wall round it are left out). It reaches a
    // little way under the left rim, so no gap shows.
    props: [{ id: 'handle', src: [104, 480, 268, 144], at: 'left',
      mask: 'M259 0 C255 10 245 16 230 16 L150 13 L90 11 L26 10 C11 11 5 22 5 36 V100 C5 117 12 126 26 127 L90 128 L180 124 L236 124 C248 125 255 132 259 143 H268 V0 Z M56 69 a6 9 0 1 0 12 0 a6 9 0 1 0 -12 0 Z' }],
  },
};

// The letter boards on screen: right of the button column (`left`), `margin`
// from the other edges (on a short screen, left of the music corner), `pad`
// between the rim and the tiles, `gap` between tiles. The pictures' px are
// drawn at `scale` (at most `cap`, less on a screen under `refH` tall), so
// the rims look the same on every board and leave the tiles room.
export const LETTER_BOARD = { left: 124, margin: 8, pad: 8, gap: 10, cap: 0.5, refH: 800 };

// PR I: the Drawing book's paper (board-paper in nine pieces) fills the screen
// between the two button columns, full height: `column` px each side on a taller
// screen (the buttons: 16 + 96 + 12), shortColumn on a short one, `margin` from
// the top and bottom (SHORT_SIZES.edge on a short screen). The same nine pieces
// as a letter board (letterBoard), with no pad: `inner` is the paper she draws on.
export const PAPER_PLACE = { column: 124, margin: 8 };
export function paperPlace(w, h, p = PAPER_PLACE) {
  const short = isShort(h);
  const col = short ? shortColumn(h) : p.column;
  return letterBoard('paper', w, h, { right: col, b: { ...LETTER_BOARD, left: col, pad: 0, margin: short ? SHORT_SIZES.edge : p.margin } });
}

// The letter board for `kind` ('chalk' or 'takhti') on a w x h screen whose
// right edge keeps `right` px clear. Returns { kind, scale, rect (the board's
// box), inner (where the tiles go: inside the rims, less the pad), pieces }.
export function letterBoard(kind, w, h, { right = LETTER_BOARD.margin, b = LETTER_BOARD, sl = BOARD_SLICES[kind] } = {}) {
  const area = { x: b.left, y: b.margin, w: w - b.left - right, h: h - 2 * b.margin };
  const [x0, y0, x1, y1] = sl.box;
  const scale = Math.min(area.w / (x1 - x0), area.h / (y1 - y0), b.cap * Math.min(1, h / b.refH));
  const rect = { ...area };
  const r = sl.rim;
  const inner = {
    x: rect.x + r.left * scale + b.pad, y: rect.y + r.top * scale + b.pad,
    w: rect.w - (r.left + r.right) * scale - 2 * b.pad, h: rect.h - (r.top + r.bottom) * scale - 2 * b.pad,
  };
  return { kind, scale, rect, inner, pieces: boardPieces(sl, rect, scale) };
}

// The pieces of a board in `rect` at `scale`: each { id, x, y, w, h, src: [x, y, w, h] }
// (screen px, then picture px). The rims' pieces meet on whole px.
export function boardPieces(sl, rect, scale) {
  const [X0, Y0, X1, Y1] = sl.box;
  const r = sl.rim;
  const R = Math.round;
  const xs = [R(rect.x), R(rect.x + r.left * scale), R(rect.x + rect.w - r.right * scale), R(rect.x + rect.w)];
  const ys = [R(rect.y), R(rect.y + r.top * scale), R(rect.y + rect.h - r.bottom * scale), R(rect.y + rect.h)];
  const sx = [X0, X0 + r.left, X1 - r.right, X1];
  const sy = [Y0, Y0 + r.top, Y1 - r.bottom, Y1];
  const names = [['tl', 'top', 'tr'], ['left', 'middle', 'right'], ['bl', 'bottom', 'br']];
  const out = [];
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 3; i++) {
      const id = names[j][i];
      const x = xs[i], y = ys[j], w = xs[i + 1] - xs[i], h = ys[j + 1] - ys[j];
      let src = [sx[i], sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j]];
      const run = sl.edges?.[id];
      if (run && (id === 'top' || id === 'bottom')) src = [run[0], src[1], run[1] - run[0], src[3]];
      if (run && (id === 'left' || id === 'right')) src = [src[0], run[0], src[2], run[1] - run[0]];
      // The middle: the picture's middle, scaled as one (cover) and centred: never stretched.
      if (id === 'middle') src = coverCrop(src, w, h);
      const piece = { id, x, y, w, h, src };
      // The four corners are rounded as the board's own corners are.
      if (i !== 1 && j !== 1) piece.round = sl.radius * scale;
      out.push(piece);
    }
  }
  for (const p of sl.props) {
    const [px, py, pw, ph] = p.src;
    const w = pw * scale, h = ph * scale;
    let x, y;
    if (p.at === 'bl') { x = rect.x + (px - X0) * scale; y = rect.y + rect.h - (Y1 - py) * scale; }
    else if (p.at === 'br') { x = rect.x + rect.w - (X1 - px) * scale; y = rect.y + rect.h - (Y1 - py) * scale; }
    else { x = rect.x - (X0 - px) * scale; y = rect.y + rect.h / 2 - h / 2; }
    out.push({ id: p.id, x, y, w, h, src: p.src, prop: true, ...(p.mask ? { mask: p.mask } : {}) });
  }
  return out;
}

// The biggest part of the picture box [x, y, w, h] with the shape of a w x h
// target, centred in it: scaled as one onto the target, it is never stretched.
export function coverCrop([x, y, sw, sh], w, h) {
  if (w <= 0 || h <= 0) return [x, y, sw, sh];
  const k = Math.min(sw / w, sh / h);
  const cw = w * k, ch = h * k;
  return [x + (sw - cw) / 2, y + (sh - ch) / 2, cw, ch];
}

// A piece's CSS: its box, and the picture (`art`: { width, height }) sized and
// moved so that the piece's src fills it.
export function pieceStyle(p, art) {
  const kx = p.w / p.src[2], ky = p.h / p.src[3];
  const f = (v) => `${Math.round(v * 100) / 100}px`;
  const style = {
    left: f(p.x), top: f(p.y), width: f(p.w), height: f(p.h),
    backgroundSize: `${f(art.width * kx)} ${f(art.height * ky)}`,
    backgroundPosition: `${f(-p.src[0] * kx)} ${f(-p.src[1] * ky)}`,
  };
  const CORNER = { tl: 'borderTopLeftRadius', tr: 'borderTopRightRadius', bl: 'borderBottomLeftRadius', br: 'borderBottomRightRadius' };
  if (p.round) style[CORNER[p.id]] = f(p.round);
  if (p.mask) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${p.src[2]} ${p.src[3]}" preserveAspectRatio="none"><path fill="#000" fill-rule="evenodd" d="${p.mask}"/></svg>`;
    style.maskImage = style.webkitMaskImage = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    style.maskSize = style.webkitMaskSize = '100% 100%';
  }
  return style;
}

// PR C (C6): the takhti page's letter card, a small cream clay card with the
// letter and one picture. Since the takhti lies on its side the card stands on
// its writing surface, at the left end (Urdu starts at the right), halfway down;
// `left`: the button column, which a phone's surface reaches under. `share`: its
// width, as a share of the surface's, from `min` to `max` px; `ratio`: height /
// width. null on a surface under `least` px wide: no room.
export const LETTER_CARD = { max: 190, min: 88, gap: 14, ratio: 1.3, share: 0.17, least: 420 };
export function letterCardBox(board, left = 0, c = LETTER_CARD) {
  const f = board.surface;
  if (f.w < c.least) return null;
  const w = Math.min(c.max, Math.max(c.min, f.w * c.share));
  const h = Math.min(w * c.ratio, f.h * 0.5);
  return { x: Math.max(f.x, left) + c.gap, y: f.y + (f.h - h) / 2, w, h };
}
