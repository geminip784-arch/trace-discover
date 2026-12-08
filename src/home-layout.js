// home-layout.js — pure functions only. No DOM, no storage, no audio.
// Slice H1: the clay meadow home (it replaces the bookshelf). Where each piece
// of the A1 art sits on a w x h screen, in CSS px. src/screens.js draws them;
// tests/home-layout.test.js checks every size the device check uses (and many
// more): every tap target at least 88 px (the sections at least 160 px on the
// 1280 x 800 tablet), no two tap targets overlapping, nothing under the button
// column or the music corner, nothing off the screen.
//
// Two layouts:
//  - a tablet or an iPad (the screen is not short, render.js isShort): the
//    arrangement of the approved mockup, drawn for 1280 x 800. A piece's centre
//    keeps its place as a share of the field (the screen right of the button
//    column), and its size grows or shrinks with the screen (`k`), so the
//    meadow works on the Galaxy Tab in Chrome (1280 x 626), installed
//    (1280 x 800) and on iPads (4:3).
//  - a phone held sideways (a short screen): three rows of pieces, at least
//    88 px, between the button column and the edge, the top row stopping short
//    of the music corner. No tree, logo or sun: there is no room. A narrow
//    window (under COMPACT_W) uses it too.

import { isShort, MUSIC_CORNER } from './render.js';

export const TARGET = 88;
// The sections on the 1280 x 800 tablet (Slice H1: "each at least 160 px").
export const SECTION_MIN = 160;
// The button column on the left (16 + 96), with room: no piece starts left of it.
export const COLUMN = 124;
// The design screen (the installed Galaxy Tab) and its field (COLUMN to 16 px from the right).
export const DESIGN = { w: 1280, h: 800, right: 16 };
// The background's focal point (data/art-assets.js SCENES, home-background):
// the CSS object-position that keeps the ground in view.
export const HOME_FOCAL = { x: 0.5, y: 0.75 };

// The art for each piece (assets/art/manifest.json names; the test checks them).
export const HOME_ART = {
  background: 'assets/art/scenes/home-background.webp',
  logo: 'assets/art/ui/logo-little-lanterns.webp',
  sun: 'assets/art/ui/home-sun.webp',
  tree: 'assets/art/ui/home-tree.webp',
  jugnu: 'assets/art/jugnu/jugnu-wave.webp',
  jugnuCheer: 'assets/art/jugnu/jugnu-cheer.webp',
  abc: 'assets/art/ui/section-slate.webp',
  urdu: 'assets/art/ui/section-takhti.webp',
  num: 'assets/art/ui/section-abacus.webp',
  games: 'assets/art/ui/section-kite-lattu.webp',
  stories: 'assets/art/ui/section-storybook.webp',
  drawing: 'assets/art/ui/btn-drawing.webp',
  world: 'assets/art/ui/btn-world.webp',
  deen: 'assets/art/ui/btn-mydeen.webp',
  today: 'assets/art/ui/btn-today.webp',
  toys: 'assets/art/props/toybox.webp',
};
// Her name book's badge: her chosen animal (src/children.js ANIMALS).
export const avatarArt = (animal) => `assets/art/avatars/avatar-${animal}.webp`;

// The switch-child button's picture (Slice H1): the children's clay animals,
// small and overlapping, so it reads as "us", not as her. Only with two or more
// children (null otherwise: the button then shows a small front door, ICONS.door);
// at most three, in the children's own order. list: src/children.js readChildren().list.
export const US_MAX = 3;
export function usAvatars(list) {
  if (!Array.isArray(list) || list.length < 2) return null;
  return list.slice(0, US_MAX).map((c) => ({ animal: c.animal, color: c.color }));
}

// Every piece: `id`, `kind` and what a tap does.
//   section  one of the five big objects across the meadow: opens its book (session.js BOOKS)
//   button   a round clay button on the bottom row: opens its book, or Today
//   avatar   her animal badge with her name under it: her name book
//   toys     the toy box: her shelf of finds
//   jugnu    Jugnu: a cheer, nothing else
//   sun      the sun: a twinkle, nothing else
//   art      decoration only (the logo, the tree): taps go through
// `book` is the session.js BOOKS id it opens.
export const HOME_PIECES = [
  { id: 'logo', kind: 'art' },
  { id: 'sun', kind: 'sun' },
  { id: 'tree', kind: 'art' },
  { id: 'jugnu', kind: 'jugnu' },
  { id: 'abc', kind: 'section', book: 'abc' },
  { id: 'urdu', kind: 'section', book: 'urdu' },
  { id: 'num', kind: 'section', book: 'num' },
  { id: 'games', kind: 'section', book: 'games' },
  { id: 'stories', kind: 'section', book: 'stories' },
  { id: 'toys', kind: 'toys' },
  { id: 'avatar', kind: 'avatar', book: 'name' },
  { id: 'drawing', kind: 'button', book: 'drawing' },
  { id: 'world', kind: 'button', book: 'world' },
  { id: 'deen', kind: 'button', book: 'deen' },
  { id: 'today', kind: 'button' },
];
export const isTappable = (piece) => piece.kind !== 'art';

