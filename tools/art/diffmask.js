// tools/art/diffmask.js — pure functions only (Slice H2). No files, no packages.
// Finds the objects that were painted into a room by comparing the full room
// with its empty layer (room-learn with inside-learn, and so on). The two
// pictures are the same scene, but the edit changed the overall brightness a
// little and moved every edge by a few pixels, so a plain difference lights up
// the whole room. Here:
//   1. toneFit matches the empty layer's brightness to the full room's, per colour;
//   2. both are softened (boxBlur) to calm the JPEG noise;
//   3. shiftedDiff compares each pixel with the empty layer moved up to `reach`
//      px every way and keeps the smallest difference, so a moved edge vanishes;
//      a pixel that is only the empty layer evenly darkened (same colour, less
//      light) is marked as shadow: the contact shadows stay in the room picture
//      and are never part of a cut-out;
//   4. softAlpha turns the difference into 0..1, then the mask is cleaned
//      (keepLarge, open, fillHoles, dropColor) and split by each object's box.
// Pictures are RGB byte arrays (Uint8Array or Buffer), w x h, 3 channels.

// The settings the room cut-outs use (tools/art-rooms.js). lo/hi: the
// difference (0..255, the largest of the three colours) where alpha starts and
// is full. reach/step: the shift search, in px at 1920 wide. shade: a pixel
// whose three light ratios (full / empty) are all under `most` and within
// `spread` of each other is a shadow.
export const DIFF = { blur: 2, reach: 6, step: 2, lo: 24, hi: 52, shade: { most: 0.97, spread: 0.15 }, open: 3, minShare: 0.0012 };

// Per channel gain and offset that best turn `b` into `a` (least squares),
// fitted again on the `keep` share of pixels that fit best, `rounds` times,
// so the new objects (which fit badly) do not pull the fit. sample: every n-th pixel.
export function toneFit(a, b, n, { keep = 0.6, rounds = 4, sample = 3 } = {}) {
  const out = [];
  for (let c = 0; c < 3; c++) {
    let use = null;
    let g = 1, o = 0;
    for (let r = 0; r < rounds; r++) {
      let sx = 0, sy = 0, sxx = 0, sxy = 0, k = 0;
      for (let i = 0, j = 0; i < n; i += sample, j++) {
        if (use && !use[j]) continue;
        const x = b[i * 3 + c], y = a[i * 3 + c];
        sx += x; sy += y; sxx += x * x; sxy += x * y; k++;
      }
      const den = k * sxx - sx * sx;
      g = den ? (k * sxy - sx * sy) / den : 1;
      o = k ? (sy - g * sx) / k : 0;
      const res = [];
      for (let i = 0; i < n; i += sample) res.push(Math.abs(a[i * 3 + c] - (g * b[i * 3 + c] + o)));
      const cut = [...res].sort((p, q) => p - q)[Math.floor((res.length - 1) * keep)];
      use = res.map((v) => v <= cut);
    }
    out.push([g, o]);
  }
  return out;
}

export function applyTone(b, n, tone) {
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = tone[c][0] * b[i * 3 + c] + tone[c][1];
  return out;
}

// A box blur of radius r (each channel), edges clamped to what is inside.
export function boxBlur(src, w, h, r, channels = 3) {
  if (r <= 0) return Float32Array.from(src);
  const tmp = new Float32Array(w * h * channels), out = new Float32Array(w * h * channels);
  for (let y = 0; y < h; y++) for (let c = 0; c < channels; c++) {
    let s = 0, k = 0;
    for (let x = -r; x < w + r; x++) {
      if (x + r < w) { s += src[(y * w + x + r) * channels + c]; k++; }
      if (x - r - 1 >= 0) { s -= src[(y * w + x - r - 1) * channels + c]; k--; }
      if (x >= 0 && x < w) tmp[(y * w + x) * channels + c] = s / k;
    }
  }
  for (let x = 0; x < w; x++) for (let c = 0; c < channels; c++) {
    let s = 0, k = 0;
    for (let y = -r; y < h + r; y++) {
      if (y + r < h) { s += tmp[((y + r) * w + x) * channels + c]; k++; }
      if (y - r - 1 >= 0) { s -= tmp[((y - r - 1) * w + x) * channels + c]; k--; }
      if (y >= 0 && y < h) out[(y * w + x) * channels + c] = s / k;
    }
  }
  return out;
}

// The smallest difference between a's pixel and b's pixels up to `reach` px
// away (every `step` px), and whether that best match is a shadow (see DIFF).
export function shiftedDiff(a, b, w, h, { reach = DIFF.reach, step = DIFF.step, shade = DIFF.shade } = {}) {
  const n = w * h;
  const diff = new Float32Array(n).fill(Infinity);
  const shadow = new Uint8Array(n);
  for (let dy = -reach; dy <= reach; dy += step) for (let dx = -reach; dx <= reach; dx += step) {
    for (let y = 0; y < h; y++) {
      const yy = Math.min(h - 1, Math.max(0, y + dy));
      for (let x = 0; x < w; x++) {
        const xx = Math.min(w - 1, Math.max(0, x + dx));
        const i = (y * w + x) * 3, j = (yy * w + xx) * 3;
        const d = Math.max(Math.abs(a[i] - b[j]), Math.abs(a[i + 1] - b[j + 1]), Math.abs(a[i + 2] - b[j + 2]));
        const p = y * w + x;
        if (d < diff[p]) {
          diff[p] = d;
          const rr = (a[i] + 1) / (b[j] + 1), rg = (a[i + 1] + 1) / (b[j + 1] + 1), rb = (a[i + 2] + 1) / (b[j + 2] + 1);
          shadow[p] = Math.max(rr, rg, rb) < shade.most && Math.max(rr, rg, rb) - Math.min(rr, rg, rb) < shade.spread ? 1 : 0;
        }
      }
    }
  }
  return { diff, shadow };
}

