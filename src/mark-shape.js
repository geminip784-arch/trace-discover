// mark-shape.js — pure functions only. No DOM, no storage, no audio.
// The small Urdu marks she draws: the little ṭ (ٹ ڈ ڑ) and the madd (آ), judged
// by their own shape. Until December 2026 a mark was judged only by where it was, so a
// straight line over ڑ counted as its ṭ.
//
// The shape is read against the mark's own size, never in px or line units, so
// the same drawing gets the same answer on a tablet and on the smallest phone,
// drawn small or large. Only its place keeps the finger's leeway
// (src/variants.js markReach). What must be there is what makes it that mark:
//   small ṭ  a stick on the left with a loop at its foot, going right: in one
//            stroke either way, or in two (stick then loop, or loop then stick,
//            as ط is written). A straight line, a bent line, a zigzag, a ring, a
//            tap or a mirrored ṭ is not one.
//   madd     a stroke that goes sideways. A tap or an upright line is not one.
// Wobble, slant, an open loop and a squashed or lopsided one are all fine.

// All shares are of the drawn mark's own size (the larger side of its box).
export const MARK_SHAPE = {
  min: 0.45,     // smaller than this share of the model mark's size: a tap, not a drawing
  step: 0.1,     // finger tremor finer than this is left out before turning is measured
  turn: 200,     // degrees one stroke turns in all, one way less the other: a loop (a hook turns 180)
  loop: 0.28,    // the loop's narrower side, at least
  wide: 0.4,     // the whole ṭ's width, at least
  band: 0.25,    // the top of the ṭ, where only the stick is ...
  bandWide: 0.7, // ... so her ink there is no wider than this share of the ṭ's width
  left: 0.6,     // ... and its middle is in the left part of the ṭ (mirrored otherwise)
  ink: 7,        // her ink, at most this many times the size: more is a scribble
  straight: 1.25, // a stick alone: its ink at most this many times the way from its start to its end
  sideways: 1.2, // a madd: this much wider than tall, at least
  maddInk: 2.5,  // ... and its ink no longer than this many times its width
};

const boxOf = (pts) => {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0, size: Math.max(x1 - x0, y1 - y0) };
};
export const boxCentre = (pts) => {
  const b = boxOf(pts);
  return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
};
const lengthOf = (pts) => pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

// A stroke's points at least `step` apart (its last point kept).
function coarse(pts, step) {
  const out = [pts[0]];
  for (const q of pts) {
    const p = out[out.length - 1];
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) >= step) out.push(q);
  }
  return out;
}

// Points every `step` along a stroke, so a fast stroke's few points count as its whole line.
function dense(pts, step) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

// How far a stroke turns in all, in degrees: right turns less left turns. A
// wobble turns back as much as it turned, so it adds nothing.
function turning(pts) {
  let sum = 0;
  for (let i = 2; i < pts.length; i++) {
    const a = Math.atan2(pts[i - 1][1] - pts[i - 2][1], pts[i - 1][0] - pts[i - 2][0]);
    const b = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
    let d = b - a;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    sum += d;
  }
  return Math.abs(sum) * (180 / Math.PI);
}

function isTee(strokes, m) {
  const all = strokes.flat();
  const b = boxOf(all);
  if (b.w < m.wide * b.size || b.h < m.wide * b.size) return false;
  if (strokes.reduce((a, s) => a + lengthOf(coarse(s, m.step * b.size * 0.5)), 0) > m.ink * b.size) return false;
  if (!strokes.some((s) => hasLoop(s, b.size, m))) return false;
  const top = strokes.flatMap((s) => dense(s, b.size / 40)).filter((p) => p[1] <= b.y0 + m.band * b.h);
  const t = boxOf(top);
  return t.w <= m.bandWide * b.w && (t.x0 + t.x1) / 2 <= b.x0 + m.left * b.w;
}
function hasLoop(s, size, m) {
  const b = boxOf(s);
  return Math.min(b.w, b.h) >= m.loop * size && turning(coarse(dense(s, size / 40), m.step * size)) >= m.turn;
}
// A stick alone: nearly straight, and more up-and-down than sideways.
function isStick(s, m) {
  const b = boxOf(s);
  const [p, q] = [s[0], s[s.length - 1]];
  return b.h > b.w && lengthOf(coarse(s, m.step * b.size)) <= m.straight * Math.hypot(q[0] - p[0], q[1] - p[1]);
}

// Her strokes (a tap is one point) as the mark `part`, whose model is `size` large
// (in the same units as her strokes). Returns
//   { ok: true }
//   { ok: false, reason: 'tap' }    too small to be a drawing
//   { ok: false, reason: 'part', need: 'loop' | 'stick' }  one half of a ṭ, a good start
//   { ok: false, reason: 'shape' }  something else
export function markShape(strokes, part, size, m = MARK_SHAPE) {
  const ink = strokes.filter((s) => s.length > 0);
  if (ink.length === 0) return { ok: false, reason: 'tap' };
  const b = boxOf(ink.flat());
  if (b.size < m.min * size) return { ok: false, reason: 'tap' };
  if (part === 'madd') {
    const long = ink.reduce((a, s) => a + lengthOf(coarse(s, m.step * b.size)), 0);
    return b.w >= m.sideways * b.h && long <= m.maddInk * b.w ? { ok: true } : { ok: false, reason: 'shape' };
  }
  if (isTee(ink, m)) return { ok: true };
  if (ink.length === 1) {
    if (isStick(ink[0], m)) return { ok: false, reason: 'part', need: 'loop' };
    if (hasLoop(ink[0], b.size, m) && lengthOf(coarse(ink[0], m.step * b.size)) <= 5 * b.size) return { ok: false, reason: 'part', need: 'stick' };
  }
  return { ok: false, reason: 'shape' };
}

// The same, whatever else she drew there: her strokes together, or her last
// two, or her last one alone (a wrong try before a good one never spoils it).
export function markShapeOf(strokes, part, size, m = MARK_SHAPE) {
  const first = markShape(strokes, part, size, m);
  if (first.ok) return first;
  for (const k of [2, 1]) {
    if (strokes.length <= k) continue;
    const r = markShape(strokes.slice(-k), part, size, m);
    if (r.ok) return r;
  }
  return first;
}

export const markSize = (pts) => boxOf(pts).size;

// A ṭ's model points as its stick and its loop: cut at its sharpest corner.
export function teeParts(points) {
  let at = 1;
  let sharp = -1;
  for (let i = 1; i < points.length - 1; i++) {
    const a = Math.atan2(points[i][1] - points[i - 1][1], points[i][0] - points[i - 1][0]);
    const b = Math.atan2(points[i + 1][1] - points[i][1], points[i + 1][0] - points[i][0]);
    let d = Math.abs(b - a);
    if (d > Math.PI) d = 2 * Math.PI - d;
    if (d > sharp) { sharp = d; at = i; }
  }
  return { stick: points.slice(0, at + 1), loop: points.slice(at) };
}
