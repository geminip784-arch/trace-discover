// tools/art/grid.js — pure: find the objects on a sheet (Slice A1).
// Never cuts a sheet into equal parts. It works on the picture itself:
//   1. The background colour is the median of the sheet's border (cream).
//   2. Gutters: the thin white lines between cells. A row is a gutter row when
//      most of it is whiter than the cream; then, inside each band between
//      gutter rows, a column is a gutter column the same way. So rows can hold
//      different numbers of cells (B23 is 3/4/2, B24 3/4/3).
//   3. Inside each cell: pixels clearly unlike the cell's own background are
//      object; connected regions (8-neighbour) are found and tiny specks and
//      faint regions (soft shadows, paper texture) dropped. Every region left
//      in a cell is one object, so a kite and its loose ribbons stay together.
//   4. A sheet with no gutters (Jugnu's sheets, B25) keeps each big region as
//      an object and joins small pieces to the nearest one, then reads them in rows.
// Objects come back in reading order: top row first, left to right.
// Input: { data, width, height, channels } of 8-bit RGB(A). No packages.

import { labPlanes } from './color.js';

export const GRID = {
  gutterRowFrac: 0.55,   // share of a row (or band column) that must be gutter-white
  minBandFrac: 0.06,     // a band or cell narrower than this share of the sheet is ignored
  fgDelta: 9,            // Lab distance from the cell background that counts as object
  strongDelta: 20,       // a region must reach this somewhere (drops soft shadows)
  minAreaFrac: 0.002,    // a region smaller than this share of its cell is a speck
  pieceFrac: 0.12,       // no gutters: a region smaller than this share of the biggest is a piece, not an object
};

const median = (arr) => { const s = Float64Array.from(arr).sort(); return s[s.length >> 1]; };

// The sheet's background colour: median Lab of a frame 1.5% wide around the edge.
export function borderLab(lab, w, h, box = [0, 0, w, h], frac = 0.015) {
  const [x0, y0, bw, bh] = box;
  const t = Math.max(2, Math.round(Math.min(bw, bh) * frac));
  const Ls = [], As = [], Bs = [];
  for (let y = y0; y < y0 + bh; y++) {
    for (let x = x0; x < x0 + bw; x++) {
      if (x - x0 >= t && x0 + bw - 1 - x >= t && y - y0 >= t && y0 + bh - 1 - y >= t) { x = x0 + bw - t - 1; continue; }
      const i = y * w + x;
      Ls.push(lab.L[i]); As.push(lab.a[i]); Bs.push(lab.b[i]);
    }
  }
  return [median(Ls), median(As), median(Bs)];
}

// Gutter-white: lighter than the cream and with much less yellow in it.
function gutterMask(lab, n, bg) {
  const m = new Uint8Array(n);
  const bgChroma = Math.hypot(bg[1], bg[2]);
  for (let i = 0; i < n; i++) {
    const c = Math.hypot(lab.a[i], lab.b[i]);
    if (lab.L[i] >= bg[0] - 0.5 && c < Math.max(2.5, bgChroma * 0.45)) m[i] = 1;
  }
  return m;
}

// Runs of true values in a boolean array: [[start, end)] .
function runs(flags) {
  const out = [];
  let s = -1;
  for (let i = 0; i <= flags.length; i++) {
    if (i < flags.length && flags[i]) { if (s < 0) s = i; } else if (s >= 0) { out.push([s, i]); s = -1; }
  }
  return out;
}

// Split [0, len) at the gutter runs; keep pieces at least minLen long.
function piecesBetween(gutters, len, minLen) {
  const cuts = [0, ...gutters.flatMap(([a, b]) => [a, b]), len];
  const out = [];
  for (let i = 0; i < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] >= minLen) out.push([cuts[i], cuts[i + 1]]);
  return out;
}

