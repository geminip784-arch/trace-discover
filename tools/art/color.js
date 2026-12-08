// tools/art/color.js — pure: colour maths for the art pipeline (Slice A1).
// sRGB <-> CIE Lab (for "is this pixel background-coloured?") and sRGB <->
// OKLab / OKLCH (for recolouring the colour variants while keeping their shading).
// No DOM, no files, no packages: tested in tests/art-color.test.js.

// ---- sRGB helpers ---------------------------------------------------------
const toLinear = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const fromLinear = (c) => {
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, v)) * 255);
};
const LIN = Float64Array.from({ length: 256 }, (_, i) => toLinear(i));

export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
export const rgbToHex = (rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;

// ---- CIE Lab (D65) ----------------------------------------------------------
const fLab = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
export function rgbToLab(r, g, b) {
  const R = LIN[r], G = LIN[g], B = LIN[b];
  const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const fx = fLab(x), fy = fLab(y), fz = fLab(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

// Lab planes for a whole RGB(A) buffer: { L, a, b } Float32Arrays.
export function labPlanes(data, w, h, channels = 3) {
  const n = w * h;
  const L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n);
  const memo = new Map();
  for (let i = 0; i < n; i++) {
    const o = i * channels;
    const key = (data[o] << 16) | (data[o + 1] << 8) | data[o + 2];
    let lab = memo.get(key);
    if (!lab) { lab = rgbToLab(data[o], data[o + 1], data[o + 2]); if (memo.size < 300000) memo.set(key, lab); }
    L[i] = lab[0]; A[i] = lab[1]; B[i] = lab[2];
  }
  return { L, a: A, b: B };
}

export const deltaE = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

// ---- OKLab / OKLCH -----------------------------------------------------------
export function rgbToOklab(r, g, b) {
  const R = LIN[r], G = LIN[g], B = LIN[b];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}
function oklabToLinear(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
}
export function oklabToRgb(L, a, b) {
  return oklabToLinear(L, a, b).map(fromLinear);
}
export function rgbToOklch(r, g, b) {
  const [L, a, bb] = rgbToOklab(r, g, b);
  return [L, Math.hypot(a, bb), (Math.atan2(bb, a) * 180 / Math.PI + 360) % 360];
}
// OKLCH -> sRGB, lowering chroma until the colour fits in sRGB (keeps lightness and hue).
export function oklchToRgb(L, C, h) {
  const rad = h * Math.PI / 180;
  let c = C;
  for (let i = 0; i < 24; i++) {
    const lin = oklabToLinear(L, c * Math.cos(rad), c * Math.sin(rad));
    if (lin.every((v) => v >= -0.001 && v <= 1.001)) return lin.map(fromLinear);
    c *= 0.9;
  }
  return oklabToLinear(L, 0, 0).map(fromLinear);
}
// Distance in OKLab, scaled x100 so 1 ~ a just-noticeable difference.
export function okDistance(rgb1, rgb2) {
  const p = rgbToOklab(...rgb1), q = rgbToOklab(...rgb2);
  return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

const hueGap = (h1, h2) => { const d = Math.abs(h1 - h2) % 360; return d > 180 ? 360 - d : d; };
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const median = (arr) => { if (!arr.length) return NaN; const s = Float64Array.from(arr).sort(); return s[s.length >> 1]; };

// The main body colour of a cut-out: its dominant hue (chroma-weighted, in
// 10-degree bins) and the median lightness and chroma of the pixels near that hue.
export function bodyColor(rgba, w, h) {
  const bins = new Float64Array(36);
  const n = w * h;
  const lch = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const [L, C, H] = rgbToOklch(rgba[o], rgba[o + 1], rgba[o + 2]);
    lch[i * 3] = L; lch[i * 3 + 1] = C; lch[i * 3 + 2] = H;
    if (rgba[o + 3] > 230 && C > 0.05) bins[Math.floor(H / 10) % 36] += C;
  }
  // Smooth the histogram over neighbouring bins, then take its peak.
  let best = 0, bestV = -1;
  for (let k = 0; k < 36; k++) {
    const v = bins[(k + 35) % 36] + 2 * bins[k] + bins[(k + 1) % 36];
    if (v > bestV) { bestV = v; best = k; }
  }
  // Circular mean of the hues within 30 degrees of the peak bin's centre.
  const centre = best * 10 + 5;
  let sx = 0, sy = 0; const Ls = [], Cs = [];
  for (let i = 0; i < n; i++) {
    if (rgba[i * 4 + 3] <= 230) continue;
    const C = lch[i * 3 + 1], H = lch[i * 3 + 2];
    if (C > 0.05 && hueGap(H, centre) < 30) {
      sx += C * Math.cos(H * Math.PI / 180); sy += C * Math.sin(H * Math.PI / 180);
      Ls.push(lch[i * 3]); Cs.push(C);
    }
  }
  const hue = (Math.atan2(sy, sx) * 180 / Math.PI + 360) % 360;
  return { L: median(Ls), C: median(Cs), h: hue, count: Ls.length, lch };
}

// Recolour a cut-out (RGBA, alpha kept) so its main body becomes `targetHex`:
// the body's median lightness and chroma move to the target's, each pixel keeps
// its own offset from the median (that is its shading), and its hue becomes the
// target hue. Pixels far from the body hue (wheels, windows, white stripes,
// highlights) are left alone, with a soft blend in between.
// Bright colours (sunflower yellow) lose some chroma to the sRGB limit on the
// first pass, so the shift is repeated on the result, up to `passes` times,
// until the body colour lands within `goal` of the target.
export function normalizeVariant(rgba, w, h, targetHex, { passes = 3, goal = 1.5 } = {}) {
  let res = normalizeOnce(rgba, w, h, targetHex);
  const firstBody = res.body;
  let used = 1;
  while (used < passes && res.after && res.after.distance > goal) {
    const next = normalizeOnce(res.data, w, h, targetHex);
    if (!next.after || next.after.distance >= res.after.distance) break;
    res = next; used++;
  }
  const b = firstBody.count ? rgbToHex(oklchToRgb(firstBody.L, firstBody.C, firstBody.h)) : null;
  return { ...res, body: firstBody, before: b, passes: used };
}

function normalizeOnce(rgba, w, h, targetHex) {
  const body = bodyColor(rgba, w, h);
  const [tL, tC, tH] = rgbToOklch(...hexToRgb(targetHex));
  const out = new Uint8ClampedArray(rgba);
  if (!body.count) return { data: out, body, after: null };
  const cScale = tC / body.C;
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    if (rgba[o + 3] === 0) continue;
    const L = body.lch[i * 3], C = body.lch[i * 3 + 1], H = body.lch[i * 3 + 2];
    const wt = (1 - smooth(30, 55, hueGap(H, body.h))) * smooth(0.02, 0.06, C);
    if (wt <= 0) continue;
    const L2 = L + (tL - body.L) * wt;
    const C2 = C * (1 + (cScale - 1) * wt);
    // Hue: move toward the target along the short way round.
    let dh = ((tH - H + 540) % 360) - 180;
    const H2 = (H + dh * wt + 360) % 360;
    const [r, g, b] = oklchToRgb(Math.min(1, Math.max(0, L2)), Math.max(0, C2), H2);
    out[o] = r; out[o + 1] = g; out[o + 2] = b;
  }
  const after = bodyColor(out, w, h);
  const afterRgb = oklchToRgb(after.L, after.C, after.h);
  return { data: out, body, after: { rgb: afterRgb, hex: rgbToHex(afterRgb), distance: okDistance(afterRgb, hexToRgb(targetHex)) } };
}
