// Slice H1, H2, PR B (home v2): the clay home's layout (src/home-layout.js) and the Today lantern's route (src/session.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  homeLayout, homeFit, zoomInto, onObject, cornerButtons, HOME_ART, HOME_FOCAL, SCENE_ART, avatarArt,
  TARGET, PLACE_IDS, OBJECT_IDS, COLUMN, ZOOM_MS, KEEP, LANTERN_GLASS,
} from '../src/home-layout.js';
import { musicCorner } from '../src/render.js';
import { decodeShape, toScreen, minTarget, columnFor } from '../src/rooms.js';
import { navigate, todayLetter, NAME_BOOK, tuneFor } from '../src/session.js';
import { ROOM_IDS } from '../src/rooms.js';
import { ANIMALS } from '../src/children.js';
import { BACKDROPS } from '../data/art-assets.js';

const ROOT = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
const manifest = JSON.parse(read('assets/art/manifest.json'));
const files = new Set(manifest.assets.map((a) => a.file));
const overlaps = (a, b, slack = 1) => a.x + a.w - slack > b.x && b.x + b.w - slack > a.x && a.y + a.h - slack > b.y && b.y + b.h - slack > a.y;

// The device check's sizes (tools/device-checks.cjs, landscape), and a sweep of many more.
const DEVICES = [[1280, 626], [1280, 800], [1180, 820], [1133, 744], [932, 430], [932, 370], [915, 412], [667, 375], [667, 330], [640, 360], [832, 384], [826, 324], [592, 280]];
const SWEEP = [];
for (let w = 640; w <= 1600; w += 48) for (let h = 300; h <= 1100; h += 40) if (w > h) SWEEP.push([w, h]);

// The share of an object's shape cells on screen.
const shapes = Object.fromEntries(SCENE_ART.objects.map((o) => [o.id, { ...o, shape: decodeShape(o.shape) }]));
function onScreen(id, fit, w, h) {
  const o = shapes[id];
  const b = toScreen(fit, o.box);
  const cell = SCENE_ART.cell * fit.s;
  let n = 0, inside = 0;
  for (let r = 0; r < o.shape.rows; r++) for (let c = 0; c < o.shape.cols; c++) {
    if (!o.shape.on[r * o.shape.cols + c]) continue;
    n++;
    const x = b.x + (c + 0.5) * cell, y = b.y + (r + 0.5) * cell;
    if (x >= 0 && x <= w && y >= 0 && y <= h) inside++;
  }
  return inside / n;
}

function problems(w, h) {
  const L = homeLayout(w, h);
  const out = [];
  const buttons = cornerButtons(w, h);
  const corner = musicCorner(w, h);
  const taps = [...OBJECT_IDS.map((id) => ({ id, ...L.objects[id] })), { id: 'jugnu', ...L.jugnu }];
  // PR G: on a short screen (a phone held sideways) at least SHORT_SIZES.object (64 px), TARGET (88) elsewhere.
  const least = minTarget(h);
  for (const t of taps) if (Math.min(t.w, t.h) < least - 0.5) out.push(`${t.id} is under ${least} px`);
  if (L.mode === 'scene') {
    for (const id of OBJECT_IDS) if (onScreen(id, L.fit, w, h) < KEEP) out.push(`${id} is cut by the screen edge`);
    for (const b of buttons) { const id = onObject(b, L.fit, 0); if (id) out.push(`a corner button sits on ${id}`); }
    if (onObject(L.jugnu, L.fit, 0)) out.push('Jugnu sits on an object');
    if (L.logo && onObject(L.logo, L.fit, 0)) out.push('the logo sits on an object');
  } else {
    for (let i = 0; i < taps.length; i++) for (let j = i + 1; j < taps.length; j++) if (overlaps(taps[i], taps[j])) out.push(`${taps[i].id} overlaps ${taps[j].id}`);
    for (const t of taps) {
      if (t.x < columnFor(h) - 0.5 || t.y < -0.5 || t.x + t.w > w + 0.5 || t.y + t.h > h + 0.5) out.push(`${t.id} is off the field`);
      if (corner && overlaps(t, { x: corner.x0, y: corner.y0, w: corner.x1 - corner.x0, h: corner.y1 - corner.y0 })) out.push(`${t.id} is in the music corner`);
    }
  }
  for (const t of [L.jugnu, L.logo].filter(Boolean)) {
    for (const b of buttons) if (overlaps(t, b)) out.push('Jugnu or the logo is under a corner button');
    if (t.x < -0.5 || t.y < -0.5 || t.x + t.w > w + 0.5 || t.y + t.h > h + 0.5) out.push('Jugnu or the logo is off the screen');
  }
  return out;
}

test('every device size: objects at least 88 px (64 on a phone held sideways) and on screen, none under a corner button, Jugnu and the logo on none', () => {
  for (const [w, h] of DEVICES) assert.deepEqual(problems(w, h), [], `${w}x${h}`);
});

test('a sweep of landscape sizes from 640 x 300 to 1600 x 1100 has no problem either', () => {
  for (const [w, h] of SWEEP) assert.deepEqual(problems(w, h), [], `${w}x${h}`);
});

