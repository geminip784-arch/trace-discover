// practice.js — pure functions only. No DOM, no storage, no audio.
// The practice pages (they replace Slice 5L's practice page and its boxes).
// Extra practice for a character (a letter or a number, English or Urdu) or
// for her name, once it has its gold star. Three pages, one after another:
//   page 1  guided tracing, as round 1: the dotted letters, numbered start dots
//           and arrows. Jugnu flies each stroke first, and shows the stroke she
//           is on again after 2 misses on it. He never draws it for her.
//   page 2  the same letters as a faint, lighter dotted guide, with one start
//           dot per letter. Checked (judgePage, PR A): every stroke covered on
//           its own, every dot touched, not too much stray ink; in any order
//           or direction.
//   page 3  the writing lines, a small model of the letter or her name above
//           them, a very faint ghost of it on the lines and a green start dot.
//           Checked the same way as page 2. (Her name's review, page 3 alone,
//           is still free writing: no ghost, no check; she taps done.)
// "Show me" (pages 1 and 2 only, and only when she taps it) has Jugnu draw the
// page's whole letter or name from its first stroke, on a layer under her ink.
// A passed page shows its star, then the next page comes by itself (CHECK.passMs).
// A page checked and not there yet: Jugnu says try again, her ink fades and the
// part she missed glows; after 2 such misses Jugnu flies that part once.
// After page 3's star: a short celebration, then back to the board she came
// from (no loop to page 1). Her name's review keeps its next tile.
//
// The practice pages never change stars, reviews, helper levels or the
// practice-more list. They add 'practice' entries to the attempt log, and each
// finished page 3 adds to the character's page count and sticker.

import { LINES, URDU_LINES, TAIL_LINE } from './render.js';
import { CONFIG } from './progress.js';
import { MARK } from './variants.js';
import { boxCentre, markSize, markShapeOf } from './mark-shape.js';

export const PAGES = 3;

// Page 1's fail streak (src/progress.js traceLift `rules`): Jugnu shows the
// stroke she is on again after CONFIG.failsForDemo misses (2), and never draws it for her.
export const PAGE_ONE_RULES = Object.freeze({ ...CONFIG, failsForAssist: Infinity });

// ---------------------------------------------------------------------------
// The pages

// { page: 1, 2 or 3, done: the page is finished (her firefly is lit) }.
export const startPractice = () => ({ page: 1, done: false });
export const finishPage = (s) => (s.done ? s : { ...s, done: true });
// The next page, only once this one is done. Page 3 is the last: after it, the board (afterPass).
export const nextPage = (s) => (s.done && s.page < PAGES ? { page: s.page + 1, done: false } : s);
// "Show me" is on pages 1 and 2, while the page is not finished.
export const canShowMe = (s) => s.page < 3 && !s.done;
// The done button is on page 3, until she taps it.
export const canFinishFree = (s) => s.page === 3 && !s.done;
// PR A: on pages 2 and 3 the done button asks for the check (it passes by itself too).
export const canCheck = (s) => s.page >= 2 && !s.done;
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
// The check of pages 2 and 3 (PR A, "P1"). Page 2's old check counted all the
// guide's points together, so H with only its two sticks, or پ without its
// dots, passed. Now every part must be there on its own:
//   - every line stroke: at least `share` of its own points covered by its own
//     ink, within `ownReach` reaches. Its own points leave out where it meets
//     another stroke (within `apart` reaches of it); its own ink is ink nearer
//     to it than to any other stroke by `margin` reaches. So the two sticks of H
//     never cover its bar, nor A's legs its short bar. (A part that only retraces
//     another, like the stick of a over its bowl, cannot be told apart by shape.)
//   - every dot or small mark (the dots of پ ت ب ی, the dot on i and j, the
//     little ṭ, the madd): touched by her ink, by ink nearer to it than to any
//     line of the letter (her bowl passing by is not a dot) and no nearer to
//     another dot (one tap between three dots is one dot, not three). A small
//     mark must also have its own shape (src/mark-shape.js, the family test of
//     December 2026): her small strokes there (their middle within `markReach`
//     line units more than the finger's reach), together or the last of them;
//   - not too much stray ink: at least `near` of her ink (sampled every `step`)
//     within `nearReach` reaches of the letter, and her ink no longer than
//     `maxInk` times the letter's. A scribble over the board fails.
// The finger's reach is COVERAGE's (0.155 of the letter height, min 16 px).
// Order, direction and the number of strokes still do not matter.
//   idleMs   a page with at least as many strokes as the letter has parts is
//            checked once she has stopped for this long (or taps done); only a
//            failing check needs it: a passing page passes at her stroke's end.
//   passMs   the star shows this long, then the next page (or the board) comes.
//   missesForDemo  misses on one page before Jugnu flies the missed stroke.
//   fadeMs   her ink fades out this fast after a miss; glowMs: the missed part glows this long.
//   partyMs  the celebration after page 3's star, before the board.
export const CHECK = { share: 0.7, near: 0.75, nearReach: 1.5, maxInk: 3.5, step: 0.05, apart: 0.5, margin: 0.1, ownReach: 0.8, markReach: 0.15, idleMs: 3500, passMs: 1200, missesForDemo: 2, fadeMs: 700, glowMs: 1800, partyMs: 2400 };

