// PR E: the clay overhaul's last flat screens.
// - E0: the app is called Little Lanterns everywhere she or a parent sees a name.
// - E1: clay made in code (src/clay.js) round the drawn shapes, paint blobs, rule
//   badges and silhouettes: their outlines unchanged, the clay laid over them.
// - E3: the tracing rounds and her name's rounds are written on the clay boards;
//   the number scenes stand in the number path's clay meadow, on cream clay mats.
// - E4: the practice pages' board stands in the soft Learn room (src/board.js
//   boardRoom), cut to its own outline; Jugnu is one fixed size there.
// (E2 and E5's menus and I spy: tests/games-menu.test.js.)

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { swatchFor, clayWrap, clayLayers, flatMatrix, tintMatrix, SILHOUETTE, SWATCHES } from '../src/clay.js';
import {
  SHAPES, shapeArt, clayShapeArt, clayShapeThingArt, shapeThingArt, SHAPE_THINGS, COLORS, blob, clayBlob,
  shadowArt, clayShadowArt, SHADOW_THINGS, clayGroup, clayArt,
} from '../data/games.js';
import { BOARD_ART } from '../data/boards.js';
import { placeBoard, boardRoom, BOARD_ROOM, TAKHTI_ROOM, BOARD_SLICES, boardOutline, pageOnBoard, cardOnBoard, BOARD_MARGIN } from '../src/board.js';
import { writingLayout, modelCard, CARD } from '../src/render.js';
import { practiceRest, pictureBox, perchFor, PRACTICE_JUGNU, jugnuUnit, SIZE, PRACTICE_REST } from '../src/jugnu.js';
import { makeGroup, makeTenFrames } from '../src/finds.js';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const inner = (svg) => svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));

// ---- E0 ----

test('E0: the app is Little Lanterns: the page title, the home-screen title and the manifest', () => {
  const html = read('index.html');
  assert.match(html, /<title>Little Lanterns<\/title>/);
  assert.match(html, /<meta name="apple-mobile-web-app-title" content="Little Lanterns">/);
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.name, 'Little Lanterns');
  assert.equal(m.short_name, 'Little Lanterns');
  assert.doesNotMatch(html, /Trace (&amp;|&|and) Discover/i);
});

// ---- E1 ----

test('E1: each paint finds its clay swatch; pale and grey paints the cream', () => {
  assert.equal(swatchFor('#FF4D4D'), 'red');
  assert.equal(swatchFor('#4D96FF'), 'blue');
  assert.equal(swatchFor('#FFD43B'), 'yellow');
  assert.equal(swatchFor('#3BB273'), 'green');
  assert.equal(swatchFor('#8B5A2B'), 'honey');
  assert.equal(swatchFor('#FFF8E7'), 'cream');
  assert.equal(swatchFor('#888888'), 'cream');
  for (const k of Object.keys(SWATCHES)) assert.ok(fs.existsSync(new URL(`../assets/art/swatches/swatch-${k}.webp`, import.meta.url)), k);
});

test('E1: clay is laid over a drawing, never in place of it: every outline stays as drawn', () => {
  for (const s of Object.keys(SHAPES)) {
    const clay = clayShapeArt(s);
    assert.ok(clay.includes(inner(shapeArt(s)).replace(/<ellipse [^>]*fill="#fff" opacity="\.(4|45|55)"[^>]*\/>/g, '')), `${s}: its drawing inside the clay`);
    assert.match(clay, /class="[^"]*clay-made/);
    assert.equal(clay.match(/viewBox="[^"]+"/)[0], shapeArt(s).match(/viewBox="[^"]+"/)[0], `${s}: the same box`);
  }
  for (const t of Object.keys(SHAPE_THINGS)) assert.equal(clayShapeThingArt(t).match(/viewBox="[^"]+"/)[0], shapeThingArt(t).match(/viewBox="[^"]+"/)[0], t);
  for (const c of Object.keys(COLORS)) assert.ok(clayBlob(c).includes(inner(blob(c)).replace(/<ellipse [^>]*fill="#fff" opacity="\.(4|45|55)"[^>]*\/>/g, '')), c);
});

