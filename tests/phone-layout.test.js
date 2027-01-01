// Slice 5S: the games and letter boards on a phone held sideways
// (src/phone-layout.js). On every phone size of the device check: every piece
// she taps or drags is at least 88 px each way, inside the play area, out of
// the music corner and never on another piece; the phone versions of the
// rules (3 match pairs, 2 missing-piece shapes, 7 memory pairs at level 3) are
// fair; a board's pages hold every tile once. The tablet gets none of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  phoneArea, matchLayout, pathLayout, sortLayout, sortRowLayout, oddLayout, missingLayout, memoryLayout,
  boardPageGrid, boardPages, nextPageOf, TARGET, MATCH_PHONE, MEMORY_PHONE, MISSING_PHONE,
  countMats, countPlace, COUNT_PHONE,
} from '../src/phone-layout.js';
import {
  cardsOf, matchPlay, dropCard, startMatch, missingPlay, missingRound, checkRound, pieceHome,
  trayOf, shapeBoxes, gapBox, memoryPlay, roadLine, pathBoard, CARDS, MISSING, PATH,
} from '../src/games.js';
import { basketBoxes, thingHome, SORT } from '../src/sort-rules.js';
import { oddCards, hitOdd, ODD } from '../src/odd-rules.js';
import { BOARDS } from '../src/session.js';
import { SHORT_SIZES, shortColumn } from '../src/rooms.js';
import { numberScene, groupArt, CELL } from '../src/finds.js';
import { COLORS, MISSING_PICTURES } from '../data/games.js';
import { MISSING_CUTS } from '../data/missing-cuts.js';

const PHONES = { 'large-phone': [932, 430], 'large-phone-safari': [932, 370], 'large-phone-android': [915, 412], 'small-phone': [667, 375], 'small-phone-safari': [667, 330], 'small-phone-android': [640, 360] };
const TABLETS = { 'galaxy-tab': [1280, 626], 'galaxy-tab-full': [1280, 800], 'ipad-10': [1180, 820], 'ipad-mini': [1133, 744] };

const box = (cx, cy, w, h = w) => ({ x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 });
const overlaps = (a, b) => a.x0 < b.x1 - 1e-6 && b.x0 < a.x1 - 1e-6 && a.y0 < b.y1 - 1e-6 && b.y0 < a.y1 - 1e-6;

// Every box: at least 88 px, inside the area, clear of the corner and of the others.
function assertPieces(label, boxes, area, least = TARGET) {
  const corner = { x0: area.corner.x0, x1: Infinity, y0: -Infinity, y1: area.corner.y1 };
  boxes.forEach((b, i) => {
    assert.ok(b.x1 - b.x0 >= least - 1e-6 && b.y1 - b.y0 >= least - 1e-6, `${label} ${i}: ${(b.x1 - b.x0).toFixed(1)} x ${(b.y1 - b.y0).toFixed(1)}`);
    assert.ok(b.x0 >= -1e-6 && b.y0 >= -1e-6 && b.x1 <= area.w + 1e-6 && b.y1 <= area.h + 1e-6, `${label} ${i}: off the play area`);
    assert.ok(!overlaps(b, corner), `${label} ${i}: under the music button`);
    boxes.slice(i + 1).forEach((c, k) => assert.ok(!overlaps(b, c), `${label}: ${i} on ${i + k + 1}`));
  });
}

test('the tablet and the iPads get no phone layout', () => {
  for (const [w, h] of Object.values(TABLETS)) {
    assert.equal(phoneArea(w, h), null);
    assert.equal(boardPageGrid(w, h), null);
  }
});

test('Match on every phone: 3 rows, every card at least 88 px, left of the music corner', () => {
  const set = matchPlay('numbers', [], Math.random, MATCH_PHONE.pairs)[0];
  for (const [dev, [w, h]] of Object.entries(PHONES)) {
    const area = phoneArea(w, h).inner;
    const L = matchLayout(area);
    assert.equal(L.rows.length, 3);
    assertPieces(`${dev} match`, cardsOf(set, L), area);
  }
});

