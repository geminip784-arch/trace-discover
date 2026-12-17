// Slice 5Q: the layout on every device in the device check (tools/device-checks.cjs),
// worked out from the pure layout functions, so it runs with `npm test`.
// (The device check itself measures the real page in Chrome and Safari.)
//   - On the Galaxy Tab (1280 x 626 and 1280 x 800) every layout is exactly as
//     before Slice 5Q (tests/fixtures/tab-layout-5q.json, made from the code
//     before it).
//   - On every size, held sideways: every letter, number and Urdu letter, the
//     practice pages, her name (made-up names up to 8 letters) and the games'
//     board stay on the screen, right of the button column, clear of the round
//     lights and, on a short screen, clear of the music corner; no letter is
//     smaller than MIN_UNIT; every button is at least 88 px; the buttons never
//     overlap each other.
//   - index.html's short-screen rules agree with SHORT_SCREEN and MUSIC_CORNER.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  writingLayout, letterToPx, roundLightsBox, ROUND_LIGHTS, BUTTONS_RIGHT, SHORT_SCREEN, MUSIC_CORNER, isShort, musicCorner, TAIL_LINE,
} from '../src/render.js';
import { nameLayout, nameCopyLayout, spaceLetters, placeLetters, nameWidth, nameRows, wrapName, NAME_ROWS, NAME_CARD, fitFor } from '../src/name.js';
import { boardFit, BOARD } from '../src/games.js';
import { charFile, boardSpace } from '../src/session.js';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const MANIFEST = JSON.parse(read('data/chars/index.json'));
const load = (id) => JSON.parse(read(`data/chars/${charFile(id)}.json`));
const HTML = read('index.html');

// The device check's sizes, held sideways (upright shows the turn picture).
export const DEVICES = {
  'galaxy-tab': [1280, 626], 'galaxy-tab-full': [1280, 800],
  'ipad-10': [1180, 820], 'ipad-mini': [1133, 744],
  'large-phone': [932, 430], 'large-phone-safari': [932, 370], 'large-phone-android': [915, 412],
  'small-phone': [667, 375], 'small-phone-safari': [667, 330], 'small-phone-android': [640, 360],
};
const MIN_UNIT = 64;   // CSS px sky line to grass line: smaller is too small to trace
const TARGET = 88;     // the smallest touch target, CSS px
const BUTTON = 96;     // index.html .btn
const LEFT = 16;       // index.html .btn left
// The button column's right edge: nothing she writes starts left of it.
const COLUMN = LEFT + BUTTON;

const overlaps = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const boxOf = (pts) => ({
  x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])),
  y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])),
});
const inkBox = (char, layout, offset) => boxOf(char.strokes.flatMap((s) => s.points).map(letterToPx(layout, offset)));
const corner = (w, h) => musicCorner(w, h) ?? { x0: Infinity, x1: Infinity, y0: 0, y1: 0 };

function assertClear(label, box, w, h, lights = roundLightsBox(w, ROUND_LIGHTS, h)) {
  assert.ok(box.x0 >= COLUMN, `${label}: starts under the button column (x ${box.x0.toFixed(1)})`);
  assert.ok(box.x1 <= w && box.y0 >= 0 && box.y1 <= h, `${label}: cut off by the screen's edge`);
  assert.ok(!overlaps(box, lights), `${label}: under the round lights`);
  assert.ok(!overlaps(box, corner(w, h)), `${label}: under the music button`);
}

