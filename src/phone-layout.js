// phone-layout.js — pure functions only. No DOM, no storage, no audio.
// Slice 5S: the games and the letter boards on a phone held sideways (a short
// screen, render.js SHORT_SCREEN). On the tablet every game is drawn on its
// 1280 x 640 board, scaled to fit; on a phone that would shrink every piece
// under 88 px. So on a phone each game is laid out afresh in the space the phone
// has: right of the button column, below the grown-up's line at the top, and
// never in the music corner (top right). Board units are then CSS px (s = 1 when
// the game starts; a later resize only rescales). Every piece she taps or drags
// is at least PIECE_MIN px each way (tests/phone-layout.test.js; 88 before PR G). The layout
// functions take `area` = phoneArea(...).inner.
// Nothing here is used on the tablet or an iPad: their layouts are unchanged.

import { isShort, isNarrow, leftRoom, musicBox } from './render.js';
import { SHORT_SIZES, shortColumn, cutoutWidth } from './rooms.js';
import { matBox } from './finds.js';
import { MEMORY_CARD, memoryFaceWidth } from './memory-cards.js';

export const TARGET = 88;
// PR G: the smallest piece she taps or drags on a phone held sideways (src/rooms.js SHORT_SIZES.object).
export const PIECE_MIN = SHORT_SIZES.object;
// The phone's play area: right of the buttons (PR G: the slim left column,
// src/rooms.js shortColumn, when `left` is null), below the
// grown-up's line (index.html #note, at the top on a short screen), 8 px from
// the other edges. `gap`: between pieces.
// The board fills it, with a thin frame; the pieces stay `pad` px inside.
export const PHONE_AREA = { left: null, top: 36, right: 8, bottom: 4, pad: 4, gap: 8 };

// The play area on a w x h screen, or null when the screen is not short:
// { x, y, w, h } the board on screen (CSS px), and `inner`: the room the pieces
// have, { w, h, corner: { x0, y1 } } in board units (0, 0 at `pad` px inside the
// board), `corner` being the music corner (x0: where it starts, y1: where it ends).
export function phoneArea(w, h, a = PHONE_AREA) {
  if (!isShort(h)) return null;
  const left = a.left ?? shortColumn(h);
  const W = w - left - a.right - cutoutWidth();
  const H = h - a.top - a.bottom;
  const m = musicBox(h);
  return {
    x: left, y: a.top, w: W, h: H, pad: a.pad,
    inner: { w: W - 2 * a.pad, h: H - 2 * a.pad, corner: { x0: w - m.w - left - a.pad, y1: m.h - a.top - a.pad } },
  };
}

// PR G: a 1280 x 640 board (Count, Dot Detective, the Drawing book) on a short
// screen: as big as fits between the two slim button columns, centred.
export function shortBoardFit(w, h, b = { w: 1280, h: 640 }) {
  const c = shortColumn(h), e = SHORT_SIZES.edge;
  const s = Math.min((w - 2 * c) / b.w, (h - 2 * e) / b.h);
  return { s, left: c + (w - 2 * c - b.w * s) / 2, top: (h - b.h * s) / 2 };
}

// PR G: the Drawing book's board on a short screen: 1280 units wide, and as tall
// as the space between the columns allows (at least 640), so the crayons get a
// strip of their own under the paper or the picture. Its height in units.
export function tallBoardH(w, h, b = { w: 1280, h: 640 }) {
  const f = shortBoardFit(w, h, b);
  return Math.max(b.h, Math.floor((h - 2 * SHORT_SIZES.edge) / f.s));
}

const centres = (n, size, gap, start = 0) => Array.from({ length: n }, (_, k) => start + size / 2 + k * (size + gap));

// ---------------------------------------------------------------------------
// Match: 3 rows (3 pairs), the left column a little wider than tall, the
// right one wider still (a numbers placemat), both left of the music corner,
// with room between them for her line. The same fields as games.js CARDS,
// plus `curve` (how far a line bows out of a card) and `jugnu` (his size).
export const MATCH_PHONE = { pairs: 3, lineGap: 90, leftAspect: 1.3, rightAspect: 2.4, maxCard: 140 };
export function matchLayout(area, m = MATCH_PHONE, g = PHONE_AREA.gap) {
  const n = m.pairs;
  const h = Math.min(m.maxCard, (area.h - (n - 1) * g) / n);
  const room = area.corner.x0;
  const wl = m.leftAspect * h;
  const wr = Math.min(m.rightAspect * h, room - wl - m.lineGap);
  const extra = Math.max(0, room - wl - m.lineGap - wr);
  const margin = extra / 3;
  const gap = m.lineGap + extra / 3;
  const top = (area.h - (n * h + (n - 1) * g)) / 2;
  return {
    left: { x: margin + wl / 2, w: wl },
    right: { x: margin + wl + gap + wr / 2, w: wr },
    h,
    rows: centres(n, h, g, top),
    curve: gap / 2,
    jugnu: 0.8 * h,
  };
}

