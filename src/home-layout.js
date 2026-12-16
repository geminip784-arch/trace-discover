// home-layout.js — pure functions only. No DOM, no storage, no audio.
// Slice H2: the clay home (it replaces Slice H1's meadow, and the screen keeps
// its name 'shelf'): the four places (Learn, Play, Explore and My Deen) on the
// home background, the logo, Jugnu and the Today button. Where each piece sits
// on a w x h screen, in CSS px. src/screens.js draws them; tests/home-layout.test.js
// checks every size the device check uses (and many more): every tap target at
// least 88 px (the places at least 200 px on the 1280 x 800 tablet), no two tap
// targets overlapping, nothing under the button column or the music corner,
// nothing off the screen.
//
// Two layouts:
//  - a tablet or an iPad (the screen is not short, render.js isShort): the
//    arrangement drawn for 1280 x 800. A piece's centre keeps its place as a
//    share of the field (the screen right of the button column) across and of
//    the screen down, and its size grows or shrinks with the screen (`k`), so
//    home works on the Galaxy Tab in Chrome (1280 x 626), installed
//    (1280 x 800) and on iPads (4:3).
//  - a phone held sideways (a short screen): the four places in a row, below
//    the music corner, and Jugnu and Today under them. No logo: there is no
//    room. A narrow window (under COMPACT_W) uses it too.

import { isShort, MUSIC_CORNER } from './render.js';
import { PLACES_ART } from '../data/rooms.js';

export const TARGET = 88;
// The places on the 1280 x 800 tablet: big, easy targets.
export const PLACE_MIN = 200;
// The button column on the left (16 + 96), with room: no piece starts left of it.
export const COLUMN = 124;
// The design screen (the installed Galaxy Tab) and its field (COLUMN to 16 px from the right).
export const DESIGN = { w: 1280, h: 800, right: 16 };
// The background's focal point (data/art-assets.js SCENES, home-background):
// the CSS object-position that keeps the ground in view.
export const HOME_FOCAL = { x: 0.5, y: 0.75 };

// The four places, in the order she meets them (left to right); each opens its room (src/rooms.js ROOM_IDS).
export const PLACE_IDS = ['learn', 'play', 'explore', 'deen'];

// The art for each piece (the places: data/rooms.js, cut by `npm run art:rooms`;
// the rest: the A1 manifest; the test checks them).
export const HOME_ART = {
  background: 'assets/art/scenes/home-background.webp',
  logo: 'assets/art/ui/logo-little-lanterns.webp',
  jugnu: 'assets/art/jugnu/jugnu-wave.webp',
  jugnuCheer: 'assets/art/jugnu/jugnu-cheer.webp',
  jugnuThink: 'assets/art/jugnu/jugnu-think.webp',
  today: 'assets/art/ui/btn-today.webp',
  ...Object.fromEntries(PLACE_IDS.map((id) => [id, PLACES_ART[id].file])),
};
// A child's clay animal (src/children.js ANIMALS): the switch-child button's picture.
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
//   place    one of the four clay places: opens its room
//   today    the Today button: today's first due letter (or Jugnu cheers)
//   jugnu    Jugnu: a cheer, nothing else
//   art      decoration only (the logo): taps go through
export const HOME_PIECES = [
  { id: 'logo', kind: 'art' },
  ...PLACE_IDS.map((id) => ({ id, kind: 'place' })),
  { id: 'jugnu', kind: 'jugnu' },
  { id: 'today', kind: 'today' },
];
export const isTappable = (piece) => piece.kind !== 'art';

// A place's box keeps its picture's shape: `w` across, as tall as the picture says.
const placeBox = (id, x, y, w) => {
  const [pw, ph] = PLACES_ART[id].size;
  return { x, y, w, h: Math.round((w * ph) / pw) };
};

