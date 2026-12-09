// name-practice-game.js — her name's practice page on screen (Slice 5L part 3).
// Extra practice once her name has its gold star, opened from the name book's
// practice mode (its pencil tile). The rules (src/practice.js): one practice
// space per screen, at the name book's own line size, and 3 screens make a page.
//   Screen 1: her name traced letter by letter, like the name's round 1 (the
//             full track; the letter she traces now has its numbered start dot
//             and arrow, and Jugnu flies each of its strokes first). Never stuck
//             as in round 1: Jugnu demonstrates after 2 misses on a stroke and
//             draws it after 3; then only that letter is traced again, once.
//   Screens 2 and 3: the lines are empty and her name stands on the model card
//             above them, as in the name's copy round. On screen 2 Jugnu writes
//             it once on the card, faster than in the copy round; a touch
//             during that finishes the card at once and her stroke starts. On
//             screen 3 the name is already on the card, with no demonstration
//             (src/practice.js nameCardDemo). She writes it on her own. It is judged like the
//             copy round (src/name-copy.js scoreName), with its letter-by-letter
//             reasons shown on the card; then her name fades and she writes it
//             again. No helper on the lines. After 3 failed copies Jugnu writes
//             her name on the lines and the screen counts as done, with help.
// The 3 firefly lights (top right) span the three screens. After screen 3 her
// name glows and the big arrow tile offers a fresh page. Each full page adds
// to the name's page count and moves its sticker (Slice 5L part 2's rule).
// She can leave at any time with back or home (the shell calls stop()).
//
// Extra practice only: nothing here reads or saves stars, rounds, reviews,
// helper levels or the practice-more list. It only adds 'practice' entries
// (and her strokes, marked in: 'practice') to the attempt log of the child
// playing, and each full page counts for that child (savePracticePage).
//
// The rules of game.js hold here too: no text for her, never red, never a buzzer,
// never snap her ink, and her whole name fades only after a failed copy, once
// its reason has been shown. Nothing moves or plays while her finger is down.
// Every tolerance keeps the 45 px floor (src/geometry.js withMinLeeway).
//
// Slice 5O: undo one stroke (src/undo.js; the shell's undo button calls undo()).
// Screen 1: her last stroke that counted on the letter she traces now goes, with
// what it scored; a letter that lit gold stays. Screens 2 and 3: her last stroke
// goes and the judging wait is cancelled: nothing is judged until her next stroke.

import {
  drawLines, drawStageTrack, createInk, createFx, letterToPx, pxToLetter, START_DOT_RADIUS, trackLook, markPath,
  drawModelCard, CARD, INK, drawNameSlots, nameHelperMarks, drawCopyHelper,
} from './render.js';
import { trackSinglePointer } from './input.js';
import { DEFAULTS, createLiveTracker, withMinLeeway } from './geometry.js';
import {
  variantLabel, planCandidates, startPlans, planStrokes, scoreMark, trackRef, startsOk,
} from './variants.js';
import { CONFIG, initialState, strokeLogEntry, startNameRound, finishNameLetter, traceLift, shownTraceChar, ladderLevel } from './progress.js';
import { createRescue } from './rescue.js';
import { traceNote, nameCopyNote } from './notes.js';
import {
  startPage, judgeSpace, nextPage, fireflies, nameScreenLayout, NAME_PRACTICE, usualWayOnce, scoreNameScreen, finishNameTrace, namePracticeLogEntry, nameCardDemo,
} from './practice.js';
import { logAttempt, readProfile, savePracticePage, logRescue } from './storage.js';
import { speak, unlock, hush, chime, letterChime, popSound, setProfile } from './audio.js';
import { createJugnu, restingSpot } from './jugnu.js';
import { createDemoSkip, waitOrSkip } from './demo-skip.js';
import { loadChar, pauseAnimations } from './game.js';
import { NAME_ID, placeInSlots, NAME_DEMO_MS, nameSlots, slotLook, nameRows, wrapName, wrapSlots, judgeOnRows, unwrapStrokes } from './name.js';
import { nameCompareIds, afterTry, nameWaitMs } from './name-copy.js';
import { refBox, POSITION_LINES, modelOverHers } from './copy.js';
import { DUE_MARK, NEXT_PAGE } from './art.js';
import { EMPTY_UNDO, pushUndo, popUndo, canUndo, undoLogEntry } from './undo.js';

