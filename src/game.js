// game.js — wires progress, variants and scoring to the screen for one character.
// Rules it keeps (CLAUDE.md): no text, never red, never a buzzer, never erase the
// whole letter, never snap her ink. Nothing animates and nothing plays while her
// finger is down: while she traces, a touch-down stops Jugnu, effects, fades and
// speech at once; while Jugnu draws a stroke or the letter glows, a touch-down
// pauses everything and her lift lets it carry on.
//
// Slice 5B: practice rounds (src/progress.js). Each round is the whole letter
// at its round's stage: full track and Jugnu's demonstrations, then a thinner
// track with the next start dot. Every finished round is saved per character,
// so she resumes at the same round. After the last one the letter glows, a
// chime plays, then onDone({ id, star, ... }) hands back to the shell: star is
// true when no round needed Jugnu's help.
//
// Slice 5K: a practice is the two tracing rounds only. The copy-it round below
// is what a review is, on a later day.
//
// Screen size: everything she draws is kept in letter units, and every change of
// size (rotation, the browser bar, split screen) redraws the guide, the track, her
// ink, the effects and Jugnu from those units. pause() and resume() hold the game
// while the tablet is upright; her place, round and strokes are kept.
//
// Slice 5I: the copy-it round (reviews only since Slice 5K). The lines are empty and the
// finished letter sits on a small model card at their right end, with a numbered
// start dot and an arrow on every stroke. Jugnu draws it once on the card, then
// she writes the whole letter anywhere on the lines. It is judged as a whole
// (src/copy.js) once she has drawn enough strokes, or CONFIG.copyWaitMs after her
// last lift when fewer strokes make the whole letter joined. (Slice 5O: at once
// only when it passes; a whole letter that would fail waits CONFIG.copyWaitMs,
// so she can undo a slip.) If she stops part
// way, after CONFIG.copyHintMs Jugnu shows the next stroke on the card (a hint,
// not a fail). A fail: her letter fades and Jugnu draws, on the card, the stroke
// that went wrong (all of it when the size was wrong); she tries again. After
// CONFIG.copyTries failed copies the round counts as done, with help (no star).
//
// Slice 5I part 2: a review (`review: true`) is the copy-it round. It shows
// one round light, and never reads, saves or clears her saved practice rounds.
// onDone also reports the sitting, for the review schedule and the practice-more
// list (src/review.js): { id, star, helped, failedCopies, wrongStarts, mirrored, review }.
//
// Slice 5J: stroke plans and shape judging.
// - The tracing rounds accept any allowed stroke plan (src/variants.js): the
//   default plan is shown until her strokes leave it, then her plan's track,
//   start dots and help follow. Each stroke is still checked for start,
//   direction and shape.
// - The copy-it round is judged by shape (src/copy.js). Start points, direction
//   and order never fail a copy: when they differ from the default plan Jugnu
//   replays the usual way once on the card; a mirrored letter passes and Jugnu
//   shows it the right way round once.
// - A failed copy shows why before her letter fades: her letter beside the model
//   with the part she missed glowing, a dashed outline at the right size, Jugnu
//   drawing the missing part, or Jugnu tracing the whole model slowly.
// - A short parent-facing line (src/notes.js) at the top says what the app saw.
//
// Slice 5J part 2: frustration fixes.
// - The copy-it round has a fading helper on the lines (src/progress.js
//   HELPER, saved per character in td.helper): level 1 a
//   faint dotted ghost and the first start dot, level 2 the start dots of the
//   plan her strokes read as, level 3 nothing. Every copy entry logs its level.
// - The tracing rounds: a stroke traced along the track the other way (from its far
//   end) counts (src/variants.js scoreEitherWay). Her ink keeps glowing. It is
//   logged as a habit, and after the letter Jugnu flies it the usual way once.
//
// Slice 5O: undo one stroke (src/undo.js; the shell's undo button calls undo()).
// Rounds 1 and 2: her last stroke that counted goes, with what it scored (the
// stroke is not done again, its start dot and Jugnu's perch come back). The
// copy round: her last stroke goes, and the judging wait (or the hint wait) is
// cancelled: nothing is judged until her next stroke; only the hint comes back.
// A finished round, a judged copy and a stroke Jugnu drew are never undone.

import {
  drawLines, linesFor, penOf, drawStageTrack, createInk, createFx, letterToPx, pxToLetter, writingLayout,
  START_DOT_RADIUS, trackLook, drawModelCard, CARD, drawCopyHelper, markPath, INK,
  setLook, TAIL_LINE, URDU_EXTENT, leftRoom, rightRoom,
} from './render.js';
import { boardFor, pageOnBoard, boardRoom, cardOnBoard, writingRoom } from './board.js';
import { createMarkZoom, zoomFor, zoomPart, zoomLayout, zoomBoard, zoomEdges, besideMark } from './mark-zoom.js';
import { teeParts } from './mark-shape.js';
import { mountBoard, placeNote } from './board-view.js';
import { trackSinglePointer } from './input.js';
import { DEFAULTS, createLiveTracker, withPen } from './geometry.js';
import {
  variantLabel, planCandidates, startPlans, planStrokes, planChar, scoreMark, trackRef, startsOk, markRings, isMarkRef, isMarkPart, withParts,
} from './variants.js';
import {
  CONFIG, ROUNDS, COPY_STAGE, initialState, roundCount, stageForRound,
  startRounds, startReview, markHelp, isHelp, finishRound, starEarned, roundLights, finishCopy,
  startHelper, applyHelperCopy, strokeLogEntry, copyWaitFor, traceLift, ladderLevel,
} from './progress.js';
import { createRescue } from './rescue.js';
import { strokeChecked, coverageReach } from './practice.js';
import { scoreCopy, copyStatus, copyLogEntry, copyShow, compareIds, boxOf, refBox, positionLines, modelOverHers } from './copy.js';
import { traceNote, copyNote } from './notes.js';
import {
  logAttempt, readAttempts, readProfile, readRounds, saveRounds, clearRounds, readHelper, saveHelper, logRescue, saveTry,
} from './storage.js';
import { speak, unlock, hush, chime, letterChime, setProfile } from './audio.js';
import { createJugnu, restingSpot } from './jugnu.js';
import { STAR } from './art.js';
import { createDemoSkip, waitOrSkip } from './demo-skip.js';
import { createDebugPanel, createCopyAttemptsButton } from './debug.js';
import { canLoad, charFile } from './session.js';
import { isShape, shapeChar } from './shapes.js';
import { EMPTY_UNDO, pushUndo, popUndo, canUndo, undoLogEntry } from './undo.js';