test('Match on a phone: sets of 3 pairs, done after the third', () => {
  for (const game of ['numbers', 'colors', 'letters', 'shadows', 'shapes']) {
    for (const set of matchPlay(game, [], Math.random, 3)) {
      assert.equal(set.pairs.length, 3, game);
      assert.equal(new Set(set.pairs.map((p) => p.key)).size, 3);
    }
  }
  let st = startMatch();
  const cards = cardsOf(matchPlay('colors', [], Math.random, 3)[0], matchLayout(phoneArea(667, 330).inner));
  for (let pair = 0; pair < 3; pair++) {
    const from = cards.find((c) => c.side === 'left' && c.pair === pair);
    const to = cards.find((c) => c.side === 'right' && c.pair === pair);
    const r = dropCard(st, from, to, 3);
    st = r.state;
    assert.equal(r.done, pair === 2);
  }
  // The tablet: 4 pairs, as before.
  assert.equal(matchPlay('shapes')[0].pairs.length, 4);
  assert.deepEqual(cardsOf(matchPlay('colors')[0]).map((c) => c.x0).slice(0, 1), [CARDS.left.x - CARDS.left.w / 2]);
});

test('Path on every phone: travellers and homes at least 88 px, homes left of the music corner, roads in the area', () => {
  for (const [dev, [w, h]] of Object.entries(PHONES)) {
    const area = phoneArea(w, h).inner;
    const L = pathLayout(area);
    const P = { ...PATH, ...L };
    const { roads } = pathBoard(Math.random, undefined, undefined, P);
    const pieces = roads.flatMap((r) => [box(...r.points[0], L.animal), box(...r.points[r.points.length - 1], L.home)]);
    // Travellers and homes may touch their own road's ends, never each other.
    assertPieces(`${dev} path`, pieces, area);
    for (const r of roads) for (const [x, y] of r.points) assert.ok(x >= 0 && x <= area.w && y >= 0 && y <= area.h, `${dev}: a road leaves the area`);
    assert.ok(L.tolerance >= 56);
  }
  assert.deepEqual(roadLine([[0, 0], [1, 4]]).at(0), [PATH.animalX, 95]); // the tablet's lanes, unchanged
});

test('Sort on every phone: 2 rows of things and the baskets, every one at least 88 px', () => {
  for (const [dev, [w, h]] of Object.entries(PHONES)) {
    const area = phoneArea(w, h).inner;
    const G = sortLayout(area);
    const things = [0, 1, 2, 3, 4, 5].map((spot) => box(...thingHome({ spot }, G), G.size));
    assertPieces(`${dev} sort`, [...things, ...basketBoxes(G)], area);
  }
  // The one-row board: every browser size too, with 2 or 3 baskets; the narrowest phone falls back to two rows.
  for (const [dev, [w, h]] of Object.entries(COUNT_PHONES)) {
    const area = phoneArea(w, h).inner;
    for (const n of [2, 3]) {
      const G = sortRowLayout(area, n) ?? sortLayout(area, n);
      const boxes = [...[0, 1, 2, 3, 4, 5].map((spot) => box(...thingHome({ spot }, G), G.size)), ...basketBoxes(G)];
      boxes.forEach((b, i) => {
        assert.ok(b.x1 - b.x0 >= 64 - 1e-6 && b.y1 - b.y0 >= 64 - 1e-6, `${dev} ${n}: ${i} is small`);
        assert.ok(b.x0 >= -1e-6 && b.y0 >= -1e-6 && b.x1 <= area.w + 1e-6 && b.y1 <= area.h + 1e-6, `${dev} ${n}: ${i} off the board`);
        boxes.slice(i + 1).forEach((c) => assert.ok(!overlaps(b, c), `${dev} ${n}: ${i} overlaps`));
      });
    }
  }
  assert.equal(sortRowLayout(phoneArea(560, 320).inner, 3), null);
  assert.deepEqual(thingHome({ spot: 2 }), [SORT.row.xs[2], SORT.row.y]); // the tablet: one row, as before
});

test('Odd one out on every phone: 4 cards at least 88 px, the rule picture above them', () => {
  for (const [dev, [w, h]] of Object.entries(PHONES)) {
    const area = phoneArea(w, h).inner;
    const O = { ...ODD, ...oddLayout(area) };
    assertPieces(`${dev} odd`, oddCards(O), area);
    assert.ok(O.rule.y + O.rule.size / 2 < O.y - O.card / 2, `${dev}: the rule picture is above the cards`);
    assert.equal(hitOdd([O.xs[2], O.y], 0, O), 2);
  }
  assert.equal(oddCards()[0].x0, ODD.xs[0] - ODD.card / 2);
});

