// tools/art/adjust.js — pure: the per-picture fixes and measurements of Slice A2.
// No packages: tested in tests/art-adjust.test.js, used by tools/art.js.
//   - outputName: a raw file's name -> its asset name ("room-learn.png.jpg" -> "room-learn")
//   - measureBoard: the writing surface (and the frame round it) of a clay board
//   - centreBox: the middle share of a box (the swatches' edges are shadowed)
//   - liftTable / applyTable / meanLuma: the same brightness lift for several rooms
//   - addContactShadow: a soft shadow under a cut-out's feet
//   - medianColor: the median colour of a box (the classroom wall)
// Every image here is a plain array, row-major, RGB (3 channels) unless it says RGBA.

// "room-learn.png.jpg" -> "room-learn"; "story-Prophet_Nuh_A.S-flood.jpg" ->
// "story-Prophet_Nuh_A.S-flood" (only the picture extensions go: the ".S" stays).
export const outputName = (file) => file.replace(/(\.(png|jpe?g|webp))+$/i, '');

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const quantile = (arr, q) => { const s = [...arr].sort((a, b) => a - b); return s[clamp(Math.round(q * (s.length - 1)), 0, s.length - 1)]; };

// Walk from (x, y) by (dx, dy) while test(x, y) holds; a run of at most `gap`
// failing pixels is stepped over (a crumb of clay, a scratch). Returns the last
// pixel that passed.
function walk(test, w, h, x, y, dx, dy, gap = 0) {
  let last = [x, y];
  let miss = 0;
  for (let cx = x + dx, cy = y + dy; cx >= 0 && cy >= 0 && cx < w && cy < h; cx += dx, cy += dy) {
    if (test(cx, cy)) { last = [cx, cy]; miss = 0; } else if (++miss > gap) break;
  }
  return last;
}

// A clay board's writing surface: the largest upright rectangle of surface
// colour round `seed` ([x, y], px), found by walking out along many rows and
// columns through its middle and keeping the innermost edges (so the rounded
// corners and any wobble of the clay stay outside it). `inset` (share of the
// surface's size) then keeps clear of the soft shadow along the frame.
// The frame: walking on outward from the surface's edges while the pixels are
// frame colour (`isFrame`), stepping over gaps up to `gap` px (the hole in the
// takhti's handle). `span`: the share of the surface the rows and columns cover. `frameSides` says which sides are walked; the others get
// the thickness measured on the left and right (the takhti stands on a bench
// of the same clay, so its bottom is not walked).
// rgb: Uint8Array(w*h*3). isSurface, isFrame: (r, g, b) => boolean.
// Returns { surface: [x, y, w, h], frame: [x, y, w, h] } in px.
export function measureBoard(rgb, w, h, { seed, isSurface, isFrame, inset = 0.01, gap = 0, frameSides = ['top', 'right', 'bottom', 'left'], span = 0.7 }) {
  const px = (x, y) => { const o = (y * w + x) * 3; return [rgb[o], rgb[o + 1], rgb[o + 2]]; };
  const surf = (x, y) => isSurface(...px(x, y));
  const frm = (x, y) => isFrame(...px(x, y));
  const [sx, sy] = seed.map(Math.round);
  if (!surf(sx, sy)) throw new Error('measureBoard: the seed is not on the writing surface');
  const smallGap = Math.max(2, Math.round(Math.min(w, h) * 0.004));
  // A rough box from the seed's own row and column.
  let x0 = walk(surf, w, h, sx, sy, -1, 0, smallGap)[0], x1 = walk(surf, w, h, sx, sy, 1, 0, smallGap)[0];
  let y0 = walk(surf, w, h, sx, sy, 0, -1, smallGap)[1], y1 = walk(surf, w, h, sx, sy, 0, 1, smallGap)[1];
  // Then many rows and columns through its middle (`span`, 70%): the innermost
  // edges (10th percentile). A wider span also finds things lying on the
  // surface near its edge (the chalk and the eraser on the blackboard's ledge).
  const lines = 25;
  const lefts = [], rights = [], tops = [], bottoms = [];
  for (let i = 0; i < lines; i++) {
    const t = (1 - span) / 2 + (span * i) / (lines - 1);
    const ry = Math.round(y0 + t * (y1 - y0)), cx = Math.round(x0 + t * (x1 - x0));
    if (surf(sx, ry)) { lefts.push(walk(surf, w, h, sx, ry, -1, 0, smallGap)[0]); rights.push(walk(surf, w, h, sx, ry, 1, 0, smallGap)[0]); }
    if (surf(cx, sy)) { tops.push(walk(surf, w, h, cx, sy, 0, -1, smallGap)[1]); bottoms.push(walk(surf, w, h, cx, sy, 0, 1, smallGap)[1]); }
  }
  x0 = quantile(lefts, 0.9); x1 = quantile(rights, 0.1); y0 = quantile(tops, 0.9); y1 = quantile(bottoms, 0.1);
  const ix = Math.round((x1 - x0) * inset), iy = Math.round((y1 - y0) * inset);
  const surface = [x0 + ix, y0 + iy, x1 - x0 + 1 - 2 * ix, y1 - y0 + 1 - 2 * iy];

  // The frame: from the surface's true edge outward, along the middle row or column.
  const mx = Math.round((x0 + x1) / 2), my = Math.round((y0 + y1) / 2);
  const out = (x, y, dx, dy) => {
    // Step off the surface first (its edge and the frame's inner shadow), then over the frame.
    let [cx, cy] = walk((a, b) => !frm(a, b), w, h, x, y, dx, dy, 0);
    cx += dx; cy += dy;
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) return [clamp(cx, 0, w - 1), clamp(cy, 0, h - 1)];
    return walk(frm, w, h, cx, cy, dx, dy, gap);
  };
  const side = {
    left: out(x0, my, -1, 0)[0],
    right: out(x1, my, 1, 0)[0],
    top: out(mx, y0, 0, -1)[1],
    bottom: out(mx, y1, 0, 1)[1],
  };
  const thick = Math.round(((x0 - side.left) + (side.right - x1)) / 2);
  const fx0 = frameSides.includes('left') ? side.left : x0 - thick;
  const fx1 = frameSides.includes('right') ? side.right : x1 + thick;
  const fy0 = frameSides.includes('top') ? side.top : y0 - thick;
  const fy1 = frameSides.includes('bottom') ? side.bottom : y1 + thick;
  const frame = [clamp(fx0, 0, w - 1), clamp(fy0, 0, h - 1), 0, 0];
  frame[2] = clamp(fx1, 0, w - 1) - frame[0] + 1;
  frame[3] = clamp(fy1, 0, h - 1) - frame[1] + 1;
  return { surface, frame };
}