test('index.html: the short-screen rules use SHORT_SCREEN, and music, the lights and the boards match MUSIC_CORNER', () => {
  assert.equal(SHORT_SCREEN, 520);
  assert.match(HTML, /@media \(max-height: 520px\) \{/);
  // Slice H1: the bookshelf's own portrait rule went with the shelf (the meadow
  // is placed by src/home-layout.js on every size); nothing else had one.
  assert.doesNotMatch(HTML, /\.books \{/);
  const short = HTML.slice(HTML.indexOf('@media (max-height: 520px) {'));
  assert.match(short, /#music \{ top: 8px; bottom: auto; left: auto; right: 16px; \}/);
  // Music (8 px down, 16 px in, 96 across) lies inside the corner box, with room round it.
  assert.ok(MUSIC_CORNER.w >= 16 + BUTTON + 8 && MUSIC_CORNER.h >= 8 + BUTTON + 8);
  assert.match(short, new RegExp(`#rounds \\{ top: ${ROUND_LIGHTS.shortTop}px; right: ${ROUND_LIGHTS.shortRight}px; flex-direction: column; \\}`));
  // The lights stand under music, inside the right-hand column.
  const lights = roundLightsBox(667, ROUND_LIGHTS, 375);
  assert.ok(lights.x0 >= 667 - MUSIC_CORNER.w && lights.y0 >= MUSIC_CORNER.h, 'the lights stand under music');
  assert.match(short, new RegExp(`\\.board \\{ right: ${MUSIC_CORNER.w}px; \\}`));
  assert.match(HTML, new RegExp(`\\.btn \\{[^}]*width: ${BUTTON}px;[^}]*height: ${BUTTON}px;`, 's'));
});

// Slice 5T changed four of these on purpose: the Urdu letter (the fixed Urdu
// frame), the two practice pages (4 spaces, one row or two) and the round
// lights (4 fireflies). Those are checked against tests/fixtures/tab-layout-5t.json;
// everything else is still exactly as before Slice 5Q.
const CHANGED_5T = ['be', 'pA', 'pbe', 'lights'];
test('the Galaxy Tab is unchanged: every layout exactly as before Slice 5Q, but for Slice 5T\'s deliberate changes', () => {
  const before5q = JSON.parse(read('tests/fixtures/tab-layout-5q.json'));
  const before5t = JSON.parse(read('tests/fixtures/tab-layout-5t.json'));
  // The practice pages' old layouts (pA, pbe: the boxes) are gone: the practice
  // pages use the rounds' layout (pages 1 and 2) and the copy layout (page 3).
  const gone = ({ pA, pbe, ...rest }) => rest;
  const before = Object.fromEntries(Object.entries(before5q).map(([k, v]) => [k, gone({ ...v, ...before5t[k] })]));
  const r = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : typeof v === 'function' ? undefined : v)));
  const drop = ({ rows, rowStep, ...rest }) => rest; // fields Slice 5Q added (one row there)
  for (const [w, h] of [[1280, 626], [1280, 800]]) {
    const k = `${w}x${h}`;
    assert.equal(isShort(h), false);
    const name8 = spaceLetters([...'Rosamund'].map(load));
    assert.equal(nameRows(w, h, name8), 1, `${k}: an 8-letter name stays on one row`);
    const now = {
      A: r(writingLayout(w, h, load('A'))), Wcopy: r(writingLayout(w, h, load('W'), true)),
      be: r(writingLayout(w, h, load('ur-be'))),
      name: drop(r(nameLayout(w, h, nameWidth(name8)))),
      nameCopy: drop(r(nameCopyLayout(w, h, nameWidth(spaceLetters([...'Mina'].map(load)))))),
      board: r(boardFit(w, h)), lights: r(roundLightsBox(w)),
    };
    // PR C (C3): the letter boards' tiles sit inside the clay blackboard's rims
    // now (src/board.js letterBoard), so their space is checked on its own:
    // tests/board.test.js and the 88 px tests in tests/session.test.js.
    const { tiles, ...kept } = before[k];
    assert.ok(tiles);
    assert.deepEqual(now, kept, k);
  }
});

test('the buttons: at least 88 px, inside the screen and never on each other, on every size', () => {
  for (const [dev, [w, h]] of Object.entries(DEVICES)) {
    // index.html: tall screens stack home, back, undo (16, 128, 240) with music
    // at the bottom; short ones keep home and back top left (8, 112), undo
    // bottom left and music top right.
    const at = (x, y) => ({ x0: x, x1: x + BUTTON, y0: y, y1: y + BUTTON });
    const spots = isShort(h)
      ? { home: at(LEFT, 8), back: at(LEFT, 112), undo: at(LEFT, h - 8 - BUTTON), music: at(w - 16 - BUTTON, 8) }
      : { home: at(LEFT, 16), back: at(LEFT, 128), undo: at(LEFT, 240), music: at(LEFT, h - 16 - BUTTON) };
    const list = Object.entries(spots);
    for (const [id, b] of list) {
      assert.ok(b.x1 - b.x0 >= TARGET && b.y1 - b.y0 >= TARGET, `${dev} ${id}`);
      assert.ok(b.x0 >= 0 && b.y0 >= 0 && b.x1 <= w && b.y1 <= h, `${dev} ${id}: inside the screen`);
    }
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) assert.ok(!overlaps(list[i][1], list[j][1]), `${dev}: ${list[i][0]} on ${list[j][0]}`);
    }
    if (isShort(h)) assert.ok(!overlaps(spots.music, roundLightsBox(w, ROUND_LIGHTS, h)), `${dev}: music on the round lights`);
  }
});

test('every character, on every size: on screen, clear of the buttons, the lights and music, and big enough', () => {
  for (const [dev, [w, h]] of Object.entries(DEVICES)) {
    for (const id of MANIFEST) {
      const c = load(id);
      const { layout, offset } = writingLayout(w, h, c);
      assert.ok(layout.unit >= MIN_UNIT, `${dev} ${id}: ${layout.unit.toFixed(1)} px`);
      assertClear(`${dev} ${id}`, inkBox(c, layout, offset), w, h);
      // The copy-it round (reviews): the model card too.
      const copy = writingLayout(w, h, c, true);
      const card = { x0: copy.card.x, x1: copy.card.x + copy.card.w, y0: copy.card.y, y1: copy.card.y + copy.card.h };
      assertClear(`${dev} ${id} card`, card, w, h);
    }
  }
});