// ---------------------------------------------------------------------------
// Follow the path: still 3 travellers on 5 lanes, the lanes spread over the
// whole height. Travellers as big as 3 rows allow; homes the same size; the
// homes' column ends left of the music corner. The road is drawn 3/4 of a lane
// wide (as on the tablet); her trace counts within `tolerance` of its middle
// line (never under 56 px across), so a narrow phone road is still fair.
export const PATH_PHONE = { maxAnimal: 120, roadShare: 0.75, minTolerance: 56 };
export function pathLayout(area, p = PATH_PHONE, g = PHONE_AREA.gap) {
  const animal = Math.min(p.maxAnimal, (area.h - 2 * g) / 3);
  const scale = animal / 120; // the tablet's traveller is 120 units
  const lane0 = animal / 2;
  const lane4 = area.h - animal / 2;
  const lanes = Array.from({ length: 5 }, (_, k) => lane0 + (k * (lane4 - lane0)) / 4);
  const width = p.roadShare * (lanes[1] - lanes[0]);
  const home = Math.min(150 * scale, animal);
  return {
    lanes,
    animalX: animal / 2,
    homeX: area.corner.x0 - home / 2 - g,
    width,
    tolerance: Math.max(width, p.minTolerance),
    reach: 80 * scale,
    homeReach: 70 * scale,
    animal,
    home,
    scale,
    jugnu: 110 * scale,
  };
}

// ---------------------------------------------------------------------------
// Sort it: 3 rows. The 6 things in 2 rows of 3 (left of the music corner),
// the baskets (2, or `n`) side by side in the bottom row. `spots`: each thing's place.
export const SORT_PHONE = { maxThing: 130, colGap: 16, basketAspect: 2.2 };
export function sortLayout(area, n = 2, sp = SORT_PHONE, g = PHONE_AREA.gap) {
  const size = Math.min(sp.maxThing, (area.h - 2 * g) / 3);
  const rowW = 3 * size + 2 * sp.colGap;
  const x0 = Math.max(0, (Math.min(area.w, area.corner.x0) - rowW) / 2);
  const xs = centres(3, size, sp.colGap, x0);
  const ys = [size / 2, size * 1.5 + g];
  const spots = [...xs.map((x) => [x, ys[0]]), ...xs.map((x) => [x, ys[1]])];
  const bw = Math.min(sp.basketAspect * size, (area.w - (n + 1) * sp.colGap) / n);
  const bh = size;
  const by = area.h - bh / 2;
  return {
    size,
    spots,
    baskets: Array.from({ length: n }, (_, i) => ({ x: area.w / 2 + (i - (n - 1) / 2) * (bw + sp.colGap), y: by })),
    basket: { w: bw, h: bh },
    inSize: 0.28 * size,
    slot: { dx: 0.19 * bh, dy: -0.22 * bh },
    jugnu: 0.85 * size,
  };
}

// The 6 things in one row, so the baskets under them (2 or 3) are big enough to
// show what goes in them. Where the row would make a thing too small to pick up
// (null), the two rows above. worded: the baskets have a word under them.
export const SORT_ROW = { maxThing: 112, colGap: 14, thingShare: 0.4, basketGap: 14, maxBasket: 220, shown: 0.82 };
export function sortRowLayout(area, n, worded = true, sp = SORT_ROW, g = PHONE_AREA.gap) {
  const room = Math.min(area.w, area.corner.x0);
  const gap = Math.min(sp.colGap, Math.max(4, (room - 6 * PIECE_MIN) / 5));
  const size = Math.min(sp.maxThing, sp.thingShare * area.h, (room - 5 * gap) / 6);
  if (size < PIECE_MIN) return null;
  const x0 = (room - (6 * size + 5 * gap)) / 2;
  const b = Math.min(sp.maxBasket, area.h - size - g, (area.w - (n - 1) * sp.basketGap) / n);
  const k = worded ? sp.shown : 1; // a basket with its word under it is drawn this much smaller (index.html .st-row)
  const step = Math.min((area.w - b) / (n - 1), b + 5 * sp.basketGap);
  return {
    size,
    spots: centres(6, size, gap, x0).map((x) => [x, size / 2]),
    baskets: Array.from({ length: n }, (_, i) => ({ x: area.w / 2 + (i - (n - 1) / 2) * step, y: area.h - b / 2 })),
    basket: { w: b, h: b },
    inSize: 0.28 * b * k,
    slot: { dx: 0.19 * b * k, dy: (0.28 * k - 0.5) * b },
    jugnu: 0.8 * size,
  };
}

