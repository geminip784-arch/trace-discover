// tools/lesson-books.js — `npm run lesson-books` (dev only): the little lessons' books and their two doors.
// From data/lesson-covers.js and the clay pictures already in assets/art/ (run `npm run art` first), writes:
//   assets/lesson-books/<lesson>.webp   each lesson's book as it stands on the bookcase: its back to us
//   assets/lesson-books/door-learn.webp the Learn room's wall shelf with the first books on it
//   assets/lesson-books/door-play.webp  the Play room's small bookcase, on its feet on the sand
//   data/lesson-books.js                every book's size, and where each door stands in its room
// The shelf and the bookcase are cut out of the reading corner's own bookcase, so all three match.
// Uses sharp, like `npm run art`; never loaded by the app.

import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLAYS, LESSON_COVERS } from '../data/lesson-covers.js';
import { LESSONS } from '../data/lessons.js';
import { backLayout, clayBack, hexRgb } from './art/book.js';
import { maskToCells } from '../src/rooms.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ART = path.join(ROOT, 'assets/art');
const OUT = 'assets/lesson-books';
const CORNER = path.join(ROOT, 'art/incoming/room-reading-corner.jpg');
mkdirSync(path.join(ROOT, OUT), { recursive: true });

// px: twice their size in the 1920-wide reading corner, sharp on the tablet.
const BACK = { w: 240, h: 336 };
const CELL = 8;

const raw = async (img) => { const { data, info } = await img.raw().toBuffer({ resolveWithObject: true }); return { data, w: info.width, h: info.height }; };
const picture = (p) => sharp(p.data, { raw: { width: p.w, height: p.h, channels: 4 } });
const png = (p) => picture(p).png().toBuffer();
// The clay's own texture, from the cream swatch: how much lighter or darker than its surroundings.
const swatch = await raw(sharp(path.join(ART, 'swatches/swatch-cream.webp')).greyscale());
const smooth = await raw(sharp(path.join(ART, 'swatches/swatch-cream.webp')).greyscale().blur(12));
const step = swatch.data.length / (swatch.w * swatch.h), stepB = smooth.data.length / (smooth.w * smooth.h);
const grainFrom = (ox, oy) => (x, y) => {
  const i = ((y + oy) % swatch.h) * swatch.w + ((x + ox) % swatch.w);
  return 1 + 4 * (swatch.data[i * step] / smooth.data[i * stepB] - 1);
};

// A soft shadow of a picture (its alpha only), warm brown.
async function shadowOf(buf, blur, strength) {
  const p = await raw(sharp(buf).ensureAlpha());
  for (let i = 0; i < p.w * p.h; i++) { p.data[i * 4] = 62; p.data[i * 4 + 1] = 36; p.data[i * 4 + 2] = 16; p.data[i * 4 + 3] = Math.round(p.data[i * 4 + 3] * strength); }
  return picture(p).blur(blur).png().toBuffer();
}
// A clay picture fitted in a box, standing on its lower edge.
async function standing(file, [x, y, w, h]) {
  const buf = await sharp(path.join(ART, `${file}.webp`)).trim().resize(Math.round(w), Math.round(h), { fit: 'inside' }).png().toBuffer();
  const m = await sharp(buf).metadata();
  return { input: buf, left: Math.round(x + (w - m.width) / 2), top: Math.round(y + h - m.height) };
}