// Width of Jugnu's glowing trail when he draws a stroke himself, in line units.
const GUIDE_WIDTH = 0.045; // Slice 5T: where a part she left out goes on her letter (a dashed gold line)
const TRAIL_WIDTH = 0.16;
// Width of a guide line's gold glow when her lowercase letter is not where it belongs (Slice 9A), in line units.
const LINE_GLOW_WIDTH = 0.03;
// Width of the glow on the half of a little ṭ still to come, in line units of her pen.
const HALF_GLOW_WIDTH = 0.05;
// Width of the whole-letter glow at the end, in line units (its halo is 1.6 times this).
// Like every drawn width, it never comes from the scoring tolerance.
const LETTER_GLOW_WIDTH = 0.12;
// Width of Jugnu's trail on the model card, in the card's own line units.
const CARD_TRAIL_WIDTH = 0.2;
// Her ink in the copy round: always full and glowing (nothing is judged until she has finished).
const PLAIN_INK = { dim: false, glow: true };

// Only ids in the manifest are ever requested. A shape has no file (src/shapes.js).
export async function loadChar(id, manifest) {
  if (isShape(id)) return shapeChar(id);
  if (!canLoad(id, manifest)) return null;
  try {
    const res = await fetch(`data/chars/${encodeURIComponent(charFile(id))}.json`);
    if (!res.ok) return null;
    const char = await res.json();
    return Array.isArray(char?.strokes) && char.strokes.length > 0 ? char : null;
  } catch {
    return null;
  }
}

// Every running animation on the page (effects, pictures, ink fades): pause them
// all while her finger is down, and play them again when she lifts.
export function pauseAnimations() {
  const paused = [];
  for (const a of document.getAnimations?.() ?? []) {
    if (a.playState === 'running') {
      a.pause();
      paused.push(a);
    }
  }
  return () => { for (const a of paused) a.play(); };
}

