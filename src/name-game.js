// name-game.js — her name's rounds on screen (Slice 9C, "Write my name").
// The same rules as game.js (CLAUDE.md): no text, never red, never a buzzer,
// never erase her whole name, never snap her ink. Nothing animates while her
// finger is down.
//
// Her name sits on the four lines as one word (src/name.js nameLayout): the lines
// shrink to fit it and keep that size in every round. Each letter is its own
// character file, with its own glyph and stroke plans, placed box after box.
//
// Slice 5K: practising her name is rounds 1 and 2 only; then the star and her
// name card. A review, on a later day, is free writing (below).
//
// Rounds 1 and 2 (PR 1 of Slice 9C) go letter by letter, in order:
//   round 1  the full track of the whole name; the letter she traces now has its
//            numbered start dot and arrow, and Jugnu flies each of its strokes first
//   round 2  the thinner track; the next start dot of the letter she traces now
//   (PR F: every letter still to come shows its own start dot, round 1 its arrows, softer)
// Each letter's strokes are scored exactly as a single letter's (any allowed plan,
// a stroke traced the other way counts and is coached), and each letter lights
// up gold when it is done. Never stuck: Jugnu demonstrates after 2 misses on a
// stroke and draws it after 3 (Slice 5U); then only that letter is traced again, once
// (src/progress.js finishNameLetter). Any help means no gold star.
//
// A short word (src/words.js) is traced in the very same rounds: `id` is its own
// (its rounds are saved under it), and `card` makes the picture card that comes
// up once it is written, in place of Jugnu's loops.
//
// Leeway: smaller lines would make the tolerances narrower on screen, so every
// tolerance is at least 45 px (src/geometry.js withMinLeeway). Long names are
// never stricter than single letters.
//
// A review of her name is free writing (src/practice-pages.js startFreeWriting):
// the writing lines and her name's model above them, never judged. The
// shell starts that instead of this game (src/screens.js startNameWriting).
//
// The reward: her name glows letter by letter, and Jugnu flies loops over it.
// onDone({ id: 'name', star, helped, failedCopies, wrongStarts, mirrored }):
// the shell saves the star, the review schedule and her name card.
//
// Slice 5O: undo one stroke (src/undo.js; the shell's undo button calls undo()).
// Rounds 1 and 2: her last stroke that counted on the letter she traces now goes,
// with what it scored; a letter that lit gold is finished and stays.

import {
  drawLines, drawStageTrack, createInk, createFx, letterToPx, pxToLetter, START_DOT_RADIUS, trackLook, markPath,
  setLook, TAIL_LINE, AHEAD_FADE, leftRoom,
} from './render.js';
import { boardFor, pageOnBoard, boardRoom, virtualScreen, writingRoom } from './board.js';
import { mountBoard, placeNote } from './board-view.js';
import { STAR } from './art.js';
import { trackSinglePointer } from './input.js';
import { DEFAULTS, createLiveTracker, withMinLeeway } from './geometry.js';
import {
  variantLabel, planCandidates, startPlans, planStrokes, scoreMark, trackRef, startsOk,
} from './variants.js';
import {
  CONFIG, ROUNDS, initialState, roundCount, stageForRound,
  startRounds, markHelp, isHelp, finishRound, roundLights, strokeLogEntry,
  startNameRound, finishNameLetter, starEarned, traceLift, shownTraceChar,
} from './progress.js';
import { createRescue } from './rescue.js';
import { traceNote } from './notes.js';
import {
  logAttempt, readProfile, readRounds, saveRounds, clearRounds, logRescue,
} from './storage.js';
import { speak, unlock, hush, chime, letterChime, setProfile } from './audio.js';
import { createJugnu, restingSpot } from './jugnu.js';
import { createDemoSkip } from './demo-skip.js';
import { createDebugPanel } from './debug.js';
import { loadChar, pauseAnimations } from './game.js';
import { NAME_ID, nameLayout, spaceLetters, nameLogEntry, nameRows, wrapName, NAME_ROWS } from './name.js';
import { strokeChecked, coverageReach } from './practice.js';
import { EMPTY_UNDO, pushUndo, popUndo, canUndo, undoLogEntry } from './undo.js';

