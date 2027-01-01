// home-layout.js — pure functions only. No DOM, no storage, no audio.
// PR B (home v2): the clay home is one painting, home-scene (the screen keeps
// its name 'shelf' inside the app). Its five objects are cut out of the
// painting itself (data/rooms.js HOME_ART, by `npm run art:rooms`): the school
// (Learn), the swings (Play), the globe (Explore), the mosque (My Deen) and the
// lantern (Today). Each is taken by its own shape, as in the rooms.
//
// homeLayout(w, h) says where everything sits on a w x h screen, in CSS px:
//  - fit { s, x, y }: the painting, full-bleed (cover), slid (homeFit) so all
//    five objects stay on screen (at most a sliver, KEEP, of any one's shape
//    cut by the edge: the painting is wider than a 16:10 screen) and clear of
//    the corner buttons, as near its focal point (HOME_FOCAL) as it can. Only
//    if no slide works does it shrink (src/rooms.js fitPicture, letterboxed
//    over a blurred copy), never an object under 88 px;
//  - objects { id: box }: each object's box on screen;
//  - jugnu: Jugnu on the grass bottom left, on no object;
//  - logo: top left in the sky, beside the switch button, on no object (none
//    when there is no room, as on a phone held sideways);
//  - disc { x, y, r }: today's letter on a soft cream disc over the lantern's glass.
// tests/home-layout.test.js checks every size the device check uses and a sweep of many more.

import { isShort, musicBox } from './render.js';
import { fitPicture, toScreen, decodeShape, TARGET, COLUMN, columnFor, minTarget, shortTap, cutoutWidth } from './rooms.js';
import { HOME_ART as SCENE } from '../data/rooms.js';

export { TARGET, COLUMN };
export const PLACE_IDS = ['learn', 'play', 'explore', 'deen'];
export const OBJECT_IDS = [...PLACE_IDS, 'today'];
export const SCENE_ART = SCENE;

// The other art on home (the A1 manifest; the test checks them).
export const HOME_ART = {
  scene: SCENE.backdrop,
  logo: 'assets/art/ui/logo-little-lanterns.webp',
  jugnu: 'assets/art/jugnu/jugnu-wave.webp',
  jugnuCheer: 'assets/art/jugnu/jugnu-cheer.webp',
  jugnuThink: 'assets/art/jugnu/jugnu-think.webp',
  jugnuSleep: 'assets/art/jugnu/jugnu-sleep.webp', // the goodnight (src/goodnight.js)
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

// The lantern's glass in the painting (picture px, measured on home-scene at
// 1920 wide): today's letter sits on a cream disc there.
export const LANTERN_GLASS = { x: 1648, y: 712, r: 50 };

// Jugnu (his wave picture is 110 x 152) and the logo (1280 x 610).
const JUGNU_RATIO = 152 / 110;
const LOGO_RATIO = 610 / 1280;
export const JUGNU = { max: 150, share: 0.19, margin: 12 };
export const LOGO = { max: 340, min: 150, y: 12 };
// The corner buttons (index.html): the switch child top left, music bottom left
// (a short screen: top right). Home has no back button.
// PR G: on a short screen both are the slim columns' buttons (src/rooms.js SHORT_SIZES).
export function cornerButtons(w, h) {
  return isShort(h)
    ? [{ x: 8 + cutoutWidth(), y: 8, w: shortTap(h), h: shortTap(h) }, { x: w - musicBox(h).w, y: 0, w: musicBox(h).w, h: musicBox(h).h }]
    : [{ x: 16, y: 16, w: 96, h: 96 }, { x: 16, y: h - 112, w: 96, h: 96 }];
}

const shapes = Object.fromEntries(SCENE.objects.map((o) => [o.id, { ...o, shape: decodeShape(o.shape) }]));
const hits = (a, b, slack = 0) => a.x + a.w - slack > b.x && b.x + b.w - slack > a.x && a.y + a.h - slack > b.y && b.y + b.h - slack > a.y;

// Does a screen box touch any object's shape (its cells, not its box)? The id, or null.
export function onObject(box, fit, pad = 6) {
  const b = { x: box.x - pad, y: box.y - pad, w: box.w + 2 * pad, h: box.h + 2 * pad };
  const cell = SCENE.cell * fit.s;
  for (const o of Object.values(shapes)) {
    const ob = toScreen(fit, o.box);
    if (!hits(b, ob)) continue;
    const { cols, rows, on } = o.shape;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (on[r * cols + c] && hits(b, { x: ob.x + c * cell, y: ob.y + r * cell, w: cell, h: cell })) return o.id;
    }
  }
  return null;
}

