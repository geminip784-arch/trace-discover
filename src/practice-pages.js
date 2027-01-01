// practice-pages.js — the practice pages on screen, for a letter or number
// (English or Urdu) and for her name. The rules are in src/practice.js:
//   page 1  guided tracing as round 1 (dotted letters, start dots, arrows), letter by letter
//   page 2  a faint dotted guide with one start dot per letter; checked (src/practice.js judgePage)
//   page 3  the writing lines, a small model above them, a very faint ghost and a
//           green start dot; checked the same way
// A passed page shows its star and the next page comes by itself; after page
// 3's star, a short celebration and back to the board (onFinish). A page
// checked and not there yet: Jugnu says try again, her ink fades out and the
// part she missed glows; after 2 misses on the page Jugnu flies that part once.
// He never draws it for her.
// Her name's review (startFreeWriting) is page 3 alone, with one firefly. PR F
// (F1): it has page 3's ghost, a green start dot on every letter and page 3's
// check (a scribble never passes); then its star and the next tile.
//
// While she writes on a page:
//   - every stroke she makes stays where she put it, anywhere on the screen, at
//     full strength (a stroke off the track on page 1 is shown dim, as in round 1,
//     and stays). Undo takes away her last stroke only.
//   - nothing moves, resizes or clears while she is on a page. Her ink is kept
//     in the page's own units, and when the screen changes size the whole page
//     is scaled and centred as one (src/practice.js fitPage).
//   - her ink fades only after a check that was not there yet (PR A).
// Jugnu never corrects her. On page 1 he flies each stroke before she traces it
// and, after 2 misses on a stroke, shows that same stroke again. "Show me"
// (pages 1 and 2, only when she taps it) has him draw the page's whole letter or
// name from its first stroke on the layer under her ink (#demo); the trail fades
// away when he has finished. Her touch ends a demonstration at once.
//
// Extra practice: nothing here reads or saves stars, rounds, reviews, helper
// levels or the practice-more list. It adds 'practice' entries (and page 1's
// strokes, marked in: 'practice') to the attempt log, and each finished page 3
// adds to that character's page count and sticker.

import {
  drawLines, linesFor, drawStageTrack, createInk, createFx, letterToPx, pxToLetter, writingLayout,
  START_DOT_RADIUS, trackLook, markPath, drawModelCard, drawCopyHelper, isUpright,
  setLook, TAIL_LINE, URDU_EXTENT, START_GREEN, PAGE3_FAINT, AHEAD_FADE, leftRoom, rightRoom, penOf,
} from './render.js';
import { boardFor, pageOnBoard, virtualScreen, fitBoard, letterCardBox, boardRoom, writingRoom } from './board.js';
import { mountBoard, placeNote } from './board-view.js';
import { createMarkZoom, zoomFor, zoomPart, zoomLayout, zoomBoard, zoomEdges, besideMark, sizeUnit } from './mark-zoom.js';
import { teeParts } from './mark-shape.js';
import { cardPicture, objectPicture } from './finds.js';
import { glyphOf } from './session.js';
import { trackSinglePointer } from './input.js';
import { DEFAULTS, createLiveTracker, withMinLeeway } from './geometry.js';
import { variantLabel, planCandidates, startPlans, planStrokes, scoreMark, trackRef, startsOk, markRings, isMarkRef, isMarkPart, withParts } from './variants.js';
import { CONFIG, initialState, strokeLogEntry, startNameRound, finishNameLetter, traceLift, shownTraceChar } from './progress.js';
import { createRescue } from './rescue.js';
import { traceNote, pageNote } from './notes.js';
import {
  startPractice as firstPage, finishPage, nextPage, canShowMe, canFinishFree, fireflies, guidePoints, coverage,
  coverageReach, freeLines, fitPage, practiceLogEntry, PAGE_ONE_RULES,
  judgePage, guideParts, readyToCheck, afterPass, canCheck, CHECK, strokeChecked,
} from './practice.js';
import { logAttempt, readProfile, savePracticePage, logRescue, saveTry } from './storage.js';
import { speak, unlock, hush, chime, letterChime, popSound, setProfile } from './audio.js';
import { createJugnu, practiceRest, PRACTICE_JUGNU, jugnuUnit, SIZE } from './jugnu.js';
import { createDemoSkip } from './demo-skip.js';
import { loadChar, pauseAnimations } from './game.js';
import { NAME_ID, spaceLetters, placeLetters, nameLayout, nameCopyLayout, nameRows, wrapName, fitFor, NAME_CARD, NAME_DEMO_MS, NAME_ROWS } from './name.js';
import { NEXT_PAGE, STAR, ICONS } from './art.js';
import { EMPTY_UNDO, pushUndo, popUndo, canUndo, undoLogEntry, eraseUndo, eraseLogEntry } from './undo.js';

