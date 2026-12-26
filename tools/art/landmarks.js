// tools/art/landmarks.js — pure: Explore's landmark tiles out of their grids (PR K).
// A grid (art/incoming/landmarks-*.jpg) is a row of rounded clay tiles on a cream
// wall. Each tile is kept whole, with its own edges and shadow, in the middle
// of a square of plain wall colour:
//   1. findTiles: the tiles, left to right, by how unlike the wall they are. Where clay is
//      as pale as the wall, the other tiles of the row tell how big a tile is.
//   2. fitWall: the wall's light, as a smooth surface through the bare wall.
//   3. squareTile: the picture divided by that light, so the wall round every
//      tile, from any grid, is the same cream. A shadow is only darker wall, so it
//      stays. Nothing is traced or cut along the clay, so no edge can be lost.
//      The next tile, close by in the row, is left out before its edge.
//   4. skyChroma: how strong a grid's blue skies are. Every grid's colours are
//      scaled so its skies match (LANDMARK_LOOK.sky): the one thing they share.
// Pictures are { data, width, height } of 8-bit RGB. No packages.

import { rgbToLab, rgbToOklch, oklchToRgb, hexToRgb } from './color.js';

export const TILES = {
  detect: 16,        // Lab distance from the wall that counts as tile
  minShare: 0.11,    // a column is a tile's when this share of the row's height is another colour than the wall
  margin: 0.09,      // wall kept round a tile, as a share of its longer side: its shadow fits in it
  clear: 0.03,       // bare wall starts this far from a tile (share of the picture's width)
  join: 0.009,       // a thinner gap than this (share of the width) is inside one tile (a pale tower), not between two
  whole: 1.1,        // two parts that together are no wider than this times the widest part are one tile, split by a pale building
  short: 0.92,       // a tile narrower or lower than this times its row's usual size has an edge too pale to see: filled out
  gain: [0.88, 1.12],// the most a grid's colours are softened or strengthened
};
const smooth = (t) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };
const median = (list) => Float64Array.from(list).sort()[list.length >> 1];

// The tiles' boxes [x, y, w, h], left to right, on a small copy of the grid (about 1344 px wide).
export function findTiles({ data, width: w, height: h }) {
  const border = [[], [], []];
  for (let x = 0; x < w; x += 2) for (const y of [2, h - 3]) for (let c = 0; c < 3; c++) border[c].push(data[(y * w + x) * 3 + c]);
  const wall = rgbToLab(...border.map(median));
  // A shadow on the wall is darker, but hardly another colour. So `hue` (colour alone)
  // tells tiles apart where a shadow fills the gap; `on` (lightness too) finds their edges.
  const on = new Uint8Array(w * h), hue = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const [L, a, b] = rgbToLab(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]);
    on[i] = Math.hypot((L - wall[0]) * 0.5, a - wall[1], b - wall[2]) > TILES.detect ? 1 : 0;
    hue[i] = Math.hypot(a - wall[1], b - wall[2]) > TILES.detect ? 1 : 0;
  }
  const runs = (flags, least) => {
    const out = []; let s = -1;
    for (let i = 0; i <= flags.length; i++) {
      if (flags[i]) { if (s < 0) s = i; } else if (s >= 0) { if (i - s >= least) out.push([s, i]); s = -1; }
    }
    return out;
  };
  const count = (len, at) => Array.from({ length: len }, (_, k) => at(k));
  const rows = count(h, (y) => { let n = 0; for (let x = 0; x < w; x++) n += on[y * w + x]; return n; });
  const [top, bottom] = runs(rows.map((n) => n > w * 0.25), h * 0.1).sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))[0] ?? [0, 0];
  const cols = count(w, (x) => { let n = 0; for (let y = top; y < bottom; y++) n += hue[y * w + x]; return n; });
  const parts = [];
  for (const [a, b] of runs(cols.map((n) => n > (bottom - top) * TILES.minShare), 1)) {
    if (parts.length && a - parts.at(-1)[1] < TILES.join * w) parts.at(-1)[1] = b; else parts.push([a, b]);
  }
  // A pale building down the middle of a tile can look like a gap wider than `join`. The
  // tiles of a grid are about equally wide, so two halves together are no wider than a whole one.
  const wide = parts.filter(([a, b]) => b - a > w * 0.08);
  const widest = Math.max(0, ...wide.map(([a, b]) => b - a));
  const row = [];
  for (const [a, b] of wide) {
    if (row.length && b - row.at(-1)[0] <= widest * TILES.whole) row.at(-1)[1] = b; else row.push([a, b]);
  }
  return fillOut(row.map(([a, b], k) => {
    // Beside another tile the gap is mostly shadow: not far into it.
    const least = k ? a - (a - row[k - 1][1]) * 0.15 : 0, most = k < row.length - 1 ? b + (row[k + 1][0] - b) * 0.15 : w;
    // Out to the last row and column that still hold a piece of the tile (a tower, a tree).
    const inRow = (y) => { let n = 0; for (let x = a; x < b; x++) n += on[y * w + x]; return n > (b - a) * 0.08; };
    const inCol = (x) => { let n = 0; for (let y = top; y < bottom; y++) n += on[y * w + x]; return n > (bottom - top) * 0.04; };
    let [x0, x1, y0, y1] = [a, b, top, bottom];
    while (x0 > least && inCol(x0 - 1)) x0--;
    while (x1 < most && inCol(x1)) x1++;
    while (y0 > 0 && inRow(y0 - 1)) y0--;
    while (y1 < h && inRow(y1)) y1++;
    return [x0, y0, x1 - x0, y1 - y0];
  }));
}

