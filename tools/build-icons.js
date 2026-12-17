// tools/build-icons.js — the app icon (PR D, dev only): `npm run icons`.
// Built in code from approved art, never drawn by hand or by AI: Jugnu
// (assets/art/jugnu/jugnu-front.webp, from jugnu-master) with the logo's
// warm-gold lantern beside him (cut out of assets/art/ui/logo-little-lanterns.webp
// by its warm color), on a soft sky-blue that fills the square. No text.
// Writes assets/icons/: icon-512.png, icon-192.png, icon-maskable-512.png
// (everything inside the 80 % safe circle) and apple-touch-icon.png (180),
// and docs/screenshots/app-icon/icons.png, every size side by side, 48 px too.
// Uses sharp (a dev-only package, as the art pipeline does).

import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ICON, iconLayout, lanternAlpha } from './art/icon.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (p) => path.join(ROOT, p);

// The sky: a soft radial sky-blue, lighter behind Jugnu, filling the square.
const sky = (size) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
  <defs><radialGradient id="g" cx="0.42" cy="0.4" r="0.78">
    <stop offset="0" stop-color="${ICON.sky[0]}"/><stop offset="0.6" stop-color="${ICON.sky[1]}"/><stop offset="1" stop-color="${ICON.sky[2]}"/>
  </radialGradient>
  <radialGradient id="w" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFE7A0" stop-opacity="0.75"/><stop offset="1" stop-color="#FFE7A0" stop-opacity="0"/></radialGradient></defs>
  <rect width="${size}" height="${size}" fill="url(#g)"/>
</svg>`);
const warm = (d) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${d}" height="${d}">
  <defs><radialGradient id="w" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFE29A" stop-opacity="0.8"/><stop offset="1" stop-color="#FFE29A" stop-opacity="0"/></radialGradient></defs>
  <circle cx="${d / 2}" cy="${d / 2}" r="${d / 2}" fill="url(#w)"/></svg>`);

// The lantern, cut out of the logo: alpha from its warm color (tools/art/icon.js).
async function lantern() {
  const [x, y, w, h] = ICON.lanternBox;
  const { data, info } = await sharp(at('assets/art/ui/logo-little-lanterns.webp')).extract({ left: x, top: y, width: w, height: h })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  lanternAlpha(data, info.width, info.height);
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}

async function icon(size, { maskable = false } = {}, parts) {
  const L = iconLayout(size, { maskable, jugnu: parts.jugnuSize, lantern: parts.lanternSize });
  const layers = [
    { input: warm(Math.round(L.glow.d)), left: Math.round(L.glow.x), top: Math.round(L.glow.y) },
    { input: await sharp(parts.lantern).resize(Math.round(L.lantern.w), Math.round(L.lantern.h)).png().toBuffer(), left: Math.round(L.lantern.x), top: Math.round(L.lantern.y) },
    { input: await sharp(parts.jugnu).resize(Math.round(L.jugnu.w), Math.round(L.jugnu.h)).png().toBuffer(), left: Math.round(L.jugnu.x), top: Math.round(L.jugnu.y) },
  ];
  return sharp(sky(size)).composite(layers).png({ compressionLevel: 9, palette: true, quality: 95, dither: 1 }).toBuffer();
}

async function main() {
  mkdirSync(at('assets/icons'), { recursive: true });
  mkdirSync(at('docs/screenshots/app-icon'), { recursive: true });
  const jugnu = await sharp(at('assets/art/jugnu/jugnu-front.webp')).trim({ threshold: 1 }).png().toBuffer();
  const lant = await sharp(await lantern()).trim({ threshold: 1 }).png().toBuffer();
  const meta = async (b) => { const m = await sharp(b).metadata(); return { w: m.width, h: m.height }; };
  const parts = { jugnu, lantern: lant, jugnuSize: await meta(jugnu), lanternSize: await meta(lant) };
  const out = {};
  for (const { file, size, maskable } of ICON.files) {
    out[file] = await icon(size, { maskable }, parts);
    await sharp(out[file]).png({ compressionLevel: 9, palette: true, quality: 95, dither: 1 }).toFile(at(`assets/icons/${file}`));
    console.log(`assets/icons/${file} ${size} x ${size}${maskable ? ' (maskable)' : ''}`);
  }
  // The preview: every size at its own size, the maskable one in the circle a
  // launcher may cut, and the 512 icon at 48 px (a phone's home screen).
  const pad = 24;
  const tiles = [
    { buf: out['icon-512.png'], size: 512 },
    { buf: out['icon-maskable-512.png'], size: 512, circle: true },
    { buf: out['icon-192.png'], size: 192 },
    { buf: out['apple-touch-icon.png'], size: 180, round: 0.22 },
    { buf: out['icon-192.png'], size: 48 },
    { buf: out['icon-maskable-512.png'], size: 48, circle: true },
  ];
  const W = tiles.reduce((s, t) => s + t.size + pad, pad);
  const H = 512 + 2 * pad;
  const comps = [];
  let x = pad;
  for (const t of tiles) {
    let img = sharp(t.buf).resize(t.size, t.size);
    if (t.circle || t.round) {
      const r = t.circle ? t.size / 2 : t.size * t.round;
      const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${t.size}" height="${t.size}"><rect width="${t.size}" height="${t.size}" rx="${r}" fill="#fff"/></svg>`);
      img = sharp(await img.png().toBuffer()).composite([{ input: mask, blend: 'dest-in' }]);
    }
    comps.push({ input: await img.png().toBuffer(), left: x, top: pad + (512 - t.size) / 2 });
    x += t.size + pad;
  }
  await sharp({ create: { width: W, height: H, channels: 4, background: '#F4EFE6' } }).composite(comps).png().toFile(at('docs/screenshots/app-icon/icons.png'));
  console.log('docs/screenshots/app-icon/icons.png');
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
