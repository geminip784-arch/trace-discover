// practice.js — pure functions only. No DOM, no storage, no audio.
// The practice pages (they replace Slice 5L's practice page and its boxes).
// Extra practice for a character (a letter or a number, English or Urdu) or
// for her name, once it has its gold star. Three pages, one after another:
//   page 1  guided tracing, as round 1: the dotted letters, numbered start dots
//           and arrows. Jugnu flies each stroke first, and shows the stroke she
//           is on again after 2 misses on it. He never draws it for her.
//   page 2  the same letters as a faint, lighter dotted guide, with one start
//           dot per letter. A gentle check: the page is done once her ink
//           roughly covers the guide (COVERAGE), in any order or direction.
//           Nothing is judged letter by letter and nothing pops up.
//   page 3  free writing: only the writing lines across the page and a small
//           model of the letter or her name above them. No boxes, no frames,
//           no judging. She writes, taps the big done button and gets a star.
// "Show me" (pages 1 and 2 only, and only when she taps it) has Jugnu draw the
// page's whole letter or name from its first stroke, on a layer under her ink.
// A finished page stays on screen until she taps the next-page tile: nothing
// moves on or clears by itself. After page 3 the next tile starts page 1 again.
//
// The practice pages never change stars, reviews, helper levels or the
// practice-more list. They add 'practice' entries to the attempt log, and each
// finished page 3 adds to the character's page count and sticker.

import { LINES, URDU_LINES, TAIL_LINE } from './render.js';
import { CONFIG } from './progress.js';

export const PAGES = 3;

// Page 1's fail streak (src/progress.js traceLift `rules`): Jugnu shows the
// stroke she is on again after CONFIG.failsForDemo misses (2), and never draws it for her.
export const PAGE_ONE_RULES = Object.freeze({ ...CONFIG, failsForAssist: Infinity });

// ---------------------------------------------------------------------------
// The pages

// { page: 1, 2 or 3, done: the page is finished (her firefly is lit) }.
export const startPractice = () => ({ page: 1, done: false });
export const finishPage = (s) => (s.done ? s : { ...s, done: true });
// The next page, only once this one is done (page 3 is followed by a fresh page 1).
export const nextPage = (s) => (s.done ? { page: (s.page % PAGES) + 1, done: false } : s);
// "Show me" is on pages 1 and 2, while the page is not finished.
export const canShowMe = (s) => s.page < 3 && !s.done;
// The done button is on page 3, until she taps it.
export const canFinishFree = (s) => s.page === 3 && !s.done;
// What each firefly shows: 'done', 'now' or 'next'.
export const fireflies = (s) => Array.from({ length: PAGES }, (_, i) => {
  const p = i + 1;
  if (p < s.page || (p === s.page && s.done)) return 'done';
  return p === s.page ? 'now' : 'next';
});

// ---------------------------------------------------------------------------
// Page 2's gentle check
//
// The guide is sampled every `step` line units along each of its line strokes
// (a dot or a small mark is one point, at its middle). A guide point is covered
// when some part of her ink passes within `reach` line units of it: a share of
// the letter's height (one line unit, sky to grass, is a capital's height), so
// the check is the same on every screen size. 0.155 keeps the 1280x800 tablet
// at the 45 px it had (A's first stroke covers about 62% there); a fixed 45 px
// on a phone's smaller letters let one stroke of A finish the page (Slice A2).
// `minPx` is only a small floor for very tiny letters.
// The page is done when at least `share` of the guide points are covered.
// Order, direction and the number of strokes do not matter. Tune `share` here.
export const COVERAGE = { share: 0.7, reach: 0.155, minPx: 16, step: 0.05 };

// The reach in line units on a screen where one line unit is `unit` px.
export const coverageReach = (unit, cfg = COVERAGE) => Math.max(cfg.reach, unit > 0 ? cfg.minPx / unit : cfg.reach);

// Points every `step` units along a path (its first and last point included).
export function samplePath(points, step) {
  if (points.length < 2) return points.map((p) => [p[0], p[1]]);
  const out = [[points[0][0], points[0][1]]];
  let carry = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    const len = Math.hypot(bx - ax, by - ay);
    let d = step - carry;
    while (d <= len) {
      const t = d / len;
      out.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
      d += step;
    }
    carry = len - (d - step);
  }
  const last = points[points.length - 1];
  const end = out[out.length - 1];
  if (Math.hypot(last[0] - end[0], last[1] - end[1]) > 1e-9) out.push([last[0], last[1]]);
  return out;
}

const middle = (pts) => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];

