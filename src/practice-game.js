// practice-game.js — the practice page on screen (Slice 5L), for one letter or number.
// The rules (src/practice.js): one set of four lines with three spaces side by side.
//   Space 1: the dotted letter to trace, with numbered start dots and arrows, like
//            round 1. Jugnu flies each stroke first; after 2 misses on a stroke he
//            shows it again, after 3 he draws it (the space then counts as done,
//            with help; nothing starts again). It stays on the page as her model.
//   Spaces 2 and 3: blank. Jugnu writes the letter on space 1 once, then she writes
//            it on her own, judged like the copy-it round (src/copy.js), with the
//            same reasons, shown on space 1 and in her space. After 3 failed copies
//            Jugnu writes it in her space, and the space counts as done, with help.
// Each finished space lights a firefly (top right). When all three are done her
// page glows and a big arrow tile offers a fresh page with the same letter.
// She can leave at any time with back or home (the shell calls stop()).
//
// Extra practice only: nothing here reads or saves stars, rounds, reviews,
// helper levels or the practice-more list. It only adds 'practice' entries
// (and her strokes, marked in: 'practice') to the attempt log, and each full
// page adds to that character's page count and sticker (Slice 5L part 2).
//
// The rules of game.js hold here too: no text for her, never red, never a buzzer,
// never snap her ink, and her whole letter fades only after a failed copy, once
// its reason has been shown. Nothing moves or plays while her finger is down.
//
// Slice 5O: undo one stroke (src/undo.js; the shell's undo button calls undo()).
// Space 1: her last stroke that counted goes, with what it scored. Spaces 2 and
// 3: her last stroke goes and the judging wait is cancelled (only the hint wait
// comes back). A finished space is never undone.

import {
  drawLines, linesFor, drawStageTrack, drawPracticeSpaces, createInk, createFx, letterToPx, pxToLetter,
  START_DOT_RADIUS, trackLook, markPath, INK, copyHelperMarks, drawCopyHelper,
} from './render.js';
import { trackSinglePointer } from './input.js';
import { DEFAULTS, createLiveTracker, withMinLeeway } from './geometry.js';
import {
  variantLabel, planCandidates, startPlans, planStrokes, planChar, scoreMark, trackRef, startsOk, markRings,
} from './variants.js';
import { CONFIG, copyWaitFor, initialState, strokeLogEntry, traceLift, shownTraceChar, ladderLevel } from './progress.js';
import { createRescue } from './rescue.js';
import { copyLogEntry, copyShow, compareIds, boxOf, refBox, positionLines, modelOverHers } from './copy.js';
import { traceNote, copyNote } from './notes.js';
import {
  practiceLayout, startPage, finishTrace, judgeSpace, nextPage, fireflies, practiceLogEntry, toSpace, scoreSpace, spaceStatus, isPageDone, usualWayOnce, inSpace,
} from './practice.js';
import { logAttempt, readProfile, savePracticePage, logRescue } from './storage.js';
import { speak, unlock, hush, chime, letterChime, popSound, setProfile } from './audio.js';
import { createJugnu, restingSpot } from './jugnu.js';
import { createDemoSkip, waitOrSkip } from './demo-skip.js';
import { loadChar, pauseAnimations } from './game.js';
import { DUE_MARK, NEXT_PAGE } from './art.js';
import { EMPTY_UNDO, pushUndo, popUndo, canUndo, undoLogEntry } from './undo.js';

const TRAIL_WIDTH = 0.16;       // Jugnu's glowing trail, line units
const LINE_GLOW_WIDTH = 0.03;   // a guide line's gold glow (lowercase line position)
const LETTER_GLOW_WIDTH = 0.12; // the whole page's glow at the end
const PART_GLOW_WIDTH = 0.09;   // the part she left out, glowing on space 1
const GUIDE_WIDTH = 0.045;      // Slice 5T: where it goes on her letter (a dashed gold line)
const PLAIN_INK = { dim: false, glow: true }; // her copies: always full and glowing
const TRACE_STAGE = 1;          // space 1 is traced like round 1

