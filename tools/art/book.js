// tools/art/book.js — *pure*: a clay book's back, modelled as a height map and lit from the top
// left, like the clay pictures (used by tools/lesson-books.js). No sharp, no files.

const LIGHT = (() => { const v = [-0.42, -0.5, 0.76], n = Math.hypot(...v); return v.map((c) => c / n); })();
export const CREAM = [248, 236, 210];
export const hexRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// How far inside a rounded box a point is, in px (negative outside).
export function insideRound(x, y, [bx, by, bw, bh], r) {
  const qx = Math.abs(x - bx - bw / 2) - bw / 2 + r, qy = Math.abs(y - by - bh / 2) - bh / 2 + r;
  return r - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);
}

// Where everything is on a back w x h px: two raised bands, the cream window with the friend, and
// under it the place of the story's thing.
export function backLayout(w, h) {
  const u = w / 240;
  const window_ = [30 * u, 46 * u, 180 * u, h - 176 * u];
  return {
    bands: [[2 * u, 20 * u, w - 4 * u, 12 * u], [2 * u, h - 32 * u, w - 4 * u, 12 * u]],
    window: window_,
    who: [36 * u, 40 * u, 168 * u, h - 176 * u], // its feet a little above the window's lower edge
    thing: [66 * u, h - 122 * u, 108 * u, 80 * u],
  };
}

// The clay back as RGBA px. color: [r, g, b]; grain(x, y): the clay's own texture, round 1.
export function clayBack(w, h, color, grain = () => 1) {
  const u = w / 240;
  const { bands, window: win } = backLayout(w, h);
  const z = new Float32Array(w * h), paint = new Uint8Array(w * h);
  const edge = (d, r) => { const e = Math.min(1, Math.max(0, 1 - d / r)); return r * Math.sqrt(1 - e * e); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, px = x + 0.5, py = y + 0.5;
    const side = (px - w / 2) / (w / 2);
    // Round like a book's back, its rim soft; a slow wobble, because hands made it.
    z[i] = 74 * u * Math.sqrt(1 - 0.93 * side * side) + edge(insideRound(px, py, [0, 0, w, h], 30 * u), 16 * u)
      + 2.2 * u * Math.sin(px / (31 * u) + py / (53 * u)) + 2 * u * Math.sin(py / (24 * u) - px / (67 * u));
    for (const b of bands) { const d = insideRound(px, py, b, 6 * u); if (d > 0) { z[i] += edge(d, 6 * u); paint[i] = 1; } }
    const d = insideRound(px, py, win, 46 * u);
    if (d > 0) { z[i] += edge(d, 7 * u) * 0.8; paint[i] = 1; }
  }
  const out = Buffer.alloc(w * h * 4);
  const at = (x, y) => z[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  const flat = LIGHT[2];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const nx = (at(x - 1, y) - at(x + 1, y)) / 2, ny = (at(x, y - 1) - at(x, y + 1)) / 2;
    const n = Math.hypot(nx, ny, 1);
    const lit = Math.max(0, (nx * LIGHT[0] + ny * LIGHT[1] + LIGHT[2]) / n);
    const shade = (0.44 + 0.52 * (lit / flat)) * grain(x, y);
    const c = paint[i] ? CREAM : color;
    // The shadows are warm brown, never gray.
    const dark = Math.max(0, 1 - shade);
    for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.min(255, Math.max(0, Math.round(c[k] * shade + [26, 10, 0][k] * dark)));
    out[i * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, insideRound(x + 0.5, y + 0.5, [0, 0, w, h], 30 * u) + 0.5)));
  }
  return out;
}