const missingOpts = (level) => ({ colors: Object.keys(COLORS), pictures: MISSING_PICTURES, cuts: MISSING_CUTS, shapes: MISSING_PHONE.shapes, level });

test('Missing piece on a phone: 2 shapes, 4 pieces (6 at level 3), every round fair', () => {
  for (const level of [1, 2, 3, 4]) {
    for (let i = 0; i < 20; i++) {
      const round = missingRound(level, missingOpts(level));
      assert.equal(round.shapes.length, 2);
      assert.equal(round.pieces.length, level === 3 ? 6 : 4, `level ${level}`);
      assert.deepEqual(checkRound(round), []);
    }
    assert.equal(missingPlay(level, [], missingOpts(level)).length, MISSING.roundsPerPlay);
  }
  assert.equal(missingRound(1, { colors: Object.keys(COLORS) }).shapes.length, 3); // the tablet: 3, as before
});

test('Missing piece on every phone: every piece box at least 88 px, the shapes and gaps clear of the pieces and of music', () => {
  for (const [dev, [w, h]] of Object.entries(PHONES)) {
    const area = phoneArea(w, h).inner;
    for (const level of [1, 2, 3, 4]) {
      const round = missingRound(level, missingOpts(level));
      const G = { ...MISSING, ...missingLayout(area, round.pieces.length) };
      const [bw, bh] = trayOf(round, G).box;
      const pieces = round.pieces.map((p) => box(...pieceHome(round, p, G), bw, bh));
      assertPieces(`${dev} level ${level} pieces`, pieces, area);
      const shapes = shapeBoxes(round, G).map(({ x0, y0 }) => ({ x0, y0, x1: x0 + G.size, y1: y0 + G.size }));
      for (const s of shapes) {
        assert.ok(s.x0 >= -1e-6 && s.y0 >= -1e-6 && s.x1 <= area.w + 1e-6 && s.y1 <= area.h + 1e-6, `${dev}: a shape off the area`);
        assert.ok(!overlaps(s, { x0: area.corner.x0, x1: Infinity, y0: -Infinity, y1: area.corner.y1 }), `${dev}: a shape under music`);
        for (const p of pieces) assert.ok(!overlaps(s, p), `${dev}: a shape on a piece`);
      }
      shapes.forEach((s, i) => shapes.slice(i + 1).forEach((t) => assert.ok(!overlaps(s, t), `${dev}: two shapes overlap`)));
      round.gaps.forEach((_, i) => assert.ok(gapBox(round, i, G).x1 > 0));
    }
  }
});

test('Memory on every phone: 3, 6, 7, 8 and 6 pairs, every card at least 88 px (level 4: 80), the top row left of music', () => {
  for (const [dev, [w, h]] of Object.entries(PHONES)) {
    const area = phoneArea(w, h).inner;
    for (const level of [1, 2, 3, 4, 5]) {
      const L = memoryLayout(area, level);
      assert.equal(L.slots.length, 2 * L.pairs, `${dev} level ${level}`);
      // Six cards across cannot be 88 px on a small phone; a short screen's least is 64 (PIECE_MIN).
      assertPieces(`${dev} memory ${level}`, L.slots, area, level === 4 ? 80 : TARGET);
    }
  }
  assert.deepEqual(MEMORY_PHONE[3].rows, [4, 5, 5]);
  assert.equal(memoryPlay(3, [], Math.random, 7).cards.length, 14);
  assert.equal(memoryPlay(3).cards.length, 16); // the tablet: 8 pairs, as before
});

test('letter boards on every phone: tiles 64 to 88 px (PR G), the board between the button columns, every tile on exactly one page', () => {
  const counts = { urdu: BOARDS.urdu.tiles.length + 2, abc: BOARDS.abc.pages.upper.length + 3, num: BOARDS.num.tiles.length + 3 };
  for (const [dev, [w, h]] of Object.entries(PHONES)) {
    const g = boardPageGrid(w, h);
    // PR G: the board stands between the left and right button columns, so music never covers
    // its top row; tiles shrink from 88 to SHORT_SIZES.object px to keep a page as full as it can.
    assert.ok(g.size >= SHORT_SIZES.object && g.size <= TARGET && g.topCols === g.cols && g.rows >= 3, dev);
    for (const [book, n] of Object.entries(counts)) {
      const items = Array.from({ length: n }, (_, i) => i);
      const pages = boardPages(items, g);
      assert.deepEqual(pages.flat(), items, `${dev} ${book}`);
      // With more than one page, every page leaves its last place for the next-page tile.
      if (pages.length > 1) for (const p of pages) assert.ok(p.length <= g.perPage - 1);
      else assert.ok(n <= g.perPage);
    }
  }
  // Small phones: Urdu 2 pages, ABC 2, numbers 1 (PR G: smaller tiles, fewer pages).
  const small = boardPageGrid(667, 330);
  assert.equal(boardPages(Array(counts.urdu).fill(0), small).length, 2);
  assert.equal(boardPages(Array(counts.abc).fill(0), small).length, 2);
  assert.equal(boardPages(Array(counts.num).fill(0), small).length, 1);
  assert.equal(boardPages(Array(counts.abc).fill(0), boardPageGrid(915, 412)).length, 1, 'the S24 Ultra: ABC on one page');
  assert.equal(boardPages(Array(counts.urdu).fill(0), boardPageGrid(932, 430)).length, 2);
});

