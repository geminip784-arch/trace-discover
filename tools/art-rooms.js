// tools/art-rooms.js — `npm run art:rooms` (Slice H2, dev only).
// Cuts the tappable objects out of the four clay rooms and the home's five
// objects out of the home painting (PR B), from the list in data/room-art.js. Writes:
//   assets/rooms/<room>/<object>.webp  each object, cut out of the room picture
//                                      the app shows (so its light is the room's)
//   assets/rooms/home/<object>.webp    the home's five objects (PR B)
//   data/rooms.js                      where each object sits, its tap shape, the decor
//   art/rooms-build.json               the full record (method, sizes, areas)
//   docs/screenshots/rooms/<room>-outlines.jpg and <room>-cutouts.jpg (the check images)
// Uses sharp and the cut-out model (npm run art:setup), like `npm run art`.
//   assets/rooms/world/<continent>.webp  the world map's seven continents
//   npm run art:rooms -- --only explore,world   only those (learn, play, explore, deen, home,
//                                     world); the others stay as they are in every file it writes
//   npm run art:rooms -- --shapes     only rebuilds the tap shapes in data/rooms.js and
//                                     the outline check images, from the shipped cut-outs (no cutting)

import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOM_ART, ROOM_OUT, HOME_SCENE, WORLD_MAP } from '../data/room-art.js';
import { DIFF, toneFit, applyTone, boxBlur, shiftedDiff, softAlpha, objectMask, dilate, erode, boxPx, bounds, isGreen, closeShape } from './art/diffmask.js';
import { loadModel, predictAlpha } from './art/model.js';
import { maskToCells, decodeBits, encodeBits } from '../src/rooms.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const IN = path.join(ROOT, 'art/incoming');
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
const W = ROOM_OUT.width;