// Jugnu: on the grass bottom left, right of the button column; slides right
// (and then shrinks, never under TARGET, or minTarget on a short screen) until he is on no object.
function placeJugnu(w, h, fit) {
  const buttons = cornerButtons(w, h);
  const least = minTarget(h) * JUGNU_RATIO;
  for (let jh = Math.min(JUGNU.max, Math.max(least, h * JUGNU.share)); jh >= least - 0.5; jh -= 8) {
    const jw = jh / JUGNU_RATIO;
    const y = h - jh - JUGNU.margin;
    for (let x = columnFor(h); x + jw <= w - JUGNU.margin; x += 16) {
      const box = { x, y, w: jw, h: jh };
      if (!onObject(box, fit) && !buttons.some((b) => hits(box, b))) return box;
    }
  }
  return null;
}

// The logo: top left beside the switch button, as big as fits above the objects.
function placeLogo(w, h, fit) {
  if (isShort(h)) return null;
  const k = Math.min(w / 1280, h / 800);
  for (let lw = LOGO.max * k; lw >= LOGO.min; lw -= 10) {
    const box = { x: columnFor(h), y: LOGO.y, w: lw, h: lw * LOGO_RATIO };
    if (box.x + box.w <= w - 16 && !onObject(box, fit, 2)) return box;
  }
  return null;
}

// The painting's focal point: the share of it across and down that the screen's
// centre would show, if nothing else mattered (the middle of the five objects).
export const HOME_FOCAL = { x: 0.51, y: 0.55 };
// At least this share of each object's shape stays on screen.
export const KEEP = 0.95;

// Each object's shape cells, counted per column and per row (picture px).
const histograms = Object.values(shapes).map((o) => {
  const { cols, rows, on } = o.shape;
  const [bx, by] = o.box;
  const col = new Array(cols).fill(0), row = new Array(rows).fill(0);
  let n = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (on[r * cols + c]) { col[c]++; row[r]++; n++; }
  return { id: o.id, bx, by, col, row, n };
});
// The share of each object's cells cut off by the screen's left and right
// edges (x) or top and bottom (y), for a picture at offset `off`, scale s.
function lost(hist, key, base, off, s, len) {
  const cell = SCENE.cell;
  let cut = 0;
  hist[key].forEach((k, i) => {
    const a = off + (hist[base] + i * cell) * s, b = a + cell * s;
    if (a < 0 || b > len) cut += k;
  });
  return cut / hist.n;
}

export function homeFit(w, h) {
  const [W, H] = SCENE.size;
  const cover = Math.max(w / W, h / H);
  const buttons = cornerButtons(w, h);
  for (let s = cover; s > 0.05; s *= 0.985) {
    const fit = fitAt(w, h, s, buttons);
    if (fit) return fit;
  }
  return fitPicture(w, h, SCENE.size, SCENE.objects.map((o) => o.box));
}
// The offset at scale s nearest the focal point that keeps every object (KEEP)
// on screen and off the corner buttons, or null. Under cover, the picture may
// not fill the screen one way: its offsets then run from 0 to the gap.
function fitAt(w, h, s, buttons) {
  const [W, H] = SCENE.size;
  const span = (len, total) => {
    const lo = Math.min(0, len - total * s), hi = Math.max(0, len - total * s);
    const out = [];
    for (let o = hi; o >= lo - 0.5; o -= 2) out.push(Math.max(o, lo));
    return out;
  };
  const xs = span(w, W), ys = span(h, H);
  const fx = w / 2 - HOME_FOCAL.x * W * s, fy = h / 2 - HOME_FOCAL.y * H * s;
  // Each offset's loss per object across and down; then pairs, nearest the focal point first.
  const lx = xs.map((x) => histograms.map((g) => lost(g, 'col', 'bx', x, s, w)));
  const ly = ys.map((y) => histograms.map((g) => lost(g, 'row', 'by', y, s, h)));
  const pairs = [];
  xs.forEach((x, i) => ys.forEach((y, j) => {
    if (histograms.every((_, k) => lx[i][k] + ly[j][k] <= 1 - KEEP)) pairs.push({ x, y, d: Math.hypot(x - fx, y - fy) });
  }));
  pairs.sort((a, b) => a.d - b.d);
  for (const p of pairs) {
    const fit = { s, x: p.x, y: p.y };
    if (!buttons.some((b) => onObject(b, fit, 4))) return fit;
  }
  return null;
}

