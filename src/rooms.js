// rooms.js — pure functions only. No DOM, no storage, no audio.
// Slice H2: the four clay rooms behind the home's places. What each object in
// a room does, where the room picture sits on any screen, and which object a
// tap lands on (by the object's own cut-out shape, never a plain rectangle).
// The pictures and shapes come from data/rooms.js (written by `npm run art:rooms`).

import { isShort, musicBox } from './render.js';

export const TARGET = 88; // a child's tap target, CSS px (CLAUDE.md)
// PR G: on a short screen (a phone held sideways, render.js SHORT_SCREEN) an
// 88 px button takes a quarter of the height. There:
//  - a round button is drawn `button` px: clamp(min, vh x the height, max), as
//    index.html's clamp(56px, 18dvh, 88px), and takes taps on at least `tap` px
//    (its ::after ring, when it is drawn smaller);
//  - home's objects, the rooms' objects and everything else she taps (tiles,
//    cards, pieces, crayons) are at least `object` px each way;
//  - the buttons stand in a slim column on the left and on the right, `edge`
//    px from the screen's edge and `gap` px apart; what she writes, taps or
//    reads starts `edge` px past a column (shortColumn).
// The device check (tools/device-checks.cjs) uses the same numbers.
// Below SHORT_SCREEN nothing changes: TARGET stays 88.
export const SHORT_SIZES = { button: { min: 56, vh: 0.18, max: 88 }, tap: 64, object: 64, edge: 8, gap: 6 };
const clampTo = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// A round button as drawn, and its tap area, on a short screen `h` px tall.
export const shortButton = (h, z = SHORT_SIZES) => clampTo(z.button.vh * h, z.button.min, z.button.max);
export const shortTap = (h, z = SHORT_SIZES) => Math.max(z.tap, shortButton(h, z));
// A side column's width (the screen's edge to where her room starts) on a short screen.
// On an iPhone held sideways the camera cutout is at one side, and iOS reports its
// width for both: the columns stand past it (setCutout, called by src/cutout.js
// only; 0 on every other screen, and the pictures still fill the whole width).
let cutout = 0;
export const setCutout = (px) => { cutout = Math.max(0, Math.round(px) || 0); };
export const cutoutWidth = () => cutout;
export const shortColumn = (h, z = SHORT_SIZES) => cutout + shortCorner(h, z);
// The same corner's height: the cutout takes width only.
export const shortCorner = (h, z = SHORT_SIZES) => 2 * z.edge + shortTap(h, z);
// The smallest thing she taps on a screen `h` px tall: TARGET, or SHORT_SIZES.object on a short screen.
export const minTarget = (h) => (isShort(h) ? SHORT_SIZES.object : TARGET);

// ---- the cut-out shapes ----
// A shape is a grid of cells (`cell` picture px each) over the object's box,
// one bit per cell, row by row, packed 6 bits to a character of B64.
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function encodeBits(bits) {
  let s = '';
  for (let i = 0; i < bits.length; i += 6) {
    let v = 0;
    for (let k = 0; k < 6; k++) v = (v << 1) | (bits[i + k] ? 1 : 0);
    s += B64[v];
  }
  return s;
}
export function decodeBits(text, n) {
  const bits = new Uint8Array(n);
  for (let i = 0; i < text.length; i++) {
    const v = B64.indexOf(text[i]);
    for (let k = 0; k < 6; k++) if (i * 6 + k < n) bits[i * 6 + k] = (v >> (5 - k)) & 1;
  }
  return bits;
}
// A picture-sized 0/1 mask of an object ({ box: [x, y, w, h] in picture px }) to its cell grid.
// A cell is in the shape when at least `share` of its pixels are.
export function maskToCells(mask, picW, [bx, by, bw, bh], cell, share = 0.25) {
  const cols = Math.ceil(bw / cell), rows = Math.ceil(bh / cell);
  const bits = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let on = 0, all = 0;
    for (let y = by + r * cell; y < Math.min(by + bh, by + (r + 1) * cell); y++) {
      for (let x = bx + c * cell; x < Math.min(bx + bw, bx + (c + 1) * cell); x++) { all++; if (mask[y * picW + x]) on++; }
    }
    bits[r * cols + c] = all && on / all >= share ? 1 : 0;
  }
  return { cols, rows, bits: encodeBits(bits) };
}