export function findCells(lab, w, h, bg) {
  const gut = gutterMask(lab, w * h, bg);
  const rowFlags = new Array(h);
  for (let y = 0; y < h; y++) {
    let s = 0;
    for (let x = 0; x < w; x++) s += gut[y * w + x];
    rowFlags[y] = s / w > GRID.gutterRowFrac;
  }
  // A gutter must be a thin line, not a big white area: at most 3% of the sheet.
  const thin = (rs, len) => rs.filter(([a, b]) => b - a <= Math.max(3, len * 0.03));
  const rowGutters = thin(runs(rowFlags), h);
  const bands = piecesBetween(rowGutters, h, Math.round(h * GRID.minBandFrac));
  const cells = [];
  let anyCol = false;
  bands.forEach(([y0, y1], row) => {
    const colFlags = new Array(w);
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = y0; y < y1; y++) s += gut[y * w + x];
      colFlags[x] = s / (y1 - y0) > GRID.gutterRowFrac;
    }
    const colGutters = thin(runs(colFlags), w);
    if (colGutters.length) anyCol = true;
    piecesBetween(colGutters, w, Math.round(w * GRID.minBandFrac)).forEach(([x0, x1], col) => {
      cells.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, row, col });
    });
  });
  return { cells, gutters: rowGutters.length > 0 || anyCol };
}

// Connected regions of `mask` inside `box`: [{ box:[x,y,w,h], area, peak }].
export function regions(mask, delta, w, box) {
  const [bx, by, bw, bh] = box;
  const seen = new Uint8Array(bw * bh);
  const out = [];
  const stack = new Int32Array(bw * bh);
  for (let yy = 0; yy < bh; yy++) {
    for (let xx = 0; xx < bw; xx++) {
      const li = yy * bw + xx;
      if (seen[li] || !mask[(by + yy) * w + bx + xx]) continue;
      let top = 0; stack[top++] = li; seen[li] = 1;
      let x0 = xx, x1 = xx, y0 = yy, y1 = yy, area = 0, peak = 0;
      while (top) {
        const p = stack[--top];
        const px = p % bw, py = (p - px) / bw;
        area++;
        const d = delta[(by + py) * w + bx + px];
        if (d > peak) peak = d;
        if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = py + dy; if (ny < 0 || ny >= bh) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = px + dx; if (nx < 0 || nx >= bw) continue;
            const q = ny * bw + nx;
            if (!seen[q] && mask[(by + ny) * w + bx + nx]) { seen[q] = 1; stack[top++] = q; }
          }
        }
      }
      out.push({ box: [bx + x0, by + y0, x1 - x0 + 1, y1 - y0 + 1], area, peak });
    }
  }
  return out;
}

const union = (a, b) => {
  const x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]);
  return [x0, y0, Math.max(a[0] + a[2], b[0] + b[2]) - x0, Math.max(a[1] + a[3], b[1] + b[3]) - y0];
};
const gap = (a, b) => Math.max(0, Math.max(a[0], b[0]) - Math.min(a[0] + a[2], b[0] + b[2]), Math.max(a[1], b[1]) - Math.min(a[1] + a[3], b[1] + b[3]));

// The object regions inside one box (a cell, or the whole sheet).
function objectRegions(lab, w, h, box) {
  const [bx, by, bw, bh] = box;
  // Inset a little so a cell's own gutter edge is never read as object.
  const inset = Math.max(1, Math.round(Math.min(bw, bh) * 0.012));
  const ib = [bx + inset, by + inset, bw - 2 * inset, bh - 2 * inset];
  const bg = borderLab(lab, w, h, ib);
  const n = w * h;
  const delta = new Float32Array(n);
  const mask = new Uint8Array(n);
  for (let y = ib[1]; y < ib[1] + ib[3]; y++) {
    for (let x = ib[0]; x < ib[0] + ib[2]; x++) {
      const i = y * w + x;
      const d = Math.hypot(lab.L[i] - bg[0], lab.a[i] - bg[1], lab.b[i] - bg[2]);
      delta[i] = d;
      if (d > GRID.fgDelta) mask[i] = 1;
    }
  }
  const minArea = GRID.minAreaFrac * ib[2] * ib[3];
  return { bg, list: regions(mask, delta, w, ib).filter((r) => r.area >= minArea && r.peak >= GRID.strongDelta) };
}

