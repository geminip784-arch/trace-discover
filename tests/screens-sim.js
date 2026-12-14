// Slice 5P: a model of every tracing screen's flow, for the tests. Not a test file itself.
//
// Each screen (src/game.js, name-game.js, practice-pages.js) runs its tracing
// through the same pure steps: progress.js startTrace, traceLift and
// shownTraceChar, variants.js planCandidates and startsOk, and its round rules
// (finishRound, finishNameLetter; the practice pages: src/practice.js). These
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
import {
  startPractice, finishPage, nextPage, guidePoints, coverage, coverageReach, COVERAGE, PAGE_ONE_RULES,
} from '../src/practice.js';
import { spaceLetters, placeLetters, nameLayout, nameWidth } from '../src/name.js';
import { writingLayout } from '../src/render.js';
import { compareIds } from '../src/copy.js';
import { charFile } from '../src/session.js';

export const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
export const MANIFEST = JSON.parse(read('data/chars/index.json'));
export const load = (id) => JSON.parse(read(`data/chars/${charFile(id)}.json`));
export const SCREENS = [[1280, 626], [1280, 800]];
export const TRACE_STAGE = 1; // the practice pages' page 1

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
// rules: the fail streak's rules (the practice pages' page 1: PAGE_ONE_RULES, no assist).
export function traceLetter(char, trace, strokes, { score = scoreMark, cfg = DEFAULTS, maxTries = 400, onLift = () => {}, rules } = {}) {
  let t = trace;
  for (let k = 0; k < maxTries; k++) {
    const points = strokes(k, t);
    const candidates = planCandidates(char, t.following);
    const startOk = startsOk(points[0], candidates, t.progress.stage, cfg);
    const out = traceLift(t, char, { points, candidates, startOk, score: (c, ref, st) => score(c, ref, st, cfg), cfg, ...(rules ? { rules } : {}) });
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

// ---- her name's rounds (name-game.js) and the practice pages' page 1 ----
// letters: placed letters (spaceLetters). tries(round, i): her tries for letter i.
export function nameTracing(placed, stageFor, tries, { cfg = DEFAULTS, rounds = 1, screen = 'name', rules } = {}) {
  const r = countingRescue(screen);
  for (let round = 0; round < rounds; round++) {
    let np = startNameRound(placed.length);
    let trace = startTrace(placed[0], stageFor(round));
    let guard = 0;
    while (np.letter < placed.length && guard++ < placed.length * 3) {
      const cur = placed[np.letter];
      r.setAbout({ char: `name ${cur.id}`, plan: trace.following[0].plan });
      const t = traceLetter(cur, trace, tries(round, np.letter), { cfg, rules });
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

// ---- the practice pages (practice-pages.js) ----
// Page 1 traced letter by letter (Jugnu never draws a stroke for her:
// PAGE_ONE_RULES), page 2 her strokes over the faint guide (done once they cover
// COVERAGE.share of it), page 3 free writing (done when she taps done).
// ids: the character, or her name's letters (`name`: true). tries(i, letter):
// her page 1 tries for letter i; guideStrokes(placed): her strokes on page 2.
export function practicePages(ids, tries, { screen: [w, h] = SCREENS[0], name = false, guideStrokes } = {}) {
  const loaded = ids.map(load);
  const placed = name ? spaceLetters(loaded) : placeLetters(loaded);
  const layout = name ? nameLayout(w, h, nameWidth(placed)) : writingLayout(w, h, loaded[0], false).layout;
  const cfg = withMinLeeway(DEFAULTS, layout.unit);
  const r = countingRescue(name ? 'name-practice' : 'practice');
  let state = startPractice();
  // Page 1.
  const traced = nameTracing(placed, () => TRACE_STAGE, (_, i) => tries(i, placed[i]), { cfg, screen: name ? 'name-practice' : 'practice', rules: PAGE_ONE_RULES });
  if (!traced.done) return { done: false, fired: traced.fired, pages: 0 };
  state = nextPage(finishPage(state));
  // Page 2.
  const mine = (guideStrokes ?? ((p) => p.flatMap((c) => c.strokes.map((s) => herStroke(s)))))(placed);
  const covered = step(r, 'cover', () => coverage(mine, guidePoints(placed), coverageReach(layout.unit)));
  if (!(covered >= COVERAGE.share)) return { done: false, fired: r.fired, pages: 1, covered };
  state = nextPage(finishPage(state));
  // Page 3: she taps done.
  state = finishPage(state);
  return { done: r.fired.length === 0 && state.page === 3 && state.done, fired: r.fired, pages: 3, covered };
}

export const othersFor = (char) => compareIds(char.id).filter((id) => id !== char.id && MANIFEST.includes(id)).map(load);
export { planCount, planStrokes, spaceLetters };