// The practice pages' show me and done buttons (index.html): under undo, in
// the button column, on a tall screen. On a short screen (a phone) they sit at
// the bottom beside undo, where a phone's letter can reach: there is no room
// left on a phone (docs/ideas.md), so only tall screens are checked here.
const pageButtons = (w, h) => (isShort(h) ? [] : [{ x0: 8, x1: 120, y0: 352, y1: 352 + 112 }]);

test('the practice pages, on every size: the letter on screen, clear of the buttons, the lights and music', () => {
  for (const [dev, [w, h]] of Object.entries(DEVICES)) {
    for (const id of ['A', 'W', 'm', '8', 'g', 'ur-be', 'ur-seen', 'ur-kaf']) {
      const c = load(id);
      // Pages 1 and 2: the rounds' layout.
      const { layout, offset } = writingLayout(w, h, c);
      const box = inkBox(c, layout, offset);
      assertClear(`${dev} ${id} pages 1 and 2`, box, w, h);
      for (const b of pageButtons(w, h)) assert.ok(!overlaps(box, b), `${dev} ${id} pages 1 and 2: under show me or done`);
      // Page 3: the lines and the small model above, as her name's page 3.
      const flat = placeLetters([c]);
      const L = nameCopyLayout(w, h, wrapName(flat, 1).width, fitFor(h), NAME_CARD, 1);
      assert.ok(L.unit >= MIN_UNIT * 0.75, `${dev} ${id} page 3: ${L.unit.toFixed(1)} px`);
      const box3 = inkBox(flat[0], L, L.offset + flat[0].x);
      assertClear(`${dev} ${id} page 3`, box3, w, h);
      for (const b of pageButtons(w, h)) assert.ok(!overlaps(box3, b), `${dev} ${id} page 3: under show me or done`);
      assertClear(`${dev} ${id} page 3 card`, { x0: L.card.x, x1: L.card.x + L.card.w, y0: L.card.y, y1: L.card.y + L.card.h }, w, h);
    }
  }
});

// Made-up names: the widest 8-letter one the setup page takes, and others.
const NAMES = ['Ali', 'Mina', 'Sara', 'Rosamund', 'Mmmmmmmm', 'Wilhelmo', 'Ilij'];

test('her name, on every size: on one row or two, on screen, clear of everything, never tiny', () => {
  for (const [dev, [w, h]] of Object.entries(DEVICES)) {
    for (const name of NAMES) {
      const flat = spaceLetters([...name].map(load));
      const wrapped = wrapName(flat, nameRows(w, h, flat));
      const L = nameLayout(w, h, wrapped.width, undefined, wrapped.rows);
      assert.ok(L.unit >= MIN_UNIT, `${dev} ${name}: ${L.unit.toFixed(1)} px on ${wrapped.rows} row(s)`);
      for (const c of wrapped.letters) assertClear(`${dev} ${name} ${c.id}`, inkBox(c, L, L.offset), w, h);
      // The copy screens (reviews, practice screens 2 and 3): the card above the lines.
      const C = nameCopyLayout(w, h, wrapped.width, undefined, undefined, wrapped.rows);
      assertClear(`${dev} ${name} card`, { x0: C.card.x, x1: C.card.x + C.card.w, y0: C.card.y, y1: C.card.y + C.card.h }, w, h);
    }
  }
});

test('two rows: only when one row would be under NAME_ROWS.minUnit, and never on the tablet or an iPad', () => {
  const flat = spaceLetters([...'Rosamund'].map(load));
  for (const dev of ['galaxy-tab', 'galaxy-tab-full', 'ipad-10', 'ipad-mini']) assert.equal(nameRows(...DEVICES[dev], flat), 1, dev);
  assert.equal(nameRows(...DEVICES['small-phone'], flat), 2);
  assert.equal(nameRows(...DEVICES['small-phone'], spaceLetters([...'Ali'].map(load))), 1, 'a short name stays on one row');
  const two = wrapName(flat, 2);
  assert.deepEqual(two.letters.map((c) => c.row), [0, 0, 0, 0, 1, 1, 1, 1]);
  assert.ok(two.width < nameWidth(flat));
  assert.equal(two.letters[4].shift[1], NAME_ROWS.step);
});

test('the games\' board, on every size: right of the buttons, on screen, clear of music', () => {
  for (const [dev, [w, h]] of Object.entries(DEVICES)) {
    const { s, left, top } = boardFit(w, h);
    const box = { x0: left, x1: left + BOARD.w * s, y0: top, y1: top + BOARD.h * s };
    assert.ok(box.x0 >= BOARD.left - 1e-9 && box.x1 <= w && box.y0 >= 0 && box.y1 <= h, dev);
    assert.ok(!overlaps(box, corner(w, h)), `${dev}: under the music button`);
  }
});

test('a letter board, on every size: its tiles end left of music on a short screen', () => {
  for (const [dev, [w, h]] of Object.entries(DEVICES)) {
    const space = boardSpace(w, h);
    assert.ok(space.w > 0 && space.h > 0, dev);
    if (isShort(h)) assert.ok(136 + space.w <= w - MUSIC_CORNER.w, dev);
  }
});