// Order boxes in reading order: rows by vertical centre, then left to right.
export function readingOrder(items) {
  const sorted = [...items].sort((a, b) => (a.box[1] + a.box[3] / 2) - (b.box[1] + b.box[3] / 2));
  const rows = [];
  for (const it of sorted) {
    const cy = it.box[1] + it.box[3] / 2;
    const row = rows.find((r) => Math.abs(r.cy - cy) < r.h * 0.5);
    if (row) { row.items.push(it); row.cy = (row.cy * (row.items.length - 1) + cy) / row.items.length; row.h = Math.max(row.h, it.box[3]); }
    else rows.push({ cy, h: it.box[3], items: [it] });
  }
  return rows.flatMap((r, ri) => r.items.sort((a, b) => a.box[0] - b.box[0]).map((it) => ({ ...it, row: ri })));
}

// Group free regions (no gutters). Big regions are objects and never join each
// other (two of Jugnu's poses overlap at a wing tip). A small region (under
// GRID.pieceFrac of the biggest: a ribbon, a loose petal) joins the nearest big one.
export function groupRegions(list) {
  if (!list.length) return [];
  const biggest = Math.max(...list.map((r) => r.area));
  const big = list.filter((r) => r.area >= biggest * GRID.pieceFrac).map((r) => ({ box: r.box, area: r.area, pieces: 1 }));
  for (const r of list.filter((r) => r.area < biggest * GRID.pieceFrac)) {
    let best = null, bestGap = Infinity;
    for (const g of big) { const d = gap(g.box, r.box); if (d < bestGap) { bestGap = d; best = g; } }
    if (best) { best.box = union(best.box, r.box); best.area += r.area; best.pieces++; }
  }
  return big;
}

// Find the objects on a sheet. Returns { objects: [{ box, cell, row }], cells, gutters, bg }.
// `single: true` returns one object: the union of every region on the sheet.
export function detectObjects(img, { single = false } = {}) {
  const { data, width: w, height: h, channels = 3 } = img;
  const lab = labPlanes(data, w, h, channels);
  const bg = borderLab(lab, w, h);
  if (single) {
    const { list } = objectRegions(lab, w, h, [0, 0, w, h]);
    if (!list.length) return { objects: [], cells: [], gutters: false, bg };
    const box = list.map((r) => r.box).reduce(union);
    return { objects: [{ box, cell: { x: 0, y: 0, w, h }, row: 0 }], cells: [], gutters: false, bg };
  }
  const { cells, gutters } = findCells(lab, w, h, bg);
  if (gutters && cells.length > 1) {
    const objects = [];
    for (const cell of cells) {
      const { list } = objectRegions(lab, w, h, [cell.x, cell.y, cell.w, cell.h]);
      if (!list.length) continue;
      objects.push({ box: list.map((r) => r.box).reduce(union), cell, row: cell.row, col: cell.col, pieces: list.length });
    }
    // Cells are already in reading order (bands top to bottom, cells left to right).
    return { objects, cells, gutters: true, bg };
  }
  const { list } = objectRegions(lab, w, h, [0, 0, w, h]);
  const groups = readingOrder(groupRegions(list));
  return { objects: groups.map((g) => ({ box: g.box, cell: { x: 0, y: 0, w, h }, row: g.row })), cells: [], gutters: false, bg };
}

// Check a sheet's objects against its list of names. `extra` lists object
// numbers (0-based, reading order) known to be unwanted (B24's 10th object).
// Throws, with the counts, when they do not match.
export function nameObjects(sheet, objects, { names, extra = [] }) {
  const want = names.length + extra.length;
  if (objects.length !== want) {
    throw new Error(`${sheet}: found ${objects.length} objects, expected ${want} (${names.length} names${extra.length ? ` + ${extra.length} known extra` : ''}). Not cutting it: check the sheet.`);
  }
  const kept = objects.filter((_, i) => !extra.includes(i));
  return kept.map((o, i) => ({ ...o, name: names[i], index: objects.indexOf(o) }));
}
