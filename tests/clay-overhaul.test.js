// Run: node --test tests/clay-overhaul.test.js
// PR C: the clay overhaul: the letter boards on the clay blackboard and takhti
// (src/board.js letterBoard), the wipe (src/undo.js eraseUndo), the takhti
// page's letter card (letterCardBox, src/finds.js cardPicture), Jugnu's corner
// on the practice pages (src/jugnu.js practiceRest) and the clay buttons.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { letterBoard, boardPieces, coverCrop, pieceStyle, BOARD_SLICES, LETTER_BOARD, letterCardBox, LETTER_CARD, placeBoard, fillBoard, boardRoom, pageOnBoard, writingRoom } from '../src/board.js';
import { BOARD_ART } from '../data/boards.js';
import { BOARDS, URDU, boardSpace, boardGrid, boardTileCount, BOARD_BOX, MIN_TILE } from '../src/session.js';
import { eraseUndo, canErase, eraseLogEntry, pushUndo, EMPTY_UNDO } from '../src/undo.js';
import { cardPicture, objectPicture } from '../src/finds.js';
import { practiceRest, pictureBox, perchFor, PRACTICE_REST } from '../src/jugnu.js';
import { letterToPx, isShort, writingLayout, URDU_EXTENT } from '../src/render.js';
import { ICONS, GEAR, HONEY } from '../src/art.js';

const load = (id) => JSON.parse(fs.readFileSync(`data/chars/${id}.json`, 'utf8'));
// The device check's tablet and iPad sizes (tests/layout.test.js DEVICES).
const DEVICES = { 'galaxy-tab': [1280, 626], 'galaxy-tab-full': [1280, 800], 'ipad-10': [1180, 820], 'ipad-mini': [1133, 744] };
const TABLETS = Object.entries(DEVICES).filter(([, [, h]]) => !isShort(h));

test('every board\'s slices lie inside its picture, the rims inside the box, the props on the picture', () => {
  for (const [kind, sl] of Object.entries(BOARD_SLICES)) {
    const art = BOARD_ART[kind];
    const [x0, y0, x1, y1] = sl.box;
    assert.ok(x0 >= 0 && y0 >= 0 && x1 <= art.width && y1 <= art.height, kind);
    assert.ok(sl.rim.left + sl.rim.right < x1 - x0 && sl.rim.top + sl.rim.bottom < y1 - y0, kind);
    for (const p of sl.props) {
      const [px, py, pw, ph] = p.src;
      assert.ok(px >= 0 && py >= 0 && px + pw <= art.width && py + ph <= art.height, `${kind} ${p.id}`);
    }
    for (const [edge, [a, b]] of Object.entries(sl.edges ?? {})) assert.ok(a < b && a >= x0 && b <= x1, `${kind} ${edge}`);
  }
});

test('a letter board fills its room: corners whole, rims meet on whole px, the middle never stretched', () => {
  for (const [, [w, h]] of TABLETS) {
    for (const kind of ['chalk', 'takhti']) {
      const b = letterBoard(kind, w, h);
      assert.ok(b.rect.x >= LETTER_BOARD.left && b.rect.x + b.rect.w <= w && b.rect.y + b.rect.h <= h, `${kind} ${w}x${h}`);
      const grid = b.pieces.filter((p) => !p.prop);
      assert.equal(grid.length, 9);
      // The nine pieces tile the board's box exactly.
      const area = grid.reduce((a, p) => a + p.w * p.h, 0);
      assert.ok(Math.abs(area - Math.round(b.rect.w) * Math.round(b.rect.h)) <= 2 * (b.rect.w + b.rect.h), `${kind} ${w}x${h}: area`);
      for (const p of grid) {
        const sx = p.w / p.src[2], sy = p.h / p.src[3];
        if (['tl', 'tr', 'bl', 'br'].includes(p.id)) assert.ok(Math.abs(sx - sy) < 0.02, `${kind} ${p.id}: a corner keeps its shape`);
        if (p.id === 'middle') assert.ok(Math.abs(sx - sy) < 1e-9, `${kind}: the middle is scaled as one`);
        if (p.id === 'left' || p.id === 'right') assert.ok(Math.abs(sx - b.scale) < 0.02, `${kind} ${p.id}: only stretched along its length`);
        if (p.id === 'top' || p.id === 'bottom') assert.ok(Math.abs(sy - b.scale) < 0.02, `${kind} ${p.id}: only stretched along its length`);
      }
      // The blackboard's things lie on it; the takhti's handle comes out of its left side, halfway down, and its end stays on the screen.
      for (const p of b.pieces.filter((q) => q.prop)) {
        if (p.id === 'handle') {
          assert.ok(p.x >= -6 && p.x < b.rect.x - 80 && p.x + p.w > b.rect.x && p.x + p.w < b.inner.x, `${kind} ${w}x${h}: the handle`);
          assert.ok(Math.abs(p.y + p.h / 2 - (b.rect.y + b.rect.h / 2)) < 1, `${kind}: halfway down`);
        } else assert.ok(p.y >= 0 && p.x >= b.rect.x && p.x + p.w <= b.rect.x + b.rect.w, `${kind} ${p.id}`);
      }
    }
  }
});