// The lantern's glass in its own cut-out (a share of the Today object's box):
// where the disc goes when the lantern stands in the phone row.
const TODAY_BOX = SCENE.objects.find((o) => o.id === 'today').box;
const GLASS_IN = { x: (LANTERN_GLASS.x - TODAY_BOX[0]) / TODAY_BOX[2], y: (LANTERN_GLASS.y - TODAY_BOX[1]) / TODAY_BOX[3], r: LANTERN_GLASS.r / TODAY_BOX[3] };

export function homeLayout(w, h) {
  const fit = homeFit(w, h);
  const objects = Object.fromEntries(SCENE.objects.map((o) => [o.id, toScreen(fit, o.box)]));
  const jugnu = placeJugnu(w, h, fit);
  const big = Object.values(objects).every((b) => Math.min(b.w, b.h) >= minTarget(h));
  if (!big || !jugnu) return phoneLayout(w, h);
  const g = LANTERN_GLASS;
  const disc = { x: fit.x + g.x * fit.s, y: fit.y + g.y * fit.s, r: g.r * fit.s };
  const cover = fit.s >= Math.max(w / SCENE.size[0], h / SCENE.size[1]) - 1e-9;
  return { mode: 'scene', fit, cover, objects, jugnu, logo: placeLogo(w, h, fit), disc };
}

// A screen too small for the painting (a small phone held sideways: its
// objects would go under 88 px or under the corner buttons): the four places'
// cut-outs in a row of `s` px squares below the music corner, Jugnu bottom
// left and the lantern bottom right, over the painting blurred. No logo.
export const PHONE = { top: 8, bottom: 8, right: 8, gap: 8 };
function phoneLayout(w, h) {
  const a = PHONE;
  // Jugnu bottom left and the lantern bottom right, each at least minTarget wide.
  const T = minTarget(h), COL = columnFor(h), M = musicBox(h);
  const jugnu = { x: COL, y: h - a.bottom - T * JUGNU_RATIO, w: T, h: T * JUGNU_RATIO };
  const tw = T, th = (T * TODAY_BOX[3]) / TODAY_BOX[2];
  const today = { x: w - a.right - tw, y: h - a.bottom - th, w: tw, h: th };
  // The row: above Jugnu, left of the lantern, below the music corner (on a
  // very short screen, beside it).
  const bottom = jugnu.y - a.gap;
  const below = !isShort(h) || bottom - M.h >= T;
  const top = isShort(h) && below ? M.h : a.top;
  const x1 = Math.min(today.x - a.gap, below ? w : w - M.w);
  const s = Math.max(T, Math.min(220, (x1 - COL - 3 * a.gap) / 4, bottom - top));
  const gap = Math.max(a.gap, Math.min(40, (x1 - COL - 4 * s) / 3));
  const start = COL + Math.max(0, (x1 - COL - 4 * s - 3 * gap) / 2);
  const y = top + Math.max(0, (bottom - top - s) / 2);
  const objects = {};
  PLACE_IDS.forEach((id, i) => { objects[id] = { x: start + i * (s + gap), y, w: s, h: s }; });
  objects.today = today;
  const disc = { x: today.x + GLASS_IN.x * tw, y: today.y + GLASS_IN.y * th, r: GLASS_IN.r * th };
  return { mode: 'row', fit: null, cover: false, objects, jugnu, logo: null, disc };
}

