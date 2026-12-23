// progress.js — pure functions only. No DOM, no storage, no audio.
// Stroke and fail-streak logic for one character, and its practice rounds. Each function takes a
// state and returns a new one; game.js wires it to the screen.

import { startPlans, advancePlans, pickCandidate, planChar, isMarkPart } from './variants.js';

// Every number the game's pacing uses. Tune them by watching her.
export const CONFIG = {
  firstStage: 1,          // a character starts here
  failsForDemo: 2,        // fails in a row on the same stroke before Jugnu demonstrates it (Slice 5U: was 3)
  failsForAssist: 3,      // fails in a row on the same stroke before Jugnu draws it himself (Slice 5U: was 5; never more than 3 tries)
  letterGlowMs: 2000,     // the whole letter glows this long when it is complete
  fadeMs: 500,            // a failed stroke's ink fades out over this long
  demoMs: 750,            // Jugnu flies one stroke this slowly (Slice 5T: twice as fast, was 1500)
  assistMs: 2000,         // Jugnu draws a stroke himself (the assist) this slowly
  trailFadeMs: 600,       // after an assist, Jugnu's glowing trail fades over this long
  hopMs: 400,             // Jugnu hops to a start dot this fast
  sparkleMs: 600,         // the sparkle along a passed stroke lasts this long
  pulseMs: 900,           // the start dot pulses (twice) over this long
  trackGlowMs: 700,       // the track of a stroke glows once over this long
  goodEvery: 2,           // speak a "good" line at most once per this many good strokes
  roundPauseMs: 1100,     // after a round, its light comes on; the next round starts after this long
  // The copy-it round (Slice 5I, src/copy.js).
  copyWaitMs: 2000,       // judge her letter this long after her last lift (unless it is already complete)
  copyDotWaitMs: 4000,    // Slice 10C, Urdu: her body is whole but dots or a mark are still to come: judge after this long (no hint)
  copyHintMs: 5000,       // fewer strokes than the letter needs: after this long Jugnu shows the next one on the card
  copyTries: 3,           // failed copies before the round counts as done with help
  copyDemoMs: 550,        // Jugnu draws one stroke of the model card this fast (Slice 5T: was 1100)
  copyFadeMs: 900,        // after a failed copy, her letter fades out over this long
  faintMs: 350,           // Slice 5O part 2: before a reason shows, her ink goes faint over this long
  // Slice 5J: why a copy failed is shown before her letter fades.
  copySlowMs: 1100,       // not recognizable: Jugnu traces each stroke of the model this slowly (Slice 5T: was 2200)
  copyReasonMs: 2600,     // her letter beside the model, or the size outline, shows this long
  noteMs: 4000,           // a parent-facing line stays this long, then fades
};

const noneDone = (n) => new Array(n).fill(false);
const firstUnfinished = (done) => {
  const i = done.indexOf(false);
  return i === -1 ? done.length : i;
};

// A fresh character at the first stage (the practice round sets the real stage).
export function initialState(strokeCount, cfg = CONFIG) {
  return {
    strokeCount,
    stage: cfg.firstStage,
    done: noneDone(strokeCount), // done[i]: stroke i is finished
    current: 0,       // the first unfinished stroke in the recorded order (Jugnu demonstrates this one)
    streak: 0,        // fails in a row on the current stroke (strokes too short to count are ignored)
    assisted: false,  // Jugnu drew a stroke of this letter
  };
}

export const isStrokeDone = (state, i) => state.done[i] === true;
export const isLetterDone = (state) => state.current >= state.strokeCount;

const markDone = (state, from, to) => {
  const done = [...state.done];
  for (let i = from; i <= to && i < done.length; i++) done[i] = true;
  return { ...state, done, current: firstUnfinished(done) };
};

const nothing = (state) => ({ state, letterDone: false, demo: false, assist: false });

// One lift. `ok` is whether the stroke passed. `from`..`to` are the strokes the
// matched reference covers: one stroke, or several when a joined version matched.
// They default to the current stroke. `counted: false` (a stroke too short to be
// a real try) changes nothing: it never adds to the fail streak.
// The stage never changes here: the practice round sets it.
// Returns { state, letterDone, demo, assist }.
export function applyLift(state, { ok, from = state.current, to = from, counted = true }, cfg = CONFIG) {
  if (isLetterDone(state) || !counted) return nothing(state);
  if (ok) {
    const next = { ...markDone(state, from, to), streak: 0 };
    return { state: next, letterDone: isLetterDone(next), demo: false, assist: false };
  }
  const streak = state.streak + 1;
  if (streak >= cfg.failsForAssist) {
    // Never stuck: Jugnu draws the current stroke himself and it counts as done.
    const next = { ...markDone(state, state.current, state.current), streak: 0, assisted: true };
    return { state: next, letterDone: isLetterDone(next), demo: false, assist: true };
  }
  // 3 or 4 fails in a row: Jugnu demonstrates.
  return { state: { ...state, streak }, letterDone: false, demo: streak >= cfg.failsForDemo, assist: false };
}