// The middle `share` of a box [x, y, w, h], same centre.
export function centreBox([x, y, bw, bh], share) {
  const w2 = Math.round(bw * share), h2 = Math.round(bh * share);
  return [Math.round(x + (bw - w2) / 2), Math.round(y + (bh - h2) / 2), w2, h2];
}

// Rec. 709 luma (0..255) of an RGB pixel and the mean over an image.
export const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
export function meanLuma(rgb, channels = 3) {
  let s = 0; const n = rgb.length / channels;
  for (let i = 0; i < rgb.length; i += channels) s += luma(rgb[i], rgb[i + 1], rgb[i + 2]);
  return s / n;
}

// A brightness lift as a 256-entry table: a gamma curve, out = 255 (in / 255)^(1 / lift).
// lift 1 changes nothing; above 1 brightens the darks and middles most, and
// never clips the whites (255 stays 255), so a sunny wall is not washed out.
export function liftTable(lift) {
  const t = new Uint8Array(256);
  for (let i = 0; i < 256; i++) t[i] = Math.round(255 * (i / 255) ** (1 / lift));
  return t;
}
export function applyTable(rgb, table, channels = 3) {
  const out = new Uint8Array(rgb);
  for (let i = 0; i < out.length; i += channels) for (let c = 0; c < 3; c++) out[i + c] = table[rgb[i + c]];
  return out;
}
// The one lift (searched to 0.01) that brings `meanBefore` to `target`, given a
// sampler: mean luma after a lift. Used once for the pair of rooms together.
export function liftFor(sample, target, { lo = 1, hi = 3 } = {}) {
  if (sample(lo) >= target) return lo;
  for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (sample(mid) < target) lo = mid; else hi = mid; }
  return Math.round(hi * 100) / 100;
}