// A pale edge (sand, clay) can look like the wall, so a box stops short of it. The tiles of
// a row are about one size, evenly spaced: with two or more whole ones beside it, a short
// box is filled out to the usual size at its place in the row.
function fillOut(boxes) {
  const [wide, high] = [2, 3].map((i) => median(boxes.map((b) => b[i])));
  const at = boxes.map((_, k) => k).filter((k) => boxes[k][2] >= wide * TILES.short && boxes[k][3] >= high * TILES.short);
  if (at.length < 2) return boxes;
  const mid = (list) => list.reduce((s, v) => s + v, 0) / list.length;
  const centre = (k) => boxes[k][0] + boxes[k][2] / 2;
  const K = mid(at), C = mid(at.map(centre));
  const step = at.reduce((s, k) => s + (k - K) * (centre(k) - C), 0) / at.reduce((s, k) => s + (k - K) ** 2, 0);
  const top = median(at.map((k) => boxes[k][1]));
  return boxes.map(([x, y, w, h], k) => {
    const left = Math.round(C + (k - K) * step - wide / 2);
    const [x0, x1] = w < wide * TILES.short ? [Math.min(x, left), Math.max(x + w, left + wide)] : [x, x + w];
    const [y0, y1] = h < high * TILES.short ? [Math.min(y, top), Math.max(y + h, top + high)] : [y, y + h];
    return [x0, y0, x1 - x0, y1 - y0];
  });
}

const TERMS = 6; // a quadratic in x and y
const terms = (u, v) => [1, u, v, u * u, u * v, v * v];

// Least squares by the normal equations: the coefficients c with sum(c * terms) nearest z.
function solve(points, z) {
  const A = Array.from({ length: TERMS }, () => new Float64Array(TERMS + 1));
  points.forEach((t, k) => { for (let i = 0; i < TERMS; i++) { for (let j = 0; j < TERMS; j++) A[i][j] += t[i] * t[j]; A[i][TERMS] += t[i] * z[k]; } });
  for (let i = 0; i < TERMS; i++) {
    let p = i;
    for (let r = i + 1; r < TERMS; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]];
    for (let r = 0; r < TERMS; r++) {
      if (r === i) continue;
      const f = A[r][i] / A[i][i];
      for (let c = i; c <= TERMS; c++) A[r][c] -= f * A[i][c];
    }
  }
  return A.map((row, i) => row[TERMS] / row[i]);
}

// The wall's light: at(u, v) -> [r, g, b], u and v as shares of the picture.
export function fitWall({ data, width: w, height: h }, boxes) {
  const pad = TILES.clear * w;
  const pts = [], z = [[], [], []];
  for (let y = 2; y < h; y += 6) for (let x = 2; x < w; x += 6) {
    if (boxes.some(([bx, by, bw, bh]) => x > bx - pad && x < bx + bw + pad && y > by - pad && y < by + bh + pad * 1.5)) continue;
    pts.push(terms(x / w, y / h));
    for (let c = 0; c < 3; c++) z[c].push(data[(y * w + x) * 3 + c]);
  }
  // A soft shadow reaching past `clear` is darker than the light: left out, and fitted again.
  let use = pts.map((_, i) => i), coef = null;
  const of = (t) => coef.map((c) => c.reduce((s, k, i) => s + k * t[i], 0));
  for (let pass = 0; pass < 4; pass++) {
    coef = z.map((v) => solve(use.map((i) => pts[i]), use.map((i) => v[i])));
    use = pts.map((_, i) => i).filter((i) => { const f = of(pts[i]); return f[1] - z[1][i] < 3; });
  }
  return (u, v) => of(terms(u, v));
}