test('the next-page tile on the last page goes back to page 1', () => {
  assert.equal(nextPageOf(0, 3), 1);
  assert.equal(nextPageOf(2, 3), 0);
  assert.equal(nextPageOf(0, 1), 0);
  assert.deepEqual(boardPages([1, 2, 3], null), [[1, 2, 3]]); // the tablet: one page
});

// ---- the number scenes on a phone (1 to 20) ----
const COUNT_PHONES = { ...PHONES, 's24-browser': [826, 324], 'iphone-safari': [852, 278], 'small-phone-browser': [592, 280] };

test('the three mats of every number are whole on a phone, clear of the buttons, big enough to tap', () => {
  for (const [name, [w, h]] of Object.entries(COUNT_PHONES)) {
    const col = shortColumn(h);
    for (let n = 1; n <= 20; n++) {
      for (let seed = 0; seed < 12; seed++) {
        let v = n * 100 + seed;
        const rand = () => { v = (v * 1103515245 + 12345) % 2147483648; return v / 2147483648; };
        const arts = numberScene(n, { rand }).groups.map((g) => groupArt(g.kind, g.count, -1, COUNT_PHONE.gapY));
        const { k, mats } = countMats(w, h, arts);
        const at = `${n} on ${name}`;
        assert.ok(CELL * k >= 30, `${at}: things ${(CELL * k).toFixed(0)} px`);
        // Its tap area takes 3 px or more of the gap on each side (index.html .sc-group::after).
        mats.forEach((m, i) => {
          assert.ok(m.left >= col - 1e-6 && m.left + m.w <= w - col + 1e-6, `${at}: mat ${i} on a button column`);
          assert.ok(m.top >= 0 && m.top + m.h <= h, `${at}: mat ${i} is cut off`);
          assert.ok(m.w + 6 >= SHORT_SIZES.object && m.h + 6 >= SHORT_SIZES.object, `${at}: mat ${i} is ${m.w.toFixed(0)} x ${m.h.toFixed(0)}`);
          for (const o of mats.slice(i + 1)) {
            assert.ok(!overlaps({ x0: m.left, y0: m.top, x1: m.left + m.w, y1: m.top + m.h }, { x0: o.left, y0: o.top, x1: o.left + o.w, y1: o.top + o.h }), `${at}: mats overlap`);
          }
        });
      }
    }
  }
});

test('the group she counts on a phone fits with its numbers and its word', () => {
  for (const [name, [w, h]] of Object.entries(COUNT_PHONES)) {
    for (let n = 1; n <= 20; n++) {
      const art = groupArt('cup', n);
      const p = countPlace(w, h, art, n >= 10);
      assert.ok(p.left >= shortColumn(h) - 1e-6 && p.left + art.W * p.k <= w - shortColumn(h) + 1e-6, `${n} on ${name}`);
      assert.ok(p.top >= COUNT_PHONE.head - 1e-6 && p.wordTop + COUNT_PHONE.wordH <= h, `${n} on ${name}: ${p.top} to ${p.wordTop}`);
      assert.ok(CELL * p.k >= (n < 10 ? 64 : 36), `${n} on ${name}: ${CELL * p.k} px`);
    }
  }
});

test('the tablet keeps its own number scenes', () => {
  for (const [w, h] of Object.values(TABLETS)) {
    const art = groupArt('cup', 17);
    assert.equal(countMats(w, h, [art, art, art]), null);
    assert.equal(countPlace(w, h, art, true), null);
  }
});
