// Slice H2: the clay rooms (src/rooms.js, data/rooms.js): what each object
// opens, where the picture sits on every screen, and that a tap lands on the
// object's own cut-out shape.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import {
  encodeBits, decodeBits, maskToCells, ROOMS, ROOM_IDS, BOARD_OBJECTS, CUBBIES, SHELF_ART, GALLERY_PLACES,
  fitPicture, toScreen, decodeShape, hitTest, tapPoint, COLUMN, CORNER, EDGE, TARGET, SHORT_SIZES, shortTap, shortColumn,
} from '../src/rooms.js';
import { ROOMS_ART, HOME_ART, WORLD_ART } from '../data/rooms.js';
import { PLACES } from '../data/finds.js';
import { GAME_KINDS } from '../src/games.js';
import { BOARDS } from '../src/session.js';
import { isShort } from '../src/render.js';

const ROOT = new URL('../', import.meta.url);
const SIZES = [[1280, 800], [1280, 626], [1180, 820], [1133, 744], [932, 430], [915, 412], [667, 375], [667, 330], [640, 360]];
const overlaps = (a, b) => a.x + a.w > b.x && b.x + b.w > a.x && a.y + a.h > b.y && b.y + b.h > a.y;

test('the shape bits survive the round trip, and a mask becomes its cells', () => {
  const bits = Array.from({ length: 50 }, (_, i) => (i * 7) % 3 === 0 ? 1 : 0);
  assert.deepEqual([...decodeBits(encodeBits(bits), 50)], bits);
  const mask = new Uint8Array(32 * 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) mask[y * 32 + x] = 1; // the left half
  const cells = maskToCells(mask, 32, [0, 0, 32, 16], 8);
  assert.deepEqual([cells.cols, cells.rows], [4, 2]);
  assert.deepEqual([...decodeBits(cells.bits, 8)], [1, 1, 0, 0, 1, 1, 0, 0]);
});

test('every room\'s objects are cut out, their files are there, and each opens something real', () => {
  assert.deepEqual(Object.keys(ROOMS_ART), ROOM_IDS);
  const opens = new Set([...Object.keys(BOARDS), 'shapes', 'name', 'games', 'drawing', 'world', 'surprise', 'finds', 'lessons', 'soon']);
  for (const room of ROOM_IDS) {
    const art = ROOMS_ART[room];
    // The little lessons' door is no part of the painting: tests/lessons.test.js checks it.
    assert.deepEqual(art.objects.map((o) => o.id), Object.keys(ROOMS[room]).filter((o) => o !== 'books'), room);
    assert.ok(existsSync(new URL(art.backdrop, ROOT)), art.backdrop);
    for (const o of art.objects) {
      assert.ok(existsSync(new URL(o.file, ROOT)), o.file);
      const [x, y, w, h] = o.box;
      assert.ok(x >= 0 && y >= 0 && x + w <= art.size[0] && y + h <= art.size[1], `${room} ${o.id}`);
      assert.equal(o.shape.cols, Math.ceil(w / art.cell));
      assert.ok(opens.has(ROOMS[room][o.id]), `${room} ${o.id}`);
    }
    for (const d of art.decor) assert.ok(!(d.id in ROOMS[room]), `${room} decor ${d.id} is no button`);
  }
  for (const [book, object] of Object.entries(BOARD_OBJECTS)) assert.equal(ROOMS.learn[object], book);
  for (const o of HOME_ART.objects) assert.ok(existsSync(new URL(o.file, ROOT)), o.file);
  // Shipped small: every cut-out, the rooms', home's and the world map's, together well under half a megabyte.
  const files = [...ROOM_IDS.flatMap((r) => ROOMS_ART[r].objects.map((o) => o.file)), ...[...HOME_ART.objects, ...WORLD_ART.objects].map((o) => o.file)];
  const total = files.reduce((a, f) => a + statSync(new URL(f, ROOT)).size, 0);
  assert.ok(total < 400_000, `${total} bytes`);
});

test('the games shelf has a cubby per kind, inside its picture; I spy\'s places are find places', () => {
  assert.deepEqual(CUBBIES.map((c) => c.kind).sort(), [...GAME_KINDS].sort());
  for (const p of GALLERY_PLACES) assert.ok(PLACES[p]?.backdrop, p);
  for (const c of CUBBIES) assert.ok(c.box[0] + c.box[2] <= SHELF_ART.size[0] && c.box[1] + c.box[3] <= SHELF_ART.size[1]);
});