async function rgbOf(file, height = null) {
  const { data, info } = await sharp(file).resize(W, height, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

// A soft 0..1 alpha for every pixel of the picture: the painted-in objects.
function differenceAlpha(full, empty) {
  const n = full.w * full.h;
  const tone = toneFit(full.data, empty.data, n);
  const a = boxBlur(full.data, full.w, full.h, DIFF.blur);
  const b = boxBlur(applyTone(empty.data, n, tone), full.w, full.h, DIFF.blur);
  const { diff, shadow } = shiftedDiff(a, b, full.w, full.h);
  return { alpha: softAlpha(diff, shadow), tone };
}

const CHECKER = (w, h) => {
  const out = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.fill(((x >> 4) + (y >> 4)) & 1 ? 208 : 162, (y * w + x) * 3, (y * w + x) * 3 + 3);
  return out;
};
// Outline colours: strong, and none close to the rooms' cream, wood and clay.
const COLORS = [[255, 0, 200], [0, 110, 255], [0, 200, 90], [150, 60, 255], [0, 210, 230]];

// An object's tap shape: the cells its cut-out covers (alpha at least half),
// closed so no gap or hole inside it misses a tap (closeShape).
function tapShape(mask, w, box) {
  const cells = maskToCells(mask, w, box, ROOM_OUT.cell);
  const on = closeShape(decodeBits(cells.bits, cells.cols * cells.rows), cells.cols, cells.rows, 3);
  return { cols: cells.cols, rows: cells.rows, bits: encodeBits(on) };
}
// The shipped cut-out's alpha as a picture-sized 0/1 mask.
async function shippedMask(o, w, h) {
  const [bx, by, bw, bh] = o.box;
  const { data } = await sharp(path.join(ROOT, o.file)).ensureAlpha().resize(bw, bh).raw().toBuffer({ resolveWithObject: true });
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (data[(y * bw + x) * 4 + 3] >= 128) mask[(y + by) * w + x + bx] = 1;
  return mask;
}

// The outline check image of a room: each tappable object's tap shape (the
// cells data/rooms.js holds, the area a tap counts on), drawn as a thick
// coloured band with a dark edge outside it, and its name on a label (drawn in
// code, for a grown-up).
async function drawOutlines(id, backdrop, objects) {
  const shown = await rgbOf(path.join(ROOT, backdrop));
  const { w, h } = shown;
  const out = Buffer.from(shown.data);
  const labels = [];
  for (const [k, o] of objects.entries()) {
    const [bx, by, bw, bh] = o.box;
    const { cols, rows, bits } = o.shape;
    const on = decodeBits(bits, cols * rows);
    const cell = ROOM_OUT.cell;
    const mask = new Uint8Array(w * h);
    for (let y = by; y < Math.min(h, by + bh); y++) for (let x = bx; x < Math.min(w, bx + bw); x++) {
      if (on[Math.floor((y - by) / cell) * cols + Math.floor((x - bx) / cell)]) mask[y * w + x] = 1;
    }
    const inner = erode(mask, w, h, 7), outer = dilate(mask, w, h, 4);
    const c = COLORS[k % COLORS.length];
    for (let i = 0; i < w * h; i++) {
      if (mask[i] && !inner[i]) out.set(c, i * 3);
      else if (outer[i] && !mask[i]) out.set([20, 20, 30], i * 3);
    }
    labels.push({ text: o.id, x: bx, y: by, c });
  }
  const s = 1280 / w;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="${Math.round(h * s)}">${labels.map((l) => {
    const tw = 12 + l.text.length * 11;
    const x = Math.max(4, Math.min(1280 - tw - 4, l.x * s)), y = Math.max(4, l.y * s - 30);
    return `<rect x="${x}" y="${y}" width="${tw}" height="26" rx="6" fill="rgb(${l.c.join(',')})" stroke="#14141e" stroke-width="2"/><text x="${x + tw / 2}" y="${y + 19}" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="700" fill="#fff" stroke="#14141e" stroke-width="3" paint-order="stroke">${l.text}</text>`;
  }).join('')}</svg>`;
  const shots = path.join(ROOT, 'docs/screenshots/rooms');
  mkdirSync(shots, { recursive: true });
  const base = await sharp(out, { raw: { width: w, height: h, channels: 3 } }).resize(1280).png().toBuffer();
  await sharp(base).composite([{ input: Buffer.from(svg) }]).jpeg({ quality: 82 }).toFile(path.join(shots, `${id}-outlines.jpg`));
}

// The cut-out model's 0..1 alpha for a box of the shown picture.
async function modelAlpha(shown, w, x0, y0, bw, bh, session) {
  const rgb = Buffer.alloc(bw * bh * 3);
  for (let y = 0; y < bh; y++) shown.data.copy(rgb, y * bw * 3, ((y + y0) * w + x0) * 3, ((y + y0) * w + x0 + bw) * 3);
  const bg = [0, 1, 2].map((c) => { const v = []; for (let x = 0; x < bw; x++) v.push(rgb[x * 3 + c], rgb[((bh - 1) * bw + x) * 3 + c]); v.sort((p, q) => p - q); return v[v.length >> 1]; });
  return predictAlpha(session, rgb, bw, bh, bg);
}

// PR B: an object traced by hand (`via: 'poly'`, for one the same colour as
// what stands behind it: the Learn desk on the bench and floor). `parts`, in px
// of the 1920-wide picture: { rect: [x0, y0, x1, y1], r } (rounded) or
// { poly: [[x, y], ...] }. Drawn anti-aliased; returns alpha 0..1 over the picture.
async function polyAlpha(parts, w, h) {
  const shapes = parts.map((p) => (p.rect
    ? `<rect x="${p.rect[0]}" y="${p.rect[1]}" width="${p.rect[2] - p.rect[0]}" height="${p.rect[3] - p.rect[1]}" rx="${p.r ?? 0}"/>`
    : `<polygon points="${p.poly.map((q) => q.join(',')).join(' ')}"/>`)).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><g fill="#fff">${shapes}</g></svg>`;
  const { data } = await sharp(Buffer.from(svg)).greyscale().raw().toBuffer({ resolveWithObject: true });
  return Float32Array.from(data, (v) => v / 255);
}
const partsBox = (parts, w, h) => {
  const xs = parts.flatMap((p) => (p.rect ? [p.rect[0], p.rect[2]] : p.poly.map((q) => q[0])));
  const ys = parts.flatMap((p) => (p.rect ? [p.rect[1], p.rect[3]] : p.poly.map((q) => q[1])));
  return [Math.max(0, Math.min(...xs) - 4) / w, Math.max(0, Math.min(...ys) - 4) / h, Math.min(w, Math.max(...xs) + 4) / w, Math.min(h, Math.max(...ys) + 4) / h];
};

// Lays a picture into an object's cut-out (`inlay`): rounded, its edge soft, and darker
// close to the top and left, where the rim it lies under throws its shadow.
async function layInlay(rgba, [ox, oy, ow, oh], { file, from, box: [x, y, w, h], r }) {
  const src = sharp(from ? await sharp(path.join(IN, file)).resize(W).extract({ left: from[0], top: from[1], width: from[2], height: from[3] }).png().toBuffer() : path.join(IN, file));
  const { data } = await src.resize(w, h, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const edge = await polyAlpha([{ rect: [2, 2, w - 2, h - 2], r }], w, h);
  const soft = boxBlur1(edge, w, h, 2);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const px = i + x - ox, py = j + y - oy;
    if (px < 0 || py < 0 || px >= ow || py >= oh) continue;
    const near = Math.min(j / 26, i / 20, 1);
    const shade = 0.72 + 0.28 * Math.sqrt(near);
    const a = soft[j * w + i], q = (py * ow + px) * 4, p = (j * w + i) * 3;
    for (let c = 0; c < 3; c++) rgba[q + c] = Math.round(rgba[q + c] * (1 - a) + data[p + c] * shade * a);
  }
}
// Stands a shipped cut-out (`art`: its name; `dir`: its folder in assets/art, ui unless given) in an object's cut-out, with a soft shadow at its left and under it.
async function layThing(rgba, [ox, oy, ow, oh], { art, dir = 'ui', box: [x, y, w, h] }) {
  const { data } = await sharp(path.join(ROOT, `assets/art/${dir}/${art}.webp`)).resize(w, h, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const alpha = Float32Array.from({ length: w * h }, (_, i) => data[i * 4 + 3] / 255);
  const shadow = boxBlur1(alpha, w, h, 3);
  const over = (i, j, a, color) => {
    const px = i + x - ox, py = j + y - oy;
    if (px < 0 || py < 0 || px >= ow || py >= oh) return;
    const q = (py * ow + px) * 4;
    for (let c = 0; c < 3; c++) rgba[q + c] = Math.round(rgba[q + c] * (1 - a) + color(c) * a);
  };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) over(i + 3, j + 3, shadow[j * w + i] * 0.45, () => 50);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) over(i, j, alpha[j * w + i], (c) => data[(j * w + i) * 4 + c]);
}
// A one-channel box blur, radius r.
function boxBlur1(a, w, h, r) {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h) sum += a[(y + dy) * w + x + dx];
    out[y * w + x] = sum / (2 * r + 1) ** 2;
  }
  return out;
}

