// PR D: the app icon (tools/build-icons.js, layout in tools/art/icon.js) and the web manifest.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ICON, iconLayout, lanternAlpha } from '../tools/art/icon.js';
import { SITE } from '../tools/build-site.js';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root));
// A PNG's size, from its IHDR chunk.
const pngSize = (p) => { const b = read(p); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('the manifest names every icon, at its real size, and the maskable one as maskable', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.display, 'fullscreen');
  assert.equal(m.orientation, 'landscape');
  assert.equal(m.start_url, './');
  const want = { 'assets/icons/icon-192.png': [192, 'any'], 'assets/icons/icon-512.png': [512, 'any'], 'assets/icons/icon-maskable-512.png': [512, 'maskable'] };
  assert.deepEqual(m.icons.map((i) => i.src).sort(), Object.keys(want).sort());
  for (const i of m.icons) {
    const [size, purpose] = want[i.src];
    assert.equal(i.sizes, `${size}x${size}`, i.src);
    assert.equal(i.purpose, purpose, i.src);
    assert.deepEqual(pngSize(i.src), [size, size], i.src);
  }
  assert.deepEqual(pngSize('assets/icons/apple-touch-icon.png'), [180, 180]);
  for (const f of ICON.files) assert.ok(existsSync(new URL(`assets/icons/${f.file}`, root)), f.file);
});

test('index.html links the manifest and the icons; the site ships the manifest', () => {
  const html = String(read('index.html'));
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" sizes="180x180" href="assets\/icons\/apple-touch-icon\.png">/);
  assert.match(html, /<link rel="icon" type="image\/png" sizes="192x192" href="assets\/icons\/icon-192\.png">/);
  assert.ok(SITE.files.includes('manifest.webmanifest'));
});

const parts = { jugnu: { w: 349, h: 480 }, lantern: { w: 184, h: 253 } };
const inside = (b, size) => b.x >= 0 && b.y >= 0 && b.x + b.w <= size && b.y + b.h <= size;

test('the icon: Jugnu and the lantern inside the square, the lantern beside him, both big enough at 48 px', () => {
  for (const size of [512, 192, 180, 48]) {
    const L = iconLayout(size, parts);
    assert.ok(inside(L.jugnu, size) && inside(L.lantern, size), `${size}`);
    assert.ok(L.lantern.x + L.lantern.w / 2 > L.jugnu.x + L.jugnu.w / 2, 'the lantern on his right');
    assert.ok(L.lantern.x > L.jugnu.x + L.jugnu.w * 0.6, 'beside him, not over his face');
    assert.ok(L.jugnu.h >= 0.75 * size, 'Jugnu fills most of the square');
  }
  assert.ok(iconLayout(48, parts).jugnu.h >= 36, 'at 48 px Jugnu is still 36 px tall');
});

test('the maskable icon: both parts inside the 80 % safe circle', () => {
  const size = 512;
  const L = iconLayout(size, { ...parts, maskable: true });
  assert.ok(L.k < 1);
  const r = ICON.safe * size;
  for (const b of [L.jugnu, L.lantern]) {
    for (const [x, y] of [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]]) {
      assert.ok(Math.hypot(x - size / 2, y - size / 2) <= r + 0.5, `corner ${x},${y}`);
    }
  }
});

test('the lantern cut-out keeps the warm gold and the flame, and drops the logo\'s light-blue plaque', () => {
  const px = [[249, 211, 67], [255, 250, 240], [174, 225, 244], [120, 180, 230]]; // gold, flame, plaque, plaque shadow
  // A strip 20 rows tall; the last row is well below the top corners' specks.
  const tall = new Uint8Array(4 * 4 * 20);
  for (let y = 0; y < 20; y++) px.forEach((p, i) => tall.set([...p, 255], (y * 4 + i) * 4));
  lanternAlpha(tall, 4, 20);
  const alpha = (i) => tall[(19 * 4 + i) * 4 + 3];
  assert.equal(alpha(0), 255, 'gold');
  assert.ok(alpha(1) > 200, 'flame');
  assert.equal(alpha(2), 0, 'plaque');
  assert.equal(alpha(3), 0, 'plaque shadow');
});