test('on every screen the picture keeps its shape, every target is on screen and clear of the corner buttons', () => {
  const pictures = [
    ...ROOM_IDS.map((r) => [r, ROOMS_ART[r].size, ROOMS_ART[r].objects.map((o) => o.box)]),
    ['games shelf', SHELF_ART.size, CUBBIES.map((c) => c.box), true],
    ['world map', WORLD_ART.size, WORLD_ART.objects.map((o) => o.box), true],
  ];
  for (const [w, h] of SIZES) {
    // PR G: on a short screen the buttons are shortTap(h) px (index.html --tap), music in its corner box.
    const t = shortTap(h);
    const buttons = isShort(h) ? [{ x: 8, y: 8, w: t, h: t }, { x: w - shortColumn(h), y: 0, w: shortColumn(h), h: shortColumn(h) }]
      : [{ x: 0, y: 0, w: COLUMN, h: CORNER }, { x: 0, y: h - CORNER, w: COLUMN, h: CORNER }];
    for (const [name, size, boxes, back] of pictures) {
      const fit = fitPicture(w, h, size, boxes, { back });
      // The back button (index.html #back: 96 px under home) on the screens that show it.
      // Short screens: index.html --slot, min(--step, (100dvh - 16px - --tap) / 3), under home.
      const backBox = isShort(h) ? { x: 8, y: 8 + Math.min(t + SHORT_SIZES.gap, (h - 16 - t) / 3), w: t, h: t } : { x: 0, y: 128, w: COLUMN, h: 96 };
      const all = back ? [...buttons, backBox] : buttons;
      for (const b of boxes) {
        const s = toScreen(fit, b);
        assert.ok(s.x >= EDGE - 0.01 && s.y >= EDGE - 0.01 && s.x + s.w <= w - EDGE + 0.01 && s.y + s.h <= h - EDGE + 0.01, `${w}x${h} ${name}: ${JSON.stringify(s)}`);
        for (const btn of all) assert.ok(!overlaps(s, btn), `${w}x${h} ${name} under a button`);
      }
    }
  }
  // The installed tablet: Learn, Play and Explore fill the screen, no strip. My
  // Deen's arch and lantern stand at the picture's two far edges, wider apart
  // than the screen: it is a little smaller (at least 93% of covering), with thin strips.
  for (const r of ROOM_IDS) {
    const [W, H] = ROOMS_ART[r].size;
    const fit = fitPicture(1280, 800, [W, H], ROOMS_ART[r].objects.map((o) => o.box));
    const covers = fit.x <= 0.01 && fit.y <= 0.01 && fit.x + W * fit.s >= 1279.99 && fit.y + H * fit.s >= 799.99;
    if (r === 'deen') assert.ok(fit.s >= 0.93 * Math.max(1280 / W, 800 / H), JSON.stringify(fit));
    else assert.ok(covers, `${r}: ${JSON.stringify(fit)}`);
  }
});

test('a tap on an object\'s own shape opens it, on every screen; a tap beside its shape (inside its box) does not', () => {
  for (const [w, h] of SIZES) {
    for (const r of ROOM_IDS) {
      const art = ROOMS_ART[r];
      const targets = art.objects.map((o) => ({ ...o, shape: decodeShape(o.shape) }));
      const fit = fitPicture(w, h, art.size, art.objects.map((o) => o.box));
      for (const t of targets) {
        const p = tapPoint(t, fit, art.cell);
        assert.equal(hitTest(targets, fit, p.x, p.y, { cell: art.cell }), t.id, `${w}x${h} ${r} ${t.id}`);
      }
    }
    const map = WORLD_ART.objects.map((o) => ({ ...o, shape: decodeShape(o.shape) }));
    const fit = fitPicture(w, h, WORLD_ART.size, map.map((o) => o.box), { back: true });
    for (const t of map) {
      const p = tapPoint(t, fit, WORLD_ART.cell);
      assert.equal(hitTest(map, fit, p.x, p.y, { cell: WORLD_ART.cell }), t.id, `${w}x${h} world ${t.id}`);
    }
  }
  // The blackboard's box corner at the top left is wall (its shape is rounded there):
  // far from every shape, a tap there is nothing.
  const art = ROOMS_ART.explore;
  const targets = art.objects.map((o) => ({ ...o, shape: decodeShape(o.shape) }));
  const fit = fitPicture(1280, 800, art.size, art.objects.map((o) => o.box));
  assert.equal(hitTest(targets, fit, 1240, 40, { cell: art.cell }), null);
});