async function doRoom(id, spec, session, record, rooms) {
  const t0 = Date.now();
  // The colours the app shows (the backdrop WebP, after any Slice A2 lift).
  const shown = await rgbOf(path.join(ROOT, spec.backdrop));
  const full = await rgbOf(path.join(IN, spec.full), shown.h);
  const empty = await rgbOf(path.join(IN, spec.empty), shown.h);
  const { w, h } = shown;
  if (full.w !== w || full.h !== h || empty.w !== w || empty.h !== h) throw new Error(`${id}: the pictures are not the same size`);
  const { alpha, tone } = differenceAlpha(full, empty);
  // A traced object's box is its parts' box (needed before any object is cut: owner() reads every box).
  for (const o of spec.objects) if (o.via === 'poly') o.box = partsBox(o.parts, w, h);
  const inBox = (box, x, y) => { const [x0, y0, x1, y1] = boxPx(box, w, h); return x >= x0 && x < x1 && y >= y0 && y < y1; };
  const owner = (x, y) => spec.objects.findIndex((o) => inBox(o.box, x, y) && !(o.cut ?? []).some((c) => inBox(c, x, y)));
  const dir = path.join(ROOT, ROOM_OUT.dir, id);
  mkdirSync(dir, { recursive: true });
  const sheet = [];
  const objects = [];
  for (const [k, o] of spec.objects.entries()) {
    const [x0, y0, x1, y1] = boxPx(o.box, w, h);
    const bw = x1 - x0, bh = y1 - y0;
    // Alpha inside the box, in box pixels.
    let a = new Float32Array(bw * bh);
    if (o.via === 'poly') {
      const all = await polyAlpha(o.parts, w, h);
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) a[y * bw + x] = all[(y + y0) * w + x + x0];
    }
    // `both`: the model's object, kept only where the difference also found it
    // (within `near` px): the model drops the soft wall shadows, the difference
    // drops anything the model wrongly takes from the room around.
    const model = o.via === 'model' || o.via === 'both' ? await modelAlpha(shown, w, x0, y0, bw, bh, session) : null;
    if (o.via === 'diff' || o.via === 'both') {
      const hard = new Uint8Array(w * h);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = y * w + x;
        const p = i * 3;
        if (owner(x, y) !== k || (o.noGreen && isGreen(full.data[p], full.data[p + 1], full.data[p + 2]))) continue;
        hard[i] = alpha[i] >= 0.5 ? 1 : 0;
      }
      const clean = objectMask(Float32Array.from(hard), w, h, { open: o.open ?? DIFF.open });
      const edge = dilate(clean, w, h, 2); // the soft edge: up to 2 px past the clean mask
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = y * w + x;
        a[(y - y0) * bw + x - x0] = clean[i] ? 1 : edge[i] ? alpha[i] : 0;
      }
    }
    if (o.via === 'both') {
      const found = new Uint8Array(bw * bh);
      for (let i = 0; i < bw * bh; i++) found[i] = a[i] >= 0.5 ? 1 : 0;
      const near = dilate(found, bw, bh, o.near ?? 4);
      for (let i = 0; i < bw * bh; i++) a[i] = near[i] ? model[i] : 0;
    }
    if (model) {
      if (o.via === 'model') a = model;
      if (o.noGreen) {
        for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
          const p = ((y + y0) * w + x + x0) * 3;
          if (isGreen(full.data[p], full.data[p + 1], full.data[p + 2])) a[y * bw + x] = 0;
        }
      }
      // Only the big parts, and nothing faint.
      const hard = new Uint8Array(bw * bh);
      for (let i = 0; i < bw * bh; i++) hard[i] = a[i] >= 0.5 ? 1 : 0;
      const clean = objectMask(Float32Array.from(hard), bw, bh, { open: o.via === 'model' ? (o.open ?? 2) : 2, minShare: 0.006, fill: !o.holes });
      const edge = dilate(clean, bw, bh, 2);
      for (let i = 0; i < bw * bh; i++) a[i] = clean[i] ? Math.max(a[i], 0.98) : edge[i] ? a[i] : 0;
    }
    if (o.also) {
      const all = await polyAlpha(o.also, w, h);
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) a[y * bw + x] = Math.max(a[y * bw + x], all[(y + y0) * w + x + x0]);
    }
    for (const c of o.cut ?? []) {
      const [cx0, cy0, cx1, cy1] = boxPx(c, w, h);
      for (let y = Math.max(cy0, y0); y < Math.min(cy1, y1); y++) for (let x = Math.max(cx0, x0); x < Math.min(cx1, x1); x++) a[(y - y0) * bw + x - x0] = 0;
    }
    const b = bounds(a, bw, bh, 0.02);
    if (!b) throw new Error(`${id}/${o.id}: nothing was cut out`);
    const [cx, cy, cw, ch] = b;
    const rgba = Buffer.alloc(cw * ch * 4);
    const mask = new Uint8Array(w * h);
    let area = 0;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const v = a[(y + cy) * bw + x + cx];
      const gx = x + cx + x0, gy = y + cy + y0, i = gy * w + gx;
      const q = (y * cw + x) * 4;
      rgba[q] = shown.data[i * 3]; rgba[q + 1] = shown.data[i * 3 + 1]; rgba[q + 2] = shown.data[i * 3 + 2];
      rgba[q + 3] = Math.round(v * 255);
      if (v >= 0.5) { mask[i] = 1; area++; }
    }
    for (const lay of [o.inlay ?? []].flat()) await (lay.art ? layThing : layInlay)(rgba, [x0 + cx, y0 + cy, cw, ch], lay);
    const file = `${ROOM_OUT.dir}/${id}/${o.id}.webp`;
    const buf = await sharp(rgba, { raw: { width: cw, height: ch, channels: 4 } }).webp({ quality: ROOM_OUT.quality, alphaQuality: ROOM_OUT.alphaQuality, effort: 6 }).toBuffer();
    writeFileSync(path.join(ROOT, file), buf);
    sheet.push(await sharp(rgba, { raw: { width: cw, height: ch, channels: 4 } }).png().toBuffer());
    const box = [x0 + cx, y0 + cy, cw, ch];
    objects.push({ id: o.id, file, box, ...(o.keep ? { keep: o.keep } : {}), shape: tapShape(mask, w, box) });
    record.objects.push({ room: id, id: o.id, via: o.via, file, box, area, bytes: buf.length });
  }
  const decor = spec.decor.map((d) => { const [x0, y0, x1, y1] = boxPx(d.box, w, h); return { id: d.id, box: [x0, y0, x1 - x0, y1 - y0] }; });
  rooms[id] = { backdrop: spec.backdrop, size: [w, h], cell: ROOM_OUT.cell, objects, decor };
  record.rooms[id] = { tone: tone.map(([g, o]) => [Math.round(g * 1000) / 1000, Math.round(o * 10) / 10]), ms: Date.now() - t0 };

  // The check images.
  const shots = path.join(ROOT, 'docs/screenshots/rooms');
  mkdirSync(shots, { recursive: true });
  await drawOutlines(id, spec.backdrop, objects);
  const H = 300;
  const tiles = [];
  for (const s of sheet) {
    const m = await sharp(s).metadata();
    const scale = Math.min(H / m.height, 420 / m.width);
    tiles.push({ input: await sharp(s).resize(Math.round(m.width * scale), Math.round(m.height * scale)).toBuffer(), w: Math.round(m.width * scale), h: Math.round(m.height * scale) });
  }
  const SW = tiles.reduce((t, s) => t + s.w + 30, 30), SH = H + 40;
  let x = 30;
  const comp = tiles.map((t) => { const c = { input: t.input, left: x, top: 20 + H - t.h }; x += t.w + 30; return c; });
  await sharp(CHECKER(SW, SH), { raw: { width: SW, height: SH, channels: 3 } }).composite(comp).jpeg({ quality: 82 }).toFile(path.join(shots, `${id}-cutouts.jpg`));
  console.log(`${id}: ${objects.map((o) => o.id).join(', ')} (${Date.now() - t0} ms)`);
}

