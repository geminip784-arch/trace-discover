// variants.js — pure functions only. No DOM, no storage, no audio.
// "One-stroke versions": where stroke k ends right where stroke k+1 starts
// (the corner of an L, the top of a 7), she may draw both in one go.
// A joined reference is those strokes' points one after the other.

import { DEFAULTS, dist, scoreStroke, scoreDot, resample, meanPairDistance, pathLength } from './geometry.js';
import { boxCentre, markShapeOf } from './mark-shape.js';

// Line units. The end of stroke k must be this close to the start of stroke k+1.
export const JOIN_GAP = 0.12;

// True when stroke k and stroke k+1 can be drawn as one.
export function joinsNext(strokes, k, gap = JOIN_GAP) {
  const a = strokes[k];
  const b = strokes[k + 1];
  if (!a || !b || a.kind !== 'line' || b.kind !== 'line') return false;
  return dist(a.points[a.points.length - 1], b.points[0]) <= gap;
}

// Every reference that starts at stroke k: k alone first, then k..k+1, k..k+2 ...
// for as long as each next pair joins. Each is { from, to, points }.
// A mark (Slice 10D) never joins, and its points are tagged (markRef).
export function variantsFrom(strokes, k, gap = JOIN_GAP) {
  const out = [{ from: k, to: k, points: strokes[k].kind === 'mark' ? markRef(strokes[k].points, strokes[k].part) : strokes[k].points }];
  let points = strokes[k].points;
  for (let j = k; joinsNext(strokes, j, gap); j++) {
    points = [...points, ...strokes[j + 1].points];
    out.push({ from: k, to: j + 1, points });
  }
  return out;
}

// 'alone' for a single stroke, 'joined 1-2' for strokes 1 and 2 (numbered from 1).
export function variantLabel(v) {
  return v.from === v.to ? 'alone' : `joined ${v.from + 1}-${v.to + 1}`;
}

// ---- Direction coaches, never blocks (Slice 5J part 2) ----
// In the tracing rounds (1 and 2) a stroke traced along the track the other
// way, from its far end, counts as done. It is a habit: logged (reversed: true,
// directionOk: false) and coached once after the letter, never a fail.
// Off the track, or started in the middle, it still does not count.
// scoreStroke is unchanged: this only scores the reversed path as well.
export function scoreEitherWay(child, ref, stage = 1, cfg = DEFAULTS) {
  const r = scoreStroke(child, ref, stage, cfg);
  if (r.reason !== 'wrong-direction') return { ...r, reversed: false };
  const back = scoreStroke(child, [...ref].reverse(), stage, cfg);
  // Not a good reversed trace either: the reason is what went wrong along the
  // way she went (off the track, or started in the middle).
  return { ...back, directionOk: false, reversed: back.ok };
}

// ---- Dots (Slice 9A: the dot of i and j; later the Urdu nuqtas) ----
// A dot stroke's reference is its single point. Her mark counts when it is a
// tap or a tiny stroke (no longer than DOT_MAX) whose middle lands within the
// stage's dotRadius of the dot (scoreDot). Anything else is 'off-target'.
// The result has scoreStroke's fields, so the tracing round treats it alike.
export const DOT_MAX = 0.2; // line units: longer than this is a line, not a dot

// ---- Urdu marks (Slice 10D: the little ṭ on ٹ ڈ ڑ, the madd on آ) ----
// A mark is judged by its place, with the finger's leeway (its middle within
// markReach of the mark's middle, no wider or taller than MARK.size), and by
// its own shape at its own size (src/mark-shape.js): a straight line or a tap
// is not a ṭ, in round 1 either. Before, any small stroke in the ring counted.
// Reasons: 'off-mark' (not in its place), 'mark-tap' (a tap, or a drawing too
// small to be one), 'mark-shape' (in its place, but not its shape), and for one
// half of a ṭ, 'mark-loop' or 'mark-stick' (the half still to come): never a
// miss; her ink stays and her next stroke joins it (withParts, src/progress.js).
// A mark's reference points carry its part as a hidden `mark` tag (markRef), so
// every scorer that is handed only points can tell.
// start: her start may be this much further out than the ring, as the ṭ's stick
// starts near its edge and a child's ṭ is often drawn larger. half: the same for
// the middle of one half of a ṭ.
export const MARK = { size: 0.55, reach: 0.08, start: 0.25, half: 0.1 }; // line units
export function markRef(points, part = null) {
  const ref = [...points];
  Object.defineProperty(ref, 'mark', { value: true });
  Object.defineProperty(ref, 'part', { value: part });
  return ref;
}
// Her last strokes on one mark as one try: the points of the last one, carrying them all.
export function withParts(strokes) {
  const out = [...strokes[strokes.length - 1]];
  if (strokes.length > 1) Object.defineProperty(out, 'parts', { value: strokes });
  return out;
}
export const isMarkPart = (reason) => reason === 'mark-loop' || reason === 'mark-stick';
export const isMarkRef = (ref) => ref?.mark === true;
export const markCentre = (pts) => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
// The point a dot or a mark is judged at (and her start is checked against), or null for a line.
export const spotOf = (ref) => (isMarkRef(ref) ? markCentre(ref) : ref.length === 1 ? ref[0] : null);
// The reach round a mark's middle at this stage.
export const markReach = (stage = 1, cfg = DEFAULTS) => cfg.stages[stage].dotRadius + MARK.reach;
// Slice 10G: the rings round a letter's marks at their widest (round 1), for
// Jugnu to keep clear of when he perches (src/jugnu.js perchFor): [{ at, r }].
export const markRings = (char, cfg = DEFAULTS) => char.strokes
  .filter((s) => s.kind === 'mark').map((s) => ({ at: markCentre(s.points), r: markReach(1, cfg) }));