test('E1: the clay layers: the swatch grain, a light toward the top left, a darker rim, a contact shadow', () => {
  const art = clayLayers('<circle cx="50" cy="50" r="40" fill="#FF4D4D"/>', [0, 0, 100, 100], { paint: '#FF4D4D' });
  assert.match(art, /swatches\/swatch-red\.webp/);
  assert.match(art, /class="clay-grain"/);
  assert.match(art, /class="clay-light"/);
  assert.match(art, /class="clay-rim"/);
  assert.match(art, /<radialGradient [^>]*cx="0\.3" cy="0\.24"/, 'the light is toward the top left');
  assert.match(art, /feOffset dy="/, 'a contact shadow below');
  assert.doesNotMatch(clayLayers('<rect/>', [0, 0, 10, 10], { shadow: false }), /clay-shadow/);
  // Two clay pictures on one screen never share an id.
  const ids = (s) => [...s.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  const a = ids(clayWrap(shapeArt('circle'))), b = ids(clayWrap(shapeArt('circle')));
  assert.ok(a.every((id) => !b.includes(id)));
});

test('E1: the shadows are deep plum-grey clay, each from its own clay thing (the drawn outlines stay for the rules)', () => {
  assert.equal(SILHOUETTE, '#4B4058');
  for (const id of SHADOW_THINGS) {
    const s = clayShadowArt(id);
    assert.match(s, new RegExp(`assets/art/objects/${id}\\.webp`), id);
    assert.ok(s.includes(flatMatrix(SILHOUETTE)), `${id}: one flat colour, its outline kept`);
    assert.match(shadowArt(id), /^<svg /, `${id}: the drawn shadow is still there for the rules`);
  }
  assert.equal(flatMatrix('#FFFFFF'), '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0');
  assert.match(tintMatrix('#FF8FD6', 0.376), /^\S+ \S+ \S+ 0 0 {2}/);
});

// ---- E3 ----

test('E3: the tracing rounds and her name\'s rounds are written on the clay board, in the room', () => {
  for (const f of ['src/game.js', 'src/name-game.js']) {
    const s = read(f);
    assert.match(s, /setLook\(kind\);/, f);
    assert.match(s, /mountBoard\(els\.area, kind\)/, f);
    // PR G: board.js writingRoom(h) keeps a short screen's button columns (music included) clear.
    assert.match(s, /pageOnBoard\(kind, w, h, raw, \{[^}]*\.\.\.writingRoom\(h\), room \}\)/, `${f}: clear of a short screen's music corner`);
    assert.match(s, /boardView\.remove\(\);/, f);
    assert.match(s, /setLook\('paper'\);/, f);
    assert.match(s, /`rl st \$\{/, `${f}: the clay stars`);
  }
});

test('E3: the copy round\'s model card moves with its page and still maps into the letter', () => {
  const char = JSON.parse(read('data/chars/A.json'));
  const r = writingLayout(900, 626, char, true);
  const page = { ...r.layout, card: r.card };
  const placed = pageOnBoard('chalk', 1280, 800, () => ({ layout: page, offset: r.offset }),
    { letters: [0, 0, char.width, 1], ys: [0, 1.5], left: 136, room: boardRoom(1280, 800) });
  const { layout, offset, card } = cardOnBoard(placed.layout, placed.offset);
  assert.ok(card && !('card' in layout));
  assert.ok(Math.abs(card.k - CARD.scale * layout.unit) < 1e-9, 'the card scaled with the page');
  assert.ok(Math.abs(layout.lineEnd - (card.x - CARD.gap * layout.unit)) < 1e-9, 'the lines stop short of the card');
  // Its own mapping, as modelCard builds it for a page laid out where it now is.
  const same = modelCard({ ...layout, lineEnd: card.x + card.w }, offset, char);
  assert.deepEqual(card.toMain([0.5, 0.5]).map((v) => v.toFixed(6)), same.toMain([0.5, 0.5]).map((v) => v.toFixed(6)));
  assert.equal(cardOnBoard({ unit: 10 }, 2).card, null);
});

test('E3: the number scenes stand in the number path\'s clay meadow, on cream clay mats', () => {
  const s = read('src/scene.js');
  assert.match(s, /assets\/art\/backdrops\/number-path\.webp/);
  assert.match(s, /clayGroup\(flat\.svg, it\.kind\)/);
  assert.ok(fs.existsSync(new URL('../assets/art/backdrops/number-path.webp', import.meta.url)));
  const small = clayGroup(makeGroup('cup', 3).svg, 'cup');
  assert.doesNotMatch(small, /fill="#FFFFFF"/);
  assert.match(small, /assets\/art\/objects\/cup\.webp/);
  const ten = clayGroup(makeTenFrames('cup', 14).svg, 'cup');
  assert.doesNotMatch(ten, /fill="#FFFFFF" stroke="#F2C6D8"/, 'the ten-frames are cream clay too');
  assert.match(ten, /fill="#F6EAD3" stroke="#D2AE7C"/);
});

// ---- E4 ----

test('E4: on the tablet the board stands in the room, clear of the buttons and the stars; a phone keeps it big', () => {
  for (const [w, h] of [[1280, 800], [1280, 626], [1024, 768]]) {
    const room = boardRoom(w, h);
    assert.ok(room, `${w}x${h}`);
    for (const kind of ['chalk', 'takhti']) {
      const b = placeBoard(kind, w, h, { room });
      // The takhti's handle reaches behind the buttons (they end at 112 px); its board does not.
      const left = kind === 'takhti' ? b.image.x + BOARD_SLICES.takhti.box[0] * b.scale - 112 : b.frame.x - BOARD_ROOM.left;
      const right = kind === 'takhti' ? TAKHTI_ROOM.right : BOARD_ROOM.right; // the stars end 66 px from the edge
      assert.ok(left >= -0.5 && b.frame.x >= 0 && b.frame.x + b.frame.w <= w - right + 0.5 && right > 66, `${kind} ${w}x${h} across`);
      assert.ok(b.frame.y >= BOARD_ROOM.top - 0.5 && b.frame.y + b.frame.h <= h - BOARD_ROOM.bottom + 0.5, `${kind} ${w}x${h} down`);
      assert.ok(Math.abs(b.image.w / b.image.h - BOARD_ART[kind].width / BOARD_ART[kind].height) < 1e-9, 'never stretched');
    }
  }
  assert.equal(boardRoom(844, 390), null);
  const phone = placeBoard('chalk', 844, 390, { room: boardRoom(844, 390) });
  const old = placeBoard('chalk', 844, 390);
  assert.deepEqual(phone, old, 'a phone: as large as fits, as before');
  assert.ok(old.frame.x >= BOARD_MARGIN - 0.5);
});

test('E4: the board is cut to its own outline (the takhti\'s handle too), the wall round it left out', () => {
  assert.match(boardOutline('chalk'), /viewBox="0 0 1920 1051"/);
  assert.match(boardOutline('chalk'), /<path d="M162 38 H1762 /);
  assert.match(boardOutline('takhti'), /<path fill-rule="evenodd" transform="translate\(104 480\)"/);
  const v = read('src/board-view.js');
  assert.match(v, /maskImage/);
  assert.match(read('index.html'), /\.board-room \{[^}]*inside-learn\.webp/);
});

test('E4: Jugnu is one size on every practice page, his whole picture in the bottom-right corner', () => {
  assert.equal(jugnuUnit() * SIZE, PRACTICE_JUGNU.px);
  for (const unit of [120, 200, 300]) {
    const layout = { unit, originX: 300, top: 150, areaWidth: 1280, areaHeight: 800 };
    const box = pictureBox(
      [layout.originX + (perchFor(practiceRest(layout, 0, false, PRACTICE_JUGNU.px))[0]) * unit, layout.top + perchFor(practiceRest(layout, 0, false, PRACTICE_JUGNU.px))[1] * unit],
      jugnuUnit(),
    );
    assert.ok(Math.abs(box.x1 - (1280 - PRACTICE_REST.edge)) < 1e-6 && Math.abs(box.y1 - (800 - PRACTICE_REST.edge)) < 1e-6, `${unit}: ${JSON.stringify(box)}`);
    assert.ok(Math.abs(box.x1 - box.x0 - PRACTICE_JUGNU.px) < 1e-6);
  }
  const s = read('src/practice-pages.js');
  assert.match(s, /jugnu\.resize\(jugnuUnit\(jugnuPx\(\)\)\);/);
  assert.match(s, /boardRoom\(base\.w, base\.h\) \? PRACTICE_JUGNU\.px : SIZE \* sizeUnit\(layout\)/, 'a phone keeps the letters\' scale');
});

test('E2/E5: a clay picture stays a picture of the same thing (clayArt still reads the objects)', () => {
  assert.match(clayArt('apple'), /objects\/apple\.webp/);
});