if (process.argv.includes('--shapes')) {
  const { ROOMS_ART, HOME_ART, WORLD_ART } = await import('../data/rooms.js');
  for (const [id, room] of [...Object.entries(ROOMS_ART), ['home', HOME_ART], ['world', WORLD_ART]]) {
    const [w, h] = room.size;
    for (const o of room.objects) o.shape = tapShape(await shippedMask(o, w, h), w, o.box);
    await drawOutlines(id, room.backdrop, room.objects);
    console.log(`${id}: tap shapes and ${id}-outlines.jpg: ${room.objects.map((o) => o.id).join(', ')}`);
  }
  writeRoomsData(ROOMS_ART, HOME_ART, WORLD_ART);
  process.exit(0);
}

function writeRoomsData(rooms, home, world) {
  const text = `// data/rooms.js — written by \`npm run art:rooms\` (tools/art-rooms.js, Slices H2 and PR B). Do not edit by hand.
// Each room: its picture (backdrop, size in px), the tappable objects cut out of
// it (file, box [x, y, w, h] in picture px, shape: a grid of cell px cells,
// src/rooms.js decodeBits), and the decor's tap boxes. HOME_ART: the home, one
// painting (home-scene) and its five objects (learn, play, explore, deen, today), the same way.
// WORLD_ART: the world map behind the Explore room's board and its seven continents.
export const ROOMS_ART = ${JSON.stringify(rooms, null, 1)};
export const HOME_ART = ${JSON.stringify(home, null, 1)};
export const WORLD_ART = ${JSON.stringify(world, null, 1)};
`;
  writeFileSync(path.join(ROOT, 'data/rooms.js'), text);
}