const HALF_GLOW_WIDTH = 0.05; // the half of a little ṭ still to come (as game.js)
const TRAIL_WIDTH = 0.16;          // Jugnu's glowing trail when he shows the letter, line units
const LETTER_GLOW_WIDTH = 0.12;    // a letter's glow when page 1 has it traced, line units
const LETTER_GLOW_MS = 900;
const PLAIN_INK = { dim: false, glow: true }; // pages 2 and 3: her ink always full and glowing
const TRACE_STAGE = 1;             // page 1 is traced like round 1
// The done button (index.html #done, page 3) and the tick on it.
// PR C (C5): the wipe: how long her ink takes to fade and the sweep to cross it, and the sweeping picture's size (px).
export const ERASE = { fadeMs: 450, sweepMs: 520, size: 110 };
export const DONE_TICK = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 34 L27 47 L51 19" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// The practice pages for one character (`id`) or her name (`id` NAME_ID, `letters` its character ids).
// els: { area, lines, demo, ink, fx, jugnu, rounds, note, next, showme, done }.
// onFinish({ id }) after page 3's star and the celebration: back to the board.
// Returns { stop(), pause(), resume(), undo(), canUndo(), showMe() }.
export function startPractice(els, { id, letters = [id], manifest = [], onFinish = () => {} }) {
  return run(els, { id, letters, manifest, review: false, onFinish });
}

// Her name's review (Slice 5K's copy-it round): page 3 alone, checked as page 3 (PR F).
// onDone({ id, star: false, helped: false, failedCopies: 0, wrongStarts: 0, mirrored: 0, review: true })
// once she has tapped done and then the next tile.
export function startFreeWriting(els, { id = NAME_ID, letters, manifest = [], onDone = () => {} }) {
  return run(els, { id, letters, manifest, review: true, onDone });
}

const STUB = { stop() {}, pause() {}, resume() {}, undo: () => false, canUndo: () => false, showMe: () => false, erase: () => false, canErase: () => false };