// The guide's points for a list of characters (placed in the page's units).
export function guidePoints(chars, step = COVERAGE.step) {
  return chars.flatMap((c) => c.strokes.flatMap((s) => (s.kind === 'line' ? samplePath(s.points, step) : [middle(s.points)])));
}

// Distance from point p to the segment a-b.
function toSegment([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
const nearInk = (p, strokes, reach) => strokes.some((s) => (s.length === 1
  ? Math.hypot(p[0] - s[0][0], p[1] - s[0][1]) <= reach
  : s.some((q, i) => i > 0 && toSegment(p, s[i - 1], q) <= reach)));

// The share (0 to 1) of `guide` points her `strokes` (arrays of [x, y], the
// page's units) pass within `reach` of.
export function coverage(strokes, guide, reach) {
  if (guide.length === 0) return 0;
  const ink = strokes.filter((s) => s.length > 0);
  if (ink.length === 0) return 0;
  return guide.filter((p) => nearInk(p, ink, reach)).length / guide.length;
}

// Page 2 is done: her ink covers at least COVERAGE.share of the guide.
export const guideCovered = (strokes, guide, reach, cfg = COVERAGE) => coverage(strokes, guide, reach) >= cfg.share;

// ---------------------------------------------------------------------------
// Page 3's lines: the writing lines only. English: the sky line, the dashed
// fence and the grass line, plus the tail line only when the model has a tail
// (g j p q y, or a name with one), so tails have their line. Urdu: her
// workbook's band (blue top line, green bottom line).
export function freeLines(chars) {
  if (chars.some((c) => c.script === 'urdu')) return URDU_LINES;
  const tail = chars.some((c) => c.strokes.some((s) => s.points.some((p) => p[1] > 1.05)));
  return LINES.filter((l) => l.y < TAIL_LINE || tail);
}

// ---------------------------------------------------------------------------
// A page keeps its place when the screen changes size (Chrome's toolbar showing
// or hiding, a rotation). Each page is laid out once, for the screen it starts
// on (w0 x h0); after that the whole page (lines, model, guide, her ink, which
// is kept in the page's own units) is scaled by one factor and centred, so it
// always fits and nothing moves relative to anything else. Back at w0 x h0 it
// is exactly as it was. `layout`: { unit, areaWidth, areaHeight, originX, top,
// lineEnd, pen?, card? }.
export function fitPage(layout, w0, h0, w, h) {
  const s = Math.min(w / w0, h / h0);
  if (!(s > 0)) return layout;
  return moveLayout(layout, s, (w - w0 * s) / 2, (h - h0 * s) / 2, w, h);
}

// Slice A2: a layout scaled by `s` and moved by (tx, ty), on a w x h area.
// fitPage uses it; so does the clay board (src/board.js onSurface).
export function moveLayout(layout, s, tx, ty, w, h) {
  const X = (x) => tx + x * s;
  const Y = (y) => ty + y * s;
  const out = {
    ...layout,
    unit: layout.unit * s,
    areaWidth: w,
    areaHeight: h,
    originX: X(layout.originX),
    top: Y(layout.top),
    lineEnd: X(layout.lineEnd),
  };
  if (layout.pen !== undefined) out.pen = layout.pen * s;
  if (layout.card) {
    const c = layout.card;
    out.card = { ...c, x: X(c.x), y: Y(c.y), w: c.w * s, h: c.h * s, k: c.k * s, origin: [X(c.origin[0]), Y(c.origin[1])] };
  }
  return out;
}

// ---------------------------------------------------------------------------
// The attempt log: one 'practice' entry when a page is finished.
//   char    the character's id, or 'name'
//   page    which set of pages this sitting (1, 2...)
//   sheet   1, 2 or 3 (kind: 'trace', 'guide' or 'free')
//   strokes her strokes on the page
//   covered page 2: the share of the guide she covered (0 to 1), else null
//   trace   page 1: { misses, wrongStarts, reversed }, else null
const KINDS = { 1: 'trace', 2: 'guide', 3: 'free' };
export function practiceLogEntry({ char, page, sheet, strokes = 0, covered = null, trace = null, review = false, now = new Date() }) {
  return {
    type: 'practice',
    time: now.toISOString(),
    char,
    page,
    sheet,
    kind: KINDS[sheet],
    ok: true,
    strokes,
    covered: covered === null ? null : Number(covered.toFixed(3)),
    trace: trace ? { misses: trace.misses ?? 0, wrongStarts: trace.wrongStarts ?? 0, reversed: trace.reversed ?? 0 } : null,
    ...(review ? { review: true } : {}),
  };
}