// Plays practice pages for one character. els: { area, lines, ink, fx, jugnu, rounds, note, next }.
// Returns { stop(), pause(), resume() }.
export async function startPractice(els, { charId, manifest = [] }) {
  const char = await loadChar(charId, manifest);
  const rtl = char.direction === 'rtl'; // an Urdu letter (Slice 10D): Jugnu perches to the right of start dots
  if (!char) return { stop() {} };
  const strokes = char.strokes; // the default plan: the model, and Jugnu's demonstrations
  const others = (await Promise.all(compareIds(char.id).filter((id) => id !== char.id).map((id) => loadChar(id, manifest)))).filter(Boolean);
  const ink = createInk(els.ink);
  const fx = createFx(els.fx);
  let layout = null;
  let cfg = DEFAULTS; // the stage tolerances with the 45 px floor, for this screen
  const toPx = (p) => letterToPx(layout, layout.offset)(p);
  // Slice 5T: the character moved into space k (which may be on the second row).
  const inSpaceChar = (c, k) => ({ ...c, strokes: c.strokes.map((st) => ({ ...st, points: toSpace(st.points, k, layout.shifts) })) });
  const jugnu = createJugnu(els.jugnu, (p) => (layout ? toPx(p) : [0, 0]), { rtl, avoid: markRings(char) }); // Slice 10G: clear of آ's madd
  setProfile(readProfile());

  let page = startPage();
  let pageNo = 1;               // pages this sitting (the log's `page`)
  let progress = initialState(strokes.length); // space 1's strokes (stage 1)
  let following = startPlans(char);
  const shown = () => following[0];
  const planNow = () => planStrokes(char, shown().plan);
  let reversedStrokes = [];
  let trace = { misses: 0, wrongStarts: 0, reversed: 0 }; // space 1, for the log
  let copy = null;              // spaces 2 and 3: { strokes, ids, hinted }
  let herCopies = [];           // her passed copies on this page (page units), for the glow at the end
  let overHers = [];            // Slice 5U: per space, the letter Jugnu traced in gold over hers (page units), or undefined
  let goodStrokes = 0;
  let undoList = EMPTY_UNDO;    // Slice 5O: her strokes she may take back, last on top
  let phase = 'trace';          // 'trace' | 'held' | 'done' (as game.js)
  let alive = true;
  let attempt = null;
  let holding = null;
  let turned = null;
  let pageSaved = false;        // this page counted (td.pages) already
  // Space 1's trace (progress.js): its strokes and the plans she may still be following.
  const traceNow = () => ({ id: char.id, index: null, progress, following });
  // Slice 5P: the stuck-screen safety net (src/rescue.js).
  const rescue = createRescue({
    about: () => ({ screen: 'practice', char: char.id, plan: following[0]?.plan ?? 0 }),
    record: logRescue,
  });
  const guard = (step, fn, recover) => Promise.resolve().then(fn).catch((e) => {
    if (alive) rescue.fail(step, e, recover);
  });

  const score = (child, ref, st) => scoreMark(child, ref, st, cfg);
  const stageCfg = () => cfg.stages[TRACE_STAGE];
  const ref = () => planNow()[progress.current].points;
  const startDot = () => ref()[0];
  const home = () => restingSpot(layout, layout.offset, undefined, rtl); // Slice 5O part 2: in the button column, under undo
  const bandWidth = () => trackLook(TRACE_STAGE).band * layout.unit;
  const modelPaths = () => strokes.map((s) => markPath(s.points));
  const allDone = (c) => c.strokes.map(() => true);

  // ---- delayed steps (as game.js) ----
  const timers = new Set();
  function later(fn, ms) {
    const t = { fn, remaining: ms, due: 0, handle: 0 };
    t.arm = () => {
      t.due = performance.now() + t.remaining;
      t.handle = setTimeout(() => { timers.delete(t); fn(); }, t.remaining);
    };
    t.arm();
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
  const resumeLater = () => { for (const t of timers) t.arm(); };

  // ---- the fireflies, top right: one per space ----
  function drawLights(lit = -1) {
    if (!els.rounds) return;
    els.rounds.replaceChildren(...fireflies(page).map((kind, i) => {
      const el = document.createElement('i');
      el.className = `rl ff ${kind}${i === lit ? ' lit' : ''}`;
      el.innerHTML = DUE_MARK;
      return el;
    }));
    els.rounds.hidden = false;
  }

  // ---- the parent-facing line ----
  let noteTimer = 0;
  function showNote(text) {
    if (!els.note) return;
    clearTimeout(noteTimer);
    if (!text) { els.note.classList.remove('on'); return; }
    els.note.textContent = text;
    els.note.hidden = false;
    els.note.classList.add('on');
    noteTimer = setTimeout(() => els.note.classList.remove('on'), CONFIG.noteMs);
  }

  function redraw() {
    drawLines(els.lines, layout, linesFor(char));
    drawPracticeSpaces(els.lines, layout, layout.spaces, page.space < page.spaces.length ? page.space : -1);
    // Space 1: the dotted track to trace; once traced, the model, lit gold.
    const pc = shownTraceChar(traceNow(), char);
    if (page.spaces[0].done) drawStageTrack(els.lines, layout, pc, layout.offset, { stage: TRACE_STAGE, done: allDone(pc), markers: false });
    else drawStageTrack(els.lines, layout, pc, layout.offset, { stage: TRACE_STAGE, done: progress.done });
    // A space that counted with Jugnu's help (after 3 failed copies): his letter
    // stays there, lit gold: over hers (Slice 5U: her letter is never erased), or
    // in the space when she had nothing there to trace over.
    page.spaces.forEach((s, k) => {
      if (!(k > 0 && s.done && s.helped)) return;
      const over = overHers[k] ? goldChar(inSpaceChar(char, k), overHers[k]) : inSpaceChar(char, k);
      drawStageTrack(els.lines, layout, over, layout.offset, { stage: TRACE_STAGE, done: allDone(over), markers: false });
    });
    // Slice 5U: the help ladder in the space she writes in now (src/progress.js ladderLevel).
    const k = page.space;
    if (k > 0 && k < page.spaces.length && !page.spaces[k].done && copy) {
      const level = ladderLevel(page.spaces[k].fails);
      if (level < 3) {
        const m = copyHelperMarks(char, level, null);
        const marks = { ghost: m.ghost.map((pts) => toSpace(pts, k, layout.shifts)), dots: m.dots.map((d) => ({ ...d, at: toSpace([d.at], k, layout.shifts)[0] })) };
        drawCopyHelper(els.lines, layout, char, layout.offset, { marks });
      }
    }
  }
  // The letter in a space with its line strokes laid over hers (dots stay in place).
  const goldChar = (c, paths) => {
    let i = 0;
    return { ...c, strokes: c.strokes.map((st) => (st.kind === 'line' && paths[i] ? { ...st, points: paths[i++] } : st)) };
  };

  function applyLayout() {
    const w = els.area.clientWidth || window.innerWidth;
    const h = els.area.clientHeight || window.innerHeight;
    layout = practiceLayout(w, h, char, undefined, { rtl }); // Urdu: right to left (Slice 10D)
    cfg = withMinLeeway(DEFAULTS, layout.unit);
    redraw();
    ink.resize(layout, layout.offset);
    fx.resize(layout, layout.offset);
    jugnu.resize(layout.unit);
  }

  // ---- space 1: tracing, like round 1 ----

  function beginStroke() {
    rescue.disarm(); // the next start dot is showing
    redraw();
    if (progress.done.every((d) => !d)) speak('start');
    jugnu.demo(markPath(ref()), CONFIG.demoMs, CONFIG.hopMs);
  }

  function react(reason, demo, tried) {
    showNote(traceNote(reason)); // Slice 5P: the line says what happened
    if (reason === 'wrong-start') {
      const starts = new Map();
      for (const v of planCandidates(char, following)) starts.set(v.points[0].join(','), v.points[0]);
      for (const p of starts.values()) fx.pulse(toPx(p), START_DOT_RADIUS * layout.unit, CONFIG.pulseMs);
    }
    if (demo) {
      speak('wrongDirection');
      jugnu.demo(markPath(ref()), CONFIG.demoMs, CONFIG.hopMs);
    } else if (reason === 'wrong-start') {
      speak('wrongStart');
      jugnu.hopTo(startDot(), CONFIG.hopMs);
    } else {
      jugnu.hopTo(tried[0], CONFIG.hopMs);
      fx.glowPath(markPath(tried).map(toPx), bandWidth(), CONFIG.trackGlowMs);
    }
  }

  // Never stuck: Jugnu draws stroke k himself, leaving a glowing trail.
  async function assist(k, letterDone) {
    phase = 'held';
    if (letterDone) {
      const r = finishTrace(page, { assisted: true });
      rescue.arm('assist', () => { page = r.state; moveOnPage(); });
    }
    undoList = EMPTY_UNDO; // a stroke Jugnu drew is never undone, nor anything before it
    speak('assist');
    const pts = markPath(planNow()[k].points);
    const trail = fx.trail(pts.map(toPx), TRAIL_WIDTH * layout.unit);
    await jugnu.demo(pts, CONFIG.assistMs, CONFIG.hopMs, (f) => trail.set(f));
    if (!alive) return;
    trail.fadeOut(CONFIG.trailFadeMs);
    redraw();
    await wait(CONFIG.trailFadeMs);
    if (!alive) return;
    if (letterDone) return guard('trace-end', endTrace, () => { page = finishTrace(page, { assisted: true }).state; moveOnPage(); });
    toTrace();
    beginStroke();
  }

  // Space 1 is traced: strokes she traced the other way are shown the usual way once.
  async function endTrace() {
    phase = 'held';
    undoList = EMPTY_UNDO;
    const r = finishTrace(page, { assisted: progress.assisted });
    rescue.arm('trace-end', () => { page = r.state; moveOnPage(); });
    redraw();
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
    }
    logAttempt(practiceLogEntry({ char: char.id, page: pageNo, space: 1, ok: !progress.assisted, helped: progress.assisted, done: true, trace }));
    page = r.state;
    return spaceDone(0, r.pageDone);
  }

  // ---- spaces 2 and 3: on her own, judged like the copy-it round ----

  // Jugnu writes the letter on space 1 once, then she writes it in her space.
  async function beginCopy() {
    rescue.disarm(); // the next step is showing
    copy = { strokes: [], ids: [], hinted: false };
    undoList = EMPTY_UNDO;
    redraw();
    speak('copy');
    if (!(await showOnModel(modelPaths()))) return;
    toTrace();
  }

  // Jugnu draws `paths` (page letter units), each leaving a glowing trail, then
  // the trails fade and he flies home. Resolves false if stopped.
  async function showOnModel(paths, ms = CONFIG.copyDemoMs) {
    phase = 'held';
    const trails = [];
    const show = demos.begin(); // Slice 5T: her touch ends it at once, and it resolves true
    try {
      for (const path of paths) {
        const trail = fx.trail(path.map(toPx), TRAIL_WIDTH * layout.unit);
        trails.push(trail);
        const flown = await jugnu.demo(path, ms, CONFIG.hopMs, (f) => trail.set(f));
        if (!alive) return false;
        if (show.skipped) return true; // she is already writing
        if (!flown) return false;
        rescue.kick();
      }
      for (const t of trails) t.fadeOut(CONFIG.trailFadeMs);
      jugnu.hopTo(home(), CONFIG.hopMs);
      await waitOrSkip(wait, Math.max(CONFIG.trailFadeMs, CONFIG.hopMs), show);
      return alive;
    } finally {
      demos.end(show);
    }
  }

  function endCopyStroke(a) {
    const id = ink.end();
    copy.strokes.push(a.points);
    copy.ids.push(id);
    undoList = pushUndo(undoList, { kind: 'copy', id });
    const status = spaceStatus(copy.strokes, char, page.space, layout.shifts, { others });
    const { action, next, plan } = status;
    if (action === 'judge-now') judgeCopy();
    else if (action === 'judge-soon') later(judgeCopy, copyWaitFor(status)); // Urdu: longer while dots are to come (Slice 10C)
    else later(() => hintCopy(markPath(planStrokes(char, plan)[next].points)), CONFIG.copyHintMs);
  }

  // She stopped part way: Jugnu draws the next stroke on space 1. Not judged, not logged.
  async function hintCopy(path) {
    if (phase !== 'trace') return;
    copy.hinted = true;
    showMissing(scoreSpace(copy.strokes, char, page.space, layout.shifts, { others }));
    if (!(await showOnModel([path]))) return;
    toTrace();
  }

  // Slice 5T: she stopped with a part left out (a Λ for A): the grown-up's line
  // says which ("Almost! Add the missing bar.") and a dashed gold guide shows
  // where it goes on her letter, while Jugnu draws it on space 1. Not judged.
  function showMissing(result) {
    if (result.reason !== 'missing-stroke' || !result.missing) return;
    showNote(copyNote(result));
    guideOnHers(result);
  }
  // The dashed gold guide on her letter: judging moved her letter into space 1, so it is moved back into her space.
  function guideOnHers(result) {
    const pts = result.missing?.onHers;
    if (pts) fx.guide(toSpace(pts, page.space, layout.shifts).map(toPx), GUIDE_WIDTH * layout.unit, CONFIG.copyReasonMs);
  }

  // Slice 5O part 2: before a reason shows, all her ink goes faint (it stays:
  // only a failed copy fades out afterwards). Resolves false if stopped.
  async function faintFirst() {
    ink.dimTo(INK.faintAlpha, CONFIG.faintMs);
    await wait(CONFIG.faintMs);
    return alive;
  }

  // Why the copy did not count, while her letter is still there (src/copy.js copyShow).
  async function showWhy(result) {
    // Slice 5O part 2: her ink goes faint first, so the reason is always seen on top of it.
    if (!(await faintFirst())) return false;
    const how = copyShow(result);
    const missing = result.missing ? (result.missing.paths ?? [result.missing.points]).map((pts) => markPath(pts)) : [];
    if (how === 'part') {
      // Slice 5T: where it goes on her own letter, a dashed gold line, while Jugnu draws it on the model.
      guideOnHers(result);
      return showOnModel(missing);
    }
    if (how === 'slow') return showOnModel(modelPaths(), CONFIG.copySlowMs);
    phase = 'held';
    const space = layout.spaces[page.space];
    const hers = boxOf(copy.strokes);
    if (how === 'lines') {
      for (const y of positionLines(result.reason, char)) {
        const py = layout.top + (y + space.row * layout.rowStep) * layout.unit; // Slice 5T: its own row's line
        fx.partGlow([[space.x0, py], [space.x1, py]], LINE_GLOW_WIDTH * layout.unit, CONFIG.copyReasonMs);
      }
    }
    if (how === 'size' && hers) {
      // A dashed outline the model's size, standing on the lines, lined up with her letter.
      const model = refBox(char);
      const [x0, y0] = toPx([hers.cx - model.w / 2 - 0.08, model.y0 - 0.08]);
      const [x1, y1] = toPx([hers.cx + model.w / 2 + 0.08, model.y1 + 0.08]);
      fx.outline({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, CONFIG.copyReasonMs);
    }
    if (how === 'beside') {
      // Her letter already stands beside the model (space 1): the part she left
      // out glows gold there, or, with no such part, the whole model does.
      const glow = missing.length > 0 ? missing : modelPaths();
      for (const pts of glow) fx.partGlow(pts.map(toPx), PART_GLOW_WIDTH * layout.unit, CONFIG.copyReasonMs);
    }
    await wait(CONFIG.copyReasonMs);
    return alive;
  }

  async function judgeCopy() {
    if (phase !== 'trace' || copy.strokes.length === 0) return;
    phase = 'held';
    undoList = EMPTY_UNDO; // a judged copy is never undone
    const k = page.space;
    const result = scoreSpace(copy.strokes, char, k, layout.shifts, { others });
    // Slice 5T: the usual way is shown at most once per page.
    const coach = usualWayOnce(page, result);
    page = coach.page;
    const r = judgeSpace(page, { ok: result.ok });
    logAttempt(practiceLogEntry({
      char: char.id, page: pageNo, space: k + 1, ok: result.ok, helped: r.helpedOut, done: r.spaceDone,
      attempt: r.fails + (result.ok ? 1 : 0), copy: copyLogEntry({ char: char.id, result, attempt: r.fails + (result.ok ? 1 : 0), helped: r.helpedOut }),
    }));
    showNote(coach.quiet ? null : copyNote(result));
    if (result.ok) {
      rescue.arm('copy-passed', () => { page = r.state; moveOnPage(); });
      chime();
      for (const pts of copy.strokes) fx.sparkle(pts.map(toPx), CONFIG.sparkleMs);
      herCopies.push(...copy.strokes);
      await wait(CONFIG.sparkleMs);
      if (!alive) return;
      // Habits are coached, never failed: Jugnu shows the usual way on space 1,
      // once per page (Slice 5T); a letter turned round is shown every time.
      const show = copyShow(result);
      if (show !== 'none' && !(show === 'usual-way' && !coach.show) && !(await showOnModel(modelPaths()))) return;
      page = r.state;
      return spaceDone(k, r.pageDone);
    }
    speak('copyAgain');
    if (!(await showWhy(result))) return;
    page = r.state;
    if (r.helpedOut) {
      rescue.arm('copy-helped-out', moveOnPage);
      // Never stuck (Slice 5U): the third miss counts with Jugnu's help. Her
      // letter stays, and he traces the letter over it in gold.
      ink.dimTo(1, CONFIG.faintMs);
      const over = modelOverHers(inSpace(copy.strokes, k, layout.shifts), char);
      if (over) overHers[k] = over.map((pts) => toSpace(pts, k, layout.shifts));
      herCopies.push(...copy.strokes);
      copy = { strokes: [], ids: [], hinted: false };
      speak('assist');
      if (!(await jugnuWrites(k, overHers[k]))) return;
      return spaceDone(k, r.pageDone);
    }
    // Misses 1 and 2: her letter fades so she can write a fresh one, and the
    // ladder's help appears in the space (the start dots, then the dotted letter).
    for (const id of copy.ids) ink.fade(id, CONFIG.copyFadeMs);
    ink.dimTo(1, CONFIG.faintMs, ink.ids().filter((id) => !copy.ids.includes(id))); // the rest of her ink comes back
    copy = { strokes: [], ids: [], hinted: false };
    redraw();
    toTrace();
  }

  // Jugnu writes the whole letter in space k; then it stays there, lit gold.
  // `over` (Slice 5U): the letter laid over hers, traced there instead.
  async function jugnuWrites(k, over = null) {
    phase = 'held';
    const paths = over ?? modelPaths().map((pts) => toSpace(pts, k, layout.shifts));
    const trails = [];
    for (const path of paths) {
      const trail = fx.trail(path.map(toPx), TRAIL_WIDTH * layout.unit);
      trails.push(trail);
      const flown = await jugnu.demo(path, CONFIG.assistMs, CONFIG.hopMs, (f) => trail.set(f));
      if (!alive || !flown) return false;
      rescue.kick();
    }
    redraw();
    for (const t of trails) t.fadeOut(CONFIG.trailFadeMs);
    jugnu.hopTo(home(), CONFIG.hopMs);
    await wait(Math.max(CONFIG.trailFadeMs, CONFIG.hopMs));
    return alive;
  }

  // ---- spaces and pages ----

  // Space k is finished: its firefly lights. Then the next space, or the page is done.
  async function spaceDone(k, pageDone) {
    phase = 'held';
    rescue.arm('space-done', moveOnPage);
    drawLights(k);
    letterChime();
    redraw();
    if (pageDone) return finishPage();
    await wait(CONFIG.roundPauseMs);
    if (!alive) return;
    begin();
  }

  function begin() {
    if (page.space === 0) {
      toTrace();
      return beginStroke();
    }
    return beginCopy();
  }

  // The whole page glows; then the big arrow tile offers a fresh page.
  // Slice 5L part 2: the page counts (td.pages), and its sticker moves to the
  // newest place on her shelf of finds. Stars, reviews and helpers are untouched.
  async function finishPage() {
    phase = 'held';
    rescue.arm('page-glow', pageDoneNow);
    savePage();
    redraw();
    speak('letterDone');
    let lines = modelPaths().map((pts) => pts.map(toPx));
    page.spaces.forEach((s, k) => {
      if (k > 0 && s.helped) lines = lines.concat((overHers[k] ?? modelPaths().map((pts) => toSpace(pts, k, layout.shifts))).map((pts) => pts.map(toPx)));
    });
    lines = lines.concat(herCopies.map((pts) => pts.map(toPx)));
    fx.letterGlow(lines, LETTER_GLOW_WIDTH * layout.unit, CONFIG.letterGlowMs);
    jugnu.hopTo(home(), CONFIG.hopMs);
    await wait(CONFIG.letterGlowMs);
    if (!alive) return;
    pageDoneNow();
  }

  function savePage() {
    if (pageSaved) return;
    pageSaved = true;
    savePracticePage(char.id);
  }

  // The page is done: the arrow tile offers a fresh page (once).
  function pageDoneNow() {
    if (!alive || phase === 'done') return;
    rescue.disarm();
    savePage();
    phase = 'done';
    if (els.next) {
      els.next.hidden = false;
      // Jugnu perches on top of the arrow tile (left column), out of her page.
      const box = els.next.getBoundingClientRect();
      jugnu.hopTo(pxToLetter([box.left + box.width / 2, box.top - 4], layout, layout.offset), CONFIG.hopMs);
    }
  }

  // Slice 5P: the safety net's way on: the next space (page.space), or the page is done.
  function moveOnPage() {
    if (!alive || phase === 'done') return;
    cancelLater();
    jugnu.stop();
    drawLights();
    if (isPageDone(page)) return pageDoneNow();
    begin();
  }

  // The arrow tile: a fresh page with the same letter, space 1 guided again.
  function freshPage() {
    if (phase !== 'done' || !alive) return;
    popSound();
    if (els.next) els.next.hidden = true;
    page = nextPage(page);
    pageNo += 1;
    pageSaved = false;
    progress = initialState(strokes.length);
    following = startPlans(char);
    reversedStrokes = [];
    trace = { misses: 0, wrongStarts: 0, reversed: 0 };
    copy = null;
    herCopies = [];
    overHers = [];
    undoList = EMPTY_UNDO;
    ink.clear();
    fx.clear();
    showNote(null);
    applyLayout();
    drawLights();
    begin();
  }

  // ---- her finger ----

  function styleFor(q) {
    const states = attempt.trackers.map((t) => t.update(q));
    const on = states.filter((s) => s.onPath);
    if (on.length > 0 && on.every((s) => s.wrongWay)) attempt.wrongWay = true;
    return { dim: !attempt.startOk || on.length === 0, glow: !attempt.wrongWay };
  }

  const toChar = (p) => {
    const q = pxToLetter(p, layout, layout.offset);
    return { u: { x: q[0], y: q[1] }, q };
  };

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
    hush();
    cancelLater();
    fx.clear();
    ink.settle();
    const { u, q } = toChar(p);
    if (page.space > 0) {
      jugnu.stop(); // stays out of the way
      attempt = { copy: true, points: [q] };
      ink.begin(u, PLAIN_INK);
      return;
    }
    jugnu.restAt(startDot());
    const candidates = planCandidates(char, following);
    // Slice 5P: dots and marks judged at their place, as in every tracing screen (variants.js).
    // Before, a tap right on the madd's glowing dot read as a wrong start here.
    attempt = {
      candidates,
      trackers: candidates.flatMap((v) => [createLiveTracker(trackRef(v), TRACE_STAGE, cfg), createLiveTracker([...trackRef(v)].reverse(), TRACE_STAGE, cfg)]),
      startOk: startsOk(q, candidates, TRACE_STAGE, cfg),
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
    const current = progress.current;
    // What this stroke may change, as it was before it (an undo puts it back).
    const snap = { progress, following, reversedStrokes: [...reversedStrokes], goodStrokes };
    // Slice 5P: the same step as every tracing screen (progress.js traceLift).
    const t = traceLift(traceNow(), char, { points: a.points, candidates: a.candidates, startOk: a.startOk, score, cfg });
    const { pick, result, counted, lift } = t;
    following = t.trace.following;
    snap.reversed = result.reversed === true;
    if (counted && result.reason === 'wrong-start') trace.wrongStarts += 1;
    if (counted && !result.ok) trace.misses += 1;
    const variant = result.ok ? variantLabel(pick.variant) : 'none';
    if (result.ok && result.reversed) {
      reversedStrokes.push(pick.variant.points);
      trace.reversed += 1;
    }
    logAttempt({ ...strokeLogEntry({ char: char.id, stage: TRACE_STAGE, pick, result, variant, counted, assisted: lift.assist }), in: 'practice', page: pageNo });
    progress = lift.state;

    if (result.ok) {
      chime();
      fx.sparkle(markPath(pick.variant.points).map(toPx), CONFIG.sparkleMs);
      if (lift.letterDone) return guard('trace-end', endTrace, () => { page = finishTrace(page, { assisted: progress.assisted }).state; moveOnPage(); });
      undoList = pushUndo(undoList, { kind: 'trace', id, snap });
      goodStrokes += 1;
      if (goodStrokes % CONFIG.goodEvery === 0) speak('good');
      redraw();
      later(beginStroke, CONFIG.sparkleMs);
      return;
    }
    ink.fade(id, CONFIG.fadeMs);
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
    const extra = { in: 'practice', page: pageNo, space: page.space + 1 };
    if (entry.kind === 'copy') {
      copy.strokes.pop();
      copy.ids.pop();
      logAttempt(undoLogEntry({ char: char.id, mode: 'copy', stroke: copy.strokes.length, extra }));
      // Nothing is judged until her next stroke; if she stopped part way, the hint still comes.
      if (copy.strokes.length > 0) {
        const { action, next, plan } = spaceStatus(copy.strokes, char, page.space, layout.shifts, { others });
        if (action === 'hint') later(() => hintCopy(markPath(planStrokes(char, plan)[next].points)), CONFIG.copyHintMs);
      }
      return true;
    }
    ({ progress, following, goodStrokes } = entry.snap);
    reversedStrokes = entry.snap.reversedStrokes;
    if (entry.snap.reversed) trace.reversed -= 1; // misses and wrong starts were real tries: they stay
    logAttempt(undoLogEntry({ char: char.id, mode: 'trace', stroke: undoList.length, extra }));
    beginStroke();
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
  if (els.next) {
    els.next.innerHTML = NEXT_PAGE;
    els.next.hidden = true;
    els.next.addEventListener('click', freshPage, { signal: listening.signal });
  }

  applyLayout();
  els.jugnu.hidden = false;
  jugnu.restAt(home());
  drawLights();
  begin();

  function pause() {
    if (turned || !alive) return;
    if (holding) {
      const h = holding;
      holding = null;
      h();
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
      jugnu.rewind();
      jugnu.resume();
      resumeLater();
      rescue.resume();
    };
  }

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
    stop() {
      if (!alive) return;
      alive = false;
      rescue.stop();
      stopTracking();
      listening.abort();
      cancelLater();
      hush();
      jugnu.stop();
      fx.clear();
      ink.clear();
      clearTimeout(noteTimer);
      if (els.note) { els.note.classList.remove('on'); els.note.hidden = true; }
      if (els.next) els.next.hidden = true;
      els.lines.replaceChildren();
      els.jugnu.hidden = true;
      if (els.rounds) {
        els.rounds.replaceChildren();
        els.rounds.hidden = true;
      }
    },
  };
}