// ---- what is in each room ----
// Each object: `go`, what a tap opens (session.js navigate's openObject):
//   abc, urdu, num   that letter board          shapes   Match's shapes set
//   name             her name                   games    the games shelf
//   drawing          the drawing book           world    the world map of Explore (src/explore.js)
//   flip             the flip books (src/flip.js), from the Learn room's toy blocks
//   lessons          the little lessons' bookcase (src/bookshelf.js), from the Learn room or the Play room
//   finds            her collection of finds    surprise a landmark the globe picks (src/explore.js)
//   everyday         the everyday shelf's page (src/everyday.js): the days of the week, day and night, the weather, the seasons
//   soon             not built yet: Jugnu's "coming soon"
// The order is the order she meets them (and the browser checks tap them).
export const ROOM_IDS = ['learn', 'play', 'explore', 'deen'];
export const ROOMS = {
  learn: { blackboard: 'abc', takhti: 'urdu', abacus: 'num', shapes: 'shapes', desk: 'name', blocks: 'flip', books: 'lessons' },
  play: { chest: 'games', easel: 'drawing', storybook: 'soon', books: 'lessons' },
  explore: { frame: 'world', globe: 'surprise', map: 'finds', shelf: 'everyday' },
  deen: { arch: 'soon', mat: 'soon', rehal: 'soon', lantern: 'soon' },
};
// The letter boards behind the Learn room's objects: their due letters make
// the object (and the Learn place at home) glow.
export const BOARD_OBJECTS = { abc: 'blackboard', urdu: 'takhti', num: 'abacus' };

// The games shelf (assets/art/backdrops/games-shelf.webp, 1920 x 1051): one
// cubby per kind of game (src/games.js GAME_KINDS), boxes in picture px.
export const SHELF_ART = { backdrop: 'assets/art/backdrops/games-shelf.webp', size: [1920, 1051] };
const px = (x0, y0, x1, y1) => [Math.round(x0 * 1.5), Math.round(y0 * 1.5), Math.round((x1 - x0) * 1.5), Math.round((y1 - y0) * 1.5)];
export const CUBBIES = [
  { kind: 'match', box: px(262, 285, 440, 415) },   // the mittens: pairs
  { kind: 'path', box: px(445, 285, 630, 415) },    // the train on its track
  { kind: 'sort', box: px(650, 285, 820, 415) },    // the cups
  { kind: 'odd', box: px(845, 285, 1010, 415) },    // the ducks and the boat
  { kind: 'missing', box: px(280, 445, 505, 575) }, // the puzzle
  { kind: 'memory', box: px(515, 445, 745, 575) },  // the cards
  // The bears (765, 445 to 1010, 575) hold no game since Count went to the school's Numbers page.
  // PR E (E5): I spy has no cubby in the painting: a small framed painting and the
  // clay glasses stand on the shelf's top, drawn in code (data/games.js ISPY_SHELF_ART).
  { kind: 'ispy', box: px(553, 113, 753, 260), art: true },
  // Finish the pattern: a row of clay balls, red, blue, red, blue, right of the painting (PATTERN_SHELF_ART).
  { kind: 'pattern', box: px(770, 146, 1030, 262), art: true },
  // The maze adventures: a clay maze stands on the shelf's top, left of the painting (src/quest-art.js QUEST_SHELF_ART).
  { kind: 'quest', box: px(268, 92, 528, 262), art: true },
];

// The find places (src/finds.js PLACES ids), in the order I spy shows them (src/game-list.js).
export const GALLERY_PLACES = ['kitchen', 'living', 'bedroom', 'study', 'garden', 'zoo', 'sea'];