const pathLength = (pts) => pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
const toPath = (p, pts) => (pts.length === 1
  ? Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1])
  : pts.reduce((m, q, i) => (i ? Math.min(m, toSegment(p, pts[i - 1], q)) : m), Infinity));

// The parts of a page's letters, in the order she draws them: { letter, stroke,
// kind: 'line' | 'dot', path (the stroke's points; a dot: its middle), samples,
// mark: { part, points } for a small mark }.
export function guideParts(chars, step = CHECK.step) {
  return chars.flatMap((c, letter) => c.strokes.map((s, stroke) => (s.kind === 'line'
    ? { letter, stroke, kind: 'line', path: s.points, samples: samplePath(s.points, step) }
    : { letter, stroke, kind: 'dot', path: [middle(s.points)], samples: [middle(s.points)], ...(s.kind === 'mark' ? { mark: { part: s.part, points: s.points } } : {}) })));
}

// Her stroke without its finger tremor: a point is kept once it is `step` from the last one kept.
function coarse(s, step) {
  const out = [s[0]];
  for (const q of s) if (Math.hypot(q[0] - out[out.length - 1][0], q[1] - out[out.length - 1][1]) >= step) out.push(q);
  return out;
}

// Her ink sampled every `step` (a tap is one point).
const inkSamples = (strokes, step) => strokes.filter((s) => s.length > 0).flatMap((s) => samplePath(s, step));

// Whether her small strokes at a mark's place draw that mark.
function markDrawn(ink, part, reach, cfg) {
  const there = ink.filter((s) => markSize(s) <= MARK.size && toPath(boxCentre(s), part.path) <= reach + cfg.markReach);
  return markShapeOf(there, part.mark.part, markSize(part.mark.points)).ok;
}

