// numbers-layout.js — pure functions only. No DOM, no storage, no audio.
// Where everything stands in the school's number activities (src/numbers-game.js), in
// CSS px, on any screen: between the button columns, under the grown-up's line,
// the three number cards along the bottom. Boxes are { x, y, w, h }.

import { isShort, leftRoom, rightRoom } from './render.js';

const box = (x, y, w, h = w) => ({ x, y, w, h });

// Cells for n things in a W x H room: { cols, size }, as big as fits, at most `max`.
export function fitCells(n, W, H, max = 130) {
  let best = { cols: 1, size: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const size = Math.min(max, W / cols, H / Math.ceil(n / cols));
    if (size > best.size + 0.01) best = { cols, size };
  }
  return best;
}
// n cells of a grid, centred in room `r` (`total` places: the grid is sized for them).
export function cells(n, r, { max = 130, total = n, cols = null } = {}) {
  const g = cols ? { cols, size: Math.min(max, r.w / cols, r.h / Math.ceil(total / cols)) } : fitCells(total, r.w, r.h, max);
  const rows = Math.ceil(total / g.cols);
  const x0 = r.x + (r.w - g.cols * g.size) / 2, y0 = r.y + (r.h - rows * g.size) / 2;
  return Array.from({ length: n }, (_, i) => box(x0 + (i % g.cols) * g.size, y0 + Math.floor(i / g.cols) * g.size, g.size));
}

// The room between the buttons, the cards and the progress dots.
// { short, room, cards: [3 boxes], dots: [5 { x, y, r }], play } (play: the room above the cards)
export function numbersFrame(w, h) {
  const short = isShort(h);
  const left = leftRoom(h) + (short ? 4 : 0);
  const right = short ? rightRoom(h) + 4 : 28;
  const top = short ? 36 : 84;
  const foot = short ? 8 : 26;
  const room = box(left, top, w - left - right, h - top - foot);
  const size = Math.min(140, Math.max(64, h * 0.175));
  const gap = short ? 18 : 40;
  const mid = w / 2 + (short ? 0 : (left - right) / 2);
  const cards = [-1, 0, 1].map((k) => box(mid + k * (size + gap) - size / 2, h - foot - size, size));
  const r = short ? 6 : 11;
  const dotGap = short ? 18 : 34;
  const dots = Array.from({ length: 5 }, (_, i) => ({ x: room.x + r + 4 + i * dotGap, y: h - foot - r - 4, r }));
  return { short, room, cards, dots, play: box(room.x, top, room.w, cards[0].y - top - (short ? 8 : 24)) };
}

// Feed: the number asked for stands over the animal; what there is to give at the top right, its plate under it, the tick beside the plate.
export function feedLayout(w, h, pile) {
  const { short, room, dots } = numbersFrame(w, h);
  const r = { ...room, h: room.h - (short ? 0 : 20) };
  const side = Math.min(r.w * 0.25, r.h * 0.62);
  const ask = Math.min(side, r.h * 0.36);
  const gap = short ? 8 : 22;
  const foot = short ? 18 : 30; // the dots stand under the animal
  const card = box(r.x + (side - ask) / 2, r.y, ask);
  const who = box(r.x, r.y + ask + 4, side, r.h - ask - 4 - foot);
  const x = r.x + side + gap;
  const wide = r.x + r.w - x;
  const tick = Math.min(110, Math.max(short ? 64 : 88, h * 0.16));
  const half = (r.h - gap) / 2;
  const pileRoom = box(x, r.y, wide, half);
  const plate = box(x, r.y + half + gap, wide - tick - gap, half);
  const pad = short ? 6 : 16; // the things stand inside the crate and the plate
  const inPile = box(x + pad, r.y + pad, wide - 2 * pad, half - 2 * pad);
  const inner = box(plate.x + pad, plate.y + pad, plate.w - 2 * pad, plate.h - 2 * pad);
  // One size for both, so a thing keeps its size on its way.
  const max = Math.min(120, fitCells(pile, inner.w, inner.h).size, fitCells(pile, inPile.w, inPile.h).size);
  return { dots, card, who, pileRoom, plate, tick: box(x + wide - tick, plate.y + (half - tick) / 2, tick), pile: cells(pile, inPile, { max }), on: cells(pile, inner, { max }) };
}