// A soft contact shadow under a cut-out (RGBA, w x h): a flat ellipse centred
// under the lowest opaque rows, `width` of the object's width, `height` (share
// of its height) tall, blurred, in `color` at `opacity`. The picture grows
// downward by `room` (share of its height) so the shadow has somewhere to go;
// the shadow sits under the object (alpha "over" compositing). Returns
// { rgba, w, h } with the new height.
export function addContactShadow(rgba, w, h, { width = 0.7, height = 0.07, room = 0.06, opacity = 0.42, color = [92, 62, 30], feet = 0.04 } = {}) {
  // The object's box and the centre of its lowest rows (its feet).
  let top = h, bottom = -1, left = w, right = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (rgba[(y * w + x) * 4 + 3] > 128) {
    if (y < top) top = y; if (y > bottom) bottom = y; if (x < left) left = x; if (x > right) right = x;
  }
  if (bottom < 0) return { rgba: new Uint8ClampedArray(rgba), w, h };
  const band = Math.max(1, Math.round((bottom - top) * feet));
  let sx = 0, n = 0, fl = w, fr = -1;
  for (let y = bottom - band; y <= bottom; y++) for (let x = 0; x < w; x++) if (rgba[(y * w + x) * 4 + 3] > 128) { sx += x; n++; if (x < fl) fl = x; if (x > fr) fr = x; }
  const objW = right - left + 1, objH = bottom - top + 1;
  const cx = n ? sx / n : (left + right) / 2;
  const rx = Math.max((fr - fl) / 2 + objW * 0.06, objW * width / 2);
  const ry = Math.max(2, objH * height / 2);
  const cy = bottom - ry * 0.35;
  const extra = Math.round(objH * room);
  const H = h + extra;
  const out = new Uint8ClampedArray(w * H * 4);
  out.set(rgba);
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) {
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
    if (d >= 1) continue;
    const s = opacity * (1 - d) ** 1.6; // soft from the middle out
    const o = (y * w + x) * 4;
    const a = out[o + 3] / 255;
    const A = a + s * (1 - a);
    if (A <= 0) continue;
    for (let c = 0; c < 3; c++) out[o + c] = Math.round((out[o + c] * a + color[c] * s * (1 - a)) / A);
    out[o + 3] = Math.round(A * 255);
  }
  return { rgba: out, w, h: H };
}

// The median colour of a box [x, y, w, h] of an RGB image, as '#rrggbb'.
export function medianColor(rgb, w, [bx, by, bw, bh]) {
  const ch = [[], [], []];
  for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) {
    const o = (y * w + x) * 3; ch[0].push(rgb[o]); ch[1].push(rgb[o + 1]); ch[2].push(rgb[o + 2]);
  }
  return `#${ch.map((c) => quantile(c, 0.5).toString(16).padStart(2, '0')).join('')}`;
}

// Slice A2: a row of `n` poses whose tails or paws overlap (the story animals),
// so the object finder sees fewer than n. `mask` (Uint8Array, w x h) marks
// what is not background. The row is cut at the emptiest column near each of
// the n - 1 even splits (searched within `reach` of a pose's width), and each
// part's box is its marked pixels' extent. Returns n boxes [x, y, w, h], left to right.
export function splitColumns(mask, w, h, n, { reach = 0.4 } = {}) {
  const profile = new Array(w).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) profile[x]++;
  const floor = Math.max(1, Math.round(h * 0.003));
  let x0 = profile.findIndex((v) => v >= floor);
  let x1 = w - 1 - [...profile].reverse().findIndex((v) => v >= floor);
  if (x0 < 0) return [];
  const step = (x1 - x0 + 1) / n;
  const cuts = [x0];
  for (let k = 1; k < n; k++) {
    const want = x0 + k * step;
    let best = Math.round(want), bestV = Infinity;
    for (let x = Math.round(want - reach * step); x <= Math.round(want + reach * step); x++) {
      if (x <= cuts[cuts.length - 1] || x >= x1) continue;
      const v = profile[x] + Math.abs(x - want) * 1e-3; // the emptiest; the nearest of equals
      if (v < bestV) { bestV = v; best = x; }
    }
    cuts.push(best);
  }
  cuts.push(x1 + 1);
  const boxes = [];
  for (let k = 0; k < n; k++) {
    const a = cuts[k], b = cuts[k + 1];
    let top = h, bottom = -1, left = b, right = a - 1;
    for (let y = 0; y < h; y++) for (let x = a; x < b; x++) if (mask[y * w + x]) {
      if (y < top) top = y; if (y > bottom) bottom = y; if (x < left) left = x; if (x > right) right = x;
    }
    boxes.push(bottom < 0 ? [a, 0, b - a, h] : [left, top, right - left + 1, bottom - top + 1]);
  }
  return boxes;
}