// ---------------------------------------------------------------------------
// Odd one out: the progress dots, the rule picture and the band at the top,
// the 4 cards in one row below the music corner, as big as fits.
// PR H: `dotDrop` px between the game's line (above the board) and the dots.
export const ODD_PHONE = { maxCard: 220, ruleShare: 0.4, dotR: 6, dotGap: 20, dotDrop: 8 };
export function oddLayout(area, o = ODD_PHONE, g = PHONE_AREA.gap) {
  const top = 2 * o.dotR + o.dotDrop + 10;   // below the dots
  const card = Math.min(o.maxCard, (area.w - 3 * g) / 4, (area.h - top - 38) / (1 + o.ruleShare));
  const rule = o.ruleShare * card;
  const k = card / 220;
  const bandY = top + rule + 12;
  const y = bandY + 26 + card / 2;
  const xs = centres(4, card, g, (area.w - (4 * card + 3 * g)) / 2);
  const cx = (xs[0] + xs[3]) / 2;
  return {
    card,
    xs,
    y,
    dots: { y: o.dotR + o.dotDrop, xs: Array.from({ length: 5 }, (_, i) => cx + (i - 2) * o.dotGap), r: o.dotR },
    rule: { x: cx, y: top + rule / 2, size: rule },
    band: { y: bandY, gap: 6 * k, hop: 70 * k, rise: 48 * k },
    jugnu: 0.5 * card,
  };
}

// ---------------------------------------------------------------------------
// Finish the pattern: the progress dots, the row on its plank below them (and
// below the music corner), then the 3 cards in one row, as big as fits. `n`:
// the row's places. The same fields as src/pattern.js patternBoard.
export const PATTERN_PHONE = { maxCard: 190, rowShare: 0.37, maxThing: 120, gap: 6, pad: 10, rim: 6, cardGap: 24, dotR: 6, dotGap: 20, dotDrop: 8 };
export function patternLayout(area, n, p = PATTERN_PHONE, g = PHONE_AREA.gap) {
  const top = Math.max(2 * p.dotR + p.dotDrop + 8, area.corner.y1 + 2);
  const room = area.h - top - 2 * p.rim - g;
  const size = Math.min(p.maxThing, p.rowShare * room, (area.w - 2 * p.pad - (n - 1) * p.gap) / n);
  const card = Math.min(p.maxCard, room - size, (area.w - 2 * p.cardGap) / 3);
  const x = area.w / 2;
  const plank = size + 2 * p.rim;
  const spare = Math.max(0, area.h - top - plank - g - card) / 3;
  return {
    x, y: top + spare + plank / 2, size, gap: p.gap, pad: p.pad, plank,
    card, cardY: top + 2 * spare + plank + g + card / 2, xs: [-1, 0, 1].map((k) => x + k * (card + p.cardGap)),
    dots: { y: p.dotR + p.dotDrop, xs: Array.from({ length: 5 }, (_, i) => x + (i - 2) * p.dotGap), r: p.dotR },
    jugnu: 0.55 * card,
  };
}

// ---------------------------------------------------------------------------
// Missing piece: 2 shapes a round (not 3) on the left, and the pieces on the
// right in a grid 2 rows tall (2 x 2; at level 3, where one shape has two gaps,
// 3 x 2), below the music corner. Every piece's box, which she touches, is at
// least PIECE_MIN px each way; the piece is drawn to fit inside it.
// `pieces`: how many the round has (4, or 6 at level 3).
// Returns { shapes, size (a shape's box), shapeXY ([x0, y0] per shape),
// tray: { grid: true, cols, rows, box, gap, x0, y0 }, jugnu }.
export const MISSING_PHONE = { shapes: 2, maxShape: 200, maxBox: 120 };
export function missingLayout(area, pieces = 4, mp = MISSING_PHONE, g = PHONE_AREA.gap) {
  const rows = 2;
  const cols = Math.ceil(pieces / rows);
  const top = Math.max(0, area.corner.y1 + g);
  const box = Math.max(PIECE_MIN, Math.min(mp.maxBox, (area.h - top - (rows - 1) * g) / rows));
  const trayW = cols * box + (cols - 1) * g;
  const x0 = area.w - trayW;
  const y0 = top + (area.h - top - (rows * box + (rows - 1) * g)) / 2;
  // The shapes: side by side when the column left of the pieces is wide enough, else one above the other.
  const col = x0 - 2 * g;
  const side = Math.min(mp.maxShape, (col - 2 * g) / 2, area.h);
  const stacked = Math.min(mp.maxShape, col, (area.h - 2 * g) / 2);
  const size = Math.max(side, stacked);
  const shapeXY = side >= stacked
    ? [[(col - (2 * size + 2 * g)) / 2, (area.h - size) / 2], [(col - (2 * size + 2 * g)) / 2 + size + 2 * g, (area.h - size) / 2]]
    : [[(col - size) / 2, (area.h - (2 * size + 2 * g)) / 2], [(col - size) / 2, (area.h - (2 * size + 2 * g)) / 2 + size + 2 * g]];
  return { shapes: mp.shapes, size, shapeXY, tray: { grid: true, cols, rows, box, gap: g, x0, y0, ys: [y0 + box / 2], scale: 1 }, jugnu: 0.6 * box };
}