// The week-train painting (1920 x 1051): where each wagon's number card stands (over its cream tag), in picture px.
export const TRAIN = { size: [1920, 1051], tags: [467, 689, 906, 1121, 1341, 1545, 1735], y: 610, tag: [156, 134], wagons: [385, 1830], bottom: 735 };
// Its picture covers the screen, slid so that every wagon shows and stands above the cards.
export function trainLayout(w, h, T = TRAIN) {
  const f = numbersFrame(w, h);
  const [W, H] = T.size;
  const s = Math.max(w / W, h / H);
  const slide = (want, len, total) => Math.min(0, Math.max(total - len, want));
  const x = slide(w / 2 - ((T.wagons[0] + T.wagons[1]) / 2) * s, W * s, w);
  const y = slide(f.cards[0].y - 10 - T.bottom * s, H * s, h);
  return {
    ...f, picture: box(x, y, W * s, H * s),
    tags: T.tags.map((t) => box(x + (t - T.tag[0] / 2) * s, y + (T.y - T.tag[1] / 2) * s, T.tag[0] * s, T.tag[1] * s)),
  };
}

// Who has more: an animal over each plate. big: the plate whose things are drawn bigger (level 2), or null.
export function moreLayout(w, h, counts, big = null) {
  const f = numbersFrame(w, h);
  const gap = f.short ? 16 : 60;
  const each = (f.room.w - gap) / 2;
  const head = Math.min(150, f.room.h * 0.27);
  const plateH = f.room.h - head - (f.short ? 20 : 44);
  const pad = f.short ? 8 : 22;
  const plates = [0, 1].map((i) => box(f.room.x + i * (each + gap), f.room.y + head, each, plateH));
  const most = Math.max(...counts);
  const size = fitCells(most, each - 2 * pad, plateH - 2 * pad).size;
  const things = counts.map((n, i) => {
    const p = plates[i];
    const inner = box(p.x + pad, p.y + pad, p.w - 2 * pad, p.h - 2 * pad);
    const max = big === null ? size : big === i ? 130 : size * 0.72;
    return cells(n, inner, { max });
  });
  return { ...f, plates, things, heads: plates.map((p) => box(p.x + (p.w - head) / 2, f.room.y, head)) };
}

// The pond (scene-river, covering the screen): up to 12 ducks on the water; those who come or go do it from the right bank.
export const POND_MAX = 12;
export function pondLayout(w, h) {
  const f = numbersFrame(w, h);
  const top = Math.max(f.play.y, h * 0.36);
  const water = box(f.play.x, top, f.play.w * 0.86, f.play.y + f.play.h - top);
  const g = cells(POND_MAX, water, { cols: 6, max: 125 });
  // Taken from the middle out, so a few ducks stand together.
  const order = [2, 9, 3, 8, 1, 10, 4, 7, 0, 11, 5, 6];
  const spots = order.map((i) => box(g[i].x + (i >= 6 ? g[i].w * 0.3 : 0), g[i].y, g[i].w));
  const s = g[0].w;
  return { ...f, spots, bank: [0, 1].map((i) => box(f.play.x + f.play.w - s, water.y + i * s * 0.9, s)) };
}

// Fireflies in the sky above the cards: a square for a dice's face, a wide room for rows of five.
export function lookLayout(w, h, spots) {
  const f = numbersFrame(w, h);
  const p = f.play;
  const rows = spots.length > 6;
  const W = Math.min(p.w, p.h * (rows ? 2.1 : 1.05));
  const size = Math.min(130, p.h * (rows ? 0.4 : 0.31), W / (rows ? 5 : 3));
  return { ...f, flies: spots.map(([x, y]) => box(p.x + (p.w - W) / 2 + x * (W - size), p.y + y * (p.h - size), size)), again: box(p.x + (p.w - 120) / 2, p.y + (p.h - 120) / 2, 120) };
}

// The box: five in a row, or two rows of five.
export function tenLayout(w, h, size) {
  const f = numbersFrame(w, h);
  const pad = f.short ? 8 : 20;
  const rows = size / 5;
  const cell = Math.min(140, (f.play.w - 2 * pad) / 5, (f.play.h - 2 * pad) / rows);
  const tray = box(f.play.x + (f.play.w - 5 * cell) / 2 - pad, f.play.y + (f.play.h - rows * cell) / 2 - pad, 5 * cell + 2 * pad, rows * cell + 2 * pad);
  const slots = cells(size, box(tray.x + pad, tray.y + pad, 5 * cell, rows * cell), { cols: 5, max: cell });
  return { ...f, tray, slots };
}
