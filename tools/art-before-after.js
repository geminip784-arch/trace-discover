// tools/art-before-after.js — Slice A2's before/after pictures, for the pull
// request and for checking the per-picture fixes by eye (dev only, uses sharp
// and the cut-out model like `npm run art`). Run after `npm run art`:
//   node tools/art-before-after.js
// Writes docs/screenshots/art-a2/*.jpg:
//   dino.jpg          the dino sheet as drawn, above the recoloured cut-outs
//   explore-rooms.jpg room-explore and inside-explore before (top) and after
//                     (middle) the shared lift, and inside-play to match (bottom)
//   lion.jpg          a lion on a honey floor without (left) and with (right) its contact shadow
//   boards.jpg        both boards with the measured writing surface (red) and frame (blue)
//   swatches.jpg      the swatch sheet with the middle 80% used (red), and the six results
//   dino-duck-rabbit.jpg  a recoloured dino pose beside a duck and a rabbit pose,
//                     each the same height, on cream and on the honey floor
// Give picture names to write only those: node tools/art-before-after.js dino-duck-rabbit

import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { artAssets, BOARDS, LIFT, SWATCHES, DINO_GREEN } from '../data/art-assets.js';
import { hexToRgb } from './art/color.js';
import { centreBox, liftTable, applyTable, addContactShadow } from './art/adjust.js';
import { loadModel } from './art/model.js';
import { cutOut } from './art/cutout.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = path.join(ROOT, 'docs/screenshots/art-a2');
const raw = (f) => path.join(ROOT, 'art/incoming', f);
const asset = (name) => artAssets().find((a) => a.name === name);
const build = JSON.parse(readFileSync(path.join(ROOT, 'art/art-build.json'), 'utf8'));
const built = (name) => build.assets.find((a) => a.name === name);
const CREAM = { r: 250, g: 244, b: 230 };
const HONEY = { r: 214, g: 160, b: 92 };
mkdirSync(OUT, { recursive: true });

const svgRects = (w, h, rects) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${rects.map(([x, y, rw, rh, c]) => `<rect x="${x}" y="${y}" width="${rw}" height="${rh}" fill="none" stroke="${c}" stroke-width="${Math.max(3, w / 300)}"/>`).join('')}</svg>`);
const label = (w, text) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="40"><rect width="100%" height="100%" fill="#fff"/><text x="12" y="28" font-family="sans-serif" font-size="22" fill="#333">${text}</text></svg>`);
async function stack(parts, width, file) {
  // parts: [{ buf, h }] already `width` wide.
  const height = parts.reduce((s, p) => s + p.h, 0);
  let y = 0;
  const comp = parts.map((p) => { const c = { input: p.buf, left: 0, top: y }; y += p.h; return c; });
  await sharp({ create: { width, height, channels: 3, background: '#fff' } }).composite(comp).jpeg({ quality: 82 }).toFile(path.join(OUT, file));
  console.log(`docs/screenshots/art-a2/${file}`);
}
const strip = async (buf, width) => {
  const b = await sharp(buf).resize({ width }).removeAlpha().png().toBuffer();
  return { buf: b, h: (await sharp(b).metadata()).height };
};
const text = (w, t) => ({ buf: label(w, t), h: 40 });
const ONLY = process.argv.slice(2);
const want = (name) => !ONLY.length || ONLY.includes(name);
const DINO_RGB = `RGB(${hexToRgb(DINO_GREEN).join(',')})`;

// The dino: sheet as drawn / the five cut-outs, recoloured.
if (want('dino')) {
  const W = 1500;
  const before = await strip(await sharp(raw('story-dino.jpg')).resize({ width: W }).toBuffer(), W);
  const tiles = await Promise.all([1, 2, 3, 4, 5].map((n) => sharp(path.join(ROOT, asset(`story-dino-${n}`).file)).resize({ height: 380 }).toBuffer()));
  const metas = await Promise.all(tiles.map((t) => sharp(t).metadata()));
  const slot = W / 5;
  const after = await sharp({ create: { width: W, height: 420, channels: 3, background: CREAM } })
    .composite(tiles.map((t, i) => ({ input: t, left: Math.round(i * slot + (slot - metas[i].width) / 2), top: 20 }))).png().toBuffer();
  await stack([text(W, 'Before: story-dino.jpg as drawn'), before, text(W, `After: the cut-outs, body green moved to ${DINO_RGB}, shading kept`), { buf: after, h: 420 }], W, 'dino.jpg');
}