// The zoom into a tapped object (Slice H1): the whole home grows from the
// object's centre until it is about half the screen's height, then its room
// opens. Returns { ox, oy, scale } for the CSS transform.
export const ZOOM_MS = 650;
export function zoomInto(box, w, h) {
  const scale = Math.min(4, Math.max(1.6, (0.5 * h) / box.h));
  return { ox: box.x + box.w / 2, oy: box.y + box.h / 2, scale };
}

// ---- the front door (PR B): the painting front-door full-bleed ----
// doorLayout(n, w, h): the painting covers the screen (its bottom, the path,
// always in view; the roof may be cut), the children's n tiles sit on the path
// in the bottom third (when they would be too small there, under the step's
// top or higher: never under TILES.min on a tablet, TARGET on a phone), Jugnu stands left of the step, and `doorway` is the point
// the zoom goes into. Picture px of the painting at 1920 wide, measured.
export const DOOR_ART = {
  closed: 'assets/art/backdrops/front-door.webp',
  open: 'assets/art/backdrops/front-door-open.webp',
  size: [1920, 1051],
  step: { x: 685, y: 760, w: 552, h: 87 },
  doorway: { x: 960, y: 480 },
};
export const DOOR_TILES = { min: 160, max: 220, gap: 24, left: 136, right: 24, bottom: 20 };
export function doorLayout(n, w, h) {
  const [W, H] = DOOR_ART.size;
  const s = Math.max(w / W, h / H);
  const fit = { s, x: (w - W * s) / 2, y: h - H * s };
  const P = (x, y) => ({ x: fit.x + x * s, y: fit.y + y * s });
  const st = DOOR_ART.step;
  const stepTop = P(st.x, st.y).y, stepBottom = P(st.x, st.y + st.h).y, stepLeft = P(st.x, 0).x;
  const count = Math.max(1, n);
  const t = DOOR_TILES;
  const roomW = w - t.left - t.right;
  const grid = (top) => {
    const roomH = h - t.bottom - top;
    let best = null;
    for (let rows = 1; rows <= 2; rows++) {
      const cols = Math.ceil(count / rows);
      if (rows > 1 && cols * (rows - 1) >= count) continue; // an empty row
      const size = Math.floor(Math.min(t.max, (roomW - (cols - 1) * t.gap) / cols, (roomH - (rows - 1) * t.gap) / rows));
      if (!best || size > best.size) best = { size, cols, rows, gap: t.gap, top };
    }
    return best;
  };
  // The bottom third, below the step; then higher only if the tiles would be too small.
  const want = isShort(h) ? minTarget(h) : t.min;
  let g = null;
  for (const top of [Math.max((2 * h) / 3, stepBottom + 8), (2 * h) / 3, Math.min((2 * h) / 3, stepTop), h / 2, 24]) {
    g = grid(top);
    if (g.size >= want) break;
  }
  const width = g.cols * g.size + (g.cols - 1) * g.gap, height = g.rows * g.size + (g.rows - 1) * g.gap;
  const tiles = { ...g, x: t.left + (roomW - width) / 2, y: g.top + (h - t.bottom - g.top - height) / 2, w: width, h: height };
  // Jugnu: left of the step, standing on the path at its level (above the tiles if they reach up there).
  const jh = Math.max(minTarget(h), Math.min(170, h * 0.22));
  const jw = jh / JUGNU_RATIO;
  const jx = Math.max(columnFor(h), stepLeft - jw - 16);
  const besideTiles = jx + jw <= tiles.x || jx >= tiles.x + tiles.w;
  const jy = besideTiles ? stepBottom - jh : Math.min(stepBottom - jh, tiles.y - jh - 4);
  const jugnu = { x: jx, y: Math.max(8, jy), w: jw, h: jh };
  // No room for him above the tiles (many children on a small phone): he waits inside.
  const clear = jugnu.y + jugnu.h <= tiles.y || jugnu.x + jugnu.w <= tiles.x || jugnu.x >= tiles.x + tiles.w;
  return { fit, tiles, jugnu: clear ? jugnu : null, doorway: P(DOOR_ART.doorway.x, DOOR_ART.doorway.y) };
}