// 0..1 for each pixel: 0 up to lo, 1 from hi; a shadow is always 0.
export function softAlpha(diff, shadow, { lo = DIFF.lo, hi = DIFF.hi } = {}) {
  const out = new Float32Array(diff.length);
  for (let i = 0; i < diff.length; i++) out[i] = shadow[i] ? 0 : Math.min(1, Math.max(0, (diff[i] - lo) / (hi - lo)));
  return out;
}

// 4-connected components of a 0/1 mask: { labels (1-based, 0 = none), sizes (by label) }.
export function label(mask, w, h) {
  const labels = new Int32Array(w * h);
  const sizes = [0];
  const stack = [];
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || labels[s]) continue;
    const id = sizes.length;
    let size = 0;
    labels[s] = id; stack.push(s);
    while (stack.length) {
      const p = stack.pop();
      size++;
      const x = p % w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (q >= 0 && q < w * h && mask[q] && !labels[q]) { labels[q] = id; stack.push(q); }
      }
    }
    sizes.push(size);
  }
  return { labels, sizes };
}

// Only the parts of at least `min` pixels.
export function keepLarge(mask, w, h, min) {
  const { labels, sizes } = label(mask, w, h);
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = labels[i] && sizes[labels[i]] >= min ? 1 : 0;
  return out;
}

// Square (chessboard) dilation and erosion by r, done as two passes.
function morph(mask, w, h, r, grow) {
  const pass = (src, horizontal) => {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let v = grow ? 0 : 1;
      for (let k = -r; k <= r; k++) {
        const xx = horizontal ? x + k : x, yy = horizontal ? y : y + k;
        const inside = xx >= 0 && xx < w && yy >= 0 && yy < h;
        const s = inside ? src[yy * w + xx] : (grow ? 0 : 1);
        if (grow && s) { v = 1; break; }
        if (!grow && !s) { v = 0; break; }
      }
      out[y * w + x] = v;
    }
    return out;
  };
  return pass(pass(mask, true), false);
}
export const dilate = (mask, w, h, r) => (r > 0 ? morph(mask, w, h, r, true) : Uint8Array.from(mask));
export const erode = (mask, w, h, r) => (r > 0 ? morph(mask, w, h, r, false) : Uint8Array.from(mask));
// Opening: thin slivers (under 2r + 1 px across) go, bodies keep their shape.
export const open = (mask, w, h, r) => dilate(erode(mask, w, h, r), w, h, r);

// Holes (background not connected to the picture's edge) filled in.
export function fillHoles(mask, w, h) {
  const inv = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) inv[i] = mask[i] ? 0 : 1;
  const { labels } = label(inv, w, h);
  const outside = new Set();
  for (let x = 0; x < w; x++) { outside.add(labels[x]); outside.add(labels[(h - 1) * w + x]); }
  for (let y = 0; y < h; y++) { outside.add(labels[y * w]); outside.add(labels[y * w + w - 1]); }
  const out = Uint8Array.from(mask);
  for (let i = 0; i < w * h; i++) if (inv[i] && !outside.has(labels[i])) out[i] = 1;
  return out;
}

// Green clay (a bush): green clearly above red and blue. Used to keep the My
// Deen bushes, which moved between the two pictures, out of every cut-out.
export const isGreen = (r, g, b) => g > r + 18 && g > b + 8;

// The hard mask of the objects: full alpha, cleaned. Returns a 0/1 Uint8Array.
// fill: false keeps its holes (PR B: the grass seen through the swing frame).
export function objectMask(alpha, w, h, { open: r = DIFF.open, minShare = DIFF.minShare, fill = true } = {}) {
  const core = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) core[i] = alpha[i] >= 0.5 ? 1 : 0;
  const kept = keepLarge(open(core, w, h, r), w, h, Math.round(minShare * w * h));
  return fill ? fillHoles(kept, w, h) : kept;
}

// The box [x0, y0, x1, y1] (shares of the picture) in pixels, end exclusive.
export const boxPx = (box, w, h) => [Math.round(box[0] * w), Math.round(box[1] * h), Math.round(box[2] * w), Math.round(box[3] * h)];

// The bounding box [x, y, w, h] of the pixels of mask over `thr`, or null.
export function bounds(mask, w, h, thr = 0) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (mask[y * w + x] > thr) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

// How much of a over thr is also in b over thr: |a ∩ b| / |a ∪ b|.
export function agreement(a, b, thr = 0.5) {
  let both = 0, either = 0;
  for (let i = 0; i < a.length; i++) {
    const p = a[i] > thr, q = b[i] > thr;
    if (p && q) both++;
    if (p || q) either++;
  }
  return either ? both / either : 1;
}

// A tap shape, made whole (PR #77 fix): a cut-out's own alpha can leave gaps
// in it (a sphere's shading, a thin stand) that a child's tap would fall into.
// Closing (grow r, fill holes, shrink r, on a grid padded by r so its edges
// are not eaten) joins gaps up to 2r cells and fills every enclosed hole; it
// never removes a cell. on: 0/1 per cell, row by row.
export function closeShape(on, cols, rows, r = 2) {
  const W = cols + 2 * r, H = rows + 2 * r;
  const pad = new Uint8Array(W * H);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) pad[(y + r) * W + x + r] = on[y * cols + x] ? 1 : 0;
  const closed = erode(fillHoles(dilate(pad, W, H, r), W, H), W, H, r);
  const out = new Uint8Array(cols * rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) out[y * cols + x] = on[y * cols + x] || closed[(y + r) * W + x + r] ? 1 : 0;
  return out;
}