const session = await loadModel();
const record = { rooms: {}, objects: [] };
const made = {};
const SCENES = { ...ROOM_ART, home: HOME_SCENE, world: WORLD_MAP };
for (const [id, spec] of Object.entries(SCENES)) if (!only || only.includes(id)) await doRoom(id, spec, session, record, made);
if (only) {
  // What was not made again stays as it was.
  const before = await import('../data/rooms.js');
  const old = JSON.parse(readFileSync(path.join(ROOT, 'art/rooms-build.json'), 'utf8'));
  const kept = { ...before.ROOMS_ART, home: before.HOME_ART, world: before.WORLD_ART };
  for (const id of Object.keys(SCENES)) made[id] ??= kept[id];
  record.rooms = Object.fromEntries(Object.keys(SCENES).map((id) => [id, record.rooms[id] ?? old.rooms[id]]));
  record.objects = Object.keys(SCENES).flatMap((id) => (only.includes(id) ? record : old).objects.filter((o) => o.room === id));
}
record.totals = { bytes: record.objects.reduce((t, o) => t + o.bytes, 0) };
writeFileSync(path.join(ROOT, 'art/rooms-build.json'), `${JSON.stringify(record, null, 1)}\n`);
writeRoomsData(Object.fromEntries(Object.keys(ROOM_ART).map((id) => [id, made[id]])), made.home, made.world);
console.log(`Wrote data/rooms.js; cut-outs: ${record.totals.bytes} bytes`);