// The 1280 x 800 design: each piece's box { x, y, w, h } in design px. The
// sections stand in a gentle zigzag (up, down, up, down, up) across the
// meadow; neighbours share some width but never their height. The tree is the
// hero on the left (34% of the height), with Jugnu beside it.
const S = { w: 190, h: 180 };     // a section's tap box
const UP = 200;                    // the top of the up row
const DOWN = 402;                  // the top of the down row
const X0 = 540;                    // the left edge of the first section
const STEP = (DESIGN.w - DESIGN.right - X0 - S.w) / 4; // 133.5
const B = 120;                     // a round button
const ROW = 660;                   // the top of the bottom row
const BX = DESIGN.w - DESIGN.right; // the right edge of the bottom row
export const DESIGN_BOXES = {
  logo: { x: 440, y: 14, w: 400, h: 157 },
  sun: { x: 1094, y: 14, w: 170, h: 137 },
  tree: { x: 132, y: 300, w: 320, h: 272 },
  jugnu: { x: 412, y: 430, w: 110, h: 152 },
  abc: { x: X0, y: UP, ...S },
  urdu: { x: X0 + STEP, y: DOWN, ...S },
  num: { x: X0 + 2 * STEP, y: UP, ...S },
  games: { x: X0 + 3 * STEP, y: DOWN, ...S },
  stories: { x: X0 + 4 * STEP, y: UP, ...S },
  toys: { x: 140, y: ROW - 4, w: B, h: B + 4 },
  avatar: { x: 274, y: 636, w: 152, h: 148 }, // her badge (the top 74%) and her name under it
  drawing: { x: BX - 4 * B - 3 * 18, y: ROW, w: B, h: B },
  world: { x: BX - 3 * B - 2 * 18, y: ROW, w: B, h: B },
  deen: { x: BX - 2 * B - 18, y: ROW, w: B, h: B },
  today: { x: BX - B, y: ROW, w: B, h: B },
};

// The tablet layout on a w x h screen. Each piece keeps its centre's share of
// the field across and of the screen down (the logo: of the whole width, so it
// stays centred) and scales by k; a tap target never shrinks under TARGET.
function tabletLayout(w, h) {
  const k = Math.min(w / DESIGN.w, h / DESIGN.h);
  const field = { x: COLUMN, w: w - COLUMN - DESIGN.right };
  const designField = DESIGN.w - COLUMN - DESIGN.right;
  const boxes = {};
  for (const p of HOME_PIECES) {
    const d = DESIGN_BOXES[p.id];
    const cxShare = p.id === 'logo' ? (d.x + d.w / 2) / DESIGN.w : (d.x + d.w / 2 - COLUMN) / designField;
    const cx = p.id === 'logo' ? cxShare * w : field.x + cxShare * field.w;
    const cy = ((d.y + d.h / 2) / DESIGN.h) * h;
    let bw = d.w * k;
    let bh = d.h * k;
    if (isTappable(p)) {
      const grow = Math.max(1, TARGET / bw, TARGET / bh);
      bw *= grow;
      bh *= grow;
    }
    boxes[p.id] = { x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh };
  }
  return { phone: false, k, boxes };
}

// The phone layout: three rows of `s` px pieces (TARGET to 120 px).
//   top row:    the ABC, Urdu, 123 and games sections, left of the music corner
//   middle row: the stories book, the toy box, her badge and Jugnu
//   bottom row: Drawing, World, My Deen and Today
// Each row's pieces are spread evenly across its room.
export const PHONE = { top: 8, bottom: 8, right: 8, gap: 8 };
function phoneLayout(w, h) {
  const a = PHONE;
  const right = w - a.right;
  const topRight = w - MUSIC_CORNER.w;
  const rows = [
    { ids: ['abc', 'urdu', 'num', 'games'], x1: topRight },
    { ids: ['stories', 'toys', 'avatar', 'jugnu'], x1: right },
    { ids: ['drawing', 'world', 'deen', 'today'], x1: right },
  ];
  const s = Math.max(TARGET, Math.min(120,
    (h - a.top - a.bottom - 2 * a.gap) / 3,
    (topRight - COLUMN - 3 * a.gap) / 4));
  // The rows: the top one at the top, the bottom one at the bottom, the middle
  // one half way, and never inside the music corner's height.
  const ys = [a.top, 0, h - a.bottom - s];
  ys[1] = Math.max(MUSIC_CORNER.h, (ys[0] + s + ys[2]) / 2 - s / 2);
  const boxes = {};
  rows.forEach((row, r) => {
    const room = row.x1 - COLUMN;
    const n = row.ids.length;
    const gap = Math.min(48, (room - n * s) / (n + 1));
    const start = COLUMN + (room - n * s - (n - 1) * gap) / 2;
    row.ids.forEach((id, i) => { boxes[id] = { x: start + i * (s + gap), y: ys[r], w: s, h: s }; });
  });
  return { phone: true, k: s / B, boxes };
}

// Where every piece goes on a w x h screen: { phone, k, boxes: { id: box } }.
// A piece with no box (the logo, tree and sun on a phone) is not drawn.
// A narrow window that is not short (under COMPACT_W wide: not a device she
// uses, but a small browser window) gets the phone's rows too.
export const COMPACT_W = 940;
export function homeLayout(w, h) {
  return isShort(h) || w < COMPACT_W ? phoneLayout(w, h) : tabletLayout(w, h);
}

// The zoom into a tapped piece (Slice H1, in place of the book opening): the
// whole meadow grows from the piece's centre until the piece is about half the
// screen's height. Returns { ox, oy, scale } for the CSS transform.
export const ZOOM_MS = 650;
export function zoomInto(box, w, h) {
  const scale = Math.min(4, Math.max(1.6, (0.5 * h) / box.h));
  return { ox: box.x + box.w / 2, oy: box.y + box.h / 2, scale };
}