test('a target smaller than a child\'s finger on screen still takes a tap 88 px across', () => {
  const t = { id: 'dot', box: [100, 100, 40, 40], shape: decodeShape({ cols: 5, rows: 5, bits: encodeBits(Array(25).fill(1)) }) };
  const fit = { s: 1, x: 0, y: 0 };
  assert.equal(hitTest([t], fit, 120 + 40, 120), 'dot'); // 40 px from its centre: inside the 88 px box
  assert.equal(hitTest([t], fit, 120 + 50, 120), null);
  assert.equal(TARGET, 88);
});

test('the rolled map in Explore is a tappable cut-out that opens her finds, along its whole length', async () => {
  const { navigate } = await import('../src/session.js');
  assert.equal(ROOMS.explore.map, 'finds');
  assert.deepEqual(navigate({ screen: 'room', room: 'explore' }, { type: 'openObject', object: 'map' }), { screen: 'toys' });
  const art = ROOMS_ART.explore;
  const map = art.objects.find((o) => o.id === 'map');
  assert.ok(existsSync(new URL(map.file, ROOT)));
  const targets = art.objects.map((o) => ({ ...o, shape: decodeShape(o.shape) }));
  const t = targets.find((o) => o.id === 'map');
  for (const [w, h] of SIZES) {
    const fit = fitPicture(w, h, art.size, art.objects.map((o) => o.box));
    // The middle cell of every 4th row of its shape, top to bottom.
    for (let r = 0; r < t.shape.rows; r += 4) {
      const row = [...Array(t.shape.cols).keys()].filter((c) => t.shape.on[r * t.shape.cols + c]);
      if (!row.length) continue;
      const c = row[row.length >> 1];
      const x = fit.x + (t.box[0] + (c + 0.5) * art.cell) * fit.s, y = fit.y + (t.box[1] + (r + 0.5) * art.cell) * fit.s;
      assert.equal(hitTest(targets, fit, x, y, { cell: art.cell }), 'map', `${w}x${h} row ${r}`);
    }
  }
});

test('no tap shape has a hole a tap could fall into', () => {
  for (const r of ROOM_IDS) for (const o of ROOMS_ART[r].objects) {
    const { cols, rows, on } = decodeShape(o.shape);
    const out = new Uint8Array(cols * rows);
    const stack = [];
    for (let c = 0; c < cols; c++) stack.push(c, (rows - 1) * cols + c);
    for (let y = 0; y < rows; y++) stack.push(y * cols, y * cols + cols - 1);
    while (stack.length) {
      const i = stack.pop();
      if (out[i] || on[i]) continue;
      out[i] = 1;
      const x = i % cols, y = (i / cols) | 0;
      if (x > 0) stack.push(i - 1); if (x < cols - 1) stack.push(i + 1); if (y > 0) stack.push(i - cols); if (y < rows - 1) stack.push(i + cols);
    }
    const holes = [...on.keys()].filter((i) => !on[i] && !out[i]).length;
    assert.equal(holes, 0, `${r} ${o.id}`);
  }
});

test('the globe takes a tap on its whole sphere, the right side too', () => {
  const art = ROOMS_ART.explore;
  const targets = art.objects.map((o) => ({ ...o, shape: decodeShape(o.shape) }));
  const fit = { s: 1, x: 0, y: 0 }; // picture px: the sphere is about (288, 610), 135 across from its middle
  for (let deg = 0; deg < 360; deg += 15) {
    for (const r of [0, 60, 125]) {
      const x = 288 + r * Math.cos((deg * Math.PI) / 180), y = 610 + r * Math.sin((deg * Math.PI) / 180);
      assert.equal(hitTest(targets, fit, x, y, { cell: art.cell, reach: 0 }), 'globe', `${deg} degrees, ${r} px from the middle`);
    }
  }
});

test('the world map: seven continents, each cut out of the shipped picture', () => {
  assert.deepEqual(WORLD_ART.objects.map((o) => o.id).sort(), ['af', 'an', 'as', 'eu', 'na', 'oc', 'sa']);
  assert.ok(existsSync(new URL(WORLD_ART.backdrop, ROOT)));
  for (const o of WORLD_ART.objects) assert.ok(existsSync(new URL(o.file, ROOT)), o.file);
});