// The square round a tile, in the grid's px: { x, y, side }. May reach past the picture or the next tile.
export function squareOf([x, y, w, h], margin = TILES.margin) {
  const side = Math.ceil(Math.max(w, h) * (1 + 2 * margin));
  return { x: Math.round(x + w / 2 - side / 2), y: Math.round(y + h / 2 - side / 2), side };
}

// The blue skies' colour strength on a set of tiles (OKLCH chroma, the median).
export function skyChroma({ data, width: w }, boxes) {
  const list = [];
  for (const [bx, by, bw, bh] of boxes) {
    for (let y = Math.round(by + bh * 0.05); y < by + bh * 0.2; y += 2) for (let x = Math.round(bx + bw * 0.2); x < bx + bw * 0.8; x += 2) {
      const i = (y * w + x) * 3;
      const [L, C, hue] = rgbToOklch(data[i], data[i + 1], data[i + 2]);
      if (L > 0.65 && C > 0.02 && hue > 200 && hue < 280) list.push(C);
    }
  }
  return list.length > 50 ? median(list) : null;
}
export const chromaGain = (have, want) => (have ? Math.min(TILES.gain[1], Math.max(TILES.gain[0], want / have)) : 1);

// One tile, whole, on the plain wall colour. `win` is the part of the grid under the
// square, already at the square's scale: { data, width, height, x, y } (x, y: its place
// in the square, px). at(px, py) -> the wall's light there (square px). box: the tile in
// square px. next: the neighbours' near edges in square px, [left or null, right or null].
export function squareTile(win, side, { at, box: [bx, by, bw, bh], next: [left, right], wall, gain = 1 }) {
  const cream = hexToRgb(wall);
  const out = new Uint8Array(side * side * 3);
  for (let i = 0; i < side * side; i++) out.set(cream, i * 3);
  const edge = side * 0.03; // the square's own edge is always plain wall
  const L0 = left === null ? 0 : left + (bx - left) * 0.7; // the left neighbour's shadow is left out
  const R1 = right === null ? side : right - side * 0.004;   // up to just before the right neighbour
  const ramp = (from, to, v) => (from === to ? 1 : smooth((v - from) / (to - from)));
  for (let wy = 0; wy < win.height; wy++) for (let wx = 0; wx < win.width; wx++) {
    const x = wx + win.x, y = wy + win.y;
    if (x < 0 || y < 0 || x >= side || y >= side) continue;
    // 1 on the tile and near it, 0 at the square's edge and before a neighbour.
    let keep = Math.min(ramp(0, edge, Math.min(y, side - 1 - y)), 1);
    keep *= x < bx ? ramp(Math.max(L0, win.x), Math.max(L0, win.x) + Math.max(1, Math.min(edge, bx - Math.max(L0, win.x))), x) : 1;
    const rEnd = Math.min(R1, win.x + win.width);
    keep *= x > bx + bw ? ramp(rEnd, rEnd - Math.max(1, Math.min(edge * 3, (rEnd - bx - bw) * 0.9)), x) : 1;
    if (keep <= 0) continue;
    const light = at(x, y);
    const i = (wy * win.width + wx) * 3, o = (y * side + x) * 3;
    let rgb = [0, 1, 2].map((c) => Math.min(255, (win.data[i + c] * cream[c]) / light[c]));
    if (gain !== 1 && x >= bx && x <= bx + bw && y >= by && y <= by + bh) {
      // Colours are scaled about the wall's own tint, so the shadow in the corners never changes.
      const far = Math.hypot(rgb[0] / cream[0] - rgb[1] / cream[1], rgb[1] / cream[1] - rgb[2] / cream[2]);
      const g = 1 + (gain - 1) * smooth((far - 0.03) / 0.09);
      const [L, C, hue] = rgbToOklch(...rgb.map(Math.round));
      rgb = oklchToRgb(L, C * g, hue);
    }
    for (let c = 0; c < 3; c++) out[o + c] = Math.round(Math.min(255, Math.max(0, cream[c] + (rgb[c] - cream[c]) * keep)));
  }
  return out;
}