const TRAIL_WIDTH = 0.16;            // Jugnu's trail when he draws on the lines, line units
const LETTER_GLOW_WIDTH = 0.12;      // a letter's glow when it is done, line units
const LETTER_GLOW_MS = 900;          // one letter lights up this long
const NAME_GLOW_STEP_MS = 220;       // at the end, each letter starts glowing this long after the one before
const NAME_WAIT_MS = 3000;           // screens 2 and 3: her name is judged this long after her last lift (as the copy round)
const CARD_TRAIL_WIDTH = 0.2;        // Jugnu's trail on the card, card units
const LINE_GLOW_WIDTH = 0.03;        // a guide line's gold glow (line position reasons), line units
const PLAIN_INK = { dim: false, glow: true };
const TRACE_STAGE = 1;               // screen 1 is traced like round 1

// Plays practice pages for her name. els: { area, lines, ink, fx, jugnu, rounds, note, next }.
// letters: the character ids of her name, in order (src/name.js nameOf).
// Returns { stop(), pause(), resume() }.
export async function startNamePractice(els, { letters, manifest = [] }) {
  const loaded = await Promise.all(letters.map((id) => loadChar(id, manifest)));
  if (letters.length === 0 || loaded.some((c) => !c)) return { stop() {}, pause() {}, resume() {} };
  // Screens 2 and 3 compare each letter with its board, its look-alikes and its twin, as the copy round.
  const compared = [...new Set(letters.flatMap(nameCompareIds))];
  const byId = new Map((await Promise.all(compared.map(async (id) => [id, await loadChar(id, manifest)]))).filter(([, c]) => c));
  const othersOf = (id) => nameCompareIds(id).map((x) => byId.get(x)).filter(Boolean);
  // Each letter in the name's units: screen 1 (traced) in print spacing; screens
  // 2 and 3 placed for writing in slots, none narrower than NAME_SLOTS.minWidth
  // (Slice 5O part 4). applyLayout picks the one for the screen on show.
  // Slice 5P: screen 1 (tracing) uses the same slot spacing, so narrow letters never crowd.
  // Slice 5Q: on a small screen a long name goes onto two rows (src/name.js
  // wrapName), chosen once for this page. `flat`: the letters on one row, as her
  // copies are judged; `traced` and `spaced`: where they stand on screen.
  const flat = placeInSlots(loaded);
  const wrapped = wrapName(flat, nameRows(window.innerWidth, window.innerHeight, flat));
  const traced = wrapped.letters;
  const spaced = wrapped.letters;
  const flatSlots = nameSlots(flat);
  const slots = wrapSlots(flatSlots, wrapped); // Slice 5O part 3: a box on the lines per letter, where it goes
  let placed = traced;
  let width = wrapped.width;
  let nameChar = { id: NAME_ID, width, strokes: placed.flatMap((c) => c.strokes) };

  const ink = createInk(els.ink);
  const fx = createFx(els.fx);
  let layout = null;
  let card = null;                    // screens 2 and 3: the model card, else null
  let cfg = DEFAULTS;                 // the stage tolerances with the 45 px floor, for this screen
  const toPx = (p) => letterToPx(layout, layout.offset)(p);
  const jugnu = createJugnu(els.jugnu, (p) => (layout ? toPx(p) : [0, 0]));
  setProfile(readProfile());

  let page = startPage(NAME_PRACTICE);
  let pageNo = 1;                     // pages this sitting (the log's `page`)
  const screen = () => Math.min(page.space, page.spaces.length - 1); // the screen on show (the last one once the page is done)

  // Screen 1: letter by letter, as the name's round 1.
  let np = startNameRound(placed.length);
  const cur = () => placed[np.letter];
  const freshLetter = () => ({ ...initialState(cur().strokes.length), stage: TRACE_STAGE });
  let progress = freshLetter();
  let following = startPlans(cur());
  const shown = () => following[0];
  const planNow = () => planStrokes(cur(), shown().plan);
  const freshStats = () => placed.map((c) => ({ letter: c.id, ok: true, helped: false, misses: 0, wrongStarts: 0, reversed: 0 }));
  let stats = freshStats();
  let letterInk = placed.map(() => []);
  let reversedStrokes = [];
  let goodStrokes = 0;
  let undoList = EMPTY_UNDO;          // Slice 5O: her strokes she may take back, last on top

  // Screens 2 and 3.
  let copy = null;                    // { strokes, ids, hinted }
  let lastCopy = null;                // her passed name on the screen she is on, for the glow at the end

  let phase = 'trace';                // 'trace' | 'held' | 'done'
  let alive = true;
  let pageSaved = false;              // this page counted (td.pages) already
  // The trace of the letter being traced now (progress.js): which letter its plans belong to.
  const traceNow = () => ({ id: cur()?.id, index: cur()?.index ?? null, progress, following });
  // Slice 5P: the stuck-screen safety net (src/rescue.js).
  const rescue = createRescue({
    about: () => ({ screen: 'name-practice', char: `${NAME_ID} ${page.space === 0 ? cur()?.id ?? '' : ''}`.trim(), plan: following[0]?.plan ?? 0 }),
    record: logRescue,
  });
  const guard = (step, fn, recover) => Promise.resolve().then(fn).catch((e) => {
    if (alive) rescue.fail(step, e, recover);
  });
  let attempt = null;
  let attemptPoints = null;
  let holding = null;
  let turned = null;

  const score = (child, ref, st) => scoreMark(child, ref, st, cfg);
  const stageCfg = () => cfg.stages[TRACE_STAGE];
  const ref = () => planNow()[progress.current].points;
  const startDot = () => ref()[0];
  const home = () => restingSpot(layout, layout.offset); // Slice 5O part 2: in the button column, under undo
  const bandWidth = () => trackLook(TRACE_STAGE).band * layout.unit;
  const namePaths = () => placed.flatMap((c) => c.strokes.map((s) => markPath(s.points)));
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

  // ---- the fireflies, top right: one per screen ----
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
    if (!text) return void els.note.classList.remove('on');
    els.note.textContent = text;
    els.note.hidden = false;
    els.note.classList.add('on');
    noteTimer = setTimeout(() => els.note.classList.remove('on'), CONFIG.noteMs);
  }

  function redraw() {
    drawLines(els.lines, layout);
    if (card) {
      drawModelCard(els.lines, layout, card, nameChar, placed);
      drawNameSlots(els.lines, layout, layout.offset, slots, 'outline', { focus: copy?.rewrite ?? null }); // Slice 5O parts 3 and 4
      // A screen that counted with Jugnu's help (after 3 failed copies): the letters
      // still open are lit gold, traced over hers (Slice 5U: never erased), or
      // written in their slots where she had nothing; the letters she got right stay hers.
      const s = page.spaces[screen()];
      if (s.done && s.helped) {
        placed.forEach((c, i) => {
          if (s.mine?.[i]) return;
          const over = s.over?.[i] ? goldChar(c, s.over[i]) : c;
          drawStageTrack(els.lines, layout, over, layout.offset, { stage: TRACE_STAGE, done: allDone(over), markers: false });
        });
      }
      // Slice 5U: the help ladder in the slot of the letter she writes again
      // (src/progress.js ladderLevel): its start dot after one miss, then its dotted letter.
      const rw = copy?.rewrite;
      if (!s.done && rw !== null && rw !== undefined && placed[rw]) {
        const level = ladderLevel(s.fails);
        if (level < 3) drawCopyHelper(els.lines, layout, nameChar, layout.offset, { marks: nameHelperMarks([placed[rw]], level, []) });
      }
      return;
    }
    placed.forEach((c, i) => {
      const opts = { stage: TRACE_STAGE };
      if (np.done[i] || page.spaces[0].done) drawStageTrack(els.lines, layout, c, layout.offset, { ...opts, done: allDone(c), markers: false });
      // Slice 5P: the plan shown is this letter's own (shownTraceChar never uses another letter's plan).
      else if (i === np.letter) drawStageTrack(els.lines, layout, shownTraceChar(traceNow(), c), layout.offset, { ...opts, done: progress.done });
      else drawStageTrack(els.lines, layout, c, layout.offset, { ...opts, done: c.strokes.map(() => false), markers: false });
    });
  }

  // A letter with its line strokes laid over hers (dots stay in place).
  const goldChar = (c, paths) => {
    let i = 0;
    return { ...c, strokes: c.strokes.map((st) => (st.kind === 'line' && paths[i] ? { ...st, points: paths[i++] } : st)) };
  };

  function applyLayout() {
    const w = els.area.clientWidth || window.innerWidth;
    const h = els.area.clientHeight || window.innerHeight;
    placed = screen() === 0 ? traced : spaced;
    width = wrapped.width;
    nameChar = { id: NAME_ID, width, strokes: placed.flatMap((c) => c.strokes) };
    layout = nameScreenLayout(w, h, width, screen(), wrapped.rows);
    if (layout.card) {
      const { unit, originX, top, offset } = layout;
      const c = layout.card;
      // Card units (the name's own) -> the name's units on the lines, for Jugnu and the effects.
      card = { ...c, toMain: ([x, y]) => [(c.origin[0] + x * c.k - originX) / unit - offset, (c.origin[1] + y * c.k - top) / unit] };
    } else card = null;
    cfg = withMinLeeway(DEFAULTS, layout.unit);
    redraw();
    ink.resize(layout, layout.offset);
    fx.resize(layout, layout.offset);
    jugnu.resize(layout.unit);
  }

  // ---- screen 1: traced letter by letter, like the name's round 1 ----

  function beginStroke() {
    rescue.disarm(); // the next start dot is showing
    redraw();
    if (np.letter === 0 && progress.done.every((d) => !d)) speak('start');
    jugnu.demo(markPath(ref()), CONFIG.demoMs, CONFIG.hopMs);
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
    // Slice 5P: the next letter's own strokes and plans, before anything is drawn.
    if (!f.roundDone) {
      progress = freshLetter();
      following = startPlans(cur());
    }
    redraw();
    letterChime();
    fx.letterGlow(placed[i].strokes.map((s) => markPath(s.points).map(toPx)), LETTER_GLOW_WIDTH * layout.unit, LETTER_GLOW_MS);
    await wait(CONFIG.sparkleMs);
    if (!alive) return;
    if (f.roundDone) return endTrace();
    toTrace();
    beginStroke();
  }

  // Slice 5P: the safety net's way on after a letter of screen 1: the next
  // letter, or (all done) the next screen. np has already moved on.
  function nextLetter() {
    if (!alive || phase === 'done') return;
    cancelLater();
    jugnu.stop();
    if (np.letter >= placed.length) {
      const r = finishNameTrace(page, stats);
      page = r.state;
      return moveOnPage();
    }
    progress = freshLetter();
    following = startPlans(cur());
    toTrace();
    beginStroke();
  }

  // The safety net's way on: the next screen (page.space), or the page is done.
  function moveOnPage() {
    if (!alive || phase === 'done') return;
    cancelLater();
    jugnu.stop();
    drawLights();
    if (page.spaces.every((s) => s.done)) return pageDoneNow();
    ink.clear();
    fx.clear();
    showNote(null);
    applyLayout();
    begin();
  }

  function savePage() {
    if (pageSaved) return;
    pageSaved = true;
    savePracticePage(NAME_ID);
  }

  // The page is done: the arrow tile offers a fresh page (once).
  function pageDoneNow() {
    if (!alive || phase === 'done') return;
    rescue.disarm();
    savePage();
    phase = 'done';
    if (els.next) {
      els.next.hidden = false;
      // Jugnu perches on top of the arrow tile (left column), out of her name.
      const box = els.next.getBoundingClientRect();
      jugnu.hopTo(pxToLetter([box.left + box.width / 2, box.top - 4], layout, layout.offset), CONFIG.hopMs);
    }
  }

  // Screen 1 is traced: strokes she traced the other way are flown the usual way once.
  async function endTrace() {
    phase = 'held';
    const r = finishNameTrace(page, stats);
    rescue.arm('trace-end', () => { page = r.state; moveOnPage(); });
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
    const helped = r.state.spaces[0].helped;
    logAttempt(namePracticeLogEntry({ page: pageNo, space: 1, ok: !helped, helped, done: true, letters: stats }));
    page = r.state;
    return screenDone(0, r.pageDone);
  }

  // ---- screens 2 and 3: on her own, judged like the name's copy round ----

  // Screen 2: Jugnu writes her name on the card (fast, and a touch finishes it).
  // Screen 3: it is already there; she writes at once.
  async function beginCopy() {
    rescue.disarm(); // the next step is showing
    // locked[k]: her strokes of a letter that counted (Slice 5O part 4); rewrite: the letter she writes again now.
    copy = { strokes: [], ids: [], hinted: false, locked: placed.map(() => null), rewrite: null };
    undoList = EMPTY_UNDO;
    redraw();
    speak('copy');
    const demo = nameCardDemo(page.space);
    if (demo && !(await showOnCard(namePaths(), demo.ms, demo))) return;
    if (!demo) jugnu.hopTo(home(), CONFIG.hopMs); // off the card (not a demonstration: her touch stops it)
    toTrace();
  }

  // Jugnu draws `paths` (the name's own units) on the model card, each leaving a
  // glowing trail; then the trails fade and he flies home. Resolves false if stopped.
  // Slice 5T: every one of these is a demonstration her touch ends at once
  // (src/demo-skip.js; before, only screen 2's): it then resolves true.
  async function showOnCard(paths, ms = CONFIG.copyDemoMs, { hopMs = CONFIG.hopMs } = {}) {
    phase = 'held';
    const trails = [];
    const show = demos.begin();
    try {
      for (const path of paths) {
        const pts = path.map(card.toMain);
        const trail = fx.trail(pts.map(toPx), CARD_TRAIL_WIDTH * card.k);
        trails.push(trail);
        const flown = await jugnu.demo(pts, ms, hopMs, (f) => trail.set(f));
        if (!alive) return false;
        if (show.skipped) return true; // she is already writing
        if (!flown) return false;
        rescue.kick();
      }
      for (const t of trails) t.fadeOut(CONFIG.trailFadeMs);
      jugnu.hopTo(home(), hopMs);
      await waitOrSkip(wait, Math.max(CONFIG.trailFadeMs, hopMs), show);
      return alive;
    } finally {
      demos.end(show);
    }
  }

  function endCopyStroke() {
    const id = ink.end();
    copy.strokes.push(attemptPoints);
    copy.ids.push(id);
    undoList = pushUndo(undoList, { kind: 'copy', id });
    // Slice 5U: a letter she has only begun (r's stem, then a pause, then its arch) waits longer.
    later(judgeName, nameWaitMs(unwrapStrokes(copy.strokes, wrapped), flat, { short: NAME_WAIT_MS, long: CONFIG.copyHintMs }));
  }

  // She stopped before the last letters: Jugnu writes the next one on the card.
  // Nothing is judged or logged, and it is not a failed copy.
  async function hintName(result) {
    copy.hinted = true;
    glowSlot(result.letter, CONFIG.copyReasonMs); // Slice 5O part 4: where the next letter goes
    if (!(await showOnCard(result.show.paths.map((p) => markPath(p))))) return;
    toTrace();
  }

  // Slice 5O parts 3 and 4: letter k's slot glows gold on the lines (only that one).
  function glowSlot(k, ms) {
    const sl = k !== null && k !== undefined ? slots[k] : null;
    if (!sl) return;
    const [x0, y0] = toPx([sl.x0, sl.y0]);
    const [x1, y1] = toPx([sl.x1, sl.y1]);
    fx.slotGlow({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, ms);
  }

  // Slice 5O part 2: before a reason shows, all her ink goes faint (it stays:
  // only a failed copy fades out afterwards). Resolves false if stopped.
  async function faintFirst() {
    ink.dimTo(INK.faintAlpha, CONFIG.faintMs);
    await wait(CONFIG.faintMs);
    return alive;
  }

  // Why her name did not count, while it is still there (as the copy round). Resolves false if stopped.
  async function showWhy(result) {
    // Slice 5O part 2: her ink goes faint first, so the reason is always seen on top of it.
    if (!(await faintFirst())) return false;
    // Slice 5O part 3: the slot of the letter it is about glows on the lines, over her faint ink.
    glowSlot(result.letter, CONFIG.copyReasonMs);
    const how = result.reason;
    const paths = (result.show?.paths ?? []).map((p) => markPath(p));
    if (how === 'no-letter') return showOnCard(namePaths(), CONFIG.copySlowMs);
    if (how === 'unrecognized') return showOnCard(paths, CONFIG.copySlowMs);
    if (how === 'missing-letter' || how === 'missing-stroke' || (how === 'looks-like' && result.show && !result.show.whole)) return showOnCard(paths);
    phase = 'held';
    const k = result.letter;
    // The letter it is about glows on the card.
    for (const pts of paths) fx.partGlow(pts.map(card.toMain).map(toPx), CARD.letter.width * card.k, CONFIG.copyReasonMs);
    if (POSITION_LINES[how]) {
      for (const y of POSITION_LINES[how]) {
        const py = layout.top + y * layout.unit;
        fx.partGlow([[layout.originX, py], [layout.lineEnd, py]], LINE_GLOW_WIDTH * layout.unit, CONFIG.copyReasonMs);
      }
    }
    const hers = boxOfStrokes(result.groups?.[k] ?? []);
    if ((how === 'too-small' || how === 'too-big' || how === 'wrong-case') && hers) {
      // A dashed outline the letter's own size, standing on the lines where her letter is.
      const model = refBox(loaded[k]);
      const [x0, y0] = toPx([hers.cx - model.w / 2 - 0.08, model.y0 - 0.08]);
      const [x1, y1] = toPx([hers.cx + model.w / 2 + 0.08, model.y1 + 0.08]);
      fx.outline({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, CONFIG.copyReasonMs);
    }
    await wait(CONFIG.copyReasonMs);
    return alive;
  }

  async function judgeName() {
    if (phase !== 'trace' || !copy || copy.strokes.length === 0) return;
    phase = 'held';
    const k = page.space;
    const result = judgeOnRows(copy.strokes, copy.locked, wrapped, (strokes, locked) => scoreNameScreen(strokes, flat, loaded, { othersOf, slots: flatSlots, locked }));
    // Slice 5T: the usual way is shown at most once per page.
    const coach = usualWayOnce(page, result);
    showNote(coach.quiet ? null : nameCopyNote(result, letters));
    if (result.reason === 'unfinished') return hintName(result);
    page = coach.page;
    undoList = EMPTY_UNDO; // a judged copy is never undone
    const r = judgeSpace(page, { ok: result.ok }, NAME_PRACTICE);
    const tryNo = r.fails + (result.ok ? 1 : 0);
    logAttempt(namePracticeLogEntry({ page: pageNo, space: k + 1, ok: result.ok, helped: r.helpedOut, done: r.spaceDone, attempt: tryNo, result }));
    if (result.ok) {
      rescue.arm('copy-passed', () => { page = r.state; moveOnPage(); });
      chime();
      for (const pts of copy.strokes) fx.sparkle(pts.map(toPx), CONFIG.sparkleMs);
      lastCopy = result.groups; // her letters as they were judged (by the slots)
      await wait(CONFIG.sparkleMs);
      if (!alive) return;
      // Habits coach, never fail: Jugnu writes those letters the usual way on the card.
      if (coach.show) {
        const paths = result.habits.coach.flatMap((i) => placed[i].strokes.map((s) => markPath(s.points)));
        if (paths.length && !(await showOnCard(paths, NAME_DEMO_MS))) return;
      }
      page = r.state;
      return screenDone(k, r.pageDone);
    }
    speak('copyAgain');
    // Slice 5O part 4: the letters that counted stay and are locked; only the
    // first that did not (from the left) is written again, in its slot.
    const t = afterTry(result, copy.strokes, copy.locked);
    if (!(await showWhy(result))) return;
    page = r.state;
    if (r.helpedOut) {
      rescue.arm('copy-helped-out', moveOnPage);
      // Never stuck (Slice 5U): the third miss counts with Jugnu's help. All her
      // ink stays; he traces each letter still open in gold over hers, or writes
      // it in its slot if she left it empty. The letters she got right stay hers.
      ink.dimTo(1, CONFIG.faintMs);
      const open = t.locked.map((g, i) => (g ? null : i)).filter((i) => i !== null);
      const hersOf = (i) => (result.groups?.[i]?.length ? result.groups[i] : null);
      const over = placed.map((c, i) => (open.includes(i) && hersOf(i) ? modelOverHers(hersOf(i), c) : null));
      page.spaces[k].mine = t.locked.map(Boolean);
      page.spaces[k].over = over;
      lastCopy = placed.map((_, i) => t.locked[i] ?? hersOf(i));
      copy = { strokes: [], ids: [], hinted: false, locked: t.locked, rewrite: null };
      speak('assist');
      if (!(await jugnuWrites(open, over))) return;
      return screenDone(k, r.pageDone);
    }
    // Only that letter fades (room for a fresh copy of it); the rest of her ink comes back.
    const fading = t.fade.map((s) => copy.ids[copy.strokes.indexOf(s)]);
    for (const id of fading) ink.fade(id, CONFIG.copyFadeMs);
    ink.dimTo(1, CONFIG.faintMs, ink.ids().filter((id) => !fading.includes(id)));
    const keep = copy.strokes.map((s, j) => [s, copy.ids[j]]).filter(([s]) => !t.fade.includes(s) && !t.locked.some((g) => g?.includes(s)));
    copy.strokes = keep.map(([s]) => s); // strokes of letters still to be shown, one at a time
    copy.ids = keep.map(([, id]) => id);
    copy.locked = t.locked;
    copy.rewrite = t.rewrite;
    copy.hinted = false;
    redraw(); // her slot to rewrite stays softly gold
    toTrace();
  }

  // Jugnu writes her whole name on the lines; then it stays there, lit gold.
  // `only`: the letters he writes (Slice 5O part 4: those still open), else all.
  // `over[i]` (Slice 5U): letter i laid over hers, traced there instead.
  async function jugnuWrites(only = null, over = []) {
    phase = 'held';
    const trails = [];
    const paths = placed.flatMap((c, i) => (only && !only.includes(i) ? [] : over[i] ?? c.strokes.map((s) => markPath(s.points))));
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

  // ---- screens and pages ----

  // Screen k is finished: its firefly lights. Then the next screen, or the page is done.
  async function screenDone(k, pageDone) {
    phase = 'held';
    rescue.arm('screen-done', moveOnPage);
    drawLights(k);
    letterChime();
    redraw();
    if (pageDone) return finishPage();
    await wait(CONFIG.roundPauseMs);
    if (!alive) return;
    ink.clear();
    fx.clear();
    showNote(null);
    applyLayout();
    begin();
  }

  function begin() {
    if (page.space === 0) {
      toTrace();
      return beginStroke();
    }
    return beginCopy();
  }

  // The page is full: her name glows letter by letter (her last copy, or Jugnu's
  // name when he wrote it), then the big arrow tile offers a fresh page.
  // The page counts for the child playing (td.pages under 'name') and its
  // sticker moves to the newest place on her shelf. Nothing else is saved.
  async function finishPage() {
    phase = 'held';
    rescue.arm('page-glow', pageDoneNow);
    savePage();
    redraw();
    speak('letterDone');
    const groups = lastCopy;
    placed.forEach((c, i) => {
      const lines = groups?.[i] ?? page.spaces.at(-1).over?.[i] ?? c.strokes.map((s) => markPath(s.points));
      later(() => fx.letterGlow(lines.map((pts) => pts.map(toPx)), LETTER_GLOW_WIDTH * layout.unit, CONFIG.letterGlowMs), i * NAME_GLOW_STEP_MS);
    });
    jugnu.hopTo(home(), CONFIG.hopMs);
    await wait(placed.length * NAME_GLOW_STEP_MS + CONFIG.letterGlowMs);
    if (!alive) return;
    pageDoneNow();
  }

  // The arrow tile: a fresh page, screen 1 traced again.
  function freshPage() {
    if (phase !== 'done' || !alive) return;
    popSound();
    if (els.next) els.next.hidden = true;
    page = nextPage(page, NAME_PRACTICE);
    pageNo += 1;
    pageSaved = false;
    np = startNameRound(placed.length);
    progress = freshLetter();
    following = startPlans(cur());
    stats = freshStats();
    letterInk = placed.map(() => []);
    reversedStrokes = [];
    copy = null;
    lastCopy = null;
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
    if (card) {
      // On her own: no track to follow, so her ink is always full. Jugnu stays where he is.
      jugnu.stop();
      attempt = { copy: true, points: [q] };
      attemptPoints = attempt.points;
      ink.begin(u, PLAIN_INK);
      return;
    }
    jugnu.restAt(startDot());
    const candidates = planCandidates(cur(), following);
    // Slice 5P: dots and marks judged at their place, as in every tracing screen (variants.js).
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
    if (a.copy) return endCopyStroke();
    const id = ink.end();
    const current = progress.current;
    const letter = cur();
    // What this stroke may change, as it was before it (an undo puts it back).
    const snap = { progress, following, reversedStrokes: [...reversedStrokes], goodStrokes };
    // Slice 5P: the same step as every tracing screen (progress.js traceLift).
    const t = traceLift(traceNow(), letter, { points: a.points, candidates: a.candidates, startOk: a.startOk, score, cfg });
    const { pick, result, counted, lift } = t;
    following = t.trace.following;
    snap.reversed = result.reversed === true;
    if (counted && result.reason === 'wrong-start') stats[np.letter].wrongStarts += 1;
    if (counted && !result.ok) stats[np.letter].misses += 1;
    const variant = result.ok ? variantLabel(pick.variant) : 'none';
    if (result.ok) {
      if (result.reversed) {
        reversedStrokes.push(pick.variant.points);
        stats[np.letter].reversed += 1;
      }
      letterInk[np.letter].push(id);
    }
    logAttempt({ ...strokeLogEntry({ char: letter.id, stage: TRACE_STAGE, pick, result, variant, counted, assisted: lift.assist }), in: 'practice', of: NAME_ID, letter: np.letter, page: pageNo });
    progress = lift.state;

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
    const extra = { in: 'practice', of: NAME_ID, page: pageNo, space: page.space + 1 };
    if (entry.kind === 'copy') {
      copy.strokes.pop();
      copy.ids.pop();
      logAttempt(undoLogEntry({ char: NAME_ID, mode: 'copy', stroke: copy.strokes.length, extra }));
      return true; // nothing is judged until her next stroke
    }
    const k = np.letter;
    ({ progress, following, goodStrokes } = entry.snap);
    reversedStrokes = entry.snap.reversedStrokes;
    if (entry.snap.reversed) stats[k].reversed -= 1; // misses and wrong starts were real tries: they stay
    letterInk[k] = letterInk[k].filter((id) => id !== entry.id);
    logAttempt(undoLogEntry({ char: placed[k].id, mode: 'trace', stroke: undoList.length, extra: { ...extra, letter: k } }));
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

const boxOfStrokes = (strokes) => {
  const pts = strokes.flat();
  if (pts.length === 0) return null;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs); const x1 = Math.max(...xs); const y0 = Math.min(...ys); const y1 = Math.max(...ys);
  return { x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
};
