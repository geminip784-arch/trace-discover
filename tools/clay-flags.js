// tools/clay-flags.js — `npm run flags`: Explore's country flags in clay.
//   node tools/clay-flags.js [id ...] [--from <dir>] [--out <dir>]
// Reads each flag's exact design, assets/flags/design/<id>.svg, and writes assets/flags/<id>.webp:
// a clay plaque, 3 wide to 2 high, with every shape of the flag as its own soft piece.
// The design is never redrawn: shapes and colours come from the file, and only light,
// shadow and a clay surface are added on top. No AI.
//   1. The flag's flat colours are its pieces; a piece inside another stands higher
//      (a star, a crescent, writing), and a hole in it is as low as what lies round it.
//   2. Height: each piece is a little rounded at its edge, on a gently uneven surface.
//   3. Light from the top left, as on the landmark tiles, and a soft shadow at the lower right.
// EXACT: flags with writing. Their edges are not made uneven, so no letter changes.

import { mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const EXACT = new Set(['sa', 'br', 'eg', 'mx', 'pe', 'in', 'us']);
const W = 1200, H = 800;            // worked at this size
const OUT_W = 780;                  // the picture's width, with its margin
const MARGIN = { x: 60, y: 60 };    // room for the shadow
const CORNER = 120;
const WHITE = [251, 246, 236];      // white clay, as on the landmark tiles

// ---- small float-picture tools ----
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
function blur(src, w, h, sigma) { // three box blurs, close to a gaussian
  const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  let a = Float32Array.from(src), b = new Float32Array(w * h);
  const n = 2 * r + 1;
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) {
      let s = 0; const o = y * w;
      for (let k = -r; k <= r; k++) s += a[o + clamp(k, 0, w - 1)];
      for (let x = 0; x < w; x++) { b[o + x] = s / n; s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += b[clamp(k, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) { a[y * w + x] = s / n; s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; }
    }
  }
  return a;
}
// Uneven like hand-pressed clay: noise with bumps about `size` px wide, -1 to 1. The same every run.
function noise(w, h, size, seed) {
  let s = seed;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 - 0.5; };
  const n = blur(Float32Array.from({ length: w * h }, rand), w, h, size);
  let most = 0; for (const v of n) most = Math.max(most, Math.abs(v));
  return n.map((v) => v / most);
}

// ---- the flag's pieces ----
// Each px's flat colour (the nearest of the flag's own), and how high its piece stands.
function piecesOf(rgb, w, h) {
  const count = new Map();
  for (let i = 0; i < w * h; i++) { const k = (rgb[i * 3] << 16) | (rgb[i * 3 + 1] << 8) | rgb[i * 3 + 2]; count.set(k, (count.get(k) ?? 0) + 1); }
  const colours = [];
  for (const [k, n] of [...count].sort((a, b) => b[1] - a[1])) {
    const c = [k >> 16, (k >> 8) & 255, k & 255];
    if (n < w * h * 0.0008 || colours.length === 10) break;
    if (colours.every((q) => Math.hypot(...q.map((v, j) => v - c[j])) > 40)) colours.push(c);
  }
  const of = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    let best = 1e9;
    colours.forEach((q, k) => { const d = (q[0] - rgb[i * 3]) ** 2 + (q[1] - rgb[i * 3 + 1]) ** 2 + (q[2] - rgb[i * 3 + 2]) ** 2; if (d < best) { best = d; of[i] = k; } });
  }
  // Connected pieces, from the flag's edge inward.
  const piece = new Int32Array(w * h).fill(-1), colour = [], next = [], outer = [];
  const stack = [];
  for (let i = 0; i < w * h; i++) {
    if (piece[i] >= 0) continue;
    const id = colour.length;
    colour.push(of[i]); next.push(new Set()); outer.push(false);
    piece[i] = id; stack.push(i);
    while (stack.length) {
      const p = stack.pop(), x = p % w, y = (p / w) | 0;
      if (!x || !y || x === w - 1 || y === h - 1) outer[id] = true;
      for (const q of [x && p - 1, x < w - 1 && p + 1, y && p - w, y < h - 1 && p + w]) {
        if (q === 0 && p !== 1 && p !== w) continue;
        if (q === false) continue;
        if (piece[q] < 0 && of[q] === of[p]) { piece[q] = id; stack.push(q); } else if (piece[q] >= 0 && piece[q] !== id) { next[id].add(piece[q]); next[piece[q]].add(id); }
      }
    }
  }
  const level = colour.map(() => -1), parent = colour.map(() => -1);
  const queue = outer.flatMap((o, id) => (o ? [id] : []));
  for (const id of queue) level[id] = 0;
  for (const id of queue) for (const n of next[id]) if (level[n] < 0) {
    parent[n] = id;
    const up = parent[id];
    level[n] = up >= 0 && colour[up] === colour[n] ? level[up] : level[id] + 1;
    queue.push(n);
  }
  return { colours, of, high: Float32Array.from(piece, (id) => Math.min(2, Math.max(0, level[id]))) };
}