// Stroke plans (Slice 5J, src/variants.js): a passed stroke, as the plan now
// shown sees it. `done` is that plan's finished strokes after the stroke (the
// plan may have more or fewer strokes than the one shown before). The streak
// starts again, as after any passed stroke.
// Returns { state, letterDone, demo, assist }, like applyLift.
export function applyPlanPass(state, done) {
  if (isLetterDone(state)) return nothing(state);
  const next = { ...state, strokeCount: done.length, done: [...done], current: firstUnfinished(done), streak: 0 };
  return { state: next, letterDone: isLetterDone(next), demo: false, assist: false };
}

// ---------------------------------------------------------------------------
// One character's tracing, as every tracing screen runs it (Slice 5P)
//
// The single-letter rounds, her name's rounds, the practice page's space 1 and
// her name's practice screen 1 all trace the same way. A trace is
// { id, index, progress, following }: the character it belongs to (`index`:
// its place in her name, else null), its strokes so far (initialState) and the
// stroke plans she may still be following ([{ plan, done }], the first shown).
// Before Slice 5P each screen kept these itself, and the name screens kept the
// last letter's plans for the next letter: M finished in its one-stroke plan
// (plan 2) left "plan 2" for the i, which has none, and drawing the name failed.

export function startTrace(char, stage, cfg = CONFIG) {
  return { id: char.id, index: char.index ?? null, progress: { ...initialState(char.strokes.length, cfg), stage }, following: startPlans(char) };
}

// Does `trace` belong to `char` (the same character at the same place)?
export const traceIsFor = (trace, char) => Boolean(trace && char) && trace.id === char.id && (trace.index ?? null) === (char.index ?? null);

// The plan of `char` the screen shows: the trace's, when the trace is this
// character's; otherwise its default plan. Never fails.
export const shownTraceChar = (trace, char) => planChar(char, traceIsFor(trace, char) ? trace.following[0]?.plan ?? 0 : 0);

// One lift while tracing. points: her stroke (letter units); candidates: what
// planCandidates gave at touch-down; startOk: the touch-down check (startsOk).
// Returns { trace, pick, result, counted, lift }. A passed stroke keeps the
// plans it fits (advancePlans); after 3 misses (Slice 5U) Jugnu draws the shown plan's
// stroke, so from then on she follows that plan. `rules`: the fail streak's
// rules (CONFIG); the practice pages pass PAGE_ONE_RULES, where he never draws it.
export function traceLift(trace, char, { points, candidates, startOk = true, score, cfg, rules = CONFIG }) {
  const stage = trace.progress.stage;
  const pick = pickCandidate(points, candidates, stage, score, cfg);
  let result = pick.result;
  // Too short to be a real try (a tap): logged, but never added to the fail streak.
  // One half of a little ṭ (Slice: mark shapes) is a good start, never a miss.
  const counted = result.reason !== 'too-short' && !isMarkPart(result.reason);
  if ((counted || isMarkPart(result.reason)) && !startOk) result = { ...result, ok: false, reason: 'wrong-start', startOk: false };
  let { following } = trace;
  let lift;
  if (result.ok) {
    following = advancePlans(points, char, following, stage, score);
    if (following.length === 0) following = [{ plan: pick.variant.plan, done: trace.progress.done }]; // cannot happen: the pick passed
    lift = applyPlanPass(trace.progress, following[0].done);
  } else {
    lift = applyLift(trace.progress, { ok: false, counted }, rules);
    if (lift.assist) following = [{ plan: following[0].plan, done: lift.state.done }];
  }
  return { trace: { ...trace, progress: lift.state, following }, pick, result, counted, lift };
}

// One attempt-log entry for a stroke in the tracing rounds. `pick` is
// pickCandidate's answer, `result` its result after the touch-down start check.
// Slice 5J part 2: a stroke traced the other way along the track counts
// (reversed: true, directionOk: false) and is logged as a habit, never a fail.
export function strokeLogEntry({ char, stage, pick, result, variant, counted, assisted, now = new Date() }) {
  return {
    time: now.toISOString(),
    char,
    stage,
    plan: pick.variant.plan, // Slice 5J: which stroke plan the stroke was scored in (0: the default)
    stroke: pick.variant.from,
    variant,
    ok: result.ok,
    reason: result.reason,
    startOk: result.startOk,
    directionOk: result.directionOk,
    shapeOk: result.shapeOk,
    error: Number.isFinite(result.error) ? Number(result.error.toFixed(4)) : null,
    counted,
    assisted, // true: after this try, Jugnu drew the stroke himself
    reversed: result.ok === true && result.reversed === true, // traced the other way; it counts
    habit: result.ok === true && result.reversed === true ? 'direction' : null, // coached after the letter
  };
}