// ---- where the picture sits ----
// The room fills the screen (scaled to cover it, never stretched: cropped
// evenly, or slid a little) unless that would cut a tappable object, or put one
// under a corner button: home at the top left, music at the bottom left (on a
// short screen, music sits top right, render.js MUSIC_CORNER). Then it is
// scaled down just enough, and the strips left over show a blurred copy of the
// room (its own colours). boxes: the targets' boxes [x, y, w, h] in picture px.
// back: the screen shows the back button too, under home (the games shelf, the
// world map), so the top-left corner kept clear reaches below it.
// zoom: how much closer than filling the screen it starts (the bookcase, on a small screen).
// Returns { s, x, y }: the picture's scale and its top-left on screen.
export const COLUMN = 124;     // the button column (as home-layout.js): a target beside a corner button starts right of it
export const CORNER = 120;     // a corner button's height, with room (16 + 96 + 8)
export const BACK_CORNER = { tall: 232, short: 216 }; // home and back, stacked (index.html #back), with room
export const EDGE = 2;         // a target stays whole on screen (this close to the edge at most)
// PR G: the button column's width on a screen `h` px tall: COLUMN, or the slim column on a short screen.
export const columnFor = (h) => (isShort(h) ? shortColumn(h) : COLUMN);
export function fitPicture(w, h, [W, H], boxes, { back = false, zoom = 1 } = {}) {
  const short = isShort(h);
  // PR G: on a short screen the corner buttons are the slim column's (SHORT_SIZES).
  const top = short ? (back ? 2 * SHORT_SIZES.edge + 2 * shortTap(h) + SHORT_SIZES.gap : shortCorner(h)) : back ? BACK_CORNER.tall : CORNER;
  const left = short ? [[0, top]] : [[0, top], [h - CORNER, h]];
  const right = short ? [[0, musicBox(h).h]] : [];
  const COL = columnFor(h);
  const beside = (y0, y1, zones) => zones.some(([a, b]) => y0 < b && y1 > a);
  // Within lo..hi; inside the strip-free range when it can; as near the middle as it can.
  const choose = (lo, hi, len, total, s) => {
    if (lo > hi) return null;
    const mid = (total - len * s) / 2;
    const a = Math.max(lo, Math.min(0, total - len * s)), b = Math.min(hi, Math.max(0, total - len * s));
    return a <= b ? Math.min(b, Math.max(a, mid)) : Math.min(hi, Math.max(lo, mid));
  };
  const cover = Math.max(w / W, h / H);
  for (let s = cover * zoom; ; s *= 0.985) {
    const y = choose(Math.max(...boxes.map((b) => EDGE - b[1] * s)), Math.min(...boxes.map((b) => h - EDGE - (b[1] + b[3]) * s)), H, h, s);
    if (y === null) { if (s < 0.01) return { s, x: 0, y: 0 }; continue; }
    let lo = -Infinity, hi = Infinity;
    for (const [bx, by, bw, bh] of boxes) {
      const y0 = y + by * s, y1 = y0 + bh * s;
      lo = Math.max(lo, (beside(y0, y1, left) ? COL : EDGE) - bx * s);
      hi = Math.min(hi, w - (beside(y0, y1, right) ? musicBox(h).w : EDGE) - (bx + bw) * s);
    }
    const x = choose(lo, hi, W, w, s);
    if (x !== null || s < 0.01) return { s, x: x ?? 0, y };
  }
}

// The part of a target that must be whole on screen and clear of the buttons: all of it, unless it says (`keep`).
export const keepOf = (t) => t.keep ?? t.box;

// A box in picture px to screen px.
export const toScreen = ({ s, x, y }, [bx, by, bw, bh]) => ({ x: x + bx * s, y: y + by * s, w: bw * s, h: bh * s });

// ---- which object a tap is on ----
// target: { id, box, shape? }; shape: { cols, rows, bits } with `cell` px cells
// (decoded once by decodeShape). A tap counts on an object when it is on its
// shape, or within `reach` screen px of it; when nothing's shape is that near,
// a target smaller than TARGET on screen still takes a tap inside a TARGET box
// round its centre; a target with no shape is its box (an ellipse for decor).
// The nearest wins; ties go to the first. Returns the target's id or null.
export const REACH = 14;
export function decodeShape(shape) {
  return { ...shape, on: decodeBits(shape.bits, shape.cols * shape.rows) };
}
function shapeDistance(t, cell, px, py) {
  // Distance in picture px from (px, py) to the nearest cell of the shape (0 inside).
  const [bx, by] = t.box;
  const { cols, rows, on } = t.shape;
  const c = Math.floor((px - bx) / cell), r = Math.floor((py - by) / cell);
  if (c >= 0 && r >= 0 && c < cols && r < rows && on[r * cols + c]) return 0;
  let best = Infinity;
  const R = 4; // cells searched each way
  for (let rr = Math.max(0, r - R); rr <= Math.min(rows - 1, r + R); rr++) {
    for (let cc = Math.max(0, c - R); cc <= Math.min(cols - 1, c + R); cc++) {
      if (!on[rr * cols + cc]) continue;
      const dx = Math.max(bx + cc * cell - px, 0, px - (bx + (cc + 1) * cell));
      const dy = Math.max(by + rr * cell - py, 0, py - (by + (rr + 1) * cell));
      best = Math.min(best, Math.hypot(dx, dy));
    }
  }
  return best;
}
const inEllipse = ([bx, by, bw, bh], px, py) => ((px - bx - bw / 2) / (bw / 2)) ** 2 + ((py - by - bh / 2) / (bh / 2)) ** 2 <= 1;
export function hitTest(targets, fit, cx, cy, { cell = 8, reach = REACH, ellipse = false } = {}) {
  const px = (cx - fit.x) / fit.s, py = (cy - fit.y) / fit.s;
  let best = null, bestD = Infinity;
  for (const t of targets) {
    let d;
    if (t.shape) d = shapeDistance(t, cell, px, py) * fit.s;
    else d = (ellipse ? inEllipse(t.box, px, py) : inBox(t.box, px, py, 0)) ? 0 : Infinity;
    if (d <= reach && d < bestD) { best = t.id; bestD = d; }
  }
  if (best) return best;
  // Small on screen: a TARGET-sized box round its centre.
  for (const t of targets) {
    const b = toScreen(fit, t.box);
    if (b.w >= TARGET && b.h >= TARGET) continue;
    const half = TARGET / 2;
    if (Math.abs(cx - (b.x + b.w / 2)) <= Math.max(half, b.w / 2) && Math.abs(cy - (b.y + b.h / 2)) <= Math.max(half, b.h / 2)) return t.id;
  }
  return null;
}
const inBox = ([bx, by, bw, bh], px, py, m) => px >= bx - m && py >= by - m && px < bx + bw + m && py < by + bh + m;