// ---------------------------------------------------------------------------
// Memory: level 1 a 2 x 3 grid (3 pairs), level 2 3 x 4 (6 pairs), level 3
// rows of 4, 5 and 5 (7 pairs, not 8), level 4 of 5, 5 and 6 (8 pairs, not 10: with
// 20 cards each would be near PIECE_MIN), level 5 as level 2.
// The top row ends left of the music corner. A card's place is at least square,
// as on the tablet; its clay card as wide as its word needs (PR H).
export const MEMORY_PHONE = { 1: { pairs: 3, rows: [3, 3] }, 2: { pairs: 6, rows: [4, 4, 4] }, 3: { pairs: 7, rows: [4, 5, 5] }, 4: { pairs: 8, rows: [5, 5, 6] }, 5: { pairs: 6, rows: [4, 4, 4] }, maxCard: 210 };
export function memoryLayout(area, level, mm = MEMORY_PHONE, g = PHONE_AREA.gap) {
  const { pairs, rows } = mm[level];
  const R = rows.length;
  const widest = Math.max(...rows);
  const room = Math.min((area.corner.x0 - (rows[0] - 1) * g) / rows[0], (area.w - (widest - 1) * g) / widest);
  const card = Math.min(mm.maxCard, (area.h - (R - 1) * g) / R, room);
  // PR H: the clay card as wide as its word needs (src/memory-cards.js), its place at least square.
  const face = memoryFaceWidth(card, room, MEMORY_CARD.phoneWord);
  const cw = Math.max(card, face);
  const width = (n) => n * cw + (n - 1) * g;
  const x0 = Math.min((area.w - width(widest)) / 2, area.corner.x0 - width(rows[0]));
  const y0 = (area.h - (R * card + (R - 1) * g)) / 2;
  const slots = [];
  rows.forEach((n, r) => {
    for (let k = 0; k < n; k++) slots.push({ x0: x0 + k * (cw + g), y0: y0 + r * (card + g), x1: x0 + k * (cw + g) + cw, y1: y0 + r * (card + g) + card, face });
  });
  return { pairs, card, slots };
}

// ---------------------------------------------------------------------------
// Letter boards on a phone: pages of square tiles. A thinner frame than the
// tablet's. PR G: the board stands between the two slim button columns (src/rooms.js
// shortColumn), so music never covers its corner and every row is whole; its
// tiles are as big as fits (TARGET at most, PIECE_MIN at least) while a page
// still holds `fill` places (the ABC board's 26 letters, the switch, the
// pencil and the ducks) where the screen has room for that many. Every page but a lone one
// ends with the next-page tile.
export const BOARD_PHONE = { left: null, top: 8, right: null, bottom: 8, frame: 10, tile: TARGET, min: PIECE_MIN, gap: 8, fill: 29 };
// Columns, rows and the top row's columns that fit on a w x h screen, or null when not short.
export function boardPageGrid(w, h, b = BOARD_PHONE) {
  if (!isShort(h)) return null;
  const left = b.left ?? shortColumn(h), right = b.right ?? shortColumn(h);
  const W = w - left - right - 2 * b.frame;
  const H = h - b.top - b.bottom - 2 * b.frame;
  const at = (tile) => {
    const step = tile + b.gap;
    const cols = Math.floor((W + b.gap) / step);
    const rows = Math.floor((H + b.gap) / step);
    return { cols, rows, topCols: cols, perPage: cols * rows, size: tile, gap: b.gap };
  };
  const want = Math.min(b.fill, at(b.min).perPage);
  for (let tile = b.tile; tile > b.min; tile--) {
    const g = at(tile);
    if (g.perPage >= want) return g;
  }
  return at(b.min);
}