test('the Galaxy Tab, installed (1280 x 800) and in Chrome (1280 x 626): the painting full-bleed (cover), the objects big', () => {
  for (const [w, h] of [[1280, 800], [1280, 626]]) {
    const L = homeLayout(w, h);
    assert.equal(L.mode, 'scene', `${w}x${h}`);
    assert.equal(L.cover, true, `${w}x${h}`);
    // Covers the whole screen.
    const [W, H] = SCENE_ART.size;
    assert.ok(L.fit.x <= 0.5 && L.fit.y <= 0.5 && L.fit.x + W * L.fit.s >= w - 0.5 && L.fit.y + H * L.fit.s >= h - 0.5);
    for (const id of OBJECT_IDS) assert.ok(Math.min(L.objects[id].w, L.objects[id].h) >= 180, `${w}x${h} ${id}`);
  }
  const L = homeLayout(1280, 800);
  // Left to right: Learn, Play, Explore, My Deen, the lantern.
  const xs = OBJECT_IDS.map((id) => L.objects[id].x);
  assert.deepEqual([...xs].sort((a, b) => a - b), xs);
  // The logo top left in the sky; Jugnu bottom left on the grass.
  assert.ok(L.logo && L.logo.x >= COLUMN && L.logo.y < 40 && L.logo.w >= 200);
  assert.ok(L.jugnu.y + L.jugnu.h > 760 && L.jugnu.x < 300);
  // Today's disc sits on the lantern's glass.
  const t = L.objects.today;
  assert.ok(L.disc.x > t.x && L.disc.x < t.x + t.w && L.disc.y > t.y && L.disc.y < t.y + t.h);
  assert.ok(L.disc.r >= 30);
});

test('iPads and every installed phone keep the painting (PR G); the row only where even 64 px objects do not fit', () => {
  // The installed sizes (tools/device-checks.cjs INSTALLED_PHONE) and the browser tabs.
  for (const [w, h] of [[1180, 820], [1133, 744], [932, 430], [932, 370], [915, 412], [832, 384], [667, 375], [826, 324], [1024, 768], [1366, 1024]]) {
    assert.equal(homeLayout(w, h).mode, 'scene', `${w}x${h}`);
  }
  for (const [w, h] of [[667, 330], [640, 360], [592, 280]]) {
    const L = homeLayout(w, h);
    if (L.mode === 'scene') continue;
    assert.equal(L.logo, null);
    const ys = PLACE_IDS.map((id) => L.objects[id].y);
    assert.ok(ys.every((y) => y === ys[0]), 'one row');
  }
});

test('the fit prefers the focal point and never shrinks when cover works', () => {
  assert.ok(HOME_FOCAL.x > 0.4 && HOME_FOCAL.x < 0.6);
  const f = homeFit(1280, 800);
  assert.equal(f.s, 800 / 1051);
  assert.ok(LANTERN_GLASS.x > SCENE_ART.objects.find((o) => o.id === 'today').box[0]);
});

test('the zoom grows home from the tapped object\'s centre', () => {
  assert.equal(ZOOM_MS, 650);
  const z = zoomInto({ x: 100, y: 200, w: 120, h: 100 }, 1280, 800);
  assert.deepEqual([z.ox, z.oy], [160, 250]);
  assert.equal(z.scale, 4);
  assert.equal(zoomInto({ x: 0, y: 0, w: 400, h: 400 }, 1280, 800).scale, 1.6);
  assert.match(read('index.html'), /\.view-shelf \{[^}]*transition: transform 0\.65s/);
});

test('every piece\'s art is shipped: the painting and Jugnu in the A1 manifest, the objects cut by npm run art:rooms', () => {
  for (const [id, file] of Object.entries(HOME_ART)) {
    assert.ok(files.has(file), `${id}: ${file}`);
    assert.ok(existsSync(new URL(file, ROOT)), file);
  }
  assert.ok(BACKDROPS.some((b) => b.source === 'home-scene.jpg'));
  for (const o of SCENE_ART.objects) assert.ok(existsSync(new URL(o.file, ROOT)), o.file);
  assert.deepEqual(SCENE_ART.objects.map((o) => o.id), OBJECT_IDS);
  for (const a of ANIMALS) assert.ok(files.has(avatarArt(a)), a);
  assert.ok(HOME_ART.jugnuCheer.endsWith('jugnu-cheer.webp'));
  assert.ok(HOME_ART.jugnuThink.endsWith('jugnu-think.webp'));
});

test('home holds the four places, each opening its room, and the lantern (Today)', () => {
  assert.deepEqual(PLACE_IDS, ROOM_IDS);
  assert.deepEqual(OBJECT_IDS, [...ROOM_IDS, 'today']);
  const home = { screen: 'shelf' };
  for (const room of ROOM_IDS) assert.deepEqual(navigate(home, { type: 'openRoom', room }), { screen: 'room', room });
  assert.equal(navigate(home, { type: 'openRoom', room: 'attic' }), home);
  assert.equal(navigate({ screen: 'board', book: 'abc' }, { type: 'openRoom', room: 'learn' }).screen, 'board');
  for (const room of ROOM_IDS) assert.deepEqual(navigate({ screen: 'room', room }, { type: 'back' }), home);
  assert.equal(tuneFor('shelf'), 'shelf');
  assert.equal(tuneFor('room'), 'shelf');
});