// Corners and points a little round, as clay is: each px takes the flat colour most common round it.
function soften(rgb) {
  const { colours, of } = piecesOf(rgb, W, H);
  const best = new Float32Array(W * H).fill(-1), out = Buffer.alloc(rgb.length);
  colours.forEach((c, k) => {
    const m = blur(Float32Array.from(of, (v) => (v === k ? 1 : 0)), W, H, 4);
    for (let i = 0; i < m.length; i++) if (m[i] > best[i]) { best[i] = m[i]; out.set(c, i * 3); }
  });
  return out;
}

export async function clayFlag(svg, { exact = false } = {}) {
  const { width } = await sharp(svg).metadata();
  const flat = await sharp(svg, { density: clamp((72 * W * 2) / width, 1, 2400) }).resize(W, H, { fit: 'fill' }).flatten({ background: '#fff' }).removeAlpha().raw().toBuffer();
  const n1 = noise(W, H, 46, 11), n2 = noise(W, H, 46, 29);
  // Edges as if cut by hand: every px read a few px away. Never on a flag with writing.
  let rgb = flat;
  if (!exact) {
    rgb = Buffer.alloc(flat.length);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const j = clamp(Math.round(y + n2[i] * 24), 0, H - 1) * W + clamp(Math.round(x + n1[i] * 24), 0, W - 1);
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] = flat[j * 3 + c];
    }
  }
  if (!exact) rgb = soften(rgb);
  const { colours, of, high } = piecesOf(rgb, W, H);

  // The plaque: a rounded shape on a larger, empty picture.
  const w = W + 2 * MARGIN.x, h = H + 2 * MARGIN.y;
  // The flag's own maps on the larger picture, their edges carried on outward (the plaque bulges a little past them).
  const put = (src) => Float32Array.from({ length: w * h }, (_, i) => src[clamp(((i / w) | 0) - MARGIN.y, 0, H - 1) * W + clamp((i % w) - MARGIN.x, 0, W - 1)]);
  const edgeNoise = noise(w, h, 60, 7);
  const body = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = Math.abs(x - w / 2) - (W / 2 - CORNER), dy = Math.abs(y - h / 2) - (H / 2 - CORNER);
    // The sides bulge a little, as the landmark tiles' do.
    const bulge = 9 * (1 - ((x - w / 2) / (W / 2)) ** 2) * (dy > dx ? 1 : 0) + 9 * (1 - ((y - h / 2) / (H / 2)) ** 2) * (dx >= dy ? 1 : 0);
    const d = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - CORNER + 12 - bulge + edgeNoise[y * w + x] * 9;
    body[y * w + x] = clamp(0.5 - d);
  }
  // Heights, px.
  const top = new Float32Array(w * h);
  const add = (map, k) => { for (let i = 0; i < top.length; i++) top[i] += map[i] * k; };
  const plaque = blur(body, w, h, 24);
  for (let i = 0; i < top.length; i++) top[i] += clamp((plaque[i] - 0.5) * 2) ** 0.6 * 46;
  for (let k = 0; k < colours.length; k++) {
    const mask = Float32Array.from(of, (v) => (v === k ? 1 : 0));
    const soft = blur(mask, W, H, 12), fine = blur(mask, W, H, 2.5);
    add(put(mask.map((m, i) => m * (clamp((soft[i] - 0.5) * 2) ** 0.7 * 12 + clamp((fine[i] - 0.5) * 2) * 2.5))), 1);
  }
  const lifted = put(high);
  add(blur(lifted, w, h, exact ? 1.6 : 3), exact ? 8 : 17);
  add(noise(w, h, 40, 3), 58);     // finger dents
  add(noise(w, h, 13, 5), 9);    // small dents
  add(noise(w, h, 5, 41), 1.8);
  add(noise(w, h, 1.5, 17), 0.35); // grain
  const tint = noise(w, h, 70, 23); // clay is never one even colour
  const lit = blur(top, w, h, 1);

  // Shadows: of the raised pieces on what is lower, and of the plaque on the card.
  const cast = (src, dx, dy, sigma) => { const b = blur(src, w, h, sigma), out = new Float32Array(w * h); for (let y = dy; y < h; y++) for (let x = dx; x < w; x++) out[y * w + x] = b[(y - dy) * w + x - dx]; return out; };
  const near = cast(lifted, 7, 11, 7), under = cast(body, 16, 26, 17), close = cast(body, 4, 7, 5);

  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = i * 4;
    const a = body[i];
    const shade = clamp(0.42 * under[i] + 0.28 * close[i]) * (1 - a);
    let c = [92, 60, 28];
    if (a > 0) {
      const fx = clamp(x - MARGIN.x, 0, W - 1), fy = clamp(y - MARGIN.y, 0, H - 1), f = (fy * W + fx) * 3;
      const raw = [rgb[f], rgb[f + 1], rgb[f + 2]];
      const white = clamp((Math.min(...raw) - 200) / 55);
      const gx = lit[i + (x < w - 1 ? 1 : 0)] - lit[i - (x ? 1 : 0)], gy = lit[i + (y < h - 1 ? w : 0)] - lit[i - (y ? w : 0)];
      const s = clamp((gx * 0.6 + gy * 0.8) * 0.17, -0.55, 0.4); // + faces the light
      const drop = (1 - 0.5 * clamp(near[i] - lifted[i])) * (1 + 0.05 * tint[i]);
      const clay = raw.map((v, k) => (v * (1 - white) + WHITE[k] * white) * drop);
      const mean = (clay[0] + clay[1] + clay[2]) / 3;
      // A little chalky, as dry clay is.
      const face = clay.map((v) => { const u = v * 0.9 + mean * 0.05 + 13; return s > 0 ? u + (255 - u) * s * 0.8 : u * (1 + s * 0.95); });
      c = face.map((v, k) => (v * a + c[k] * shade) / (a + shade));
    }
    for (let k = 0; k < 3; k++) out[o + k] = Math.round(clamp(c[k], 0, 255));
    out[o + 3] = Math.round(255 * clamp(a + shade));
  }
  return sharp(out, { raw: { width: w, height: h, channels: 4 } }).resize(OUT_W, null, { kernel: 'lanczos3' });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const opt = (name, or) => { const i = args.indexOf(name); return i < 0 ? or : path.resolve(args.splice(i, 2)[1]); };
  const from = opt('--from', path.join(ROOT, 'assets/flags/design')), to = opt('--out', path.join(ROOT, 'assets/flags'));
  const ids = args.length ? args : readdirSync(from).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4)).sort();
  mkdirSync(to, { recursive: true });
  for (const id of ids) {
    const { size } = await (await clayFlag(path.join(from, `${id}.svg`), { exact: EXACT.has(id) })).webp({ quality: 88, alphaQuality: 90, effort: 6 }).toFile(path.join(to, `${id}.webp`));
    console.log(`  ${id}: ${(size / 1024).toFixed(1)} KB`);
  }
}