async function bookBack({ color, who, thing, tall }, n) {
  const w = BACK.w, h = Math.round(BACK.h * tall);
  const place = backLayout(w, h);
  const layers = [];
  for (const [file, box] of [[who, place.who], [thing, place.thing]]) {
    const it = await standing(file, box);
    layers.push({ input: await shadowOf(await sharp(it.input).extend({ top: 8, bottom: 8, left: 8, right: 8, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(), 3, 0.45), left: it.left - 5, top: it.top - 3 }, it);
  }
  const clay = { data: clayBack(w, h, hexRgb(CLAYS[color]), grainFrom(n * 37, n * 23)), w, h };
  return picture(clay).composite(layers).png().toBuffer();
}

// ---- the wood of the doors, cut out of the reading corner (px of the 2720-wide picture) ----
// The wall behind it is mint and the skirting board white: brown clay, dark or light, has clearly more red than green.
async function woodOf([x, y, w, h], poly) {
  const p = await raw(sharp(CORNER).extract({ left: x, top: y, width: w, height: h }).ensureAlpha());
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><polygon points="${poly.map(([a, b]) => `${a - x},${b - y}`).join(' ')}" fill="#fff"/></svg>`;
  const inside = await raw(sharp(Buffer.from(svg)).ensureAlpha());
  for (let i = 0; i < w * h; i++) {
    const wood = Math.min(1, Math.max(0, ((p.data[i * 4] - p.data[i * 4 + 1]) / (p.data[i * 4] + p.data[i * 4 + 1] + 1) - 0.045) / 0.05));
    p.data[i * 4 + 3] = Math.round(255 * wood * (inside.data[i * 4 + 3] / 255));
  }
  return p;
}
const mirrored = async (p) => {
  const half = await png(p);
  return sharp({ create: { width: p.w * 2, height: p.h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: half, left: 0, top: 0 }, { input: await sharp(half).flop().toBuffer(), left: p.w, top: 0 }]).png().toBuffer();
};

const backs = {};
for (const [n, { id }] of LESSONS.entries()) {
  backs[id] = await bookBack(LESSON_COVERS[id], n);
  await sharp(backs[id]).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(path.join(ROOT, OUT, `${id}.webp`));
}
const books = Object.fromEntries(await Promise.all(Object.entries(backs).map(async ([id, b]) => { const m = await sharp(b).metadata(); return [id, [m.width / 2, m.height / 2]]; })));

// A door: its wood at `scale`, with books standing on `rows` ({ ids, x, floor, step, w } in door px), over a
// soft shadow. Written at the size the room shows on a sharp screen (`dense` px to one px of the room).
async function door(name, { wood, dense, at, rows, front = null, pad }) {
  const { width: w, height: h } = await sharp(wood).metadata();
  const layers = [];
  for (const { ids, x, floor, step: across, w: bw } of rows) {
    for (const [k, id] of ids.entries()) {
      const b = await sharp(backs[id]).resize(bw).png().toBuffer();
      const m = await sharp(b).metadata();
      const left = Math.round(x + k * across), top = Math.round(floor - m.height);
      const wide = await sharp(b).extend({ top: 6, bottom: 6, left: 6, right: 6, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
      layers.push({ input: await shadowOf(wide, 3, 0.4), left: left - 2, top: top - 5 }, { input: b, left, top });
    }
  }
  const drawn = await sharp({ create: { width: w, height: h + pad.top, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: wood, left: 0, top: pad.top }, ...layers.map((l) => ({ ...l, top: l.top + pad.top }))]).png().toBuffer();
  const W = w + 2 * pad.side, H = h + pad.top + pad.bottom;
  const room = { create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } };
  const under = await sharp(room).composite([{ input: drawn, left: pad.side, top: 0 }]).png().toBuffer();
  const shade = front ? await front(W, H, pad) : await sharp(room).composite([{ input: await sharp(await shadowOf(under, pad.bottom / 3, 0.42)).extract({ left: 0, top: 0, width: W - pad.shift[0], height: H - pad.shift[1] }).toBuffer(), left: pad.shift[0], top: pad.shift[1] }]).png().toBuffer();
  const file = `${OUT}/door-${name}.webp`;
  await sharp(shade).composite([{ input: under, left: 0, top: 0 }]).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(path.join(ROOT, file));
  // Its tap shape is the wood and the books, not the shadow.
  const bw = Math.round(W / dense), bh = Math.round(H / dense);
  const a = await raw(sharp(under).resize(bw, bh, { fit: 'fill' }).ensureAlpha());
  const mask = Uint8Array.from({ length: bw * bh }, (_, i) => (a.data[i * 4 + 3] >= 128 ? 1 : 0));
  return { file, box: [...at, bw, bh], shape: maskToCells(mask, bw, [0, 0, bw, bh], CELL) };
}

const first = LESSONS.map((l) => l.id);
// The Learn room: the bookcase's own top board hangs on the wall, and the books stand on it.
const board = await woodOf([494, 424, 1740, 116], [[494, 424], [2234, 424], [2234, 480], [2226, 520], [2160, 528], [2040, 530], [1900, 529], [1700, 533], [1500, 529], [1360, 531], [1180, 530], [1000, 529], [860, 526], [720, 529], [560, 525], [505, 522], [494, 480]]);
const learnW = 900;
const learn = await door('learn', {
  wood: await sharp(await png(board)).resize(learnW).png().toBuffer(), dense: 1.6, at: [1090, 158],
  rows: [{ ids: first.slice(0, 6), x: 82, floor: 20, step: 124, w: 118 }], pad: { top: 160, side: 18, bottom: 26, shift: [8, 12] },
});
// The Play room: the bookcase's left half and its mirror image, on its feet.
const half = await woodOf([494, 424, 866, 910], [[494, 424], [1360, 424], [1360, 1231], [1180, 1236], [1000, 1229], [770, 1232], [762, 1262], [740, 1268], [724, 1264], [722, 1290], [702, 1318], [660, 1326], [612, 1318], [594, 1290], [592, 1255], [600, 1232], [530, 1231], [505, 1210], [494, 1100]]);
const playW = 660, s = playW / 1732;
const play = await door('play', {
  wood: await sharp(await mirrored(half)).resize(playW).png().toBuffer(), dense: 1.6, at: [1118, 356],
  rows: [
    { ids: first.slice(0, 7), x: 166 * s, floor: 370 * s, step: 201 * s, w: Math.round(164 * s) },
    { ids: first.slice(7), x: 166 * s, floor: 705 * s, step: 201 * s, w: Math.round(158 * s) },
  ],
  pad: { top: 0, side: 26, bottom: 26, shift: [0, 0] },
  // It stands on sand: the shadow lies on the ground, along its feet and to the right.
  front: async (W, H, pad) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><ellipse cx="${W / 2 + 8}" cy="${H - pad.bottom - 5}" rx="${W / 2 - 34}" ry="11" fill="#3E2410" fill-opacity="0.5"/></svg>`)).blur(5).png().toBuffer(),
});

writeFileSync(path.join(ROOT, 'data/lesson-books.js'), `// data/lesson-books.js — written by \`npm run lesson-books\` (tools/lesson-books.js). Do not edit by hand.
// BOOKS: each lesson's book, its size [w, h] in px of the 1920-wide reading corner (assets/lesson-books/<id>.webp).
// DOORS: the shelf in the Learn room and the bookcase in the Play room, as data/rooms.js has a room's objects.
export const BOOKS = ${JSON.stringify(books)};
export const DOORS = ${JSON.stringify({ learn, play }, null, 1)};
`);
console.log(`${Object.keys(books).length} books, 2 doors`);
