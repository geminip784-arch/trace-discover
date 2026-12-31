// my-drawings.js — pure functions only. No DOM, no storage, no audio.
// Her free drawings, kept on her shelf (src/drawing-shelf.js shows it, src/storage.js
// savePaper keeps them, src/paper.js draws them).
//
// A drawing is { h, strokes }: her strokes in order (src/strokes.js) on a paper
// 1280 units wide and h tall. It is saved as strokes, never as a picture: a few KB,
// sharp on any screen, and she can draw on. localStorage is small and her progress
// lives there too, so a stroke keeps only the points its shape needs (thin), and each
// child's shelf has a limit in drawings and in characters (KEEP).

import { RAINBOW_CHUNK, ERASER_WIDTH } from './strokes.js';
import { isShort, leftRoom, rightRoom } from './render.js';

// drawings: the most on one child's shelf; chars: the most one child's drawings take
// together; one: the most one drawing may take. slack: how far (units, the paper is
// 1280 wide) a kept line may run from hers; the wider ones are only for a giant drawing.
export const KEEP = { drawings: 20, chars: 200000, one: 80000, slack: [1, 3, 6] };

const PAPER_W = 1280; // units, as src/paper-board.js
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// Worth a place on the shelf: more than a stray touch. Some length of ink, or a few taps.
export const WORTH = { length: 120, marks: 3 };
export function worthKeeping(strokes, w = WORTH) {
  const ink = strokes.filter((s) => s.kind === 'ink');
  const length = ink.reduce((sum, s) => sum + s.pts.reduce((l, p, i) => (i ? l + dist(s.pts[i - 1], p) : 0), 0), 0);
  return ink.length >= w.marks || length >= w.length;
}