async function run(els, { id, letters, manifest, review, onDone = () => {}, onFinish = () => {} }) {
  const loaded = await Promise.all(letters.map((c) => loadChar(c, manifest)));
  if (letters.length === 0 || loaded.some((c) => !c)) return STUB;
  const isName = id === NAME_ID;
  const rtl = !isName && loaded[0].direction === 'rtl'; // an Urdu letter: Jugnu perches to the right of start dots
  // Slice A2: the clay board this page is written on, and its colours.
  const urdu = !isName && loaded[0].script === 'urdu';
  const kind = boardFor(urdu ? 'urdu' : 'latin');
  setLook(kind);
  // A page is laid out for a screen of the surface's shape (as tall as the real
  // one, with the button column's room beside it), then put on the surface.
  const virtual = (w, h) => virtualScreen(kind, w, h, leftRoom(h));
  // The letters in the page's units: her name spaced (no letter crowds the next)
  // and, on a small screen, on two rows (chosen once, for the whole sitting).
  const flat = isName ? spaceLetters(loaded) : placeLetters(loaded);
  const v0 = virtual(window.innerWidth, window.innerHeight);
  const wrapped = wrapName(flat, isName ? nameRows(v0.w, v0.h, flat) : 1);
  const placed = wrapped.letters;
  const width = wrapped.width;
  const model = { id, width, script: loaded[0].script, direction: loaded[0].direction, strokes: placed.flatMap((c) => c.strokes) };

  // The board's picture, under everything on the page; PR E (E4): standing in
  // the soft Learn room (src/board-view.js), or full screen on a small one.
  const boardView = mountBoard(els.area, kind);
  const boardArt = boardView.img;
  // PR C (C6): on the takhti, a small cream clay card on the left with the letter
  // and one picture of a word that starts with it (the letter alone if none fits).
  // Under her ink, like the board: it never takes a touch.
  let card = null;
  if (urdu) {
    card = document.createElement('div');
    card.id = 'letter-card';
    card.setAttribute('aria-hidden', 'true');
    const glyph = glyphOf(loaded[0].id);
    const pic = cardPicture(loaded[0].id, glyph);
    card.innerHTML = `<span class="lc-letter"></span>${pic ? `<img class="lc-pic" src="${objectPicture(pic)}" alt="" draggable="false">` : ''}`;
    card.querySelector('.lc-letter').textContent = glyph;
    card.classList.toggle('alone', !pic);
    card.querySelector('.lc-pic')?.addEventListener('error', (e) => { e.target.remove(); card.classList.add('alone'); });
    boardView.hold.after(card);
  }
  // The letters' box (letter units) and the lines' heights: what onSurface fits on the board.
  const allPoints = placed.flatMap((c) => c.strokes.flatMap((st) => st.points));
  const letterBox = [
    Math.min(0, ...allPoints.map((q) => q[0])), Math.min(...allPoints.map((q) => q[1])),
    Math.max(width, ...allPoints.map((q) => q[0])), Math.max(...allPoints.map((q) => q[1])),
  ];
  const rowsDown = (wrapped.rows - 1) * NAME_ROWS.step;
  const lineYs = urdu ? [URDU_EXTENT.top, URDU_EXTENT.bottom] : [0, TAIL_LINE + rowsDown];

  const ink = createInk(els.ink);
  const under = createFx(els.demo ?? els.fx); // Jugnu's trails and glows: under her ink
  let layout = null;
  let offset = 0;
  let base = null;            // this page's own layout: { layout, offset, w, h }
  let cfg = DEFAULTS;         // the stage tolerances with the 45 px floor, for this screen
  const toPx = (p) => letterToPx(layout, offset)(p);
  const jugnu = createJugnu(els.jugnu, (p) => (layout ? toPx(p) : [0, 0]), { rtl, avoid: isName ? [] : markRings(loaded[0]) });
  setProfile(readProfile());

  let state = review ? { page: 3, done: false } : firstPage();
  let setNo = 1;              // sets of pages this sitting (the log's `page`)
  let phase = 'trace';        // 'trace' | 'held' | 'done'
  let alive = true;
  let attempt = null;
  let holding = null;
  let turned = null;
  let undoList = EMPTY_UNDO;
  let mine = [];              // her strokes on this page: { id, points (page units) }
  let misses = 0;             // pages 2 and 3: checks not there yet, on this page
  let checkToken = 0;         // the waiting check (CHECK.idleMs); a new stroke cancels it

  // Page 1: letter by letter, as round 1.
  let np = startNameRound(placed.length);
  const cur = () => placed[np.letter];
  const freshLetter = () => ({ ...initialState(cur().strokes.length), stage: TRACE_STAGE });
  let progress = freshLetter();
  let following = startPlans(cur());
  let half = null;            // the first half of a little ṭ, waiting for the other (as game.js)
  let near = null;            // the small mark page 1 is close up on (src/mark-zoom.js)
  const zoom = createMarkZoom(() => { if (alive) applyLayout(); });
  const planNow = () => planStrokes(cur(), following[0].plan);
  let trace = { misses: 0, wrongStarts: 0, reversed: 0 };
  let reversedStrokes = [];
  let goodStrokes = 0;
  const traceNow = () => ({ id: cur()?.id, index: cur()?.index ?? null, progress, following });

  // Slice 5P: the stuck-screen safety net, between page 1's letters.
  const rescue = createRescue({
    about: () => ({ screen: isName ? 'name-practice' : 'practice', char: id, plan: following[0]?.plan ?? 0 }),
    record: logRescue,
  });
  const guard = (step, fn, recover) => Promise.resolve().then(fn).catch((e) => {
    if (alive) rescue.fail(step, e, recover);
  });

  // PR F (F1): page 1's strokes pass the pages' real check too (strokeChecked).
  const score = (child, ref, st) => strokeChecked(scoreMark(child, ref, st, cfg), child, ref, coverageReach(layout.unit));
  const ref = () => planNow()[progress.current].points;
  const startDot = () => ref()[0];
  // PR E (E4): one fixed size where the board stands in the room (the tablet); a
  // phone keeps him at the letters' scale, so he never covers its buttons.
  const jugnuPx = () => (base && boardRoom(base.w, base.h) ? PRACTICE_JUGNU.px : SIZE * sizeUnit(layout));
  const home = () => practiceRest(layout, offset, rtl, jugnuPx());
  const bandWidth = () => trackLook(TRACE_STAGE).band * sizeUnit(layout);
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

  // Her touch during a demonstration ends it at once (src/demo-skip.js); her
  // stroke starts from that touch as soon as she may write.
  let waiting = null;
  const demos = createDemoSkip(() => { jugnu.stop(); jugnu.restAt(home()); under.clear(); });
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

  // ---- the stars (top right, PR C: C4): one per page, empty, then filled gold
  // as each page passes; a column on the right, each on a small cream clay disc ----
  function drawLights(lit = -1) {
    if (!els.rounds) return;
    const kinds = review ? [state.done ? 'done' : 'now'] : fireflies(state);
    els.rounds.replaceChildren(...kinds.map((kind, i) => {
      const el = document.createElement('i');
      el.className = `rl st ${kind}${i === lit ? ' lit' : ''}`;
      el.innerHTML = STAR;
      return el;
    }));
    els.rounds.hidden = false;
  }

  // ---- the parent-facing line (page 1 only: why a stroke did not count) ----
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

  // ---- the buttons ----
  let star = null; // page 3's star, once she has tapped done
  function showButtons() {
    const done = phase === 'done';
    document.body.dataset.sheet = String(state.page);
    if (els.showme) els.showme.hidden = !canShowMe(state) || done;
    if (els.done) els.done.hidden = !(review ? canFinishFree(state) : canCheck(state)) || done;
    if (els.next) els.next.hidden = !(done && review); // the pages move on by themselves
  }

  // ---- drawing the page ----
  function redraw() {
    if (state.page === 3) {
      drawLines(els.lines, layout, freeLines(placed));
      drawModelCard(els.lines, layout, layout.card, model, placed);
      // PR A: a very faint ghost on the lines (fainter than page 2's) and a green start dot.
      // PR F (F1): her name gets a green start dot on every letter, and her
      // name's review has the same ghost, dots and check as page 3.
      const ghost = placed.flatMap((c) => c.strokes.map((s) => markPath(s.points)));
      const dots = (isName ? placed : placed.slice(0, 1)).map((c) => ({ at: c.strokes[0].points[0], label: null }));
      drawCopyHelper(els.lines, layout, model, offset, { marks: { ghost, dots }, faint: PAGE3_FAINT, dot: START_GREEN });
      return;
    }
    drawLines(els.lines, layout, isName ? undefined : linesFor(loaded[0]));
    if (state.page === 2) {
      // A faint dotted guide of every letter, and each letter's first start dot.
      const ghost = placed.flatMap((c) => c.strokes.map((s) => markPath(s.points)));
      const dots = placed.map((c) => ({ at: c.strokes[0].points[0], label: null }));
      drawCopyHelper(els.lines, layout, model, offset, { marks: { ghost, dots } });
      return;
    }
    placed.forEach((c, i) => {
      const opts = { stage: TRACE_STAGE };
      if (np.done[i] || state.done) drawStageTrack(els.lines, layout, c, offset, { ...opts, done: allDone(c), markers: false });
      else if (i === np.letter) drawStageTrack(els.lines, layout, shownTraceChar(traceNow(), c), offset, { ...opts, done: progress.done });
      // PR F (F1): every letter still to come shows its start dots and arrows, softer.
      else drawStageTrack(els.lines, layout, c, offset, { ...opts, done: c.strokes.map(() => false), markerFade: AHEAD_FADE });
    });
  }

  // The page's own layout, for a w x h screen: on the board's writing surface (Slice A2).
  function pageLayout(w, h) {
    return pageOnBoard(kind, w, h, rawLayout, { letters: letterBox, ys: lineYs, ...writingRoom(h), room: boardRoom(w, h) });
  }
  // The page as laid out before Slice A2, for a w x h screen.
  function rawLayout(w, h) {
    if (state.page === 3) {
      const L = nameCopyLayout(w, h, width, fitFor(h), NAME_CARD, wrapped.rows);
      return { layout: L, offset: L.offset };
    }
    if (isName) {
      const L = nameLayout(w, h, width, fitFor(h), wrapped.rows);
      return { layout: L, offset: L.offset };
    }
    const { layout: L, offset: o } = writingLayout(w, h, loaded[0], false);
    return { layout: L, offset: o };
  }

  // A page is laid out once, when it starts; later sizes scale it as one
  // (fitPage), so her ink never moves against the lines. Until she has written
  // on it (and while the tablet is upright) it is simply laid out afresh.
  function applyLayout() {
    const w = els.area.clientWidth || window.innerWidth;
    const h = els.area.clientHeight || window.innerHeight;
    const fresh = !base || (mine.length === 0 && !attempt && !jugnu.demoing() && phase !== 'done') || isUpright(base.w, base.h);
    if (fresh && !isUpright(w, h)) base = { ...pageLayout(w, h), w, h };
    if (!base) base = { ...pageLayout(w, h), w, h };
    layout = fitPage(base.layout, base.w, base.h, w, h);
    offset = base.offset;
    const b = fitBoard(base.board, base.w, base.h, w, h);
    placeNote(els.note, b, h, layout.top);
    const full = near && zoom.amount() > 0 ? zoomFor(near, layout, offset, w, h, zoomEdges(w, h, leftRoom(h), rightRoom(h))) : null;
    if (full) {
      const z = zoomPart(full, zoom.amount());
      layout = zoomLayout(layout, penOf(layout), z, w, h);
      boardView.place(zoomBoard(b, z), !!boardRoom(base.w, base.h));
    } else boardView.place(b, !!boardRoom(base.w, base.h));
    placeCard(b, w);
    card?.classList.toggle('away', !!full);
    jugnu.closeUp(full ? besideMark(near, layout, penOf(layout)) : null);
    // For the browser checks (tools/practice-checks.cjs): where the page is now. Never read by the app.
    els.area.practicePage = { layout, offset, letters: placed };
    cfg = withMinLeeway(DEFAULTS, layout.unit);
    redraw();
    ink.resize(layout, offset);
    under.resize(layout, offset);
    jugnu.resize(jugnuUnit(jugnuPx())); // PR E (E4): one fixed size on every board (the tablet)
    if (star) placeStar();
  }

  // The takhti page's letter card, left of the takhti (src/board.js letterCardBox).
  function placeCard(b, w) {
    if (!card) return;
    const box = letterCardBox(b, leftRoom(base.h) * Math.min(1, w / base.w));
    card.hidden = !box;
    if (!box) return;
    Object.assign(card.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
    card.style.setProperty('--card', `${box.w}px`);
  }

  // ---- page 1: traced letter by letter, like round 1 ----

  function beginStroke() {
    rescue.disarm(); // the next start dot is showing
    redraw();
    if (np.letter === 0 && progress.done.every((d) => !d)) speak('start');
    const lead = () => jugnu.demo(markPath(ref()), CONFIG.demoMs, CONFIG.hopMs);
    // All that is left of the letter is a mark: the page comes near first (as game.js).
    const close = planCandidates(cur(), following).every((v) => isMarkRef(v.points));
    if (!close && zoom.amount() === 0) return void lead();
    const target = ref();
    if (close) near = target;
    zoom.to(close).then(() => { if (alive && phase === 'trace' && !attempt && ref() === target) lead(); });
  }

  function react(reason, demo, tried) {
    showNote(traceNote(reason));
    if (reason === 'wrong-start') {
      const starts = new Map();
      for (const v of planCandidates(cur(), following)) starts.set(v.points[0].join(','), v.points[0]);
      for (const p of starts.values()) under.pulse(toPx(p), START_DOT_RADIUS * sizeUnit(layout), CONFIG.pulseMs);
    }
    if (demo) {
      // After 2 misses on a stroke: Jugnu shows that stroke (the one she is on) again.
      speak('wrongDirection');
      jugnu.demo(markPath(ref()), CONFIG.demoMs, CONFIG.hopMs);
    } else if (reason === 'wrong-start') {
      speak('wrongStart');
      jugnu.hopTo(startDot(), CONFIG.hopMs);
    } else {
      jugnu.hopTo(tried[0], CONFIG.hopMs);
      under.glowPath(markPath(tried).map(toPx), bandWidth(), CONFIG.trackGlowMs);
    }
  }

  // A letter's last stroke is done: it lights up and the next letter starts.
  async function endLetter() {
    phase = 'held';
    undoList = EMPTY_UNDO; // a finished letter stays finished
    const i = np.letter;
    const f = finishNameLetter(np, { assisted: false });
    np = f.state;
    rescue.arm('letter-end', nextLetter);
    if (!f.roundDone) {
      progress = freshLetter();
      following = startPlans(cur());
    }
    redraw();
    if (zoom.amount() > 0) {
      await wait(CONFIG.sparkleMs); // her mark is done: seen close up, then the whole letter again
      if (!alive) return;
      await zoom.to(false);
      if (!alive) return;
    }
    letterChime();
    under.letterGlow(placed[i].strokes.map((s) => markPath(s.points).map(toPx)), LETTER_GLOW_WIDTH * layout.unit, LETTER_GLOW_MS);
    await wait(CONFIG.sparkleMs);
    if (!alive) return;
    if (f.roundDone) return endTrace();
    toTrace();
    beginStroke();
  }

  // The safety net's way on after a letter: the next letter, or the page is done.
  function nextLetter() {
    if (!alive || phase === 'done') return;
    cancelLater();
    jugnu.stop();
    if (np.letter >= placed.length) return pageDone();
    progress = freshLetter();
    following = startPlans(cur());
    toTrace();
    beginStroke();
  }

  // Page 1 is traced: strokes she traced the other way are flown the usual way once.
  async function endTrace() {
    phase = 'held';
    rescue.arm('trace-end', pageDone);
    if (reversedStrokes.length > 0) {
      const paths = reversedStrokes;
      reversedStrokes = [];
      showNote(traceNote('reversed'));
      const show = demos.begin();
      for (const pts of paths) {
        const flown = await jugnu.demo(pts, CONFIG.demoMs, CONFIG.hopMs);
        if (!alive || (!flown && !show.skipped)) { demos.end(show); return; }
        if (show.skipped) break;
        rescue.kick();
      }
      demos.end(show);
    }
    pageDone();
  }

  // Her writing on pages 2 (over a faint letter) and 3, for the parent's progress page (src/last-tries.js).
  function keepTry(ok, why = null) {
    if (state.page > 1) saveTry(id, { strokes: mine.map((s) => s.points), how: state.page === 3 ? 'free' : 'traced', ok, why });
  }

  // ---- a page is finished: its star, then the next page by itself ----

  function pageDone() {
    if (!alive || phase === 'done') return;
    cancelLater();
    rescue.disarm();
    checkToken += 1;
    phase = 'done';
    state = finishPage(state);
    undoList = EMPTY_UNDO;
    const reach = coverageReach(layout.unit);
    logAttempt(practiceLogEntry({
      char: id,
      page: setNo,
      sheet: state.page,
      strokes: mine.length,
      covered: state.page === 2 ? coverage(mine.map((s) => s.points), guidePoints(placed), reach) : null,
      trace: state.page === 1 ? trace : null,
      review,
    }));
    keepTry(true);
    if (state.page === 3 && !review) savePracticePage(id);
    drawLights(review ? 0 : state.page - 1);
    letterChime();
    speak('letterDone');
    showNote(null);
    redraw();
    showStar();
    for (const s of mine) under.sparkle([toPx(s.points[0])], CONFIG.sparkleMs);
    showButtons();
    if (review) {
      if (els.next) {
        // Jugnu perches on top of the next tile (left column), out of her writing.
        const box = els.next.getBoundingClientRect();
        jugnu.hopTo(pxToLetter({ x: box.left + box.width / 2, y: box.top - 4 }, layout, offset), CONFIG.hopMs);
      }
      return;
    }
    if (afterPass(state) === 'board') return void celebrate();
    later(advance, CHECK.passMs);
  }

  // After page 3's star: the whole letter glows, sparkles and Jugnu, then back to the board.
  async function celebrate() {
    const all = placed.flatMap((c) => c.strokes.map((s) => markPath(s.points).map(toPx)));
    under.letterGlow(all, LETTER_GLOW_WIDTH * layout.unit, CHECK.partyMs);
    under.sparkle(all.flat(), CHECK.partyMs / 2);
    star?.classList.add('party');
    jugnu.hopTo(home(), CONFIG.hopMs);
    await wait(CHECK.partyMs);
    if (!alive) return;
    alive = false;
    cleanUp();
    onFinish({ id });
  }

  // ---- pages 2 and 3: the check (src/practice.js judgePage) ----
  const judgeNow = () => judgePage(mine.map((s) => s.points), placed, coverageReach(layout.unit));

  // Once she has drawn as many strokes as the letter has parts, a check that
  // is not there yet waits until she has stopped for CHECK.idleMs.
  function armCheck() {
    const t = ++checkToken;
    if (!readyToCheck(mine.length, placed)) return;
    later(() => { if (t === checkToken) checkNow(); }, CHECK.idleMs);
  }

  // The check, now (the done button, or the wait is over).
  function checkNow() {
    if (!alive || phase !== 'trace' || attempt || turned || state.page < 2) return;
    checkToken += 1;
    const r = judgeNow();
    if (r.ok) { chime(); return pageDone(); }
    if (r.reason === 'empty') return;
    missed(r);
  }

  // Not there yet: Jugnu says try again, her ink fades out, the part she missed
  // glows (a dot pulses). After CHECK.missesForDemo misses on this page, Jugnu
  // flies that part once (never drawing it for her).
  async function missed(r) {
    misses += 1;
    logAttempt(practiceLogEntry({ char: id, page: setNo, sheet: state.page, strokes: mine.length, ok: false, reason: r.reason, review }));
    const parts = guideParts(placed);
    const part = r.reason === 'missing' ? parts[r.missed[0]] : null;
    speak('tryAgain');
    const line = pageNote(part?.mark ? 'missing-mark' : part?.kind === 'dot' ? 'missing-dot' : r.reason);
    keepTry(false, line);
    showNote(line);
    for (const s of mine) ink.fade(s.id, CHECK.fadeMs);
    mine = [];
    undoList = EMPTY_UNDO;
    const glow = (pts) => under.partGlow(markPath(pts).map(toPx), LETTER_GLOW_WIDTH * layout.unit, CHECK.glowMs);
    const pulseDot = (p) => under.pulse(toPx(p), START_DOT_RADIUS * layout.unit, CHECK.glowMs);
    // A small mark glows in its own shape, with a thin line, so its loop can be seen.
    const glowMark = (m) => under.partGlow(markPath(m.points).map(toPx), HALF_GLOW_WIDTH * layout.unit, CHECK.glowMs);
    if (part?.mark) glowMark(part.mark);
    else if (part?.kind === 'dot') pulseDot(part.path[0]);
    else if (part) glow(part.path);
    else for (const p of parts) (p.mark ? glowMark(p.mark) : p.kind === 'dot' ? pulseDot(p.path[0]) : glow(p.path)); // stray ink: the whole letter glows
    if (!part || misses < CHECK.missesForDemo) {
      jugnu.hopTo(part ? part.path[0] : home(), CONFIG.hopMs);
      return;
    }
    // Jugnu flies the missed part once (a dot: he hops onto it).
    phase = 'held';
    const show = demos.begin();
    if (part.mark) await jugnu.demo(markPath(part.mark.points), CONFIG.demoMs, CONFIG.hopMs);
    else if (part.kind === 'line') await jugnu.demo(markPath(part.path), CONFIG.demoMs, CONFIG.hopMs);
    else await jugnu.hopTo(part.path[0], CONFIG.hopMs);
    demos.end(show);
    if (!alive) return;
    if (!show.skipped) jugnu.hopTo(home(), CONFIG.hopMs);
    if (phase === 'held') toTrace();
  }

  // A page's star: a big gold star at the top right, under the fireflies. It
  // never takes a touch and goes when the next page comes.
  function showStar() {
    star = document.createElement('div');
    star.className = 'page-star';
    star.innerHTML = STAR;
    document.body.appendChild(star);
    placeStar();
  }
  function placeStar() {
    if (!star || !layout) return;
    const r = els.rounds?.getBoundingClientRect();
    star.style.top = `${Math.round((r && r.height ? r.bottom : 56) + 8)}px`;
  }
  function dropStar() {
    star?.remove();
    star = null;
  }

  // Her name's review: the next tile ends it.
  function freshSheet() {
    if (phase !== 'done' || !alive || !review) return;
    popSound();
    alive = false;
    cleanUp();
    onDone({ id, star: false, helped: false, failedCopies: 0, wrongStarts: 0, mirrored: 0, review: true });
  }

  // The next page, by itself after a passed page's star.
  function advance() {
    if (phase !== 'done' || !alive) return;
    half = null;
    near = null;
    state = nextPage(state);
    mine = [];
    misses = 0;
    undoList = EMPTY_UNDO;
    np = startNameRound(placed.length);
    progress = freshLetter();
    following = startPlans(cur());
    trace = { misses: 0, wrongStarts: 0, reversed: 0 };
    reversedStrokes = [];
    goodStrokes = 0;
    dropStar();
    ink.clear();
    under.clear();
    showNote(null);
    base = null;
    applyLayout();
    drawLights();
    begin();
  }

  function begin() {
    toTrace(); // before the buttons: they follow the phase
    showButtons();
    jugnu.restAt(home());
    if (state.page === 1) return beginStroke();
    speak('start');
  }

  // ---- "show me" (pages 1 and 2, only when she taps it) ----
  // Jugnu draws this page's whole letter (or her whole name) from its first
  // stroke, leaving a glowing trail on the layer under her ink, then the trail
  // fades away. Nothing she has written is touched, and nothing is scored.
  async function showMe() {
    if (!alive || !canShowMe(state) || phase !== 'trace' || attempt || holding || turned) return false;
    phase = 'held';
    cancelLater();
    hush();
    under.clear();
    jugnu.stop();
    const paths = placed.flatMap((c) => c.strokes.map((s) => markPath(s.points)));
    const ms = isName ? NAME_DEMO_MS : CONFIG.demoMs;
    const show = demos.begin();
    const trails = [];
    for (const path of paths) {
      const trail = under.trail(path.map(toPx), TRAIL_WIDTH * sizeUnit(layout));
      trails.push(trail);
      const flown = await jugnu.demo(path, ms, CONFIG.hopMs, (f) => trail.set(f));
      if (!alive) return true;
      if (show.skipped || !flown) break;
    }
    demos.end(show);
    if (!show.skipped) {
      for (const t of trails) t.fadeOut(CONFIG.trailFadeMs);
      jugnu.hopTo(home(), CONFIG.hopMs);
    }
    if (phase === 'held') toTrace();
    return true;
  }

  // ---- her finger ----

  function styleFor(q) {
    const states = attempt.trackers.map((t) => t.update(q));
    const on = states.filter((s) => s.onPath);
    if (on.length > 0 && on.every((s) => s.wrongWay)) attempt.wrongWay = true;
    return { dim: !attempt.startOk || (on.length === 0 && !attempt.mark), glow: !attempt.wrongWay };
  }

  const toPage = (p) => {
    const q = pxToLetter(p, layout, offset);
    return { u: { x: q[0], y: q[1] }, q };
  };

  function hold() {
    hush();
    ink.settle();
    jugnu.pause();
    pauseLater();
    rescue.pause();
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
    zoom.settle(); // the page is where it is going before her ink starts
    const { u, q } = toPage(p);
    if (state.page > 1) {
      // On her own: no track to follow, so her ink is always full.
      checkToken += 1; // a waiting check waits for this stroke too
      jugnu.stop();
      attempt = { free: true, points: [q] };
      ink.begin(u, PLAIN_INK);
      return;
    }
    cancelLater();
    ink.settle();
    jugnu.restAt(startDot());
    const candidates = planCandidates(cur(), following);
    attempt = {
      candidates,
      mark: candidates.every((v) => isMarkRef(v.points)),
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
    const inkId = ink.end();
    mine.push({ id: inkId, points: a.points });
    if (a.free) {
      undoList = pushUndo(undoList, { kind: 'free', id: inkId });
      if (judgeNow().ok) {
        chime();
        return pageDone();
      }
      armCheck();
      return;
    }
    // Page 1: the same step as every tracing screen (progress.js traceLift),
    // without Jugnu drawing a stroke for her (PAGE_ONE_RULES).
    const letter = cur();
    const snap = { progress, following, reversedStrokes: [...reversedStrokes], goodStrokes, trace: { ...trace } };
    const t = traceLift(traceNow(), letter, { points: half ? withParts([half.points, a.points]) : a.points, candidates: a.candidates, startOk: a.startOk, score, cfg, rules: PAGE_ONE_RULES });
    const { pick, result, counted, lift } = t;
    following = t.trace.following;
    if (counted && result.reason === 'wrong-start') trace.wrongStarts += 1;
    if (counted && !result.ok) trace.misses += 1;
    const variant = result.ok ? variantLabel(pick.variant) : 'none';
    if (result.ok && result.reversed) {
      reversedStrokes.push(pick.variant.points);
      trace.reversed += 1;
    }
    logAttempt({ ...strokeLogEntry({ char: letter.id, stage: TRACE_STAGE, pick, result, variant, counted, assisted: false }), in: 'practice', of: id, letter: np.letter, page: setNo });
    progress = lift.state;
    half = null;
    if (isMarkPart(result.reason)) {
      // One half of the little ṭ: the other half glows, and her next stroke joins this one.
      half = { id: inkId, points: a.points };
      undoList = pushUndo(undoList, { kind: 'miss', id: inkId, snap });
      const other = teeParts(pick.variant.points)[result.reason === 'mark-loop' ? 'loop' : 'stick'];
      showNote(traceNote(result.reason));
      jugnu.hopTo(other[0], CONFIG.hopMs);
      under.partGlow(other.map(toPx), HALF_GLOW_WIDTH * sizeUnit(layout), CONFIG.copyReasonMs);
      return;
    }
    if (result.ok) {
      chime();
      under.sparkle(markPath(pick.variant.points).map(toPx), CONFIG.sparkleMs);
      if (lift.letterDone) return guard('letter-end', endLetter, nextLetter);
      undoList = pushUndo(undoList, { kind: 'trace', id: inkId, snap });
      goodStrokes += 1;
      if (goodStrokes % CONFIG.goodEvery === 0) speak('good');
      redraw();
      later(beginStroke, CONFIG.sparkleMs);
      return;
    }
    // A stroke that did not count stays where she drew it (dim where it left the track).
    undoList = pushUndo(undoList, { kind: 'miss', id: inkId, snap });
    react(result.reason, lift.demo, pick.variant.points);
  }

  // ---- undo: her last stroke only ----

  const undoAllowed = () => canUndo({
    list: undoList, phase, drawing: attempt !== null || holding !== null, demoing: jugnu.demoing(), paused: turned !== null, alive,
  });

  function undo() {
    if (!undoAllowed()) return false;
    const { entry, list } = popUndo(undoList);
    undoList = list;
    hush();
    ink.remove(entry.id);
    mine = mine.filter((s) => s.id !== entry.id);
    const extra = { in: 'practice', of: id, page: setNo, sheet: state.page };
    if (entry.kind === 'free') {
      logAttempt(undoLogEntry({ char: id, mode: 'free', stroke: mine.length, extra }));
      armCheck(); // a waiting check starts again, for what is left
      return true;
    }
    cancelLater();
    showNote(null);
    half = null;
    ({ progress, following, goodStrokes, trace } = entry.snap);
    reversedStrokes = entry.snap.reversedStrokes;
    logAttempt(undoLogEntry({ char: cur().id, mode: 'trace', stroke: undoList.length, extra: { ...extra, letter: np.letter } }));
    if (entry.kind === 'trace') beginStroke();
    return true;
  }

  // ---- the eraser (blackboard) and the cloth (takhti), PR C (C5) ----
  // A tap wipes her ink for this attempt (every stroke still on the undo list)
  // with a short wipe: the eraser or the cloth sweeps across it and it fades.
  // Never a miss: page 1 goes back to how the letter was before those strokes
  // (as that many undos would), pages 2 and 3 cancel a waiting check.
  function erase() {
    if (!undoAllowed()) return false;
    const { ids, snap } = eraseUndo(undoList);
    undoList = EMPTY_UNDO;
    hush();
    const wiped = mine.filter((s) => ids.includes(s.id));
    sweep(wiped.flatMap((s) => s.points).map(toPx));
    for (const i of ids) ink.fade(i, ERASE.fadeMs);
    mine = mine.filter((s) => !ids.includes(s.id));
    const extra = { in: 'practice', of: id, page: setNo, sheet: state.page, wipe: kind === 'takhti' ? 'cloth' : 'eraser' };
    logAttempt(eraseLogEntry({ char: state.page === 1 ? cur().id : id, strokes: ids.length, extra }));
    if (state.page > 1 || review) {
      checkToken += 1; // nothing is checked again until her next stroke
      return true;
    }
    cancelLater();
    showNote(null);
    half = null;
    if (snap) {
      ({ progress, following, goodStrokes, trace } = snap);
      reversedStrokes = snap.reversedStrokes;
    }
    beginStroke();
    return true;
  }
  // The wipe: the eraser (or cloth) picture sweeps to and fro across her ink.
  function sweep(pts) {
    if (!pts.length) return;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    const el = document.createElement('div');
    el.className = `wipe wipe-${kind}`;
    el.innerHTML = kind === 'takhti' ? ICONS.cloth : ICONS.eraser;
    const size = ERASE.size;
    el.style.left = `${box.x0 - size / 2}px`;
    el.style.top = `${(box.y0 + box.y1) / 2 - size / 2}px`;
    el.style.setProperty('--dx', `${Math.max(0, box.x1 - box.x0)}px`);
    el.style.setProperty('--dy', `${Math.max(0, box.y1 - box.y0) / 2}px`);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), ERASE.sweepMs + 50);
  }

  // ---- the done button: her name's review is done; pages 2 and 3 are checked ----
  function finishFree() {
    if (!alive || phase !== 'trace' || attempt || turned) return;
    // PR F (F1): her name's review is checked too: a scribble never passes.
    if (!canCheck(state)) return;
    popSound();
    checkNow();
  }

  const stopTracking = trackSinglePointer(els.area, {
    onStart: (p) => {
      unlock();
      if (!layout || turned || !alive) return;
      if (phase === 'held' && demos.skip()) { waiting = p; return; }
      if (phase === 'held') return hold();
      if (phase === 'trace') startStroke(p);
    },
    onMove: (points) => {
      if (!attempt) { if (waiting && points.length) waiting = points[points.length - 1]; return; }
      const us = [];
      const styles = [];
      for (const p of points) {
        const { u, q } = toPage(p);
        attempt.points.push(q);
        us.push(u);
        styles.push(attempt.free ? PLAIN_INK : styleFor(q));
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
    els.next.addEventListener('click', freshSheet, { signal: listening.signal });
  }
  if (els.done) {
    els.done.innerHTML = DONE_TICK;
    els.done.addEventListener('click', finishFree, { signal: listening.signal });
  }

  applyLayout();
  els.jugnu.hidden = false;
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
      // Her finger was down when the tablet turned: what she drew so far stays, as a stroke.
      endStroke();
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

  function cleanUp() {
    zoom.stop();
    rescue.stop();
    stopTracking();
    listening.abort();
    cancelLater();
    hush();
    jugnu.stop();
    under.clear();
    ink.clear();
    dropStar();
    clearTimeout(noteTimer);
    delete document.body.dataset.sheet;
    if (els.note) { els.note.classList.remove('on'); els.note.hidden = true; }
    if (els.next) els.next.hidden = true;
    if (els.showme) els.showme.hidden = true;
    if (els.done) els.done.hidden = true;
    els.lines.replaceChildren();
    boardArt.remove();
    boardView.remove();
    card?.remove();
    delete els.area.practicePage;
    setLook('paper');
    els.jugnu.hidden = true;
    if (els.rounds) {
      els.rounds.replaceChildren();
      els.rounds.hidden = true;
    }
  }

  return {
    pause,
    resume,
    undo,
    canUndo: undoAllowed,
    erase,
    canErase: undoAllowed,
    wipeKind: kind === 'takhti' ? 'cloth' : 'eraser',
    showMe: () => { showMe(); return true; },
    stop() {
      if (!alive) return;
      alive = false;
      cleanUp();
    },
  };
}
