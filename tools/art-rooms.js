// tools/art-rooms.js — `npm run art:rooms` (Slice H2, dev only).
// Cuts the tappable objects out of the four clay rooms and the four places out
// of their tiles, from the list in data/room-art.js. Writes:
//   assets/rooms/<room>/<object>.webp  each object, cut out of the room picture
//                                      the app shows (so its light is the room's)
//   assets/rooms/places/<place>.webp   the home's four places
//   data/rooms.js                      where each object sits, its tap shape, the decor
//   art/rooms-build.json               the full record (method, sizes, areas)
//   docs/screenshots/rooms/<room>-outlines.jpg and <room>-cutouts.jpg (the check images)
// Uses sharp and the cut-out model (npm run art:setup), like `npm run art`.

import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOM_ART, PLACE_ART, ROOM_OUT } from '../data/room-art.js';
import { DIFF, toneFit, applyTone, boxBlur, shiftedDiff, softAlpha, objectMask, dilate, boxPx, bounds, isGreen } from './art/diffmask.js';
import { loadModel, predictAlpha } from './art/model.js';
import { cutOut } from './art/cutout.js';
import { maskToCells } from '../src/rooms.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const IN = path.join(ROOT, 'art/incoming');
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
const W = ROOM_OUT.width;

async function rgbOf(file, width = W) {
  const { data, info } = await sharp(file).resize(width).removeAlpha().raw().toBuffer({ resolveWithObject: true });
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
const COLORS = [[255, 0, 200], [0, 170, 255], [255, 150, 0], [40, 200, 40], [150, 70, 255]];

// The cut-out model's 0..1 alpha for a box of the shown picture.
async function modelAlpha(shown, w, x0, y0, bw, bh, session) {
  const rgb = Buffer.alloc(bw * bh * 3);
  for (let y = 0; y < bh; y++) shown.data.copy(rgb, y * bw * 3, ((y + y0) * w + x0) * 3, ((y + y0) * w + x0 + bw) * 3);
  const bg = [0, 1, 2].map((c) => { const v = []; for (let x = 0; x < bw; x++) v.push(rgb[x * 3 + c], rgb[((bh - 1) * bw + x) * 3 + c]); v.sort((p, q) => p - q); return v[v.length >> 1]; });
  return predictAlpha(session, rgb, bw, bh, bg);
}

async function doRoom(id, spec, session, record, rooms) {
  const t0 = Date.now();
  const full = await rgbOf(path.join(IN, spec.full));
  const empty = await rgbOf(path.join(IN, spec.empty));
  // The colours the app shows (the backdrop WebP, after any Slice A2 lift).
  const shown = await rgbOf(path.join(ROOT, spec.backdrop));
  const { w, h } = shown;
  if (full.w !== w || full.h !== h || empty.w !== w || empty.h !== h) throw new Error(`${id}: the pictures are not the same size`);
  const { alpha, tone } = differenceAlpha(full, empty);
  const inBox = (box, x, y) => { const [x0, y0, x1, y1] = boxPx(box, w, h); return x >= x0 && x < x1 && y >= y0 && y < y1; };
  const owner = (x, y) => spec.objects.findIndex((o) => inBox(o.box, x, y) && !(o.cut ?? []).some((c) => inBox(c, x, y)));
  const dir = path.join(ROOT, ROOM_OUT.dir, id);
  mkdirSync(dir, { recursive: true });
  const outline = Buffer.from(shown.data);
  const sheet = [];
  const objects = [];
  for (const [k, o] of spec.objects.entries()) {
    const [x0, y0, x1, y1] = boxPx(o.box, w, h);
    const bw = x1 - x0, bh = y1 - y0;
    // Alpha inside the box, in box pixels.
    let a = new Float32Array(bw * bh);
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
      const clean = objectMask(Float32Array.from(hard), bw, bh, { open: o.via === 'model' ? (o.open ?? 2) : 2, minShare: 0.006 });
      const edge = dilate(clean, bw, bh, 2);
      for (let i = 0; i < bw * bh; i++) a[i] = clean[i] ? Math.max(a[i], 0.98) : edge[i] ? a[i] : 0;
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
    // Outline for the check image: shape pixels with an outside pixel 3 px away.
    const inMask = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x];
    for (let y = y0 + cy; y < y0 + cy + ch; y++) for (let x = x0 + cx; x < x0 + cx + cw; x++) {
      if (inMask(x, y) && (!inMask(x - 3, y) || !inMask(x + 3, y) || !inMask(x, y - 3) || !inMask(x, y + 3))) outline.set(COLORS[k % COLORS.length], (y * w + x) * 3);
    }
    const file = `${ROOM_OUT.dir}/${id}/${o.id}.webp`;
    const buf = await sharp(rgba, { raw: { width: cw, height: ch, channels: 4 } }).webp({ quality: ROOM_OUT.quality, alphaQuality: ROOM_OUT.alphaQuality, effort: 6 }).toBuffer();
    writeFileSync(path.join(ROOT, file), buf);
    sheet.push(await sharp(rgba, { raw: { width: cw, height: ch, channels: 4 } }).png().toBuffer());
    const box = [x0 + cx, y0 + cy, cw, ch];
    objects.push({ id: o.id, file, box, shape: maskToCells(mask, w, box, ROOM_OUT.cell) });
    record.objects.push({ room: id, id: o.id, via: o.via, file, box, area, bytes: buf.length });
  }
  const decor = spec.decor.map((d) => { const [x0, y0, x1, y1] = boxPx(d.box, w, h); return { id: d.id, box: [x0, y0, x1 - x0, y1 - y0] }; });
  rooms[id] = { backdrop: spec.backdrop, size: [w, h], cell: ROOM_OUT.cell, objects, decor };
  record.rooms[id] = { tone: tone.map(([g, o]) => [Math.round(g * 1000) / 1000, Math.round(o * 10) / 10]), ms: Date.now() - t0 };

  // The check images.
  const shots = path.join(ROOT, 'docs/screenshots/rooms');
  mkdirSync(shots, { recursive: true });
  await sharp(outline, { raw: { width: w, height: h, channels: 3 } }).resize(1280).jpeg({ quality: 80 }).toFile(path.join(shots, `${id}-outlines.jpg`));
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

async function doPlaces(session, record) {
  const places = {};
  mkdirSync(path.join(ROOT, ROOM_OUT.dir, 'places'), { recursive: true });
  for (const [id, source] of Object.entries(PLACE_ART)) {
    const bytes = (await import('node:fs')).readFileSync(path.join(IN, source));
    const meta = await sharp(bytes).metadata();
    const cut = await cutOut({ bytes, crop: [0, 0, meta.width, meta.height], workLong: 1400, session });
    const [bx, by, bw, bh] = cut.box;
    const file = `${ROOM_OUT.dir}/places/${id}.webp`;
    const img = sharp(cut.rgba, { raw: { width: cut.w, height: cut.h, channels: 4 } }).extract({ left: bx, top: by, width: bw, height: bh })
      .resize({ width: bw >= bh ? ROOM_OUT.placePx : null, height: bh > bw ? ROOM_OUT.placePx : null });
    const { data, info } = await img.webp({ quality: ROOM_OUT.quality, alphaQuality: ROOM_OUT.alphaQuality, effort: 6 }).toBuffer({ resolveWithObject: true });
    writeFileSync(path.join(ROOT, file), data);
    places[id] = { file, size: [info.width, info.height] };
    record.places.push({ id, source, file, size: [info.width, info.height], bytes: data.length });
    console.log(`place ${id}: ${info.width} x ${info.height}, ${data.length} bytes`);
  }
  return places;
}

const session = await loadModel();
const record = { rooms: {}, objects: [], places: [] };
const rooms = {};
for (const [id, spec] of Object.entries(ROOM_ART)) if (!only || only.includes(id)) await doRoom(id, spec, session, record, rooms);
if (only && !only.includes('places')) {
  console.log('(--only: data/rooms.js not written)');
} else {
  const places = await doPlaces(session, record);
  record.totals = { bytes: [...record.objects, ...record.places].reduce((t, o) => t + o.bytes, 0) };
  writeFileSync(path.join(ROOT, 'art/rooms-build.json'), `${JSON.stringify(record, null, 1)}\n`);
  const text = `// data/rooms.js — written by \`npm run art:rooms\` (tools/art-rooms.js, Slice H2). Do not edit by hand.
// Each room: its picture (backdrop, size in px), the tappable objects cut out of
// it (file, box [x, y, w, h] in picture px, shape: a grid of cell px cells,
// src/rooms.js decodeBits), and the decor's tap boxes. PLACES: the home's places.
export const ROOMS_ART = ${JSON.stringify(rooms, null, 1)};
export const PLACES_ART = ${JSON.stringify(places, null, 1)};
`;
  writeFileSync(path.join(ROOT, 'data/rooms.js'), text);
  console.log(`Wrote data/rooms.js; cut-outs and places: ${record.totals.bytes} bytes`);
}