// A point on screen that is surely on the target (for the browser checks and
// Jugnu's flight): the shape cell nearest the middle of its box.
export function tapPoint(t, fit, cell = 8) {
  const [bx, by, bw, bh] = t.box;
  if (!t.shape) return { x: fit.x + (bx + bw / 2) * fit.s, y: fit.y + (by + bh / 2) * fit.s };
  const { cols, rows, on } = t.shape;
  const mc = (bw / cell) / 2, mr = (bh / cell) / 2;
  let best = null, bestD = Infinity;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!on[r * cols + c]) continue;
    // a cell with all four neighbours on: well inside, not on an edge
    const inside = r > 0 && c > 0 && r < rows - 1 && c < cols - 1 && on[r * cols + c - 1] && on[r * cols + c + 1] && on[(r - 1) * cols + c] && on[(r + 1) * cols + c];
    const d = Math.hypot(c + 0.5 - mc, r + 0.5 - mr) + (inside ? 0 : 1000);
    if (d < bestD) { bestD = d; best = [c, r]; }
  }
  return { x: fit.x + (bx + (best[0] + 0.5) * cell) * fit.s, y: fit.y + (by + (best[1] + 0.5) * cell) * fit.s };
}

// ---- the Learn room's code-drawn labels (PR B) ----
// Drawn by code on the room picture (never painted in): a chalk-white A on the
// blackboard, a dark آ on the takhti, 123 on a small cream tag hung on the
// abacus frame, and her name on the desk's blank name plate. Picture px of
// room-learn at 1920 wide, measured; each label is an SVG with that box as its
// viewBox, so it scales with the picture. screens.js drawRoom draws them.
export const LEARN_LABELS = {
  blackboard: { box: [520, 300, 200, 230], text: 'A', size: 190, color: '#F6F4EA', font: 'latin' },
  takhti: { box: [1088, 530, 160, 190], text: 'آ', size: 150, color: '#3A2A1A', font: 'urdu' },
  // The tag hangs by a string from the frame's top right corner, beside it on the wall.
  // The toy blocks spell cat, left to right: the blue one, the one on top, the yellow one.
  blocks: [{ x: 283, y: 944, text: 'c', size: 74 }, { x: 315, y: 838, text: 'a', size: 88 }, { x: 398, y: 936, text: 't', size: 84 }]
    .map((l) => ({ ...l, color: '#FFF3D6', font: 'latin' })),
  abacus: { box: [1548, 540, 104, 110], tag: { x: 12, y: 40, w: 88, h: 56 }, hook: { x: 8, y: 4 }, text: '123', size: 34, color: '#5A3A1A', font: 'latin' },
};
// The desk's name plate: its cream face.
export const NAME_PLATE = { x: 880, y: 680, w: 222, h: 95, pad: 10, color: '#7A4A16' };
// Her name on the plate (picture px): as big as fits on one line (a letter of
// the app font is about 0.58 of its size wide), her avatar badge at the plate's
// left end when the name still fits beside it at a good size.
export function namePlate(word, { plate = NAME_PLATE, avatar = true } = {}) {
  const n = Math.max(1, [...word].length);
  const innerW = plate.w - 2 * plate.pad, innerH = plate.h - 2 * plate.pad;
  const fitSize = (w) => Math.min(innerH * 0.78, w / (0.58 * n));
  const badge = innerH; // a round badge as tall as the plate's inside
  const withBadge = fitSize(innerW - badge - plate.pad);
  const useBadge = avatar && withBadge >= innerH * 0.42;
  const size = useBadge ? withBadge : fitSize(innerW);
  const textX = useBadge ? plate.x + plate.pad + badge + plate.pad + (innerW - badge - plate.pad) / 2 : plate.x + plate.w / 2;
  return {
    size,
    text: { x: textX, y: plate.y + plate.h / 2 },
    badge: useBadge ? { x: plate.x + plate.pad, y: plate.y + plate.pad, w: badge, h: badge } : null,
  };
}
