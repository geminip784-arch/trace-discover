// Slice H1: the home meadow's layout (src/home-layout.js) and the Today button's route (src/session.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  homeLayout, zoomInto, HOME_PIECES, HOME_ART, HOME_FOCAL, DESIGN_BOXES, avatarArt, isTappable,
  TARGET, SECTION_MIN, COLUMN, COMPACT_W, ZOOM_MS,
} from '../src/home-layout.js';
import { musicCorner, isShort } from '../src/render.js';
import { BOOKS, isBookOpen, navigate, todayLetter, NAME_BOOK, tuneFor } from '../src/session.js';
import { ANIMALS } from '../src/children.js';
import { SCENES } from '../data/art-assets.js';

const ROOT = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
const manifest = JSON.parse(read('assets/art/manifest.json'));
const files = new Set(manifest.assets.map((a) => a.file));
const overlaps = (a, b, slack = 1) => a.x + a.w - slack > b.x && b.x + b.w - slack > a.x && a.y + a.h - slack > b.y && b.y + b.h - slack > a.y;

// The device check's sizes (tools/device-checks.cjs, landscape), and a sweep of many more.
const DEVICES = [[1280, 626], [1280, 800], [1180, 820], [1133, 744], [932, 430], [932, 370], [915, 412], [667, 375], [667, 330], [640, 360]];
const SWEEP = [];
for (let w = 640; w <= 1600; w += 32) for (let h = 300; h <= 1100; h += 20) if (w > h) SWEEP.push([w, h]);

function problems(w, h) {
  const L = homeLayout(w, h);
  const taps = HOME_PIECES.filter((p) => isTappable(p) && L.boxes[p.id]).map((p) => ({ id: p.id, ...L.boxes[p.id] }));
  const out = [];
  const corner = musicCorner(w, h);
  // The button column: switch child at the top, music at the bottom (or, on a short screen, top right).
  const column = isShort(h) ? [{ x: 16, y: 8, w: 96, h: 96 }] : [{ x: 16, y: 16, w: 96, h: 96 }, { x: 16, y: h - 112, w: 96, h: 96 }];
  for (const t of taps) {
    if (t.w < TARGET - 0.5 || t.h < TARGET - 0.5) out.push(`${t.id} is under ${TARGET} px`);
    if (t.x < COLUMN - 0.5 || t.y < -0.5 || t.x + t.w > w + 0.5 || t.y + t.h > h + 0.5) out.push(`${t.id} is off the field`);
    if (corner && overlaps(t, { x: corner.x0, y: corner.y0, w: corner.x1 - corner.x0, h: corner.y1 - corner.y0 })) out.push(`${t.id} is in the music corner`);
    for (const c of column) if (overlaps(t, c)) out.push(`${t.id} is under a button`);
  }
  for (let i = 0; i < taps.length; i++) for (let j = i + 1; j < taps.length; j++) if (overlaps(taps[i], taps[j])) out.push(`${taps[i].id} overlaps ${taps[j].id}`);
  // Decoration stays on screen too.
  for (const [id, b] of Object.entries(L.boxes)) if (b.x < -0.5 || b.y < -0.5 || b.x + b.w > w + 0.5 || b.y + b.h > h + 0.5) out.push(`${id} is off the screen`);
  return out;
}

test('every device size: tap targets at least 88 px, none overlapping, none under the buttons or the music corner', () => {
  for (const [w, h] of DEVICES) assert.deepEqual(problems(w, h), [], `${w}x${h}`);
});

test('a sweep of landscape sizes from 640 x 300 to 1600 x 1100 has no problem either', () => {
  for (const [w, h] of SWEEP) assert.deepEqual(problems(w, h), [], `${w}x${h}`);
});

test('the installed Galaxy Tab (1280 x 800) is the mockup design: sections at least 160 px, the tree a hero, Jugnu beside it', () => {
  const L = homeLayout(1280, 800);
  assert.equal(L.phone, false);
  assert.equal(L.k, 1);
  for (const p of HOME_PIECES.filter((q) => q.kind === 'section')) {
    const b = L.boxes[p.id];
    assert.ok(b.w >= SECTION_MIN && b.h >= SECTION_MIN, `${p.id}: ${b.w} x ${b.h}`);
  }
  for (const p of HOME_PIECES.filter((q) => q.kind === 'button')) assert.ok(L.boxes[p.id].w >= 120, p.id);
  // The tree: 30 to 35% of the height, on the left; Jugnu touches its right side.
  const tree = L.boxes.tree;
  assert.ok(tree.h / 800 >= 0.3 && tree.h / 800 <= 0.35, `tree is ${tree.h / 8}% of the height`);
  assert.ok(tree.x + tree.w < 1280 * 0.4);
  const j = L.boxes.jugnu;
  assert.ok(j.x < tree.x + tree.w && j.x + j.w > tree.x + tree.w, 'Jugnu stands beside the tree');
  // Logo top centre, sun top right, Today bottom right.
  assert.ok(Math.abs(L.boxes.logo.x + L.boxes.logo.w / 2 - 640) < 1);
  assert.ok(L.boxes.sun.x + L.boxes.sun.w > 1200 && L.boxes.sun.y < 40);
  const today = L.boxes.today;
  assert.ok(today.x + today.w > 1200 && today.y + today.h > 740);
  // Exactly the design boxes.
  const round = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
  assert.deepEqual(round(L.boxes), round(DESIGN_BOXES));
});

