// Slice 5P: a model of every tracing screen's flow, for the tests. Not a test file itself.
//
// Each screen (src/game.js, name-game.js, practice-game.js, name-practice-game.js)
// runs its tracing through the same pure steps: progress.js startTrace,
// traceLift and shownTraceChar, variants.js planCandidates and startsOk, and its
// round rules (finishRound, finishNameLetter, finishTrace, judgeSpace). These
// helpers drive those steps exactly as the screens do, in the same order, so a
// letter that cannot finish, a step that throws (the M-in-her-name bug: the next
// letter drawn with the finished letter's plan), or a next step that never comes
// shows up here as a rescue (src/rescue.js), and the tests fail on any rescue.
//
// tests/flow.test.js checks that the screens really call these steps.

import { readFileSync } from 'node:fs';
import { planCandidates, planCount, planStrokes, startsOk, scoreMark, markCentre } from '../src/variants.js';
import {
  startTrace, traceLift, shownTraceChar, finishRound, startRounds, stageForRound, roundCount, ROUNDS,
  startNameRound, finishNameLetter,
} from '../src/progress.js';
import { createRescue } from '../src/rescue.js';
import { DEFAULTS, withMinLeeway } from '../src/geometry.js';
import { practiceLayout, startPage, finishTrace, judgeSpace, isPageDone, toSpace, scoreSpace, finishNameTrace, scoreNameScreen } from '../src/practice.js';
import { placeInSlots, nameLayout, nameWidth, nameSlots } from '../src/name.js';
import { compareIds } from '../src/copy.js';
import { nameCompareIds } from '../src/name-copy.js';
import { charFile } from '../src/session.js';

export const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
export const MANIFEST = JSON.parse(read('data/chars/index.json'));
export const load = (id) => JSON.parse(read(`data/chars/${charFile(id)}.json`));
export const SCREENS = [[1280, 626], [1280, 800]];
export const TRACE_STAGE = 1; // the practice pages' screen or space 1

// Her stroke for one stroke of a plan, as she traces it well: a line along its
// track, a dot as a tap, a mark as a tap at its middle (from round 2 the little
// ṭ is drawn in its own shape, Slice 5P).
export function herStroke(s, stage = 1) {
  if (s.kind === 'dot') return [s.points[0]];
  if (s.kind === 'mark') return stage >= 2 && s.part === 'small ṭ' ? s.points : [markCentre(s.points)];
  return s.points;
}

// A rescue that counts what it would have done (it never waits: the model is synchronous).
export function countingRescue(screen) {
  const fired = [];
  const timers = { setTimeout: () => 0, clearTimeout: () => {} };
  let about = { screen, char: '', plan: 0 };
  const rescue = createRescue({ about: () => about, record: (e) => fired.push(e), timers });
  return { rescue, fired, setAbout: (a) => { about = { screen, ...a }; } };
}

// One step of a screen, guarded as the screens guard theirs: a throw is a rescue.
function step(r, name, fn) {
  try {
    return fn();
  } catch (e) {
    r.rescue.fail(name, e, () => {});
    return undefined;
  }
}

// Trace one character until it is finished. strokes(k, trace): her k-th try.
// Returns { done, tries, assisted }. maxTries: a bound well past 5 misses a stroke.
export function traceLetter(char, trace, strokes, { score = scoreMark, cfg = DEFAULTS, maxTries = 400, onLift = () => {} } = {}) {
  let t = trace;
  for (let k = 0; k < maxTries; k++) {
    const points = strokes(k, t);
    const candidates = planCandidates(char, t.following);
    const startOk = startsOk(points[0], candidates, t.progress.stage, cfg);
    const out = traceLift(t, char, { points, candidates, startOk, score: (c, ref, st) => score(c, ref, st, cfg), cfg });
    t = out.trace;
    onLift(out);
    if (out.lift.letterDone) return { done: true, tries: k + 1, trace: t, assisted: t.progress.assisted };
  }
  return { done: false, tries: maxTries, trace: t };
}

// Her tries for a plan, traced well, one stroke after another.
export const planTries = (char, plan) => (k, t) => herStroke(planStrokes(char, plan)[Math.min(k, planStrokes(char, plan).length - 1)], t.progress.stage);

// ---- the single-letter rounds (game.js) ----
export function singleRounds(char, tries, opts = {}) {
  const r = countingRescue('trace');
  let rp = startRounds(null);
  const rounds = roundCount(ROUNDS);
  let guardRounds = 0;
  while (guardRounds++ < 10) {
    const trace = startTrace(char, stageForRound(rp.round, rounds));
    r.setAbout({ char: char.id, plan: trace.following[0].plan });
    const t = traceLetter(char, trace, tries(rp.round), opts);
    if (!t.done) { r.rescue.fail('letter never finished', null, () => {}); break; }
    // endRound: redraw the round's last plan, then the next round (or the end).
    step(r, 'round-end', () => shownTraceChar(t.trace, char));
    const f = finishRound(rp, { assisted: t.assisted }, rounds);
    rp = f.state;
    if (f.allDone) return { done: true, fired: r.fired };
  }
  return { done: false, fired: r.fired };
}