const TRAIL_WIDTH = 0.16;            // Jugnu's trail when he draws a stroke himself, line units
const LETTER_GLOW_WIDTH = 0.12;      // a letter's glow when it is done, line units
const LETTER_GLOW_MS = 900;          // one letter lights up this long
const NAME_GLOW_STEP_MS = 220;       // at the end, each letter of her name starts glowing this long after the one before
const CELEBRATE_MS = 2600;           // Jugnu's loops over her name
const CARD_MS = 3000;                // a word's picture card stays this long

// Plays her name, or a word. els: { area, lines, ink, fx, jugnu, rounds, note }.
// letters: the character ids, in order (src/name.js nameOf, src/words.js lettersOf).
// card: makes a word's picture card (src/words-menu.js wordCard), or null.
// Returns { pause, resume, stop }.
export async function startNameGame(els, { letters, id: gameId = NAME_ID, card = null, manifest = [], debugOn = false, onDone = () => {} }) {
  const loaded = await Promise.all(letters.map((id) => loadChar(id, manifest)));
  if (letters.length === 0 || loaded.some((c) => !c)) {
    const panel = debugOn ? createDebugPanel(0) : null;
    panel?.message('A letter of the name could not be loaded');
    return { stop: () => panel?.remove(), pause() {}, resume() {} };
  }
  // Each letter in the name's units, spaced (src/name.js spaceLetters: no
  // letter's box narrower than LETTER_SPACING.least), so narrow letters never
  // crowd or overlap. Slice 5Q: on a small screen a long name goes onto two rows
  // (src/name.js wrapName), chosen once for this screen. `placed`: where they stand.
  // PR E (E3): her name is written on the clay blackboard, in the soft Learn room
  // (src/board-view.js), laid out for a screen of the board's surface shape.
  const kind = boardFor('latin');
  setLook(kind);
  const boardView = mountBoard(els.area, kind);
  const flat = spaceLetters(loaded);
  const v0 = virtualScreen(kind, window.innerWidth, window.innerHeight, leftRoom(window.innerHeight));
  const wrapped = wrapName(flat, nameRows(v0.w, v0.h, flat));
  const placed = wrapped.letters;
  const { width } = wrapped;
  const allPts = placed.flatMap((c) => c.strokes.flatMap((st) => st.points));
  const letterBox = [
    Math.min(0, ...allPts.map((q) => q[0])), Math.min(...allPts.map((q) => q[1])),
    Math.max(width, ...allPts.map((q) => q[0])), Math.max(...allPts.map((q) => q[1])),
  ];
  const lineYs = [0, TAIL_LINE + (wrapped.rows - 1) * NAME_ROWS.step];

  const ink = createInk(els.ink);
  const fx = createFx(els.fx);
  let layout = null;
  let cfg = DEFAULTS;                 // the stage tolerances with the 45 px floor, for this screen
  const toPx = (p) => letterToPx(layout, layout.offset)(p);
  const jugnu = createJugnu(els.jugnu, (p) => (layout ? toPx(p) : [0, 0]));
  const debug = debugOn ? createDebugPanel(0) : null;
  setProfile(readProfile());

  // Rounds 1 and 2.
  const rounds = roundCount(ROUNDS);
  let rp = startRounds(readRounds(gameId), rounds);
  const sitting = { failedCopies: 0, wrongStarts: 0, mirrored: 0 };
  const stage = () => stageForRound(rp.round, rounds);

  let np = startNameRound(placed.length);        // which letter now, and which are done
  const cur = () => placed[np.letter];
  const freshLetter = () => ({ ...initialState(cur().strokes.length), stage: stage() });
  let progress = freshLetter();
  let following = startPlans(cur());
  const shown = () => following[0];
  const planNow = () => planStrokes(cur(), shown().plan);
  // This round, per letter, for the 'name' log entry; and the ink of each letter's passed strokes.
  const freshStats = () => placed.map((c) => ({ letter: c.id, ok: true, helped: false, misses: 0, wrongStarts: 0, reversed: 0 }));
  let stats = freshStats();
  let letterInk = placed.map(() => []);
  let reversedStrokes = [];
  let goodStrokes = 0;
  let undoList = EMPTY_UNDO; // Slice 5O: her strokes she may take back, last on top

  let phase = 'trace';
  let alive = true;
  let attempt = null;
  let holding = null;
  let turned = null;
  let picture = null; // a word's picture card, once it is written
  // The trace of the letter being traced now (progress.js): which letter its plans belong to.
  const traceNow = () => ({ id: cur()?.id, index: cur()?.index ?? null, progress, following });
  // Slice 5P: the stuck-screen safety net (src/rescue.js).
  const rescue = createRescue({
    about: () => ({ screen: 'name', char: `${gameId} ${cur()?.id ?? ''}`.trim(), plan: following[0]?.plan ?? 0 }),
    record: logRescue,
    onRescue: (e) => debug?.message?.(`Rescued: ${e.step}${e.error ? ` (${e.error})` : ''}`),
  });
  const guard = (step, fn, recover) => Promise.resolve().then(fn).catch((e) => {
    if (alive) rescue.fail(step, e, recover);
  });

  // PR F (F1): the shape score, then the pages' real check (src/practice.js strokeChecked).
  const score = (child, ref, st) => strokeChecked(scoreMark(child, ref, st, cfg), child, ref, coverageReach(layout.unit));
  const stageCfg = () => cfg.stages[progress.stage];
  const ref = () => planNow()[progress.current].points;
  const startDot = () => ref()[0];
  const home = () => restingSpot(layout, layout.offset); // Slice 5O part 2: in the button column, under undo
  const bandWidth = () => trackLook(progress.stage).band * layout.unit;

  // Delayed steps, as in game.js: a touch-down cancels them while she traces,
  // and pauses them while Jugnu draws or the name glows.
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

  function updateDebug(result = null) {
    debug?.message(`name (${placed.length} letters)  round ${rp.round + 1}/${rounds}  stage ${progress.stage}  letter ${np.letter + 1} ${cur()?.id ?? '-'}` +
      `  stroke ${progress.current + 1}  streak ${progress.streak}  retraced ${np.retraced.map((r) => (r ? 1 : 0)).join('')}` +
      `  help ${rp.helped ? 'yes (no star)' : 'no'}\nunit ${layout ? layout.unit.toFixed(0) : '-'} px  tolerance ${(stageCfg().tolerance * (layout?.unit ?? 0)).toFixed(0)} px`);
  }

  function drawLights(lit = -1) {
    if (!els.rounds) return;
    els.rounds.classList.add('stars'); // PR E (E3): the clay stars, as on the practice pages
    els.rounds.replaceChildren(...roundLights(rp, rounds).map((kind, i) => {
      const el = document.createElement('i');
      el.className = `rl st ${kind}${i === lit ? ' lit' : ''}`;
      el.innerHTML = STAR;
      return el;
    }));
    els.rounds.hidden = false;
  }

  // The whole name's track: done letters gold, the letter she traces now with its
  // start dots (in the plan her strokes follow), the letters still to come without.
  function redraw() {
    drawLines(els.lines, layout);
    placed.forEach((c, i) => {
      const opts = { stage: progress.stage };
      if (np.done[i]) drawStageTrack(els.lines, layout, c, layout.offset, { ...opts, done: c.strokes.map(() => true), markers: false });
      // Slice 5P: the plan shown is this letter's own (shownTraceChar never uses another letter's plan).
      else if (i === np.letter) drawStageTrack(els.lines, layout, shownTraceChar(traceNow(), c), layout.offset, { ...opts, done: progress.done });
      // PR F (F1): every letter still to come shows its own guides (round 1: start
      // dots and arrows; round 2: its start dot), softer than the letter she traces now.
      else drawStageTrack(els.lines, layout, c, layout.offset, { ...opts, done: c.strokes.map(() => false), markerFade: AHEAD_FADE });
    });
  }

  let noteTimer = 0;
  function showNote(text) {
    if (!els.note) return;
    clearTimeout(noteTimer);
    if (!text) return void els.note.classList.remove('on');
    els.note.textContent = text;
    els.note.hidden = false;
    els.note.classList.add('on');
    noteTimer = setTimeout(() => els.note.classList.remove('on'), CONFIG.noteMs);
  }

  function applyLayout() {
    const w = els.area.clientWidth || window.innerWidth;
    const h = els.area.clientHeight || window.innerHeight;
    const room = boardRoom(w, h);
    const raw = (vw, vh) => { const L = nameLayout(vw, vh, width, undefined, wrapped.rows); return { layout: L, offset: L.offset }; };
    const on = pageOnBoard(kind, w, h, raw, { letters: letterBox, ys: lineYs, ...writingRoom(h), room });
    placeNote(els.note, on.board, h, on.layout.top);
    layout = { ...on.layout, offset: on.offset };
    boardView.place(on.board, !!room);
    cfg = withMinLeeway(DEFAULTS, layout.unit);
    els.area.tracePage = { layout, offset: layout.offset, letters: placed }; // for the browser checks, as in game.js
    redraw();
    ink.resize(layout, layout.offset);
    fx.resize(layout, layout.offset);
    jugnu.resize(layout.unit);
  }

  function beginStroke() {
    rescue.disarm(); // the next start dot is showing
    redraw();
    updateDebug();
    if (np.letter === 0 && progress.done.every((d) => !d)) speak('start');
    if (progress.stage === 1) jugnu.demo(markPath(ref()), CONFIG.demoMs, CONFIG.hopMs);
    else jugnu.hopTo(startDot(), CONFIG.hopMs);
  }

  function react(reason, demo, tried) {
    showNote(traceNote(reason)); // Slice 5P: the line says what happened
    if (reason === 'wrong-start') {
      const starts = new Map();
      for (const v of planCandidates(cur(), following)) starts.set(v.points[0].join(','), v.points[0]);
      for (const p of starts.values()) fx.pulse(toPx(p), START_DOT_RADIUS * layout.unit, CONFIG.pulseMs);
    }
    if (demo) {
      speak('wrongDirection');
      jugnu.demo(markPath(ref()), CONFIG.demoMs, CONFIG.hopMs);
    } else if (reason === 'wrong-direction') {
      speak('wrongDirection');
      jugnu.demo(markPath(tried), CONFIG.demoMs, CONFIG.hopMs);
    } else if (reason === 'wrong-start') {
      speak('wrongStart');
      jugnu.hopTo(startDot(), CONFIG.hopMs);
    } else {
      jugnu.hopTo(tried[0], CONFIG.hopMs);
      fx.glowPath(markPath(tried).map(toPx), bandWidth(), CONFIG.trackGlowMs);
    }
  }

  // Never stuck: Jugnu draws stroke k of the letter himself.
  async function assist(k, letterDone) {
    phase = 'held';
    if (letterDone) rescue.arm('assist', nextLetter);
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
    if (letterDone) return guard('letter-end', endLetter, nextLetter);
    toTrace();
    beginStroke();
  }

  // A letter's last stroke is done. If Jugnu drew one of its strokes, that letter
  // is traced again (once); otherwise it lights up and the next letter starts.
  async function endLetter() {
    phase = 'held';
    undoList = EMPTY_UNDO; // a finished letter stays finished
    const i = np.letter;
    const assisted = progress.assisted;
    if (assisted) Object.assign(stats[i], { ok: false, helped: true });
    const f = finishNameLetter(np, { assisted });
    np = f.state;
    rescue.arm('letter-end', nextLetter);
    if (f.again) {
      for (const id of letterInk[i]) ink.fade(id, CONFIG.fadeMs);
      letterInk[i] = [];
      progress = freshLetter();
      following = startPlans(cur());
      await wait(CONFIG.fadeMs);
      if (!alive) return;
      toTrace();
      return beginStroke();
    }
    // Slice 5P: the next letter's own strokes and plans, before anything is drawn
    // (the finished letter's plans must never be used for the next one).
    if (!f.roundDone) {
      progress = freshLetter();
      following = startPlans(cur());
    }
    // The letter lights up: its track turns gold and glows once.
    redraw();
    letterChime();
    fx.letterGlow(placed[i].strokes.map((s) => markPath(s.points).map(toPx)), LETTER_GLOW_WIDTH * layout.unit, LETTER_GLOW_MS);
    await wait(CONFIG.sparkleMs);
    if (!alive) return;
    if (f.roundDone) return endRound();
    toTrace();
    beginStroke();
  }

  // Slice 5P: the safety net's way on after a letter: the next letter's first
  // stroke, or (all letters done) the next round. np has already moved on.
  function nextLetter() {
    if (!alive || phase === 'done') return;
    cancelLater();
    jugnu.stop();
    if (np.letter >= placed.length) return nextRound(finishRound(rp, { assisted: false }, rounds));
    progress = freshLetter();
    following = startPlans(cur());
    toTrace();
    beginStroke();
  }

  // The safety net's way on after round result `r`: the next round, or the end.
  function nextRound(r) {
    if (!alive || phase === 'done') return;
    cancelLater();
    jugnu.stop();
    rp = r.state;
    if (r.allDone) {
      clearRounds(gameId);
      return finishNow();
    }
    saveRounds(gameId, rp);
    drawLights();
    freshRoundStart();
  }

  function finishNow() {
    if (phase === 'done') return;
    rescue.disarm();
    phase = 'done';
    onDone({ id: gameId, star: starEarned(rp), helped: rp.helped, ...sitting });
  }

  function freshRoundStart() {
    ink.clear();
    fx.clear();
    np = startNameRound(placed.length);
    stats = freshStats();
    letterInk = placed.map(() => []);
    progress = freshLetter();
    following = startPlans(cur());
    reversedStrokes = [];
    applyLayout();
    toTrace();
    beginStroke();
  }

  // Every letter is done: Jugnu flies the usual way any stroke she traced the
  // other way (a habit, never a fail), the round is logged, and its light comes on.
  async function endRound() {
    phase = 'held';
    rescue.arm('round-end', () => nextRound(finishRound(rp, { assisted: false }, rounds)));
    if (reversedStrokes.length > 0) {
      const paths = reversedStrokes;
      reversedStrokes = [];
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
    logAttempt(nameLogEntry({ id: gameId, round: rp.round + 1, stage: stage(), letters: stats }));
    // A helped letter was traced again, so the round itself never starts again.
    return afterRound(finishRound(rp, { assisted: false }, rounds));
  }

  // A round ended with `r` (finishRound).
  async function afterRound(r) {
    phase = 'held';
    const finished = rp.round;
    rp = r.state;
    if (r.allDone) {
      clearRounds(gameId);
      drawLights(finished);
      return finishName();
    }
    saveRounds(gameId, rp);
    drawLights(finished);
    letterChime();
    await wait(CONFIG.roundPauseMs);
    if (!alive) return;
    freshRoundStart();
  }

  // ---- the reward ----
  // Her name glows letter by letter, Jugnu flies loops over it, then the shell takes over.
  async function finishName() {
    phase = 'held';
    rescue.arm('name-glow', finishNow);
    redraw();
    speak('letterDone');
    letterChime();
    placed.forEach((c, i) => {
      const lines = c.strokes.map((s) => markPath(s.points));
      later(() => fx.letterGlow(lines.map((pts) => pts.map(toPx)), LETTER_GLOW_WIDTH * layout.unit, CONFIG.letterGlowMs), i * NAME_GLOW_STEP_MS);
    });
    await wait(placed.length * NAME_GLOW_STEP_MS);
    if (!alive) return;
    if (card) {
      // A word: its picture comes up with the word under it, Jugnu beside it.
      await wait(CONFIG.letterGlowMs / 2);
      if (!alive) return;
      rescue.kick();
      picture = card();
      els.area.appendChild(picture);
      letterChime();
      await wait(CARD_MS);
      if (alive) finishNow();
      return;
    }
    // Jugnu celebrates: loops along the top of her name, a trail of sparkles behind him.
    const loops = celebrationPath();
    later(() => fx.sparkle(loops.map(toPx), CELEBRATE_MS), CONFIG.hopMs);
    rescue.kick();
    const flown = await jugnu.demo(loops, CELEBRATE_MS, CONFIG.hopMs);
    if (!alive || !flown) return;
    letterChime();
    jugnu.hopTo(home(), CONFIG.hopMs);
    await wait(Math.max(CONFIG.hopMs, CONFIG.letterGlowMs - CELEBRATE_MS));
    if (!alive) return;
    finishNow();
  }

  // Loop-the-loops from the left of her name to the right, just above the sky line (name units).
  function celebrationPath() {
    const n = Math.max(3, Math.round(placed.length * 0.75));
    const r = 0.16;
    const pts = [];
    for (let i = 0; i <= n * 24; i++) {
      const t = i / (n * 24);
      const a = -Math.PI / 2 - t * n * 2 * Math.PI;
      pts.push([t * width + r * Math.cos(a), -0.3 + r * Math.sin(a)]);
    }
    return pts;
  }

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
    jugnu.restAt(startDot());
    const candidates = planCandidates(cur(), following);
    // Slice 5P: dots and marks judged at their place, as in every tracing screen (variants.js).
    attempt = {
      candidates,
      trackers: candidates.flatMap((v) => [createLiveTracker(trackRef(v), progress.stage, cfg), createLiveTracker([...trackRef(v)].reverse(), progress.stage, cfg)]),
      startOk: startsOk(q, candidates, progress.stage, cfg),
      wrongWay: false,
      points: [q],
    };
    ink.begin(u, styleFor(q));
  }

  function endStroke() {
    const a = attempt;
    attempt = null;
    const id = ink.end();
    const st = progress.stage;
    const current = progress.current;
    const letter = cur();
    // What this stroke may change, as it was before it (an undo puts it back).
    const snap = { progress, following, reversedStrokes: [...reversedStrokes], goodStrokes };
    // Slice 5P: the same step as every tracing screen (progress.js traceLift).
    const t = traceLift(traceNow(), letter, { points: a.points, candidates: a.candidates, startOk: a.startOk, score, cfg });
    const { pick, result, counted, lift } = t;
    following = t.trace.following;
    snap.reversed = result.reversed === true;
    if (counted && result.reason === 'wrong-start') {
      sitting.wrongStarts += 1;
      stats[np.letter].wrongStarts += 1;
    }
    if (counted && !result.ok) stats[np.letter].misses += 1;
    const variant = result.ok ? variantLabel(pick.variant) : 'none';
    if (result.ok) {
      if (result.reversed) {
        reversedStrokes.push(pick.variant.points);
        stats[np.letter].reversed += 1;
      }
      letterInk[np.letter].push(id);
    }

    logAttempt({ ...strokeLogEntry({ char: letter.id, stage: st, pick, result, variant, counted, assisted: lift.assist }), in: gameId, letter: np.letter });

    progress = lift.state;
    if (!rp.helped && isHelp(st, lift)) {
      rp = markHelp(rp);
      saveRounds(gameId, rp);
    }
    updateDebug();

    if (result.ok) {
      chime();
      fx.sparkle(markPath(pick.variant.points).map(toPx), CONFIG.sparkleMs);
      if (lift.letterDone) return guard('letter-end', endLetter, nextLetter);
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
    cancelLater(); // the next stroke's demonstration, or the judging wait
    hush();
    fx.clear();
    ink.remove(entry.id);
    showNote(null);
    const k = np.letter;
    ({ progress, following, goodStrokes } = entry.snap);
    reversedStrokes = entry.snap.reversedStrokes;
    if (entry.snap.reversed) stats[k].reversed -= 1; // misses and wrong starts were real tries: they stay
    letterInk[k] = letterInk[k].filter((id) => id !== entry.id);
    logAttempt(undoLogEntry({ char: placed[k].id, mode: 'trace', stroke: undoList.length, extra: { in: gameId, letter: k, round: rp.round + 1, stage: progress.stage } }));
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
        styles.push(styleFor(q));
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
      delete els.area.tracePage;
      picture?.remove();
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
    },
  };
}