function offLine(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

// The points a line needs so that it never runs more than `slack` from hers
// (Douglas-Peucker, with a list instead of recursion: a stroke can be very long).
export function thin(pts, slack) {
  if (pts.length < 3) return [...pts];
  const keep = new Set([0, pts.length - 1]);
  const todo = [[0, pts.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop();
    let far = slack, at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = offLine(pts[i], pts[a], pts[b]);
      if (d > far) { far = d; at = i; }
    }
    if (at < 0) continue;
    keep.add(at);
    todo.push([a, at], [at, b]);
  }
  return pts.filter((_, i) => keep.has(i));
}

// One saved stroke: [color, width, x, y, then each next point as its step from the
// last one], in whole units. color: a crayon's color, 'rainbow' or 'eraser'.
const packed = new WeakMap(); // her finished strokes never change, so each is packed once
function packStroke(s, slack) {
  const known = packed.get(s);
  if (known?.slack === slack && known.n === s.pts.length) return known.out;
  const out = [s.kind === 'erase' ? 'eraser' : s.color ?? 'rainbow', Math.round(s.width * 10) / 10];
  let last = [0, 0];
  thin(s.pts, slack).forEach((p, i) => {
    const q = [Math.round(p[0]), Math.round(p[1])];
    if (i > 0 && q[0] === last[0] && q[1] === last[1]) return;
    out.push(q[0] - last[0], q[1] - last[1]);
    last = q;
  });
  packed.set(s, { slack, n: s.pts.length, out });
  return out;
}

// The text a drawing is saved as, or null when even the plainest is too long.
export function packDrawing({ h, strokes }, keep = KEEP) {
  for (const slack of keep.slack) {
    const text = JSON.stringify({ h: Math.round(h), s: strokes.map((s) => packStroke(s, slack)) });
    if (text.length <= keep.one) return text;
  }
  return null;
}

// A rainbow line takes its color piece by piece (src/strokes.js drawStroke), so its
// long straight pieces are cut up again.
function cutUp(pts) {
  const out = pts.slice(0, 1);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(dist(a, b) / RAINBOW_CHUNK));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

function unpackStroke(s) {
  if (!Array.isArray(s) || s.length < 4 || s.length % 2) return null;
  const [color, width, ...steps] = s;
  if (color !== 'eraser' && color !== 'rainbow' && !/^#[0-9a-f]{6}$/i.test(color)) return null;
  if (!steps.every(Number.isFinite)) return null;
  const pts = [];
  let x = 0, y = 0;
  for (let i = 0; i < steps.length; i += 2) pts.push([x += steps[i], y += steps[i + 1]]);
  const w = width > 0 && width <= 200 ? width : ERASER_WIDTH;
  if (color === 'eraser') return { kind: 'erase', color: null, width: w, pts };
  return color === 'rainbow' ? { kind: 'ink', color: null, width: w, pts: cutUp(pts) } : { kind: 'ink', color, width: w, pts };
}

// A drawing from its saved text; null when it is not one. A broken stroke is left out.
export function unpackDrawing(text) {
  try {
    const d = JSON.parse(text);
    if (!(d?.h > 0) || !Array.isArray(d.s)) return null;
    const strokes = d.s.map(unpackStroke).filter(Boolean);
    return strokes.length ? { h: d.h, strokes } : null;
  } catch {
    return null;
  }
}

// ---- the list: [{ id, size }], the oldest first ----

export function cleanPapers(raw) {
  const out = [];
  for (const p of Array.isArray(raw) ? raw : []) {
    if (Number.isInteger(p?.id) && p.id > 0 && !out.some((q) => q.id === p.id)) out.push({ id: p.id, size: p.size > 0 ? p.size : 0 });
  }
  return out;
}

// The list with drawing `id` (null: a new one) saved at `size` characters. It becomes
// the newest, so one she draws on again stays; past the limits the oldest go.
// Returns { id, list, gone: [ids] }.
export function placeDrawing(list, id, size, keep = KEEP) {
  const mine = list.some((p) => p.id === id) ? id : Math.max(0, ...list.map((p) => p.id)) + 1;
  const next = [...list.filter((p) => p.id !== mine), { id: mine, size }];
  const gone = [];
  while (next.length > 1 && (next.length > keep.drawings || next.reduce((sum, p) => sum + p.size, 0) > keep.chars)) gone.push(next.shift().id);
  return { id: mine, list: next, gone };
}

// A drawing made on a taller paper (the installed app is taller than a browser tab)
// is made smaller, whole and in the middle, for a paper `h` tall.
export function fitDrawing(d, h) {
  const k = Math.min(1, h / d.h);
  if (k === 1) return d;
  const dx = (PAPER_W * (1 - k)) / 2;
  return { h, strokes: d.strokes.map((s) => ({ ...s, width: s.width * k, pts: s.pts.map(([x, y]) => [x * k + dx, y * k]) })) };
}

// ---- the shelf ----
// Planks between the button columns: 3 of 4 places, or 2 (of 4 or 3) on a short screen.
// The first place is always a new sheet; with more drawings than fit, the last one of
// every page turns to the next. Sizes in px.
export const SHELF = { edge: 14, gap: 18, plank: 30, shape: 1.5, right: 24, short: { edge: 8, gap: 10, plank: 18, right: 0, four: 560 } };
export function shelfLayout(w, h, count, s = SHELF) {
  const t = isShort(h) ? { ...s, ...s.short } : s;
  const left = leftRoom(h) + (isShort(h) ? 4 : 12), width = w - left - rightRoom(h) - t.right;
  const rows = isShort(h) ? 2 : 3, cols = isShort(h) && width < t.four ? 3 : 4;
  const row = (h - 2 * t.edge) / rows;
  const tileH = Math.floor(Math.min(row - t.plank - 4, (width / cols - t.gap) / t.shape));
  const places = rows * cols - 1;
  const perPage = count <= places ? places : places - 1;
  return { left, width, edge: t.edge, plank: t.plank, rows, cols, tile: { w: Math.floor(tileH * t.shape), h: tileH }, perPage, pages: Math.max(1, Math.ceil(count / perPage)) };
}