test('coverCrop keeps the target\'s shape inside the source; pieceStyle puts the source on the piece', () => {
  const c = coverCrop([0, 0, 200, 100], 50, 50);
  assert.deepEqual(c, [50, 0, 100, 100]);
  const s = pieceStyle({ x: 10, y: 20, w: 100, h: 50, src: [200, 100, 50, 25] }, { width: 1000, height: 500 });
  assert.equal(s.backgroundSize, '2000px 1000px');
  assert.equal(s.backgroundPosition, '-400px -200px');
  const corner = pieceStyle({ id: 'tl', x: 0, y: 0, w: 10, h: 10, src: [0, 0, 10, 10], round: 4 }, { width: 10, height: 10 });
  assert.equal(corner.borderTopLeftRadius, '4px');
  const handle = letterBoard('takhti', 1280, 800).pieces.find((p) => p.id === 'handle');
  assert.match(pieceStyle(handle, BOARD_ART.takhti).maskImage, /^url\("data:image\/svg\+xml,/);
});

test('every letter board tile is at least 88 px on the tablets and iPads (C3: the iPad\'s 123 tiles too)', () => {
  for (const [dev, [w, h]] of TABLETS) {
    for (const [book, page] of [['abc', 'upper'], ['abc', 'lower'], ['num', undefined], ['urdu', undefined]]) {
      const n = boardTileCount(book, page);
      const s = boardSpace(w, h, book);
      const g = boardGrid(book, n, s.w, s.h, BOARD_BOX.gap);
      assert.ok(g.size >= MIN_TILE, `${dev} ${book}: ${g.size} px`);
      assert.ok(g.cols * g.size + (g.cols - 1) * BOARD_BOX.gap <= s.w + 1e-9 && g.rows * g.size + (g.rows - 1) * BOARD_BOX.gap <= s.h + 1e-9, `${dev} ${book}: fits`);
    }
  }
  // The Galaxy Tab keeps the 123 book's rows of ten; an iPad takes the best fit.
  for (const [w, h] of [[1280, 626], [1280, 800]]) {
    const s = boardSpace(w, h, 'num');
    assert.equal(boardGrid('num', boardTileCount('num'), s.w, s.h).cols, 10);
  }
  const ipad = boardSpace(1133, 744, 'num');
  assert.notEqual(boardGrid('num', boardTileCount('num'), ipad.w, ipad.h).cols, 10);
});

test('the Urdu board is the takhti, the others the blackboard; the tiles sit inside the rims', () => {
  for (const [book, kind] of [['abc', 'chalk'], ['num', 'chalk'], ['urdu', 'takhti']]) {
    const b = letterBoard(kind, 1280, 800);
    const s = boardSpace(1280, 800, book);
    assert.ok(Math.abs(s.x - b.inner.x) < 1e-9 && Math.abs(s.y - b.inner.y) < 1e-9, book);
    assert.ok(s.y > b.rect.y && s.x > b.rect.x && s.x + s.w < b.rect.x + b.rect.w && s.y + s.h < b.rect.y + b.rect.h, book);
  }
  assert.equal(BOARDS.urdu.script, 'urdu');
});

test('the wipe takes back every stroke on the list at once, from before the first of them, and is never a miss', () => {
  let list = EMPTY_UNDO;
  list = pushUndo(list, { kind: 'trace', id: 4, snap: { n: 'before 4' } });
  list = pushUndo(list, { kind: 'miss', id: 5, snap: { n: 'before 5' } });
  list = pushUndo(list, { kind: 'trace', id: 6, snap: { n: 'before 6' } });
  const r = eraseUndo(list);
  assert.deepEqual(r.ids, [4, 5, 6]);
  assert.deepEqual(r.snap, { n: 'before 4' });
  assert.equal(r.list.length, 0);
  assert.deepEqual(eraseUndo([{ kind: 'free', id: 1 }, { kind: 'free', id: 2 }]), { ids: [1, 2], snap: null, list: EMPTY_UNDO });
  assert.equal(canErase({ list: [], phase: 'trace' }), false);
  assert.equal(canErase({ list, phase: 'trace' }), true);
  assert.equal(canErase({ list, phase: 'trace', drawing: true }), false);
  const e = eraseLogEntry({ char: 'A', strokes: 3, extra: { sheet: 2, wipe: 'eraser' }, now: new Date(0) });
  assert.deepEqual(e, { type: 'erase', time: '1970-01-01T00:00:00.000Z', char: 'A', strokes: 3, sheet: 2, wipe: 'eraser' });
  const page = fs.readFileSync('src/practice-pages.js', 'utf8');
  const erase = page.slice(page.indexOf('function erase('), page.indexOf('function sweep('));
  assert.doesNotMatch(erase, /misses|missed\(|logAttempt\(practiceLogEntry/);
});

test('the takhti page\'s card: a picture whose word starts with the letter, or the letter alone; every picture exists', () => {
  assert.equal(cardPicture('ur-be', 'ب'), 'goat');
  assert.equal(cardPicture('ur-alif-madd', 'آ'), 'mango');
  assert.equal(cardPicture('ur-rre', 'ڑ'), null); // گاڑی does not start with ڑ
  assert.equal(cardPicture('ur-bari-ye', 'ے'), null);
  for (const t of URDU) {
    const id = cardPicture(t.id, t.glyph);
    if (id) assert.ok(fs.existsSync(objectPicture(id)), `${t.id}: ${objectPicture(id)}`);
  }
  // The card stands on the takhti, right of the button column, on every tablet.
  const on = (c, s) => c.x >= s.x && c.y >= s.y && c.x + c.w <= s.x + s.w && c.y + c.h <= s.y + s.h;
  for (const [dev, [w, h]] of TABLETS) {
    const b = placeBoard('takhti', w, h, { room: boardRoom(w, h) });
    const c = letterCardBox(b, 136);
    assert.ok(c && c.x >= 136 && c.w >= LETTER_CARD.min && on(c, b.surface), dev);
  }
  // On a phone too, all of it on the screen.
  for (const [w, h] of [[852, 278], [932, 370], [915, 412], [826, 324]]) {
    const b = fillBoard('takhti', w, h);
    const c = letterCardBox(b, 84);
    assert.ok(c && c.x >= 84 && c.y >= 0 && c.y + c.h <= h && on(c, b.surface), `${w}x${h}`);
  }
  assert.equal(letterCardBox({ surface: { x: 200, y: 0, w: 400, h: 300 } }, 136), null); // no room: no card
});

test('the takhti on its side: every Urdu letter keeps clear of its card, and the wide ones are bigger than on the upright one', () => {
  const unitOf = (id, w, h) => {
    const char = load(id);
    const pts = char.strokes.flatMap((s) => s.points);
    const letters = [Math.min(0, ...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1])), Math.max(char.width, ...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[1]))];
    const on = pageOnBoard('takhti', w, h, (vw, vh) => writingLayout(vw, vh, char, false), { letters, ys: [URDU_EXTENT.top, URDU_EXTENT.bottom], ...writingRoom(h), room: boardRoom(w, h), card: true });
    const c = on.board.card;
    if (c) {
      const left = on.layout.originX + (on.offset + Math.min(...pts.map((q) => q[0]))) * on.layout.unit;
      assert.ok(left >= c.x + c.w + 10 && on.layout.originX >= c.x + c.w, `${id} ${w}x${h}: clear of the card`);
    }
    return on.layout.unit;
  };
  for (const [, [w, h]] of [...TABLETS, ['phone', [915, 412]], ['small phone', [667, 375]]]) for (const t of URDU) unitOf(t.id, w, h);
  // Measured on the upright takhti: a unit of 202 px for ب and 183 for س at 1280 x 800, 161 and 145 on a phone.
  assert.ok(unitOf('ur-be', 1280, 800) > 202 * 1.35 && unitOf('ur-seen', 1280, 800) > 183 * 1.5);
  assert.ok(unitOf('ur-be', 915, 412) > 161 * 1.25 && unitOf('ur-seen', 915, 412) > 145 * 1.4);
});

test('on the practice pages Jugnu rests in the bottom-right corner, on the screen', () => {
  for (const [w, h] of [[1280, 800], [1280, 626], [1180, 820]]) {
    for (const id of ['A', 'ur-be']) {
      const { layout, offset } = writingLayout(w, h, load(id), false);
      const box = pictureBox(letterToPx(layout, offset)(perchFor(practiceRest(layout, offset, id === 'ur-be'), id === 'ur-be')), layout.unit);
      assert.ok(Math.abs(box.x1 - (w - PRACTICE_REST.edge)) < 1e-6 && Math.abs(box.y1 - (h - PRACTICE_REST.edge)) < 1e-6, `${id} ${w}x${h}: ${JSON.stringify(box)}`);
    }
  }
});

test('one clay button for the whole app: a cream clay disc with a contact shadow, honey-brown icons', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const btn = html.slice(html.indexOf('    .btn {'), html.indexOf('    .btn:active'));
  assert.match(btn, /background: var\(--clay-disc\)/);
  assert.match(btn, /box-shadow: var\(--clay-rim\), var\(--clay-shadow\)/);
  assert.match(html, /--clay-disc: [^;]*swatch-cream\.webp/);
  assert.doesNotMatch(btn, /background: #fff/);
  // No screen paints its buttons flat white any more, and the gear is the same clay disc.
  assert.doesNotMatch(html, /body\[data-screen="room"\] \.btn/);
  assert.match(html, /\.gear \{[^}]*background: var\(--clay-disc\)/);
  for (const name of ['home', 'back', 'musicOn', 'musicOff', 'undo', 'eraser', 'cloth', 'door']) assert.ok(ICONS[name].includes(HONEY), name);
  assert.ok(GEAR.includes(HONEY));
  // Every round button is at least 88 px.
  for (const m of html.matchAll(/#(erase|done|home|back|undo|showme|music|switch) \{[^}]*width: (\d+)px/g)) assert.ok(Number(m[2]) >= 88, m[0]);
});