// ---------------------------------------------------------------------------
// Practice rounds
//
// Slice 5K: practising a character is ROUNDS tracing rounds, then the star and
// the find scene. The round sets the stage: the first half Stage 1 (the full
// track and Jugnu's demonstrations), the rest Stage 2 (a thinner track and the
// next start dot); 2 rounds: 1, 2. The stage never drops inside a round.
// A round counts only when she drew every stroke herself: if Jugnu drew one,
// the round starts again. Jugnu's help is that assist, or a demonstration after
// her misses in a Stage 2 round (Stage 1 demonstrations are the lesson).
// A gold star needs a whole practice with no help at all.
//
// The copy-it round (Stage 3, below) is no longer part of a practice: it is
// what a review is, on a later day (src/review.js). Copying from memory a day
// or more after tracing shows what she has kept; straight after tracing it only
// shows what she has just seen.

export const ROUNDS = 2;            // practice rounds per character: 2 to 4
export const MIN_ROUNDS = 2;
export const MAX_ROUNDS = 4;
export const COPY_STAGE = 3;        // the copy-it round's stage (reviews only)

export const roundCount = (n = ROUNDS) =>
  Math.max(MIN_ROUNDS, Math.min(MAX_ROUNDS, Math.round(Number(n)) || MIN_ROUNDS));

// The stage of practice round r (0-based) out of `rounds`: 1 or 2.
export function stageForRound(r, rounds = ROUNDS) {
  const n = roundCount(rounds);
  return r < Math.ceil(n / 2) ? 1 : 2;
}

// Where a character's practice stands: { round (0-based, the one to play), helped }.
// `saved` is what storage gave back (or null); anything odd starts fresh.
export function startRounds(saved, rounds = ROUNDS) {
  const n = roundCount(rounds);
  const ok = Number.isInteger(saved?.round) && saved.round >= 0 && saved.round < n;
  return ok ? { round: saved.round, helped: saved.helped === true } : { round: 0, helped: false };
}

// Slice 5K: practices saved before round 3 moved to reviews. A saved practice
// whose round is `rounds` or more had finished every tracing round (it was
// waiting in the old round 3), so it counts as finished. `all` is td.rounds as
// saved: { [id]: { round, helped } }. Returns [{ id, helped }], in saved order.
export function finishedEarlier(all, rounds = ROUNDS) {
  if (!all || typeof all !== 'object' || Array.isArray(all)) return [];
  const n = roundCount(rounds);
  return Object.entries(all)
    .filter(([, v]) => Number.isInteger(v?.round) && v.round >= n)
    .map(([id, v]) => ({ id, helped: v.helped === true }));
}

// Jugnu helped: no gold star for this practice.
export const markHelp = (rp) => ({ ...rp, helped: true });

// A help in this lift? `stage` is the round's stage, `lift` what applyLift returned.
export const isHelp = (stage, lift) => lift.assist || (lift.demo && stage > 1);

// Every stroke of the round is done. assisted: Jugnu drew one of them.
// Returns { state, repeat, allDone }.
export function finishRound(rp, { assisted }, rounds = ROUNDS) {
  if (assisted) return { state: { ...rp, helped: true }, repeat: true, allDone: false };
  const round = rp.round + 1;
  return { state: { ...rp, round }, repeat: false, allDone: round >= roundCount(rounds) };
}

export const starEarned = (rp) => !rp.helped;

// What each round light shows: 'done', 'now' or 'next'. n lights (a review: 1).
export const roundLights = (rp, n = ROUNDS) =>
  Array.from({ length: Math.max(1, Math.round(Number(n)) || 1) }, (_, i) => (i < rp.round ? 'done' : i === rp.round ? 'now' : 'next'));

// ---------------------------------------------------------------------------
// The copy-it round (Slice 5I; reviews only since Slice 5K)
//
// A review is one copy-it round (Stage 3): she writes the whole letter on
// empty lines beside a model card, and the whole letter is judged (src/copy.js).
// A pass ends the review. A fail lets her try again; after CONFIG.copyTries
// failed copies the review still ends, with help, so she is never stuck.
// The state is { round, helped } as for a practice, with one round.

export const startReview = () => ({ round: 0, helped: false });

// One judged copy. `fails` is the failed copies so far in this round.
// Returns { state, fails, again, allDone, helpedOut }:
//   again: she tries the copy once more; helpedOut: the round ended with help.
export function finishCopy(rp, { ok, fails = 0 }, cfg = CONFIG) {
  if (ok) return { state: { ...rp, round: rp.round + 1 }, fails, again: false, allDone: true, helpedOut: false };
  const n = fails + 1;
  if (n < cfg.copyTries) return { state: rp, fails: n, again: true, allDone: false, helpedOut: false };
  return { state: { ...rp, round: rp.round + 1, helped: true }, fails: n, again: false, allDone: true, helpedOut: true };
}