// Plays one character. els: { area, lines, ink, fx, jugnu, rounds }.
// Returns { stop() }: stop() ends everything at once (the home button).
// A character that cannot be loaded gives an empty screen; only the debug panel says why.
export async function startGame(els, { charId, manifest = [], debugOn = false, review = false, onDone = () => {} }) {
  const char = await loadChar(charId, manifest);
  const rtl = char.direction === 'rtl'; // an Urdu letter (Slice 10D): Jugnu perches to the right of start dots
  if (!char) {
    const panel = debugOn ? createDebugPanel(0) : null;
    panel?.message(canLoad(charId, manifest) ? `No file for ${charId}` : `${charId} is not in data/chars/index.json`);
    return { stop: () => panel?.remove() };
  }

  const strokes = char.strokes; // the default plan: the model card and Jugnu's first demonstrations
  // PR E (E3): the rounds are written on the clay blackboard (chalk) or the takhti
  // (ink), standing in the soft Learn room, as the practice pages are (src/board-view.js).
  const kind = boardFor(char.script === 'urdu' ? 'urdu' : 'latin');
  setLook(kind);
  const boardView = mountBoard(els.area, kind);
  const allPts = (char.plans ?? [strokes]).flat().flatMap((st) => st.points ?? []).concat(strokes.flatMap((st) => st.points));
  const letterBox = [
    Math.min(0, ...allPts.map((q) => q[0])), Math.min(...allPts.map((q) => q[1])),
    Math.max(char.width, ...allPts.map((q) => q[0])), Math.max(...allPts.map((q) => q[1])),
  ];
  const lineYs = char.script === 'urdu' ? [URDU_EXTENT.top, URDU_EXTENT.bottom] : [0, isShape(char.id) ? 1 : TAIL_LINE]; // no tail line under a shape: it fills the board
  // The copy round compares her letter with the board's other characters (and look-alikes).
  const others = (await Promise.all(compareIds(char.id).filter((id) => id !== char.id).map((id) => loadChar(id, manifest)))).filter(Boolean);
  const ink = createInk(els.ink);
  const fx = createFx(els.fx);
  let layout = null;
  let offset = 0;
  const toPx = (p) => letterToPx(layout, offset)(p);
  const jugnu = createJugnu(els.jugnu, (p) => (layout ? toPx(p) : [0, 0]), { rtl, avoid: markRings(char) }); // Slice 10G: clear of آ's madd
  const debug = debugOn ? createDebugPanel(strokes.length) : null;
  const removeCopyButton = debugOn ? createCopyAttemptsButton(() => readAttempts()) : null;

  setProfile(readProfile());
  // A practice: the tracing rounds. A review: one copy-it round, which saves nothing to td.rounds.
  const rounds = review ? 1 : roundCount(ROUNDS);
  let rp = review ? startReview() : startRounds(readRounds(char.id), rounds); // { round, helped }
  const keepRounds = (fn) => { if (!review) fn(); };
  // This sitting, for the practice-more list: judged copies that failed, and wrong starts.
  const sitting = { failedCopies: 0, wrongStarts: 0, mirrored: 0 };
  const freshRound = () => ({ ...initialState(strokes.length), stage: review ? COPY_STAGE : stageForRound(rp.round, rounds) });
  let progress = freshRound();
  // The stroke plans her strokes still follow this round ([{ plan, done }]); the first is shown.
  let following = startPlans(char);
  const shown = () => following[0];
  const planNow = () => planStrokes(char, shown().plan);
  let written = [];    // this round's passed strokes, for the parent's progress page (src/last-tries.js)
  let goodStrokes = 0; // passed strokes so far: a "good" line is said once per CONFIG.goodEvery
  // What a touch does now:
  // 'trace'  she draws a stroke and it is scored
  // 'held'   Jugnu is drawing a stroke, or the letter glows: a touch pauses it
  // 'done'   the letter is finished and the shell takes over: touches do nothing
  let phase = 'trace';
  let alive = true;    // false once stop() ran: async steps give up
  let attempt = null;  // the stroke her finger is drawing now
  let holding = null;  // while a finger holds a 'held' phase: how to resume
  let turned = null;   // while the tablet is upright (pause()): how to carry on
  let card = null;     // the copy round's model card for this screen size (render.js modelCard), else null
  let copy = null;     // the copy round: { strokes (her letter, letter units), ids (ink ids), fails, hinted }
  // The copy round's fading helper for this character: { level, passes, fails } (src/progress.js).
  let helper = startHelper(readHelper(char.id));
  // The plan her copy strokes read as so far, and its strokes she has drawn (the helper's dots follow it).
  let helperRead = { plan: 0, done: null };
  // Slice 5U: the help ladder. Each failed copy in this round gives more help at
  // once (start dots, then the dotted letter), never less than her helper level.
  const shownLevel = () => ladderLevel(copy?.fails ?? 0, helper.level);
  let overHers = null; // after a third miss: the letter Jugnu traced in gold over hers (letter units)
  // Rounds 1 and 2: strokes she traced the other way this round (reference paths, the usual way).
  let reversedStrokes = [];
  // The first half of a little ṭ (its stick or its loop), waiting for the other: { id, points }.
  let half = null;
  // A small Urdu mark is drawn close up (src/mark-zoom.js): `near`, the mark the page is on (or going to or from).
  let near = null;
  const zoom = createMarkZoom(() => { if (alive) applyLayout(); });
  // Slice 5O: her strokes she may take back (src/undo.js), last on top.
  let undoList = EMPTY_UNDO;
  const isCopy = () => review;
  // Slice 5P: the stuck-screen safety net (src/rescue.js). Armed when a round or
  // the letter has finished; the next start dot (beginStroke) disarms it.
  const rescue = createRescue({
    about: () => ({ screen: 'trace', char: char.id, plan: following[0]?.plan ?? 0 }),
    record: logRescue,
    onRescue: (e) => debug?.message?.(`Rescued: ${e.step}${e.error ? ` (${e.error})` : ''}`),
  });
  // Run an async step; if it throws, the safety net moves her on at once.
  const guard = (step, fn, recover) => Promise.resolve().then(fn).catch((e) => {
    if (alive) rescue.fail(step, e, recover);
  });

  // Slice 5T: the tolerances at her pen's size (withPen: an Urdu letter is drawn at its own scale, the pen as before).
  let cfg = DEFAULTS;
  const stageCfg = () => cfg.stages[progress.stage];
  // The stroke Jugnu demonstrates: the first unfinished one of the shown plan.
  const ref = () => planNow()[progress.current].points;
  const startDot = () => ref()[0];
  const home = () => restingSpot(layout, offset, undefined, rtl); // Slice 5O part 2: in the button column, under undo
  const bandWidth = () => trackLook(progress.stage).band * penOf(layout);

  // Delayed steps. While she traces, a touch-down cancels them all; while a
  // 'held' phase plays, a touch-down pauses them and her lift resumes them.
  const timers = new Set();
  function later(fn, ms) {
    const t = { fn, remaining: ms, due: 0, handle: 0 };
    const arm = () => {
      t.due = performance.now() + t.remaining;
      t.handle = setTimeout(() => { timers.delete(t); fn(); }, t.remaining);
    };
    t.arm = arm;
    arm();
    timers.add(t);
  }
  const wait = (ms) => new Promise((resolve) => later(resolve, ms));

  // Slice 5T: her touch during a demonstration stops it at once (src/demo-skip.js)
  // and her stroke starts from that touch as soon as she may write.
  let waiting = null; // her finger, down during a demonstration: its latest point
  const demos = createDemoSkip(() => { jugnu.stop(); jugnu.restAt(home()); fx.clear(); });
  // She may write now. A finger already down (it stopped a demonstration) starts
  // its stroke once everything else this moment has run (a next stroke's set-up).
  function toTrace() {
    phase = 'trace';
    if (!waiting) return;
    queueMicrotask(() => {
      if (!waiting || phase !== 'trace' || attempt || !alive) return;
      const p = waiting;
      waiting = null;
      startStroke(p);
    });
  }
  function cancelLater() {
    for (const t of timers) clearTimeout(t.handle);
    timers.clear();
  }
  function pauseLater() {
    const now = performance.now();
    for (const t of timers) {
      clearTimeout(t.handle);
      t.remaining = Math.max(0, t.due - now);
    }
  }
  function resumeLater() {
    for (const t of timers) t.arm();
  }

  function updateDebug() {
    if (!debug) return;
    const { stage, streak, assisted } = progress;
    if (card) {
      debug.status(`${char.id}  round ${rp.round + 1}/${rounds}  copy it  helper ${helper.level} (passes ${helper.passes}, fails ${helper.fails})  failed copies ${copy?.fails ?? 0}/${CONFIG.copyTries}  help ${rp.helped ? 'yes (no star)' : 'no'}`, -1);
      return;
    }
    debug.status(`${char.id}  round ${rp.round + 1}/${rounds}  stage ${stage}  streak ${streak}  assisted ${assisted ? 'yes' : 'no'}  help ${rp.helped ? 'yes (no star)' : 'no'}`, progress.current);
  }

  // The round lights, top right: done, now, to come. `lit` lights one up.
  function drawLights(lit = -1) {
    if (!els.rounds) return;
    // A review shows its one round's light.
    // PR E (E3): the practice pages' clay stars, one per round, in a column at the top right.
    els.rounds.classList.add('stars');
    els.rounds.replaceChildren(...roundLights(rp, rounds).map((k, i) => {
      const el = document.createElement('i');
      el.className = `rl st ${k}${i === lit ? ' lit' : ''}`;
      el.innerHTML = STAR;
      return el;
    }));
    els.rounds.hidden = false;
  }

  function redraw() {
    drawLines(els.lines, layout, linesFor(char));
    if (card) {
      drawModelCard(els.lines, layout, card, char);
      if (overHers) {
        let i = 0;
        const gold = { ...char, strokes: char.strokes.map((st) => (st.kind === 'line' && overHers[i] ? { ...st, points: overHers[i++] } : st)) };
        drawStageTrack(els.lines, layout, gold, offset, { stage: 1, done: gold.strokes.map(() => true), markers: false });
        return;
      }
      drawCopyHelper(els.lines, layout, planChar(char, helperRead.plan), offset, { level: shownLevel(), done: helperRead.done });
      return;
    }
    drawStageTrack(els.lines, layout, planChar(char, shown().plan), offset, {
      stage: progress.stage,
      done: progress.done,
    });
  }

  // ---- the parent-facing line (src/notes.js), small, at the top ----
  let noteTimer = 0;
  function showNote(text) {
    if (!els.note) return;
    clearTimeout(noteTimer);
    if (!text) {
      els.note.classList.remove('on');
      return;
    }
    els.note.textContent = text;
    els.note.hidden = false;
    els.note.classList.add('on');
    noteTimer = setTimeout(() => els.note.classList.remove('on'), CONFIG.noteMs);
  }

  // The writing area's own size (it fills the screen), so the browser bar
  // showing or hiding is always seen.
  function applyLayout() {
    const w = els.area.clientWidth || window.innerWidth;
    const h = els.area.clientHeight || window.innerHeight;
    // The lines (a wide character gets smaller ones), the letter's place and, in
    // the copy round, the model card, with the writing lines stopping short of it
    // (src/render.js writingLayout; tests/lights.test.js uses the same).
    // PR E (E3): laid out as before for a screen of the board's surface shape,
    // then put on the surface as one (src/board.js pageOnBoard); the copy round's
    // model card moves with it (cardOnBoard). The rules read the same line units.
    const room = boardRoom(w, h);
    const raw = (vw, vh) => {
      const r = writingLayout(vw, vh, char, isCopy());
      return { layout: r.card ? { ...r.layout, card: r.card } : r.layout, offset: r.offset };
    };
    const placed = pageOnBoard(kind, w, h, raw, { letters: letterBox, ys: lineYs, ...writingRoom(h), room });
    placeNote(els.note, placed.board, h, placed.layout.top);
    ({ layout, offset, card } = cardOnBoard(placed.layout, placed.offset));
    let { board } = placed;
    const pen = penOf(layout);
    const full = near && zoom.amount() > 0 ? zoomFor(near, layout, offset, w, h, zoomEdges(w, h, leftRoom(h), rightRoom(h))) : null;
    if (full) {
      const z = zoomPart(full, zoom.amount());
      layout = zoomLayout(layout, pen, z, w, h);
      board = zoomBoard(board, z);
    }
    jugnu.closeUp(full ? besideMark(near, layout, pen) : null);
    boardView.place(board, !!room);
    cfg = withPen(DEFAULTS, layout.unit, penOf(layout));
    // For the browser checks (tools/mark-checks.cjs): where the page is now. Never read by the app.
    els.area.tracePage = { layout, offset };
    redraw();
    ink.resize(layout, offset);
    fx.resize(layout, offset);
    jugnu.resize(penOf(layout));
  }

  // The page comes near for a small mark, and goes back after it. Resolves when it is there.
  function lookClose(on) {
    if (on) near = ref();
    return zoom.to(on);
  }

  // Slice 5T: the picture word beside the letter (Slice 10E part 2) is gone:
  // the find scene after the letter is its one letter-and-word activity.

  // A stroke has just become the current one.
  // Stage 1: Jugnu flies it once, then perches at its start dot. Stage 2: Jugnu just
  // perches. Stage 3: Jugnu waits at home, out of the way.
  function beginStroke() {
    rescue.disarm(); // the next start dot is showing
    if (card) return beginCopy();
    redraw();
    updateDebug();
    if (progress.done.every((d) => !d)) speak('start');
    const lead = () => {
      if (progress.stage === 1) jugnu.demo(markPath(ref()), CONFIG.demoMs, CONFIG.hopMs);
      else if (progress.stage === 2) jugnu.hopTo(startDot(), CONFIG.hopMs);
      else jugnu.hopTo(home(), CONFIG.hopMs);
    };
    // All she has left is a mark: the page comes near first, then Jugnu shows it.
    const close = planCandidates(char, following).every((v) => isMarkRef(v.points));
    if (!close && zoom.amount() === 0) return lead();
    const target = ref();
    lookClose(close).then(() => { if (alive && phase === 'trace' && !attempt && ref() === target) lead(); });
  }

  // What happens after a stroke that did not count. The reward waits; she tries again.
  // `tried` is the stroke she was scored against (with anyOrder, maybe not the current one).
  function react(reason, demo, tried) {
    // Slice 5P: the line says what happened (a demonstration after misses is not always about direction).
    showNote(traceNote(reason));
    if (reason === 'wrong-start') {
      const starts = new Map();
      for (const v of planCandidates(char, following)) starts.set(v.points[0].join(','), v.points[0]);
      for (const p of starts.values()) fx.pulse(toPx(p), START_DOT_RADIUS * penOf(layout), CONFIG.pulseMs);
    }
    if (demo) {
      // Demonstrations use the recorded order.
      speak('wrongDirection');
      jugnu.demo(markPath(ref()), CONFIG.demoMs, CONFIG.hopMs);
    } else if (reason === 'wrong-direction') {
      speak('wrongDirection');
      jugnu.demo(markPath(tried), CONFIG.demoMs, CONFIG.hopMs);
    } else if (reason === 'wrong-start') {
      speak('wrongStart');
      jugnu.hopTo(startDot(), CONFIG.hopMs);
    } else {
      // off-path or too-short: Jugnu rests on the start dot and the track glows once.
      jugnu.hopTo(tried[0], CONFIG.hopMs);
      fx.glowPath(markPath(tried).map(toPx), bandWidth(), CONFIG.trackGlowMs);
    }
  }

  // Never stuck: Jugnu draws stroke k himself, leaving a glowing trail.
  async function assist(k, letterDone) {
    phase = 'held';
    undoList = EMPTY_UNDO; // a stroke Jugnu drew is never undone, nor anything before it
    // The letter is finished once Jugnu has drawn this stroke: the round must then move on.
    if (letterDone) rescue.arm('assist', () => nextRound(finishRound(rp, { assisted: true }, rounds)));
    speak('assist');
    const pts = markPath(planNow()[k].points);
    const trail = fx.trail(pts.map(toPx), TRAIL_WIDTH * penOf(layout));
    await jugnu.demo(pts, CONFIG.assistMs, CONFIG.hopMs, (f) => trail.set(f));
    if (!alive) return;
    trail.fadeOut(CONFIG.trailFadeMs);
    redraw();
    await wait(CONFIG.trailFadeMs);
    if (!alive) return;
    if (letterDone) return guard('round-end', endRound, () => nextRound(finishRound(rp, { assisted: true }, rounds)));
    toTrace();
    beginStroke();
  }

  // ---- the copy-it round ----

  // The round starts: Jugnu draws the whole letter on the model card, then she writes.
  async function beginCopy() {
    rescue.disarm(); // the next step is showing
    copy = { strokes: [], ids: [], fails: 0, hinted: false };
    overHers = null;
    helperRead = { plan: 0, done: null };
    undoList = EMPTY_UNDO;
    redraw();
    updateDebug();
    speak('copy');
    if (!(await showOnCard(modelPaths()))) return;
    toTrace();
  }

  // The default plan: the model letter, the usual way (a dot as a tiny circle).
  const modelPaths = () => strokes.map((s) => markPath(s.points));

  // Jugnu draws `paths` (letter units of the card's letter) on the model card,
  // each leaving a glowing trail, then the trails fade and he flies home.
  // `ms` is how long each path takes. Resolves false if stopped.
  // Slice 5U: Jugnu traces `paths` (letter units) on the lines, over her letter.
  async function traceOver(paths) {
    phase = 'held';
    const trails = [];
    for (const pts of paths) {
      const trail = fx.trail(pts.map(toPx), TRAIL_WIDTH * penOf(layout));
      trails.push(trail);
      const flown = await jugnu.demo(pts, CONFIG.assistMs, CONFIG.hopMs, (f) => trail.set(f));
      if (!alive || !flown) return false;
      rescue.kick();
    }
    for (const t of trails) t.fadeOut(CONFIG.trailFadeMs);
    jugnu.hopTo(home(), CONFIG.hopMs);
    await wait(Math.max(CONFIG.trailFadeMs, CONFIG.hopMs));
    return alive;
  }

  async function showOnCard(paths, ms = CONFIG.copyDemoMs) {
    phase = 'held';
    const trails = [];
    const show = demos.begin(); // Slice 5T: her touch ends it at once, and it resolves true
    try {
      for (const path of paths) {
        const pts = path.map(card.toMain);
        const trail = fx.trail(pts.map(toPx), CARD_TRAIL_WIDTH * card.k);
        trails.push(trail);
        const flown = await jugnu.demo(pts, ms, CONFIG.hopMs, (f) => trail.set(f));
        if (!alive) return false;
        if (show.skipped) return true; // she is already writing
        if (!flown) return false;
        rescue.kick(); // a long showing is still moving on
      }
      for (const t of trails) t.fadeOut(CONFIG.trailFadeMs);
      jugnu.hopTo(home(), CONFIG.hopMs);
      await waitOrSkip(wait, Math.max(CONFIG.trailFadeMs, CONFIG.hopMs), show);
      return alive;
    } finally {
      demos.end(show);
    }
  }

  // Her finger lifted in the copy round (src/copy.js copyStatus): judge now if
  // the letter passes; judge after a short wait if it is whole but would fail
  // (Slice 5O: she can still undo a slip), or reads as a whole joined letter;
  // if it reads as unfinished, wait longer and then let Jugnu
  // show the next stroke on the card. Any new touch cancels the wait.
  function endCopyStroke(a) {
    const id = ink.end();
    copy.strokes.push(a.points);
    copy.ids.push(id);
    undoList = pushUndo(undoList, { kind: 'copy', id });
    const status = readCopy();
    const { action, next, plan } = status;
    if (action === 'judge-now') judgeCopy();
    else if (action === 'judge-soon') later(judgeCopy, copyWaitFor(status)); // Urdu: longer while dots are to come (Slice 10C)
    else later(() => hintCopy(markPath(planStrokes(char, plan)[next].points)), CONFIG.copyHintMs);
  }

  // What her copy strokes so far read as (src/copy.js copyStatus); the helper follows it.
  function readCopy() {
    if (copy.strokes.length === 0) {
      helperRead = { plan: 0, done: null };
      if (shownLevel() < 3) redraw();
      return { action: 'none' };
    }
    const status = copyStatus(copy.strokes, char, { others });
    const { action, plan, done } = status;
    // The helper follows the plan her strokes read as (level 2's start dots; level 1's first dot goes).
    // Judging now or soon: her letter is whole, so no dots are left. A hint with no
    // reading (only taps so far): the first stroke counts as begun.
    const all = planStrokes(char, plan).map(() => true);
    helperRead = action !== 'hint' ? { plan, done: all } : { plan, done: done ?? all.map((_, i) => i === 0) };
    if (shownLevel() < 3) redraw();
    return status;
  }

  // She stopped part way: Jugnu draws the next stroke on the card. Her strokes
  // stay on the lines, nothing is judged or logged, and it is not a failed copy.
  async function hintCopy(path) {
    if (phase !== 'trace') return;
    copy.hinted = true; // this copy had Jugnu's help: it cannot move the helper up
    // Slice 5T: a part left out (a Λ for A) is named, and a dashed gold guide
    // shows where it goes on her letter, while Jugnu draws it on the card. Not judged.
    const seen = scoreCopy(copy.strokes, char, { others });
    if (seen.reason === 'missing-stroke' && seen.missing) {
      showNote(copyNote(seen));
      if (seen.missing.onHers) fx.guide(seen.missing.onHers.map(toPx), GUIDE_WIDTH * penOf(layout), CONFIG.copyReasonMs);
    }
    if (!(await showOnCard([path]))) return;
    toTrace();
  }

  // Slice 5O part 2: before a reason shows, all her ink goes faint (it stays:
  // only a failed copy fades out afterwards). Resolves false if stopped.
  async function faintFirst() {
    ink.dimTo(INK.faintAlpha, CONFIG.faintMs);
    await wait(CONFIG.faintMs);
    return alive;
  }

  // Why the copy failed, shown while her letter is still there (src/copy.js copyShow).
  // Resolves false if stopped.
  async function showWhy(result) {
    // Slice 5O part 2: her ink goes faint first, so the reason is always seen on top of it.
    if (!(await faintFirst())) return false;
    const how = copyShow(result);
    // A missing digit (Slice 9B) is several strokes: `paths`, all drawn.
    if (how === 'part') {
      // Slice 5T: where it goes on her own letter, a dashed gold line, while Jugnu draws it on the model.
      if (result.missing.onHers) fx.guide(result.missing.onHers.map(toPx), GUIDE_WIDTH * penOf(layout), CONFIG.copyReasonMs);
      return showOnCard((result.missing.paths ?? [result.missing.points]).map((pts) => markPath(pts)));
    }
    if (how === 'slow') return showOnCard(modelPaths(), CONFIG.copySlowMs);
    phase = 'held';
    const hers = boxOf(copy.strokes);
    if (how === 'lines') {
      // Slice 9A, lowercase: the guide lines her letter should reach or sit between glow gold.
      const right = card ? card.lineEnd : layout.lineEnd;
      for (const y of positionLines(result.reason, char)) {
        const py = layout.top + y * layout.unit;
        fx.partGlow([[layout.originX, py], [right, py]], LINE_GLOW_WIDTH * penOf(layout), CONFIG.copyReasonMs);
      }
    }
    if (how === 'size' && hers) {
      // A dashed outline the model's size, standing on the lines (sky line to
      // grass line, where a letter this size belongs), lined up with her letter.
      const model = refBox(char);
      const [x0, y0] = toPx([hers.cx - model.w / 2 - 0.08, model.y0 - 0.08]);
      const [x1, y1] = toPx([hers.cx + model.w / 2 + 0.08, model.y1 + 0.08]);
      fx.outline({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, CONFIG.copyReasonMs);
    }
    if (how === 'beside' && hers) {
      // Her letter, as small as the model's, on a card of its own just left of the model card.
      const k = card.k * 0.95;
      const scale = (1 / Math.max(hers.h, 0.01)) * k;
      const w = hers.w * scale;
      const h = hers.h * scale;
      const box = { w: w + 0.3 * card.k, h: card.h, x: card.x - w - 0.3 * card.k - 0.08 * layout.unit, y: card.y };
      const ox = box.x + 0.15 * card.k;
      const oy = box.y + (box.h - h) / 2;
      const lines = copy.strokes.map((pts) => pts.map(([x, y]) => [ox + (x - hers.x0) * scale, oy + (y - hers.y0) * scale]));
      fx.beside(lines, box, CARD.letter.width * card.k, CONFIG.copyReasonMs);
      for (const pts of result.missing ? result.missing.paths ?? [result.missing.points] : []) {
        fx.partGlow(markPath(pts).map(card.toMain).map(toPx), CARD.letter.width * card.k, CONFIG.copyReasonMs);
      }
    }
    await wait(CONFIG.copyReasonMs);
    return alive;
  }

  async function judgeCopy() {
    if (phase !== 'trace' || copy.strokes.length === 0) return;
    phase = 'held';
    undoList = EMPTY_UNDO; // a judged copy is never undone
    const result = scoreCopy(copy.strokes, char, { others });
    const r = finishCopy(rp, { ok: result.ok, fails: copy.fails });
    logAttempt(copyLogEntry({ char: char.id, result, attempt: copy.fails + 1, helped: r.helpedOut, helper: helper.level }));
    saveTry(char.id, { strokes: copy.strokes, how: 'free', ok: result.ok, why: copyNote(result) });
    // The fading helper moves with every judged copy (shape judging never depends on it).
    helper = applyHelperCopy(helper, { ok: result.ok, hinted: copy.hinted });
    saveHelper(char.id, helper);
    if (!result.ok) sitting.failedCopies += 1;
    if (result.ok && result.mirrored) sitting.mirrored += 1;
    sitting.wrongStarts += result.strokes.filter((x) => x.startOk === false && x.reason !== 'extra-stroke').length;
    debug?.copy(result);
    showNote(copyNote(result));
    if (result.ok) {
      // The copy passed: the round is finished and must move on.
      rescue.arm('copy-passed', () => nextRound(r, copy.strokes));
      chime();
      for (const pts of copy.strokes) fx.sparkle(pts.map(toPx), CONFIG.sparkleMs);
      await wait(CONFIG.sparkleMs);
      if (!alive) return;
      // Habits are coached, never failed: a mirrored letter, or one drawn another
      // way than the default plan, passes, and Jugnu shows the usual way once.
      if (copyShow(result) !== 'none' && !(await showOnCard(modelPaths()))) return;
      return afterRound(r, copy.strokes);
    }
    // Why it failed, while her letter is still there. Then her letter fades and she tries again.
    copy.fails = r.fails;
    updateDebug();
    speak('copyAgain');
    if (!(await showWhy(result))) return;
    if (r.helpedOut) {
      // Slice 5U: the third miss counts with Jugnu's help. Her letter stays, and
      // he traces the letter over it in gold; then her own letter glows.
      rescue.arm('copy-helped-out', () => nextRound(r, null));
      ink.dimTo(1, CONFIG.faintMs);
      const hers = copy.strokes;
      overHers = modelOverHers(hers, char);
      speak('assist');
      if (overHers && !(await traceOver(overHers))) return;
      redraw();
      return afterRound(r, hers);
    }
    for (const id of copy.ids) ink.fade(id, CONFIG.copyFadeMs);
    ink.dimTo(1, CONFIG.faintMs, ink.ids().filter((id) => !copy.ids.includes(id))); // the rest of her ink comes back
    copy.strokes = [];
    copy.ids = [];
    copy.hinted = false;
    helperRead = { plan: 0, done: null };
    redraw(); // the ladder (and the helper) give her next try more help at once
    toTrace();
  }

  // Every stroke of the round is done. If Jugnu drew one, the round starts
  // again; otherwise its light comes on and the next round starts. After the
  // last round the whole letter glows.
  async function endRound() {
    phase = 'held';
    undoList = EMPTY_UNDO;
    half = null;
    const r = finishRound(rp, { assisted: progress.assisted }, rounds);
    if (!progress.assisted) saveTry(char.id, { strokes: written, how: 'traced', ok: true });
    rescue.arm('round-end', () => nextRound(r));
    redraw();
    if (zoom.amount() > 0) {
      await wait(CONFIG.sparkleMs); // her mark is done: seen close up, then the whole letter again
      if (!alive) return;
      await lookClose(false);
      if (!alive) return;
    }
    // Direction coaches, never blocks: each stroke she traced the other way,
    // Jugnu now flies the usual way once.
    if (reversedStrokes.length > 0) {
      const paths = reversedStrokes;
      reversedStrokes = [];
      await wait(CONFIG.sparkleMs);
      if (!alive) return;
      showNote(traceNote('reversed'));
      const show = demos.begin(); // Slice 5T: her touch ends it at once
      for (const pts of paths) {
        const flown = await jugnu.demo(pts, CONFIG.demoMs, CONFIG.hopMs);
        if (!alive || (!flown && !show.skipped)) { demos.end(show); return; }
        if (show.skipped) break;
        rescue.kick();
      }
      demos.end(show);
      jugnu.hopTo(home(), CONFIG.hopMs);
      await wait(CONFIG.hopMs);
      if (!alive) return;
    }
    return afterRound(r);
  }

  // Slice 5P: the safety net's way on after round result `r`: the next round
  // straight away, or the end of the letter. Safe to call more than once.
  function nextRound(r, herLetter = null) {
    if (!alive || phase === 'done') return;
    cancelLater();
    jugnu.stop();
    rp = r.state;
    if (r.allDone) {
      keepRounds(() => clearRounds(char.id));
      return finishNow();
    }
    keepRounds(() => saveRounds(char.id, rp));
    drawLights();
    freshRoundStart();
  }

  // The letter is finished: the shell takes over (once).
  function finishNow() {
    if (phase === 'done') return;
    rescue.disarm();
    phase = 'done';
    onDone({ id: char.id, star: starEarned(rp), helped: rp.helped, ...sitting, review });
  }

  // A new round from its first stroke.
  function freshRoundStart() {
    ink.clear();
    fx.clear();
    progress = freshRound();
    following = startPlans(char);
    reversedStrokes = [];
    written = [];
    undoList = EMPTY_UNDO;
    half = null;
    applyLayout();
    toTrace();
    beginStroke();
  }

  // A round ended with `r` (finishRound or finishCopy). herLetter: her copied
  // strokes, which glow at the end in place of the model.
  async function afterRound(r, herLetter = null) {
    phase = 'held';
    const finished = rp.round;
    rp = r.state;
    if (r.allDone) {
      keepRounds(() => clearRounds(char.id));
      drawLights(finished);
      return finishLetter(herLetter);
    }
    keepRounds(() => saveRounds(char.id, rp));
    drawLights(r.repeat ? -1 : finished);
    letterChime();
    updateDebug();
    await wait(CONFIG.roundPauseMs);
    if (!alive) return;
    freshRoundStart();
  }

  // The last round is done: the whole letter glows and a chime plays, then the
  // shell takes her back to the board. star: no round needed Jugnu's help.
  // In the copy round her own letter glows; if Jugnu helped her out, the model does.
  async function finishLetter(herLetter = null) {
    phase = 'held';
    rescue.arm('letter-glow', finishNow);
    redraw();
    updateDebug();
    speak('letterDone');
    letterChime();
    const model = strokes.map((s) => markPath(s.points));
    let lines = model.map((pts) => pts.map(toPx));
    let width = LETTER_GLOW_WIDTH * penOf(layout);
    if (herLetter) lines = herLetter.map((pts) => pts.map(toPx));
    else if (card) {
      lines = model.map((pts) => pts.map(card.toMain).map(toPx));
      width *= CARD.scale;
    }
    fx.letterGlow(lines, width, CONFIG.letterGlowMs);
    await wait(CONFIG.letterGlowMs);
    if (!alive) return;
    finishNow();
  }

  // Ink style for her next point, from the live trackers. She is on the path when
  // any candidate has her on it; going the wrong way stops the glow until she lifts.
  function styleFor(q) {
    const states = attempt.trackers.map((t) => t.update(q));
    const on = states.filter((s) => s.onPath);
    if (on.length > 0 && on.every((s) => s.wrongWay)) attempt.wrongWay = true;
    // A mark is judged by its shape when she lifts: her ink is never dimmed on the way.
    return { dim: !attempt.startOk || (on.length === 0 && !attempt.mark), glow: !attempt.wrongWay };
  }

  // A touch in area px -> letter units: q for scoring, u for her ink.
  const toChar = (p) => {
    const q = pxToLetter(p, layout, offset);
    return { u: { x: q[0], y: q[1] }, q };
  };

  // Her finger went down while Jugnu draws or the reward plays: hold everything still.
  function hold() {
    hush();
    ink.settle();
    jugnu.pause();
    pauseLater();
    rescue.pause(); // she is holding things up: never a rescue while her finger is down
    const playAnimations = pauseAnimations();
    holding = () => {
      playAnimations();
      jugnu.resume();
      resumeLater();
      rescue.resume();
    };
  }

  function startStroke(p) {
    // Her finger is down: stop everything that moves or makes a sound.
    hush();
    cancelLater();
    fx.clear();
    ink.settle();
    zoom.settle(); // the page is where it is going before her ink starts
    if (progress.stage === 3) jugnu.stop(); // stays out of the way, right where it is
    else jugnu.restAt(startDot());
    const { u, q } = toChar(p);
    if (card) {
      // Copy it: no track to follow, so her ink is always full.
      attempt = { copy: true, points: [q] };
      ink.begin(u, PLAIN_INK);
      return;
    }
    const candidates = planCandidates(char, following);
    // A dot or an Urdu mark (Slice 10D) is judged at one point: her ink is tracked
    // and her start checked against it (a mark's middle, within its reach), never
    // along its shape (variants.js trackRef, startsOk: the same on every tracing screen).
    attempt = {
      candidates,
      mark: candidates.every((v) => isMarkRef(v.points)),
      // Each track both ways: going the other way along it counts too (Slice 5J part 2), so the glow stays.
      trackers: candidates.flatMap((v) => [createLiveTracker(trackRef(v), progress.stage, cfg), createLiveTracker([...trackRef(v)].reverse(), progress.stage, cfg)]),
      // Touch-down check: too far from every start dot she may use (or the far end of its stroke) and this stroke will not count.
      startOk: startsOk(q, candidates, progress.stage, cfg),
      wrongWay: false,
      points: [q],
    };
    ink.begin(u, styleFor(q));
  }

  function endStroke() {
    const a = attempt;
    attempt = null;
    if (a.copy) return endCopyStroke(a);
    const id = ink.end();
    const stage = progress.stage;
    const current = progress.current;
    // Rounds 1 and 2: a stroke traced the other way along the track counts (scoreEitherWay).
    // A dot (i, j) is scored as a tap at its place (scoreMark, Slice 9A).
    // Slice 5P: the same step as every tracing screen (progress.js traceLift).
    const snap = { progress, following, reversedStrokes: [...reversedStrokes], goodStrokes, written };
    const t = traceLift({ id: char.id, index: null, progress, following }, char, { points: half ? withParts([half.points, a.points]) : a.points, candidates: a.candidates, startOk: a.startOk, score: (c, r, st) => strokeChecked(scoreMark(c, r, st, cfg), c, r, coverageReach(layout.unit)), cfg }); // PR F (F1)
    const { pick, result, counted, lift } = t;
    following = t.trace.following;
    if (counted && result.reason === 'wrong-start') sitting.wrongStarts += 1;
    if (result.ok && result.reversed) reversedStrokes.push(pick.variant.points);
    const variant = result.ok ? variantLabel(pick.variant) : 'none';
    // What this stroke may change, as it was before it (an undo puts it back): `snap` above.

    logAttempt(strokeLogEntry({ char: char.id, stage, pick, result, variant, counted, assisted: lift.assist }));

    progress = lift.state;
    if (!rp.helped && isHelp(stage, lift)) {
      rp = markHelp(rp);
      keepRounds(() => saveRounds(char.id, rp)); // she may leave now: the help is remembered
    }
    if (debug) {
      debug.show(pick.variant.from, { ...result, variant, counted, assisted: lift.assist }, progress.current);
      updateDebug();
    }

    if (isMarkPart(result.reason)) {
      // One half of the little ṭ: her ink stays, and the other half glows.
      if (half) ink.fade(half.id, CONFIG.fadeMs);
      half = { id, points: a.points };
      undoList = pushUndo(undoList.filter((e) => e.kind !== 'half'), { kind: 'half', id, snap });
      const other = teeParts(pick.variant.points)[result.reason === 'mark-loop' ? 'loop' : 'stick'];
      showNote(traceNote(result.reason));
      if (progress.stage !== 3) jugnu.hopTo(other[0], CONFIG.hopMs);
      fx.partGlow(other.map(toPx), HALF_GLOW_WIDTH * penOf(layout), CONFIG.copyReasonMs);
      return;
    }
    const first = half;
    half = null;
    undoList = undoList.filter((e) => e.kind !== 'half');
    if (result.ok) {
      written = [...written, ...(first ? [first.points] : []), a.points];
      chime();
      fx.sparkle(markPath(pick.variant.points).map(toPx), CONFIG.sparkleMs);
      if (lift.letterDone) return guard('round-end', endRound, () => nextRound(finishRound(rp, { assisted: progress.assisted }, rounds)));
      undoList = pushUndo(undoList, { kind: 'trace', id, with: first?.id ?? null, snap, char: char.id });
      goodStrokes += 1;
      if (goodStrokes % CONFIG.goodEvery === 0) speak('good');
      redraw();
      later(beginStroke, CONFIG.sparkleMs);
      return;
    }
    ink.fade(id, CONFIG.fadeMs);
    if (first) ink.fade(first.id, CONFIG.fadeMs);
    if (lift.assist) return assist(current, lift.letterDone);
    react(result.reason, lift.demo, pick.variant.points);
  }

  // ---- undo one stroke (Slice 5O) ----

  const undoAllowed = () => canUndo({
    list: undoList, phase, drawing: attempt !== null || holding !== null, demoing: jugnu.demoing(), paused: turned !== null, alive,
  });

  // Her last stroke goes, with anything it scored.
  function undo() {
    if (!undoAllowed()) return false;
    const { entry, list } = popUndo(undoList);
    undoList = list;
    cancelLater(); // the next stroke's demonstration, a judging wait or a hint wait
    hush();
    fx.clear();
    ink.remove(entry.id);
    showNote(null);
    const extra = review ? { review: true, round: 3 } : { round: rp.round + 1, stage: progress.stage };
    if (entry.kind === 'copy') {
      copy.strokes.pop();
      copy.ids.pop();
      logAttempt(undoLogEntry({ char: char.id, mode: 'copy', stroke: copy.strokes.length, extra }));
      updateDebug();
      // Nothing is judged until her next stroke; if she stopped part way, the hint still comes.
      const { action, next, plan } = readCopy();
      if (action === 'hint') later(() => hintCopy(markPath(planStrokes(char, plan)[next].points)), CONFIG.copyHintMs);
      return true;
    }
    half = null;
    if (entry.with) ink.remove(entry.with);
    ({ progress, following, goodStrokes, written } = entry.snap);
    reversedStrokes = entry.snap.reversedStrokes;
    logAttempt(undoLogEntry({ char: char.id, mode: 'trace', stroke: undoList.length, extra }));
    beginStroke(); // the stroke she took back is the one to trace again (Jugnu shows it in round 1)
    return true;
  }

  const stopTracking = trackSinglePointer(els.area, {
    onStart: (p) => {
      unlock();
      if (!layout || turned) return;
      if (phase === 'held' && demos.skip()) { waiting = p; return; }
      if (phase === 'held') return hold();
      if (phase === 'trace') startStroke(p);
    },
    onMove: (points) => {
      if (!attempt) { if (waiting && points.length) waiting = points[points.length - 1]; return; }
      const us = [];
      const styles = [];
      for (const p of points) {
        const { u, q } = toChar(p);
        attempt.points.push(q);
        us.push(u);
        styles.push(attempt.copy ? PLAIN_INK : styleFor(q));
      }
      ink.add(us, styles);
    },
    onEnd: () => {
      waiting = null;
      if (holding) {
        const resume = holding;
        holding = null;
        resume();
        return;
      }
      if (attempt) endStroke();
    },
  });

  const listening = new AbortController();
  let resizePending = false;
  window.addEventListener('resize', () => {
    if (resizePending) return;
    resizePending = true;
    requestAnimationFrame(() => { resizePending = false; if (alive) applyLayout(); });
  }, { signal: listening.signal });

  applyLayout();
  els.jugnu.hidden = false;
  jugnu.restAt(home());
  drawLights();
  beginStroke();

  // The tablet is upright: hold everything still. A stroke her finger is drawing
  // is dropped without being scored or logged; nothing else is lost.
  function pause() {
    if (turned || !alive) return;
    if (holding) {
      const h = holding;
      holding = null;
      h(); // undo her finger's hold first; the pause below holds everything again
    }
    if (attempt) {
      attempt = null;
      ink.drop();
    }
    hush();
    ink.settle();
    jugnu.pause();
    pauseLater();
    rescue.pause();
    const playAnimations = pauseAnimations();
    turned = () => {
      playAnimations();
      jugnu.rewind(); // a stroke Jugnu was demonstrating starts again from its start
      jugnu.resume();
      resumeLater();
      rescue.resume();
    };
  }

  // Landscape again: carry on.
  function resume() {
    if (!turned) return;
    const carryOn = turned;
    turned = null;
    if (alive) carryOn();
  }

  return {
    pause,
    resume,
    undo,
    canUndo: undoAllowed,
    // She left (the home button): stop everything and leave a clean screen.
    stop() {
      if (!alive) return;
      alive = false;
      rescue.stop();
      stopTracking();
      listening.abort();
      cancelLater();
      hush();
      zoom.stop();
      jugnu.stop();
      fx.clear();
      ink.clear();
      clearTimeout(noteTimer);
      if (els.note) { els.note.classList.remove('on'); els.note.hidden = true; }
      delete els.area.tracePage;
      els.lines.replaceChildren();
      els.jugnu.hidden = true;
      if (els.rounds) {
        els.rounds.replaceChildren();
        els.rounds.hidden = true;
        els.rounds.classList.remove('stars');
      }
      boardView.remove(); // PR E (E3)
      setLook('paper');
      debug?.remove();
      removeCopyButton?.();
    },
  };
}