const extentOf = (pts) => {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
};

const MARK_REASONS = { tap: 'mark-tap', shape: 'mark-shape' };
function scoreDrawnMark(child, ref, stage, cfg) {
  const strokes = child.parts ?? [child];
  const all = strokes.flat();
  const error = child.length ? dist(boxCentre(all), boxCentre(ref)) : Infinity;
  const r = child.length ? markShapeOf(strokes, ref.part, extentOf(ref)) : null;
  // One half of a ṭ has its own middle, a little to one side of the whole mark's.
  const reach = markReach(stage, cfg) + (r?.reason === 'part' ? MARK.half : 0);
  const placed = r !== null && error <= reach && extentOf(all) <= MARK.size;
  const ok = placed && r.ok;
  const reason = ok ? null : !placed ? 'off-mark' : r.reason === 'part' ? `mark-${r.need}` : MARK_REASONS[r.reason];
  return { ok, reason, startOk: placed, directionOk: true, shapeOk: ok, error, reversed: false };
}

export function scoreMark(child, ref, stage = 1, cfg = DEFAULTS, score = scoreEitherWay) {
  if (isMarkRef(ref)) return scoreDrawnMark(child, ref, stage, cfg);
  if (ref.length !== 1) return score(child, ref, stage, cfg);
  const d = scoreDot(child, ref[0], stage, cfg);
  const ok = d.ok && pathLength(child) <= DOT_MAX;
  return { ok, reason: ok ? null : 'off-target', startOk: ok, directionOk: true, shapeOk: ok, error: d.error, reversed: false };
}

// Of two passing results, the better: a forward one beats a reversed one
// (so M from the bottom reads as its own plan, not the default traced back),
// then the lower error.
export const betterPass = (a, b) => ((a.reversed === true) !== (b.reversed === true) ? b.reversed === true : a.error < b.error);

// Score her stroke against every variant. Of those that pass, take the best
// (betterPass: forward first, then the lowest error).
// If none passes, report the result against the stroke alone.
// Returns { variant, result, all } where all is [{ variant, result }] in variant order.
export function pickVariant(child, variants, stage = 1, score = scoreStroke) {
  const all = variants.map((variant) => ({ variant, result: score(child, variant.points, stage) }));
  let best = null;
  for (const r of all) {
    if (r.result.ok && (!best || betterPass(r.result, best.result))) best = r;
  }
  return { ...(best ?? all[0]), all };
}

// ---- Either order (character files may have "anyOrder": [[0, 1], ...]) ----

// The anyOrder group that holds stroke k, or [k] when it is in none.
// Slice 10C: dots next to each other (the two or three dots of an Urdu letter)
// are always a group: she may tap them in any order.
export function groupOf(char, k) {
  const group = (char.anyOrder ?? []).find((g) => g.includes(k));
  if (group) return [...group].sort((a, b) => a - b);
  return dotRun(char.strokes, k);
}

// The run of dot strokes next to each other that holds stroke k, or [k].
export function dotRun(strokes, k) {
  if (strokes[k]?.kind !== 'dot') return [k];
  let a = k;
  let b = k;
  while (strokes[a - 1]?.kind === 'dot') a -= 1;
  while (strokes[b + 1]?.kind === 'dot') b += 1;
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
}

// The strokes she may draw next: the first unfinished stroke in the recorded
// order (`current`) and every other unfinished stroke in its anyOrder group.
export function nextStrokes(char, done) {
  const current = done.indexOf(false);
  if (current === -1) return [];
  return groupOf(char, current).filter((i) => !done[i]);
}

// Every reference she may be drawing now: each next stroke alone, plus its
// joined versions, but never a joined version that covers a finished stroke.
// The current stroke's references come first.
export function candidatesFor(char, done, gap = JOIN_GAP) {
  const out = [];
  for (const k of nextStrokes(char, done)) {
    for (const v of variantsFrom(char.strokes, k, gap)) {
      let free = true;
      for (let i = v.from; i <= v.to; i++) if (done[i]) free = false;
      if (free) out.push(v);
    }
  }
  return out;
}