// The check: { ok, reason: null | 'empty' | 'missing' | 'stray', missed: the
// parts (indices into guideParts) not there yet, in drawing order, shares: each
// part's covered share (a dot: 0 or 1), near: the share of her ink near the letter }.
export function judgePage(strokes, chars, reach, cfg = CHECK) {
  const parts = guideParts(chars, cfg.step);
  const ink = strokes.filter((s) => s.length > 0);
  const lineParts = parts.filter((p) => p.kind === 'line');
  const dotParts = parts.filter((p) => p.kind === 'dot');
  if (ink.length === 0) return { ok: false, reason: 'empty', missed: parts.map((_, i) => i), shares: parts.map(() => 0), near: 0 };
  const samples = inkSamples(ink, cfg.step);
  const shares = parts.map((part) => {
    if (part.kind === 'dot') {
      const touched = samples.some((q) => {
        const d = toPath(q, part.path);
        return d <= reach && lineParts.every((l) => toPath(q, l.path) > d) && dotParts.every((o) => o === part || toPath(q, o.path) + reach * cfg.margin >= d);
      });
      return touched && (!part.mark || markDrawn(ink, part, reach, cfg)) ? 1 : 0;
    }
    // Its own points (away from where it meets another stroke), and her ink
    // that is its own (clearly nearer to it than to any other stroke).
    const others = lineParts.filter((l) => l !== part);
    const own = part.samples.filter((q) => others.every((l) => toPath(q, l.path) > reach * cfg.apart));
    const mine = samples.filter((q) => {
      const d = toPath(q, part.path);
      return d <= reach && others.every((l) => toPath(q, l.path) > d + reach * cfg.margin);
    });
    if (own.length === 0) return part.samples.filter((q) => nearInk(q, ink, reach)).length / part.samples.length;
    const r = reach * cfg.ownReach;
    return own.filter((q) => mine.some((m) => Math.hypot(m[0] - q[0], m[1] - q[1]) <= r)).length / own.length;
  });
  const missed = parts.map((p, i) => i).filter((i) => (parts[i].kind === 'dot' ? shares[i] < 1 : shares[i] < cfg.share));
  const within = reach * cfg.nearReach;
  const near = samples.filter((q) => parts.some((p) => toPath(q, p.path) <= within)).length / samples.length;
  const guideLength = lineParts.reduce((a, p) => a + pathLength(p.path), 0) + parts.filter((p) => p.kind === 'dot').length * 4 * reach;
  const inkLength = ink.reduce((a, s) => a + pathLength(coarse(s, cfg.step)), 0);
  if (missed.length > 0) return { ok: false, reason: 'missing', missed, shares, near };
  if (near < cfg.near || inkLength > cfg.maxInk * guideLength) return { ok: false, reason: 'stray', missed, shares, near };
  return { ok: true, reason: null, missed, shares, near };
}

// Is it time to check a page that has not passed? Once she has made at least
// as many strokes as the letters have parts (and then stopped for idleMs).
export const readyToCheck = (strokeCount, chars) => strokeCount >= chars.reduce((a, c) => a + c.strokes.length, 0);

// The pages after a passed page: the next page, or (after page 3) back to the board.
export const afterPass = (s) => (s.page >= PAGES ? 'board' : 'next');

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
//   ok      false: a page 2 or 3 check that was not there yet (reason: 'missing' or 'stray')
export function practiceLogEntry({ char, page, sheet, strokes = 0, covered = null, trace = null, review = false, ok = true, reason = null, now = new Date() }) {
  return {
    type: 'practice',
    time: now.toISOString(),
    char,
    page,
    sheet,
    kind: KINDS[sheet],
    ok,
    ...(reason ? { reason } : {}),
    strokes,
    covered: covered === null ? null : Number(covered.toFixed(3)),
    trace: trace ? { misses: trace.misses ?? 0, wrongStarts: trace.wrongStarts ?? 0, reversed: trace.reversed ?? 0 } : null,
    ...(review ? { review: true } : {}),
  };
}

// ---------------------------------------------------------------------------
// PR F (F1): the same real check on every traced stroke. A stroke she traces
// (the tracing rounds, her name's rounds, page 1) counts only when the shape
// score passes it (src/geometry.js: direction, shape, start) AND the pages'
// check would pass it as a one-stroke letter: at least CHECK.share of it
// covered by her ink, at least CHECK.near of her ink near it, and no more than
// CHECK.maxInk times its length. The 45 px leeway of her name's small letters
// (withMinLeeway) let a scribble along a stroke pass the shape score alone;
// this never does. Dots are judged by their place, small marks by their place and
// shape (src/variants.js scoreMark).
// `reach`: coverageReach(unit), the pages' finger reach.
export function strokeChecked(result, child, ref, reach, cfg = CHECK) {
  if (!result.ok || ref?.mark === true || !Array.isArray(ref) || ref.length < 2) return result;
  const r = judgePage([child], [{ strokes: [{ kind: 'line', points: ref }] }], reach, cfg);
  return r.ok ? result : { ...result, ok: false, reason: 'off-path', shapeOk: false, check: r.reason };
}