// The explore rooms: before, after, and inside-play for comparison.
if (want('explore-rooms')) {
  const W = 760;
  const lift = built(LIFT.rooms[0]).lift;
  const row = async (bufs) => {
    const imgs = await Promise.all(bufs.map((b) => sharp(b).resize({ width: W }).removeAlpha().png().toBuffer()));
    const h = (await sharp(imgs[0]).metadata()).height;
    return { buf: await sharp({ create: { width: W * 2, height: h, channels: 3, background: '#fff' } }).composite(imgs.map((input, i) => ({ input, left: i * W, top: 0 }))).png().toBuffer(), h };
  };
  const before = await row(await Promise.all(LIFT.rooms.map((n) => sharp(raw(asset(n).source)).resize({ width: W }).toBuffer())));
  const after = await row(LIFT.rooms.map((n) => path.join(ROOT, asset(n).file)));
  const ref = await row([path.join(ROOT, asset(LIFT.matchTo).file), path.join(ROOT, asset(LIFT.matchTo).file)]);
  const full = await row(await Promise.all(LIFT.rooms.map(async (n) => {
    const { data, info } = await sharp(raw(asset(n).source)).resize({ width: W }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return sharp(Buffer.from(applyTable(data, liftTable(lift.full))), { raw: info }).png().toBuffer();
  })));
  await stack([
    text(W * 2, 'Before: room-explore (left) and inside-explore (right)'), before,
    text(W * 2, `After: both lifted the same (gamma ${lift.lift}), shipped`), after,
    text(W * 2, 'For comparison: inside-play'), { buf: ref.buf, h: ref.h },
    text(W * 2, `Not shipped: a full brightness match (gamma ${lift.full}) washes out the clay`), full,
  ], W * 2, 'explore-rooms.jpg');
}

// The lion: without and with the contact shadow, on a honey floor.
if (want('lion')) {
  const a = asset('story-lion-1');
  const b = built('story-lion-1');
  const bytes = readFileSync(raw(a.source));
  const session = await loadModel();
  const crop = [b.box[0] - 60, b.box[1] - 60, b.box[2] + 120, b.box[3] + 120];
  const cut = await cutOut({ bytes, crop, workLong: 600, session, options: {} });
  const plain = await sharp(Buffer.from(cut.rgba.buffer), { raw: { width: cut.w, height: cut.h, channels: 4 } }).png().toBuffer();
  const sh = addContactShadow(cut.rgba, cut.w, cut.h);
  const shadow = await sharp(Buffer.from(sh.rgba.buffer), { raw: { width: cut.w, height: sh.h, channels: 4 } }).png().toBuffer();
  const W = 900;
  const floor = await sharp({ create: { width: W, height: 560, channels: 3, background: HONEY } })
    .composite([{ input: await sharp(plain).resize({ height: 440 }).toBuffer(), left: 20, top: 60 }, { input: await sharp(shadow).resize({ height: Math.round(440 * sh.h / cut.h) }).toBuffer(), left: 470, top: 60 }])
    .png().toBuffer();
  await stack([text(W, 'On a honey floor: without (left) and with (right) the contact shadow'), { buf: floor, h: 560 }], W, 'lion.jpg');
}

// The boards, measured.
if (want('boards')) {
  const W = 960;
  const parts = [];
  for (const bd of BOARDS) {
    const m = built(bd.name).board;
    const file = path.join(ROOT, asset(bd.name).file);
    const meta = await sharp(file).metadata();
    const over = svgRects(meta.width, meta.height, [[...m.surfacePx, '#ff2a2a'], [...m.framePx, '#2a4bff']]);
    parts.push(text(W, `${bd.name}: writing surface (red), frame (blue)`), await strip(await sharp(file).composite([{ input: over }]).png().toBuffer(), W));
  }
  await stack(parts, W, 'boards.jpg');
}

// The swatches: what is used of each.
if (want('swatches')) {
  const W = 1200;
  const meta = await sharp(raw(SWATCHES.source)).metadata();
  const px = ([x, y, w, h]) => [Math.round(x * meta.width), Math.round(y * meta.height), Math.round(w * meta.width), Math.round(h * meta.height)];
  const over = svgRects(meta.width, meta.height, SWATCHES.swatches.map((s) => [...centreBox(px(s.box), SWATCHES.share), '#ff2a2a']));
  const sheet = await strip(await sharp(raw(SWATCHES.source)).composite([{ input: over }]).png().toBuffer(), W);
  const tiles = await Promise.all(SWATCHES.swatches.map((s) => sharp(path.join(ROOT, asset(s.name).file)).resize(180, 180).png().toBuffer()));
  const row = await sharp({ create: { width: W, height: 200, channels: 3, background: '#fff' } }).composite(tiles.map((input, i) => ({ input, left: 10 + i * 198, top: 10 }))).png().toBuffer();
  await stack([text(W, 'clay-swatches.jpg: only the middle 80% of each square is used (red)'), sheet, text(W, 'The six swatch files'), { buf: row, h: 200 }], W, 'swatches.jpg');
}

// The recoloured dino beside a duck and a rabbit, each the same height, on the
// cream wall and on the honey floor: are they equally soft side by side?
if (want('dino-duck-rabbit')) {
  const H = 420, W = 1500, slot = W / 3;
  const names = ['story-dino-1', 'story-duck-1', 'story-rabbit-1'];
  const tiles = await Promise.all(names.map((n) => sharp(path.join(ROOT, asset(n).file)).resize({ height: H - 40 }).toBuffer()));
  const metas = await Promise.all(tiles.map((t) => sharp(t).metadata()));
  const row = (bg) => sharp({ create: { width: W, height: H, channels: 3, background: bg } })
    .composite(tiles.map((t, i) => ({ input: t, left: Math.round(i * slot + (slot - metas[i].width) / 2), top: 20 }))).png().toBuffer();
  await stack([text(W, `story-dino-1 (green ${DINO_RGB}), story-duck-1, story-rabbit-1: same height, on cream`), { buf: await row(CREAM), h: H },
    text(W, 'The same three on the honey floor'), { buf: await row(HONEY), h: H }], W, 'dino-duck-rabbit.jpg');
}