// The 1280 x 800 design: each piece's box { x, y, w, h } in design px. The
// logo top left beside the switch button; the four places stand on the
// meadow in a gentle zigzag (the school up the hill on the left, the
// playground down on the path, the globe up, the mosque down on the right);
// Jugnu under the school; Today bottom right.
export const DESIGN_BOXES = {
  logo: { x: 140, y: 12, w: 340, h: 162 }, // the plaque logo, 1280 x 610
  learn: placeBox('learn', 150, 290, 250),
  play: placeBox('play', 430, 430, 300),
  explore: placeBox('explore', 750, 270, 250),
  deen: placeBox('deen', 1020, 370, 220),
  jugnu: { x: 190, y: 600, w: 110, h: 152 },
  today: { x: 1144, y: 664, w: 120, h: 120 },
};

// The tablet layout on a w x h screen. Each piece keeps its centre's share of
// the field across and of the screen down and scales by k; a tap target never
// shrinks under TARGET.
function tabletLayout(w, h) {
  const k = Math.min(w / DESIGN.w, h / DESIGN.h);
  const field = { x: COLUMN, w: w - COLUMN - DESIGN.right };
  const designField = DESIGN.w - COLUMN - DESIGN.right;
  const boxes = {};
  for (const p of HOME_PIECES) {
    const d = DESIGN_BOXES[p.id];
    const cx = field.x + ((d.x + d.w / 2 - COLUMN) / designField) * field.w;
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

// The phone layout: the four places in a row of `s` px squares, from the
// button column to the right edge, below the music corner (a short screen has
// music top right; on a very short one, left of it), centred in the room above the bottom row; the bottom row:
// Jugnu on the left, Today on the right (BUTTON px).
export const PHONE = { top: 8, bottom: 8, right: 8, gap: 8, button: 96 };
function phoneLayout(w, h) {
  const a = PHONE;
  const rowY = h - a.bottom - a.button;           // the bottom row's top
  // Too short for that (under about 330 px): the row starts at the top, left of the music corner.
  const below = !isShort(h) || rowY - a.gap - MUSIC_CORNER.h >= TARGET;
  const top = isShort(h) && below ? MUSIC_CORNER.h : a.top;
  const x1 = below ? w - a.right : w - MUSIC_CORNER.w;
  const s = Math.max(TARGET, Math.min(220, (x1 - COLUMN - 3 * a.gap) / 4, rowY - a.gap - top));
  const gap = Math.min(40, (x1 - COLUMN - 4 * s) / 3);
  const start = COLUMN + (x1 - COLUMN - 4 * s - 3 * gap) / 2;
  const y = top + Math.max(0, (rowY - a.gap - top - s) / 2);
  const boxes = {};
  PLACE_IDS.forEach((id, i) => { boxes[id] = { x: start + i * (s + gap), y, w: s, h: s }; });
  boxes.jugnu = { x: COLUMN, y: rowY, w: a.button, h: a.button };
  boxes.today = { x: w - a.right - a.button, y: rowY, w: a.button, h: a.button };
  return { phone: true, k: s / DESIGN_BOXES.learn.w, boxes };
}

// Where every piece goes on a w x h screen: { phone, k, boxes: { id: box } }.
// A piece with no box (the logo on a phone) is not drawn. A narrow window that
// is not short (under COMPACT_W wide: not a device she uses, but a small
// browser window) gets the phone's rows too.
export const COMPACT_W = 940;
export function homeLayout(w, h) {
  return isShort(h) || w < COMPACT_W ? phoneLayout(w, h) : tabletLayout(w, h);
}

// The zoom into a tapped place (Slice H1): the whole home grows from the
// place's centre until it is about half the screen's height, then its room
// opens. Returns { ox, oy, scale } for the CSS transform.
export const ZOOM_MS = 650;
export function zoomInto(box, w, h) {
  const scale = Math.min(4, Math.max(1.6, (0.5 * h) / box.h));
  return { ox: box.x + box.w / 2, oy: box.y + box.h / 2, scale };
}