// ---------------------------------------------------------------------------
// The fading helper in the copy-it round (Slice 5J part 2)
//
// Each character has its own helper level for the copy-it round, kept across
// sittings (td.helper). Since Slice 5K only reviews use it:
//   1  a faint dotted ghost of the letter on the lines, and the first stroke's start dot
//   2  the start dots only
//   3  nothing (the empty lines and the model card)
// Every character starts at level 1. It moves up a level after HELPER.passesUp
// passed copies at its current level without Jugnu's help (no hint during that
// copy), not necessarily in a row. It drops back one level after
// HELPER.failsDown failed copies in a row; the drop takes effect at once, so her
// next try already has more help. A passed copy ends a run of fails. Changing
// level starts both counts again. Shape judging never depends on the level.

export const HELPER = { start: 1, top: 3, passesUp: 2, failsDown: 2 };

// Slice 5U: the help ladder. In a box she writes in on her own (a practice
// page's spaces 2 to 4, her name's screens 2 and 3 letter by letter, a review's
// copy), help grows with each miss and never shrinks: after 1 miss the start
// dots, after 2 the faint dotted letter (helper levels 2 and 1), never less than
// the helper level she already has (`base`, reviews; 3: nothing, the practice
// pages). The third miss counts, with Jugnu's help: her letter stays and he
// traces the letter over it in gold (CONFIG.copyTries).
export const LADDER = [3, 2, 1]; // the helper level after 0, 1 and 2 misses
export const ladderLevel = (misses, base = HELPER.top, ladder = LADDER) =>
  Math.min(base, ladder[Math.max(0, Math.min(misses, ladder.length - 1))]);

// Where a character's helper stands: { level, passes, fails }. `saved` is what
// storage gave back (or null); anything odd starts fresh at level 1.
export function startHelper(saved, h = HELPER) {
  const level = Number.isInteger(saved?.level) && saved.level >= 1 && saved.level <= h.top ? saved.level : null;
  if (level === null) return { level: h.start, passes: 0, fails: 0 };
  const count = (n, max) => (Number.isInteger(n) && n >= 0 && n < max ? n : 0);
  return { level, passes: count(saved.passes, h.passesUp), fails: count(saved.fails, h.failsDown) };
}

// One judged copy. ok: it passed; hinted: Jugnu showed a hint during it.
// Returns the new { level, passes, fails }.
export function applyHelperCopy(state, { ok, hinted = false }, h = HELPER) {
  const s = startHelper(state, h);
  if (ok) {
    if (hinted || s.level >= h.top) return { ...s, fails: 0 };
    const passes = s.passes + 1;
    if (passes >= h.passesUp) return { level: s.level + 1, passes: 0, fails: 0 };
    return { ...s, passes, fails: 0 };
  }
  const fails = s.fails + 1;
  if (fails < h.failsDown) return { ...s, fails };
  if (s.level <= h.start) return { ...s, fails: 0 };
  return { level: s.level - 1, passes: 0, fails: 0 };
}

// ---------------------------------------------------------------------------
// Her name (Slice 9C): the tracing rounds go letter by letter
//
// In the tracing rounds she traces her name one letter at a time, in order. Each
// letter's strokes use the rules above (applyLift, applyPlanPass). When a letter
// is finished and Jugnu drew one of its strokes, only that letter is traced
// again, once (the round does not start again). If Jugnu helps a second time,
// the letter counts with help, so she is never stuck. Any help means no gold star.
// The state: { letter (the one to trace now), done: [bool], retraced: [bool] }.

export const startNameRound = (n) => ({ letter: 0, done: noneDone(n), retraced: noneDone(n) });

// Letter `letter` is finished. assisted: Jugnu drew one of its strokes.
// Returns { state, again, roundDone }: again: trace this letter once more.
export function finishNameLetter(np, { assisted }) {
  const i = np.letter;
  if (assisted && !np.retraced[i]) {
    const retraced = [...np.retraced];
    retraced[i] = true;
    return { state: { ...np, retraced }, again: true, roundDone: false };
  }
  const done = [...np.done];
  done[i] = true;
  const letter = firstUnfinished(done);
  return { state: { ...np, done, letter }, again: false, roundDone: letter >= done.length };
}

// How long the copy round waits before judging a letter that does not pass yet
// (src/copy.js copyStatus 'judge-soon'): longer while an Urdu letter's dots are still to come (Slice 10C).
export const copyWaitFor = (status, config = CONFIG) => (status.wait === 'dots' ? config.copyDotWaitMs : config.copyWaitMs);