// Like pickVariant, over every candidate: of those that pass, the lowest error
// wins. If none passes, the result is against the next stroke (alone) whose shape
// she drew most closely in either direction (the one she was trying), the
// current stroke on a tie.
export function pickCandidate(child, candidates, stage = 1, score = scoreStroke, cfg = DEFAULTS) {
  const pick = pickVariant(child, candidates, stage, score);
  if (pick.result.ok || child.length < 2) return pick;
  const c = resample(child, cfg.samples);
  let best = null;
  for (const r of pick.all) {
    if (r.variant.from !== r.variant.to) continue;
    const ref = resample(r.variant.points, cfg.samples);
    const d = Math.min(meanPairDistance(c, ref), meanPairDistance(c, [...ref].reverse()));
    if (!best || d < best.d) best = { d, r };
  }
  return { ...(best ? best.r : pick), all: pick.all };
}

// ---- Stroke plans (Slice 5J) ----
// A character file may list other allowed ways to draw it ("plans": [{ strokes }]),
// beside its default `strokes` (plan 0). Every plan has the same shape. In the
// tracing rounds she may follow any plan: each of her strokes is still checked
// for start, direction and shape against the next stroke of a plan she is
// still following. The default plan is shown until her strokes leave it.

export const planCount = (char) => 1 + (char.plans?.length ?? 0);

// The strokes of plan p (0: the default). Slice 5P: a plan the character does
// not have (a plan number left over from another letter) is the default plan,
// so drawing never fails on it.
export const hasPlan = (char, p) => p === 0 || Boolean(char?.plans?.[p - 1]);
export const planStrokes = (char, p = 0) => (hasPlan(char, p) && p !== 0 ? char.plans[p - 1].strokes : char.strokes);

// Plan p as a character of its own (anyOrder belongs to the default plan only).
export function planChar(char, p = 0) {
  const { plans, anyOrder, ...rest } = char;
  return p === 0 || !hasPlan(char, p) ? { ...rest, ...(anyOrder ? { anyOrder } : {}), strokes: char.strokes } : { ...rest, strokes: planStrokes(char, p) };
}

// ---- Where her touch-down may start (Slice 5P: one rule for every tracing screen) ----
// A dot or a mark is judged at one point (spotOf): her ink is tracked and her
// start checked against that point, within its reach (a mark: markReach and MARK.start; a dot
// or a line: the stage's startRadius). A line: either end of its track (going
// the other way along it counts too, Slice 5J part 2). Before Slice 5P only the
// single-letter rounds did this; the practice and name screens checked a mark's
// two ends, so a tap right on its glowing dot read as a wrong start.
export const trackRef = (v) => (spotOf(v.points) ? [spotOf(v.points)] : v.points);
export const startReach = (v, stage = 1, cfg = DEFAULTS) => (isMarkRef(v.points) ? markReach(stage, cfg) + MARK.start : cfg.stages[stage].startRadius);
export function startsOk(q, candidates, stage = 1, cfg = DEFAULTS) {
  return candidates.some((v) => {
    const ref = trackRef(v);
    const r = startReach(v, stage, cfg);
    return dist(q, ref[0]) <= r || dist(q, ref[ref.length - 1]) <= r;
  });
}

// Every plan, nothing drawn yet: [{ plan, done }] in plan order.
export const startPlans = (char) => Array.from({ length: planCount(char) }, (_, plan) => ({
  plan, done: new Array(planStrokes(char, plan).length).fill(false),
}));

// The plan to show: the first plan she is still following.
export const shownPlan = (alive) => alive[0];

// Every reference she may be drawing now, over the plans she is still following:
// candidatesFor each plan, tagged with its plan. The shown plan's come first.
export function planCandidates(char, alive, gap = JOIN_GAP) {
  return alive.flatMap(({ plan, done }) => candidatesFor(planChar(char, plan), done, gap).map((v) => ({ ...v, plan })));
}

// After a stroke that passed: the plans her strokes still follow, each moved on
// by its best passing reference (betterPass). A plan none of whose next
// references her stroke passes is dropped. When some plan takes the stroke
// forwards, plans that take it only reversed are dropped too.
export function advancePlans(child, char, alive, stage = 1, score = scoreStroke, gap = JOIN_GAP) {
  const out = [];
  for (const { plan, done } of alive) {
    let best = null;
    for (const v of candidatesFor(planChar(char, plan), done, gap)) {
      const r = score(child, v.points, stage);
      if (r.ok && (!best || betterPass(r, best.r))) best = { v, r };
    }
    if (!best) continue;
    const next = [...done];
    for (let i = best.v.from; i <= best.v.to; i++) next[i] = true;
    out.push({ plan, done: next, reversed: best.r.reversed === true });
  }
  const forward = out.filter((p) => !p.reversed);
  return (forward.length > 0 ? forward : out).map(({ plan, done }) => ({ plan, done }));
}