// ---- her name's rounds (name-game.js) and her name practice page's screen 1 ----
// letters: placed letters (placeInSlots). tries(round, i): her tries for letter i.
export function nameTracing(placed, stageFor, tries, { cfg = DEFAULTS, rounds = 1, screen = 'name' } = {}) {
  const r = countingRescue(screen);
  for (let round = 0; round < rounds; round++) {
    let np = startNameRound(placed.length);
    let trace = startTrace(placed[0], stageFor(round));
    let guard = 0;
    while (np.letter < placed.length && guard++ < placed.length * 3) {
      const cur = placed[np.letter];
      r.setAbout({ char: `name ${cur.id}`, plan: trace.following[0].plan });
      const t = traceLetter(cur, trace, tries(round, np.letter), { cfg });
      if (!t.done) { r.rescue.fail('letter never finished', null, () => {}); return { done: false, fired: r.fired }; }
      const f = finishNameLetter(np, { assisted: t.assisted });
      np = f.state;
      // endLetter: the next letter's own trace first (or this letter again), then the whole name is redrawn.
      if (f.again) trace = startTrace(cur, stageFor(round));
      else if (!f.roundDone) trace = startTrace(placed[np.letter], stageFor(round));
      else trace = t.trace;
      step(r, 'redraw', () => placed.forEach((c) => shownTraceChar(trace, c).strokes.forEach((s) => s.points[0][0])));
    }
    if (np.letter < placed.length) r.rescue.fail('name round never finished', null, () => {});
  }
  return { done: r.fired.length === 0, fired: r.fired };
}

// ---- the practice page (practice-game.js) ----
// tries: her tries for space 1; copyPlan: the plan she writes spaces 2 and 3 in.
export function practicePage(char, tries, { screen: [w, h] = SCREENS[0], copyPlan = 0, others = [] } = {}) {
  const r = countingRescue('practice');
  const layout = practiceLayout(w, h, char, undefined, { rtl: char.direction === 'rtl' });
  const cfg = withMinLeeway(DEFAULTS, layout.unit);
  let page = startPage();
  const trace = startTrace(char, TRACE_STAGE);
  r.setAbout({ char: char.id, plan: 0 });
  const t = traceLetter(char, trace, tries, { cfg });
  if (!t.done) { r.rescue.fail('space 1 never finished', null, () => {}); return { done: false, fired: r.fired }; }
  step(r, 'trace-end', () => shownTraceChar(t.trace, char));
  page = finishTrace(page, { assisted: t.assisted }).state;
  const copies = [];
  let guard = 0;
  while (!isPageDone(page) && guard++ < 12) {
    const k = page.space;
    const strokes = planStrokes(char, copyPlan).map((s) => toSpace(s.kind === 'dot' ? [s.points[0]] : s.points, k, layout.shifts));
    const result = step(r, 'judge', () => scoreSpace(strokes, char, k, layout.shifts, { others }));
    if (!result) break;
    copies.push({ space: k, ok: result.ok, reason: result.reason });
    page = judgeSpace(page, { ok: result.ok }).state;
  }
  if (!isPageDone(page)) r.rescue.fail('page never finished', null, () => {});
  return { done: r.fired.length === 0, fired: r.fired, copies, page };
}

// ---- her name's practice page: screen 1 traced, screens 2 and 3 written ----
// tries(i, letter): her tries for placed letter i.
export function namePracticePage(ids, tries, { screen: [w, h] = SCREENS[0] } = {}) {
  const loaded = ids.map(load);
  const placed = placeInSlots(loaded);
  const layout = nameLayout(w, h, nameWidth(placed));
  const cfg = withMinLeeway(DEFAULTS, layout.unit);
  const traced = nameTracing(placed, () => TRACE_STAGE, (_, i) => tries(i, placed[i]), { cfg, screen: 'name-practice' });
  if (!traced.done) return traced;
  const r = countingRescue('name-practice');
  let page = finishNameTrace(startPage(), placed.map(() => ({ helped: false }))).state;
  const slots = nameSlots(placed);
  const byId = new Map();
  const othersOf = (id) => nameCompareIds(id).filter((x) => MANIFEST.includes(x)).map((x) => byId.get(x) ?? byId.set(x, load(x)).get(x));
  let guard = 0;
  while (!isPageDone(page) && guard++ < 12) {
    const strokes = placed.flatMap((c) => c.strokes.map((s) => (s.kind === 'dot' ? [s.points[0]] : s.points)));
    const result = step(r, 'judge', () => scoreNameScreen(strokes, placed, loaded, { othersOf, slots }));
    if (!result) break;
    page = judgeSpace(page, { ok: result.ok }).state;
  }
  if (!isPageDone(page)) r.rescue.fail('page never finished', null, () => {});
  return { done: r.fired.length === 0, fired: r.fired };
}

export const othersFor = (char) => compareIds(char.id).filter((id) => id !== char.id && MANIFEST.includes(id)).map(load);
export { planCount, planStrokes, placeInSlots };