test('Today opens the first due letter as a review, her name first when she can write it; nothing due: no change', () => {
  const home = { screen: 'shelf' };
  const manifest = ['A', 'B', 'one', 'ur-be'];
  assert.equal(todayLetter([], manifest, true), null);
  assert.equal(todayLetter(['name', 'A'], manifest, true), 'name');
  assert.equal(todayLetter(['name', 'A'], manifest, false), 'A');
  assert.equal(todayLetter(['Q'], manifest, true), null); // no file: skipped
  assert.equal(todayLetter(['nope', 'B'], manifest, true), 'B');
  assert.equal(navigate(home, { type: 'openToday', due: [], manifest }), home);
  assert.equal(navigate(home, { type: 'openToday' }), home);
  const a = navigate(home, { type: 'openToday', due: ['A', 'B'], manifest, nameOk: true });
  assert.deepEqual(a, { screen: 'write', char: 'A', book: 'abc', review: true, from: 'today' });
  const be = navigate(home, { type: 'openToday', due: ['ur-be'], manifest });
  assert.deepEqual(be, { screen: 'write', char: 'ur-be', book: 'urdu', review: true, from: 'today' });
  const nm = navigate(home, { type: 'openToday', due: ['name', 'A'], manifest, nameOk: true });
  assert.deepEqual(nm, { screen: 'write', char: NAME_BOOK, book: NAME_BOOK, review: true, from: 'today' });
  // Only from home.
  const board = { screen: 'board', book: 'abc' };
  assert.equal(navigate(board, { type: 'openToday', due: ['A'], manifest }), board);
});

test('after a review from Today she comes back home (through the find scene too); from a board, back to the board as before', () => {
  const home = { screen: 'shelf' };
  const manifest = ['A', 'E'];
  const fromToday = navigate(home, { type: 'openToday', due: ['A'], manifest });
  assert.deepEqual(navigate(fromToday, { type: 'letterDone' }), home);
  const scene = navigate(navigate(home, { type: 'openToday', due: ['E'], manifest }), { type: 'openScene' });
  assert.deepEqual(scene, { screen: 'find', char: 'E', book: 'abc', from: 'today' });
  assert.deepEqual(navigate(scene, { type: 'letterDone' }), home);
  const name = navigate(home, { type: 'openToday', due: ['name'], manifest, nameOk: true });
  assert.deepEqual(navigate(name, { type: 'letterDone' }), home);
  // The board's own due tile is unchanged.
  const fromBoard = navigate({ screen: 'board', book: 'abc' }, { type: 'openChar', id: 'A', manifest, review: true });
  assert.deepEqual(fromBoard, { screen: 'write', char: 'A', book: 'abc', review: true });
  assert.deepEqual(navigate(fromBoard, { type: 'letterDone' }), { screen: 'board', book: 'abc' });
  assert.deepEqual(navigate(fromToday, { type: 'home' }), home);
});

test('the old homes are gone: no bookshelf, no meadow sections, round buttons, badge, tree or sun', () => {
  const screens = read('src/screens.js');
  const html = read('index.html');
  assert.doesNotMatch(screens, /drawShelf|bookCover|toybox-btn|BOOK_OPEN_MS|badgeName|openBook|openToys|twinkle\(/);
  assert.doesNotMatch(read('src/art.js'), /export function bookCover|export function badgeName/);
  assert.doesNotMatch(html, /\.toybox-btn|\.plank|\.over-shelf|book-open|\.hp-section|\.hp-sun|\.badge-name/);
  assert.match(screens, /function drawHome/);
});

test('the switch-child button: the children\'s clay animals ("us") with two or more, at most three; a door with one', async () => {
  const { usAvatars, US_MAX } = await import('../src/home-layout.js');
  assert.equal(usAvatars([]), null);
  assert.equal(usAvatars([{ animal: 'cat', color: '#E53935' }]), null);
  assert.equal(usAvatars(undefined), null);
  assert.deepEqual(usAvatars([{ animal: 'cat', color: 'a' }, { animal: 'owl', color: 'b' }]), [{ animal: 'cat', color: 'a' }, { animal: 'owl', color: 'b' }]);
  const four = ['cat', 'dog', 'fox', 'owl'].map((animal) => ({ animal, color: '#000' }));
  assert.equal(usAvatars(four).length, US_MAX);
  assert.equal(US_MAX, 3);
  // Clay art, never the flat drawing.
  const screens = read('src/screens.js');
  assert.match(screens, /usAvatars\(readChildren\(\)\.list\)/);
  assert.doesNotMatch(screens, /els\.switch\.innerHTML = me \? ANIMAL_ART/);
  // One child: the button still shows on the meadow, with the front door (never hidden for want of children).
  assert.match(screens, /els\.switch\.hidden = !shown\.switch;/); // src/screen-parts.js: home only (tests/screen-parts.test.js)
  assert.match(screens, /: ICONS\.door;/);
});
