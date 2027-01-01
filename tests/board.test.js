// Run: node --test tests/board.test.js
// Slice A2: the practice pages' clay boards (src/board.js) and their looks (src/render.js LOOKS).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { boardFor, placeBoard, surfaceAspect, pageBox, onSurface, fitRect, fitBoard, WALL, BOARD_MARGIN, TAKHTI_ROOM } from '../src/board.js';
import { BOARD_ART } from '../data/boards.js';
import { fitPage } from '../src/practice.js';
import { LOOKS, setLook, currentLook, lineColor, LINES, URDU_LINES, INK, computeLayout, letterOffset } from '../src/render.js';

const SCREENS = [[1280, 800], [1280, 626], [844, 390], [667, 375], [640, 360], [1024, 768], [1366, 1024], [1920, 1080], [2000, 600]];
const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;

test('English letters, numbers and her name go on the blackboard, Urdu on the takhti', () => {
  assert.equal(boardFor('urdu'), 'takhti');
  assert.equal(boardFor('latin'), 'chalk');
  assert.equal(boardFor(undefined), 'chalk');
  assert.match(WALL, /^#[0-9a-f]{6}$/);
});

test('a board is never stretched, its whole frame is on screen, and the surface is inside the frame', () => {
  for (const kind of ['chalk', 'takhti']) {
    const art = BOARD_ART[kind];
    for (const [w, h] of SCREENS) {
      const b = placeBoard(kind, w, h);
      // The takhti's handle reaches behind the buttons, and its right rim stops short of the stars.
      const e = kind === 'takhti' ? TAKHTI_ROOM : { left: BOARD_MARGIN, right: BOARD_MARGIN };
      assert.ok(near(b.image.w / b.image.h, art.width / art.height, 1e-9), `${kind} ${w}x${h}: one scale both ways`);
      assert.ok(b.frame.x >= e.left - 1e-6 && b.frame.y >= BOARD_MARGIN - 1e-6, `${kind} ${w}x${h}`);
      assert.ok(b.frame.x + b.frame.w <= w - e.right + 1e-6 && b.frame.y + b.frame.h <= h - BOARD_MARGIN + 1e-6, `${kind} ${w}x${h}`);
      // As large as fits: one side of the frame touches the margin.
      assert.ok(near(b.frame.w, w - e.left - e.right, 0.5) || near(b.frame.h, h - 2 * BOARD_MARGIN, 0.5), `${kind} ${w}x${h}: as large as fits`);
      const s = b.surface, f = b.frame;
      assert.ok(s.x > f.x && s.y > f.y && s.x + s.w < f.x + f.w && s.y + s.h <= f.y + f.h, `${kind} ${w}x${h}: surface inside frame`);
      assert.ok(near(s.w / s.h, surfaceAspect(kind), 1e-9));
    }
  }
});

test('a page goes on the surface: its box as large as fits, centred; the lines run across the surface', () => {
  const char = { width: 0.8, script: 'latin' };
  for (const [w, h] of SCREENS.filter(([w, h]) => w > h)) {
    const b = placeBoard('chalk', w, h);
    const raw = computeLayout(1000, h, char.width);
    const off = letterOffset(raw, char.width);
    const box = pageBox(raw, off, { letters: [0, 0, char.width, 1], ys: [0, 1.5] });
    const { layout, offset } = onSurface(raw, off, box, b.surface, w, h);
    const s = b.surface;
    assert.ok(layout.originX >= s.x && layout.lineEnd <= s.x + s.w && layout.lineEnd > layout.originX + 0.8 * s.w, `${w}x${h}: lines across the surface`);
    assert.ok(layout.top >= s.y - 1e-6 && layout.top + 1.5 * layout.unit <= s.y + s.h + 1e-6, `${w}x${h}: sky to tail line on the surface`);
    // The letter stays where onSurface put it: its x in px is the moved one.
    const k = layout.unit / raw.unit;
    const before = raw.originX + off * raw.unit;
    const after = layout.originX + offset * layout.unit;
    assert.ok(Number.isFinite(after) && Number.isFinite(k) && before >= 0);
    // As large as fits: the box fills the surface's height or width.
    const bw = (box.x1 - box.x0) * k, bh = (box.y1 - box.y0) * k;
    assert.ok(near(bw, s.w, 0.5) || near(bh, s.h, 0.5), `${w}x${h}: as large as fits`);
    assert.equal(layout.areaWidth, w);
    assert.equal(layout.areaHeight, h);
  }
});

test('pageBox takes in the letters, the lines and the model card, with room round them', () => {
  const L = { unit: 100, originX: 10, top: 50, lineEnd: 900 };
  const b = pageBox(L, 1, { letters: [0, -0.1, 0.8, 1.2], ys: [0, 1.5] });
  assert.ok(b.x0 < 10 + 100 && b.x1 > 10 + 180 && b.y0 < 50 - 10 && b.y1 > 50 + 150);
  const c = pageBox({ ...L, card: { x: 0, y: 0, w: 1000, h: 20 } }, 1, { letters: [0, 0, 0.8, 1], ys: [0, 1.5] });
  assert.deepEqual([c.x0, c.y0, c.x1], [0, 0, 1000]);
});

test('when the screen changes size the board moves exactly as the page does (fitPage)', () => {
  const [w0, h0] = [1280, 800];
  const b0 = placeBoard('chalk', w0, h0);
  const raw = computeLayout(1000, h0, 0.8);
  const off = letterOffset(raw, 0.8);
  const page = onSurface(raw, off, pageBox(raw, off, { letters: [0, 0, 0.8, 1], ys: [0, 1.5] }), b0.surface, w0, h0);
  for (const [w, h] of [[1280, 626], [1024, 768], [844, 390]]) {
    const L = fitPage(page.layout, w0, h0, w, h);
    const s = fitBoard(b0, w0, h0, w, h).surface;
    // The lines' ends keep their place on the surface, as shares of it.
    assert.ok(near((L.originX - s.x) / s.w, (page.layout.originX - b0.surface.x) / b0.surface.w, 1e-9));
    assert.ok(near((L.top - s.y) / s.h, (page.layout.top - b0.surface.y) / b0.surface.h, 1e-9));
    assert.ok(near(s.w / s.h, b0.surface.w / b0.surface.h, 1e-9), 'never stretched');
  }
  assert.deepEqual(fitRect({ x: 0, y: 0, w: 1280, h: 800 }, 1280, 800, 1280, 800), { x: 0, y: 0, w: 1280, h: 800 });
});

// Relative luminance (WCAG) and contrast of two '#rrggbb' colours.
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const SLATE = '#3C5A44'; // the blackboard's green, about (60, 92, 68) as measured
const CREAM = '#E8D3A5'; // the takhti's cream face, about (232, 211, 165)

test('her ink is clearly readable on each board, and Jugnu\'s trail is never her ink\'s colour', () => {
  assert.ok(contrast(LOOKS.chalk.ink.core.color, SLATE) > 7, 'bright chalk on the green');
  assert.ok(contrast(LOOKS.takhti.ink.core.color, CREAM) > 10, 'dark takhti ink on the cream');
  for (const kind of ['chalk', 'takhti']) {
    const L = LOOKS[kind];
    assert.notEqual(L.fx.letter.color.toLowerCase(), L.ink.core.color.toLowerCase(), kind);
    assert.ok(!L.ink.glow.some((g) => g.color.toLowerCase() === L.fx.letter.color.toLowerCase()), kind);
    // Start dots stand out from the board.
    assert.ok(contrast(L.marker.dot.color, kind === 'chalk' ? SLATE : CREAM) > 2.5, `${kind}: start dots`);
  }
  // Chalk: white and soft yellow; takhti: soft brown guides.
  for (const c of [LOOKS.chalk.track, LOOKS.chalk.trackDots, LOOKS.chalk.marker.dot.color, LOOKS.chalk.marker.arrow.color]) assert.ok(lum(c) > 0.7, c);
  for (const c of [LOOKS.takhti.track, LOOKS.takhti.trackDots, LOOKS.takhti.marker.arrow.color]) assert.ok(lum(c) < 0.25 && parseInt(c.slice(1, 3), 16) > parseInt(c.slice(5, 7), 16), `${c}: brown`);
});

test('the looks change only colours; paper is every other screen exactly as before', () => {
  assert.equal(currentLook().name, 'paper');
  assert.equal(LOOKS.paper.ink, INK);
  for (const l of [...LINES, ...URDU_LINES]) assert.equal(lineColor(l), l.color);
  setLook('chalk');
  assert.deepEqual(LINES.map(lineColor).length, 4);
  assert.ok(LINES.every((l) => lineColor(l) !== l.color), 'all four lines in chalk');
  assert.equal(new Set(LINES.map(lineColor)).size, 4, 'the four lines stay apart');
  setLook('takhti');
  assert.ok(URDU_LINES.every((l) => lineColor(l) !== l.color));
  setLook('nonsense');
  assert.equal(currentLook().name, 'paper');
  for (const kind of ['chalk', 'takhti']) {
    assert.equal(LOOKS[kind].done.core, LOOKS.paper.done.core, 'sizes unchanged');
    assert.equal(LOOKS[kind].marker.number.size, LOOKS.paper.marker.number.size);
  }
});

test('the practice pages set the board\'s look and put paper back when they stop', () => {
  const src = fs.readFileSync(new URL('../src/practice-pages.js', import.meta.url), 'utf8');
  assert.match(src, /setLook\(kind\);/);
  const clean = src.slice(src.indexOf('function cleanUp()'));
  assert.match(clean.slice(0, 1200), /setLook\('paper'\);/);
  assert.match(clean.slice(0, 1200), /boardArt\.remove\(\);/);
  // The page rules are untouched by the boards: the check (PR A), undo, done, show me.
  assert.match(src, /judgePage\(/);
});

test('a long page stays right of the button column, where the surface reaches under it', () => {
  const left = 136;
  for (const [w, h] of SCREENS.filter(([w, h]) => w > h)) {
    const b = placeBoard('chalk', w, h);
    const raw = computeLayout(4000, h, 6);
    const off = letterOffset(raw, 6);
    const box = pageBox(raw, off, { letters: [0, 0, 6, 1], ys: [0, 1.5] });
    const { layout, offset } = onSurface(raw, off, box, b.surface, w, h, { left });
    const x0 = layout.originX + (offset - 0.16) * layout.unit;
    assert.ok(x0 >= left - 1e-6, `${w}x${h}: letters start at ${x0.toFixed(1)}, right of ${left}`);
    assert.ok(layout.originX <= Math.max(b.surface.x, 0) + 0.06 * layout.unit + 1e-6, `${w}x${h}: the lines still start at the surface's edge`);
  }
});

// The takhti's surface comes only from its measured picture (data/boards.js,
// written by `npm run art` from the manifest's measurement): a landscape takhti
// picture would need no code change. Nothing in the board code names a surface.
test('the writing surface is read from the measurement, never written in the code', async () => {
  const { readFileSync } = await import('node:fs');
  for (const f of ['src/board.js', 'src/practice-pages.js', 'src/render.js', 'index.html']) {
    const text = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    for (const art of Object.values(BOARD_ART)) {
      for (const v of [...art.surface, ...art.frame].map(String).filter((t) => t.length >= 5)) assert.ok(!text.includes(v), `${f} names ${v}`);
    }
  }
  // A made-up landscape takhti: its surface, as measured, is where the page goes.
  const art = { file: 'x.webp', width: 1920, height: 1080, surface: [0.15, 0.2, 0.7, 0.55], frame: [0.1, 0.12, 0.8, 0.72] };
  for (const [w, h] of [[1280, 800], [1280, 626], [844, 390]]) {
    const b = placeBoard('takhti', w, h, { art });
    assert.ok(near(b.surface.w / b.surface.h, surfaceAspect('takhti', art), 1e-9));
    assert.ok(near(b.surface.w / b.surface.h, (0.7 * 1920) / (0.55 * 1080), 1e-9), `${w}x${h}: landscape surface`);
    assert.ok(b.surface.x > b.frame.x && b.surface.x + b.surface.w < b.frame.x + b.frame.w);
  }
});