// The board's items (its tiles, in board order, then any extra tiles such as
// the pencil) cut into pages of a grid: [[item, ...], ...]. A page holds
// perPage places; with more than one page, the last place of every page is the
// next-page tile, so each page holds perPage - 1 items. The tablet (grid null):
// one page with everything.
export function boardPages(items, grid) {
  if (!grid || items.length <= grid.perPage) return [items];
  const per = grid.perPage - 1;
  const pages = [];
  for (let i = 0; i < items.length; i += per) pages.push(items.slice(i, i + per));
  return pages;
}

// The page after `page` of `count`: the last page goes back to the first.
export const nextPageOf = (page, count) => (count > 0 ? (page + 1) % count : 0);

// ---- the number scenes (after she writes 1 to 20) ----
// On the tablet the three mats stand on fixed spots of the 1280 x 640 painting,
// which covers the screen: on a phone the painting is cut at the top and bottom,
// and the mats of 10 to 20 were cut with it. So on a phone the mats are laid out
// afresh between the two button columns: in rows, in their order, with the split
// that makes them biggest, all at one scale (so more things always look like more).
// head: room above the group for its little jump when she is done.
// gapY: the rows of things stand closer than on the tablet while she picks; the
// counting numbers need their room (32) only once she counts.
export const COUNT_PHONE = { gapY: 4, edge: 8, gap: 8, max: 1.7, word: 24, wordH: 35, head: 14, ten: 20, jugnu: 92 };
// Free on each side: the button column, or Jugnu at the left where he is wider.
const countSide = (h, c) => (isShort(h) ? Math.max(shortColumn(h), cutoutWidth() + c.jugnu) : leftRoom(h));
// The small 7-inch tablet gets the phone's rows too: on its narrow painting a mat was under 88 px.
export const countRows = (w, h) => isShort(h) || isNarrow(w);
const ROW_SPLITS = [[3], [2, 1], [1, 2], [1, 1, 1]];

// arts: three pictures { W, H } drawn with COUNT_PHONE.gapY. Returns null when the
// screen keeps the tablet's spots, else { k, mats: [{ left, top, w, h }] } in CSS px: the visible mats.
export function countMats(w, h, arts, c = COUNT_PHONE) {
  if (!countRows(w, h)) return null;
  const col = countSide(h, c);
  const room = { w: w - 2 * col, h: h - 2 * c.edge };
  const boxes = arts.map((a) => ({ w: a.W, h: matBox(a.H, c.gapY).h }));
  let best = null;
  for (const split of ROW_SPLITS) {
    let i = 0;
    const rows = split.map((n) => boxes.slice(i, (i += n)));
    const high = rows.map((r) => Math.max(...r.map((b) => b.h)));
    const k = Math.min(c.max, (room.h - c.gap * (rows.length - 1)) / high.reduce((a, b) => a + b, 0),
      ...rows.map((r) => (room.w - c.gap * (r.length - 1)) / r.reduce((a, b) => a + b.w, 0)));
    if (!best || k > best.k + 1e-9) best = { k, rows, high };
  }
  const { k, rows, high } = best;
  let y = (h - high.reduce((a, b) => a + b * k, 0) - c.gap * (rows.length - 1)) / 2;
  const mats = [];
  rows.forEach((r, j) => {
    let x = (w - r.reduce((a, b) => a + b.w * k, 0) - c.gap * (r.length - 1)) / 2;
    for (const b of r) {
      mats.push({ left: x, top: y + (high[j] - b.h) * k / 2, w: b.w * k, h: b.h * k });
      x += b.w * k + c.gap;
    }
    y += high[j] * k + c.gap;
  });
  return { k, mats };
}

// The group she counts on a phone, { W, H } drawn with its numbers' room: between
// the columns, its word under it. `teens`: the big 10 stands above the mats.
// Returns { k, left, top, wordTop } in CSS px, or null when the screen is not short.
export function countPlace(w, h, { W, H }, teens = false, c = COUNT_PHONE) {
  if (!isShort(h)) return null;
  const col = countSide(h, c);
  const above = teens ? c.ten : 0; // units of the 10 that stick out above the picture
  const under = c.wordH + 1.5 * c.edge;
  const k = Math.min(c.max, (w - 2 * col) / W, (h - c.head - under) / (H + above));
  const top = c.head + above * k + (h - c.head - under - (H + above) * k) / 2;
  return { k, left: (w - W * k) / 2, top, wordTop: top + H * k + c.edge };
}