test('the tablet layout scales with the screen; a phone (or a narrow window) gets the three rows, without tree, logo or sun', () => {
  const chrome = homeLayout(1280, 626);
  assert.equal(chrome.phone, false);
  assert.ok(chrome.boxes.abc.w > 140 && chrome.boxes.tree.h > 200);
  for (const [w, h] of [[932, 430], [667, 330], [900, 700]]) {
    const L = homeLayout(w, h);
    assert.equal(L.phone, true, `${w}x${h}`);
    for (const id of ['logo', 'tree', 'sun']) assert.equal(L.boxes[id], undefined);
    for (const p of HOME_PIECES.filter((q) => !['logo', 'tree', 'sun'].includes(q.id))) assert.ok(L.boxes[p.id], `${w}x${h} ${p.id}`);
  }
  assert.equal(homeLayout(COMPACT_W, 700).phone, false);
});

test('the zoom grows the meadow from the tapped piece\'s centre, about as long as the old book opening', () => {
  assert.equal(ZOOM_MS, 650);
  const z = zoomInto({ x: 100, y: 200, w: 120, h: 100 }, 1280, 800);
  assert.deepEqual([z.ox, z.oy], [160, 250]);
  assert.equal(z.scale, 4);
  assert.equal(zoomInto({ x: 0, y: 0, w: 400, h: 400 }, 1280, 800).scale, 1.6);
  assert.match(read('index.html'), /\.view-shelf \{[^}]*transition: transform 0\.65s/);
});

test('every piece\'s art is in the A1 manifest, and every child\'s animal has an avatar', () => {
  for (const [id, file] of Object.entries(HOME_ART)) {
    assert.ok(files.has(file), `${id}: ${file}`);
    assert.ok(existsSync(new URL(file, ROOT)), file);
  }
  for (const a of ANIMALS) assert.ok(files.has(avatarArt(a)), a);
  for (const p of HOME_PIECES.filter((q) => q.kind !== 'avatar')) assert.ok(HOME_ART[p.id], p.id);
  assert.ok(HOME_ART.jugnuCheer.endsWith('jugnu-cheer.webp'));
  // The background's focal point is A1's.
  const bg = SCENES.find((s) => s.name === 'home-background');
  assert.deepEqual(HOME_FOCAL, bg.focal);
});

test('the meadow holds every book but the shapes book; World, My Deen and Stories are locked, the rest open', () => {
  const onMeadow = HOME_PIECES.filter((p) => p.book).map((p) => p.book).sort();
  const books = BOOKS.map((b) => b.id).filter((id) => id !== 'shapes').sort();
  assert.deepEqual(onMeadow, books);
  assert.ok(!onMeadow.includes('shapes'));
  const locked = HOME_PIECES.filter((p) => p.book && !isBookOpen(p.book)).map((p) => p.id);
  assert.deepEqual(locked, ['stories', 'world', 'deen']);
  // The five sections and four round buttons, in the asked order.
  assert.deepEqual(HOME_PIECES.filter((p) => p.kind === 'section').map((p) => p.book), ['abc', 'urdu', 'num', 'games', 'stories']);
  assert.deepEqual(HOME_PIECES.filter((p) => p.kind === 'button').map((p) => p.id), ['drawing', 'world', 'deen', 'today']);
  // Every open piece routes from home, and a locked one never does.
  const home = { screen: 'shelf' };
  const expect = { abc: { screen: 'board', book: 'abc' }, urdu: { screen: 'board', book: 'urdu' }, num: { screen: 'board', book: 'num' },
    games: { screen: 'games' }, drawing: { screen: 'drawing' }, avatar: { screen: 'name' } };
  for (const p of HOME_PIECES.filter((q) => q.book)) {
    const next = navigate(home, { type: 'openBook', book: p.book });
    if (isBookOpen(p.book)) assert.deepEqual(next, expect[p.id], p.id);
    else assert.equal(next, home, p.id);
  }
  assert.deepEqual(navigate(home, { type: 'openToys' }), { screen: 'toys' });
  assert.equal(tuneFor('shelf'), 'shelf');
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

test('the old bookshelf is gone: no book covers, no shelf drawing, no toy-box button', () => {
  const screens = read('src/screens.js');
  const html = read('index.html');
  assert.doesNotMatch(screens, /drawShelf|bookCover|toybox-btn|BOOK_OPEN_MS/);
  assert.doesNotMatch(read('src/art.js'), /export function bookCover/);
  assert.doesNotMatch(html, /\.toybox-btn|\.plank|\.over-shelf|book-open/);
  assert.match(screens, /function drawHome/);
});

test('her badge carries her name under it when she can write it, else the four little lines; always escaped', async () => {
  const { badgeName } = await import('../src/art.js');
  assert.match(badgeName('Sara'), />Sara<\/text>/);
  assert.doesNotMatch(badgeName(''), /<text/);
  assert.match(badgeName(''), /stroke-dasharray/); // the little lines
  assert.doesNotMatch(badgeName('<b>'), /<b>/);
  // A long name (8 letters, the longest the setup page takes) gets smaller letters, never wider than the badge.
  assert.match(badgeName('Rosamund'), /font-size="37\.5"/);
  // The badge piece is tall enough for the badge and the name, and still on the bottom row.
  const b = DESIGN_BOXES.avatar;
  assert.ok(b.h > b.w * 0.9 && b.y + b.h <= 800 - 16);
  assert.match(read('src/screens.js'), /badgeName\(name\.ok \? name\.word : ''\)/);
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
  assert.match(screens, /els\.switch\.hidden = screen !== 'shelf';/);
  assert.match(screens, /: ICONS\.door;/);
});
