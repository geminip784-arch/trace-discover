// missing.js — Missing piece, on screen (Slice 5H). games.js makes the rounds
// (each checked fair: exactly one piece fits each gap) and decides whether a
// drop is right; this file draws a round and plays it.
// Three shapes along the top, each with a gap (a dashed hole); the pieces wait
// in a row below. She drags a piece to a gap: the right one snaps in, and once
// a shape is whole it glows, with a chime. A wrong piece bounces gently back,
// with no sound; letting go away from every gap, it floats back (not a try).
// A plain tap on a piece makes it wiggle (not a try, not logged). After 3
// wrong tries in a row, the right piece for the gap she last tried wiggles.
// Slice 5M: Jugnu never puts a piece in for her. Three rounds make a play; every finished round counts toward opening the next level.
// Levels 5 and 6: every piece waits turned the wrong way. A tap turns it a quarter, as often as she
// likes (never a try); the right piece the wrong way round bounces back like any other. Hints there
// show the idea, never the answer: after 3 wrong tries the gap she last tried glows while every
// waiting piece turns once all the way round; from the "?" Jugnu turns the first piece that waits
// and lifts it in front of the shapes, over no gap.
// Everything is drawn in one SVG in board units (1280 x 640), so a resize only
// rescales the board. Every release goes into the attempt log as a "game"
// entry.
// Child-screen rules: no text, no failure sound, nothing red as feedback,
// every piece's touch area at least 88 px, Jugnu the only character.
// Slice 5J part 2: showMe() (the "show me" button) has Jugnu carry the right
// piece to an empty gap, then it slides back: nothing is filled, and the log
// gets a help entry, never one of her moves.

import {
  MISSING, missingPlay, roundKey, missingLevel, partPoly, bbox, SHAPE_POLYS, shapeBoxes, partCentre, pieceHome,
  trayOf, pieceTrayScale, hitGap, hitPiece, startMissing, dropPiece, pieceLabel, marginUnits, gameLogEntry,
  isPlainTap, showMeMissing, showMeLogEntry, isTurned, piecesIn, turnOf, turnPiece, showMeTurn,
} from './games.js';
import { COLORS, MISSING_PICTURES, clayMissingPicture, clayShapeLayers } from '../data/games.js';
import { MISSING_CUTS } from '../data/missing-cuts.js'; // the rules read the cuts (which pictures fit)
import { MISSING_TURNS } from '../data/missing-turns.js';
import { mountBoard, svgEl, replay, JUGNU_IMG } from './match.js';
import { missingLayout, MISSING_PHONE } from './phone-layout.js';
import { trackSinglePointer } from './input.js';
import { itemWord } from './howto.js';
import { MISSING_HINT_NOTE } from './notes.js';
import { logAttempt, readLastPlay, saveLastPlay, addMissingRound } from './storage.js';
import { chime, letterChime } from './audio.js';

const SNAP_MS = 300;       // a right piece settles into its gap
const BOUNCE_MS = 650;     // a wrong gap: the piece bounces back to its place
const FLOAT_MS = 380;      // let go away from every gap: it floats back
const CARRY_MS = 1600;     // show me: Jugnu carries a piece
const HINT_DELAY_MS = 400;
const SLIDE_BACK_MS = 700; // show me: the piece slides back to the shelf
const TURN_MS = 240;       // levels 5 and 6: a quarter turn
const SHOW_TURN_MS = 420;  // the same, slower, when it is being shown
const ROUND_GLOW_MS = 1600; // every gap filled: everything glows, then the next round
const JUGNU_SIZE = 110;
const SIZE = MISSING.size;
const GAP_FILL = '#FFF8E7'; // the board's own color: a gap looks like a hole

const easeInOut = (f) => (f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2);
const easeOutBack = (f) => 1 + 2.2 * (f - 1) ** 3 + 1.2 * (f - 1) ** 2;
const ptsAt = (S, poly, dx = 0, dy = 0) => poly.map(([x, y]) => `${(x * S + dx).toFixed(1)},${(y * S + dy).toFixed(1)}`).join(' ');

// A light tint of a color (for level 4's cards): mixed with white.
function tint(hex, white = 0.78) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `#${c.map((v) => Math.round(v + (255 - v) * white).toString(16).padStart(2, '0')).join('')}`;
}
// A paint's colors: a color name (levels 1 to 3) or a picture (level 4).
const colorsOf = (paint) => COLORS[MISSING_PICTURES[paint] ?? paint];

// game: 'missing-1' to 'missing-6'. onDone(): three rounds are done. onNote, noteLine: the
// grown-up's line (after a hint on levels 5 and 6 it says what to look at).
// Returns { stop, pause, resume }.
export function playMissing(view, { game, onDone = () => {}, onNote = () => {}, noteLine = null, rand = Math.random }) {
  view.innerHTML = JUGNU_IMG;
  const buddy = view.querySelector('.buddy');
  const board = mountBoard(view, { phone: true });
  // Slice 5S: on a phone, 2 shapes a round, the pieces in a grid beside them (src/phone-layout.js).
  const G = board.phone ? { ...MISSING, ...missingLayout(board.phone, piecesIn(missingLevel(game), MISSING_PHONE.shapes)) } : MISSING;
  const S = board.phone ? G.size : SIZE;
  const pts = (poly, dx = 0, dy = 0) => ptsAt(S, poly, dx, dy);
  const jugnuSize = board.phone ? G.jugnu : JUGNU_SIZE;
  board.el.classList.add('mp-board');
  const level = missingLevel(game);
  const turned = isTurned(level);

  // The whole play, drawn now so it can be saved: the next play avoids it.
  const plan = missingPlay(level, readLastPlay(game), { rand, colors: Object.keys(COLORS), pictures: MISSING_PICTURES, cuts: MISSING_CUTS, turns: MISSING_TURNS, ...(board.phone ? { shapes: G.shapes } : {}) });
  saveLastPlay(game, plan.map(roundKey));

  const opened = performance.now();
  let alive = true;
  let paused = false;
  let roundNo = 0;
  let round = null;
  let state = null;
  let layer = null;       // this round's SVG group
  let shapeEls = [];      // each shape's glowing body
  let drag = null;        // { piece, offset, down, moved }
  let busy = true;        // a round is glowing, or Jugnu is carrying: no new drags
  const moving = new Set(); // slots of pieces gliding somewhere: not draggable
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms);
    timers.add(t);
  };
  const log = (piece, to, ok) => logAttempt(gameLogEntry({
    game, set: roundNo, from: pieceLabel(piece) + (turned ? `@${turnOf(state, piece)}` : ''), to: to === null ? null : pieceLabel(round.gaps[to]), ok, ms: performance.now() - opened,
  }));

  // An animation that holds still while paused. f goes 0..1.
  function tween(ms, onFrame) {
    return new Promise((resolve) => {
      let t = 0;
      let last = null;
      const step = (now) => {
        if (!alive) return resolve(false);
        if (last !== null && !paused) t += now - last;
        last = now;
        const f = Math.min(1, t / ms);
        onFrame(f);
        if (f < 1) requestAnimationFrame(step);
        else resolve(true);
      };
      requestAnimationFrame(step);
    });
  }

  // ---- drawing ----

  // A shape (or level 4's picture card) in its box, its gaps as dashed holes.
  function drawShape(sh, i) {
    const { x0, y0 } = shapeBoxes(round, G)[i];
    const g = svgEl('g', { transform: `translate(${x0} ${y0})`, class: 'mp-shape' }, layer);
    const body = svgEl('g', { class: 'mp-body' }, g);
    const c = colorsOf(sh.paint);
    // PR E (E1): the same outline, filled with clay in code (src/clay.js); level 4: a clay card, its clay picture.
    if (sh.shape === 'card') {
      body.insertAdjacentHTML('beforeend', clayShapeLayers(`<rect x="0" y="0" width="${S}" height="${S}" rx="18" fill="${tint(c.paint)}" stroke="${c.edge}" stroke-width="4"/>`, [0, 0, S, S], c.paint, { swatch: 'cream' }));
      body.insertAdjacentHTML('beforeend', pictureSVG(sh.paint));
    } else {
      body.insertAdjacentHTML('beforeend', clayShapeLayers(`<polygon points="${pts(SHAPE_POLYS[sh.shape])}" fill="${c.paint}" stroke="${c.edge}" stroke-width="4" stroke-linejoin="round"/>`, [0, 0, S, S], c.paint));
    }
    // PR F (F2): its word under it: the shape, or level 4's picture.
    const word = svgEl('text', { class: 'svg-word', x: S / 2, y: S + 34, 'text-anchor': 'middle' }, g);
    word.textContent = itemWord(sh.shape === 'card' ? sh.paint : sh.shape);
    for (const part of sh.parts) {
      const gap = round.gaps.findIndex((g) => g.shapeIdx === i && g.part === part);
      svgEl('polygon', { points: pts(partPoly(sh.shape, part)), class: 'mp-gap', fill: GAP_FILL, 'data-gap': gap }, body);
    }
    return body;
  }

  // Level 4's picture inside its card (PR E: its clay picture, data/games.js
  // clayMissingPicture); the same place in the card and in its pieces.
  const pictureSVG = (id) => clayMissingPicture(id, [S * 0.08, S * 0.08, S * 0.84, S * 0.84]);

  // A piece: its part of the shape, drawn about the centre of its own box.
  // outer: placed with a transform (where and how big); wig: what wiggles.
  function drawPiece(p) {
    const b = bbox(partPoly(p.shape, p.part));
    const [cx, cy] = [((b.x0 + b.x1) / 2) * S, ((b.y0 + b.y1) / 2) * S];
    const outer = svgEl('g', { class: 'mp-piece', 'data-piece': pieceLabel(p), 'data-right': p.right }, layer);
    // Phone (Slice 5S): an invisible square the size of the piece's tray box,
    // which is what her finger picks up (games.js hitPiece), so it shows as such.
    if (board.phone) {
      const half = G.tray.box / 2 / trayScale(p);
      svgEl('rect', { class: 'mp-hit', x: -half, y: -half, width: 2 * half, height: 2 * half, fill: 'transparent' }, outer);
    }
    const wig = svgEl('g', { class: 'mp-wig' }, outer);
    // Levels 5 and 6: how it lies, in degrees (p.deg), on a group of its own, so the wiggle and the shadow stay upright.
    const art = turned ? svgEl('g', { class: 'mp-turn' }, wig) : wig;
    const c = colorsOf(p.paint);
    const poly = pts(partPoly(p.shape, p.part), -cx, -cy);
    if (p.shape === 'card') {
      // PR E (E1): the card's part with its part of the clay picture, the piece's edge, all as clay.
      const id = `mp-clip-${roundNo}-${p.slot}`;
      const b2 = bbox(partPoly(p.shape, p.part));
      const piece = `<clipPath id="${id}"><polygon points="${poly}"/></clipPath>`
        + `<g clip-path="url(#${id})"><g transform="translate(${-cx} ${-cy})"><rect x="0" y="0" width="${S}" height="${S}" rx="18" fill="${tint(c.paint)}"/>${pictureSVG(p.paint)}</g></g>`
        + `<polygon points="${poly}" fill="none" stroke="${c.edge}" stroke-width="4" stroke-linejoin="round"/>`;
      art.insertAdjacentHTML('beforeend', clayShapeLayers(piece, [b2.x0 * S - cx, b2.y0 * S - cy, (b2.x1 - b2.x0) * S, (b2.y1 - b2.y0) * S], c.paint, { swatch: 'cream' }));
    } else {
      // PR E (E1): the piece's own outline, filled with clay in code.
      const b2 = bbox(partPoly(p.shape, p.part));
      art.insertAdjacentHTML('beforeend', clayShapeLayers(`<polygon points="${poly}" fill="${c.paint}" stroke="${c.edge}" stroke-width="4" stroke-linejoin="round"/>`,
        [b2.x0 * S - cx, b2.y0 * S - cy, (b2.x1 - b2.x0) * S, (b2.y1 - b2.y0) * S], c.paint));
    }
    p.el = outer;
    p.wig = wig;
    p.art = art;
    if (turned) lay(p, 90 * turnOf(state, p));
    p.at = { x: 0, y: 0, k: 1 };
    return p;
  }

  function lay(p, deg) {
    p.deg = deg;
    p.art.setAttribute('transform', `rotate(${deg.toFixed(1)})`);
  }
  // Turns a piece on screen by `quarters`, clockwise, from where it was last sent (p.to), so quick
  // taps add up. What it counts as is the state's; this only draws it.
  async function spin(p, quarters, ms) {
    const from = p.deg;
    const to = (p.to ?? from) + 90 * quarters;
    p.to = to;
    const run = (p.run = (p.run ?? 0) + 1);
    await tween(ms, (f) => { if (p.run === run) lay(p, from + (to - from) * easeInOut(f)); });
  }

  const trayScale = (p) => pieceTrayScale(round, p, G);
  function place(p, x, y, k) {
    p.at = { x, y, k };
    p.el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(3)})`);
  }
  const toFront = (p) => layer.appendChild(p.el);

  function newRound() {
    roundNo += 1;
    round = plan[roundNo - 1];
    state = startMissing();
    moving.clear();
    layer?.remove();
    board.el.classList.remove('gm-glow');
    layer = svgEl('g', { class: 'mp-layer' }, board.svg);
    // The tray: a soft shelf behind the pieces.
    const t = trayOf(round, G);
    if (t.grid) {
      const pad = 6;
      svgEl('rect', { x: t.x0 - pad, y: t.y0 - pad, width: t.cols * t.box[0] + (t.cols - 1) * t.gap + 2 * pad, height: t.rows * t.box[1] + (t.rows - 1) * t.gap + 2 * pad, rx: 16, class: 'mp-tray' }, layer);
    } else {
      const top = t.ys[0] - t.box[1] / 2 - 14;
      const bottom = t.ys[t.ys.length - 1] + t.box[1] / 2 + 14;
      svgEl('rect', { x: 150, y: top, width: 980, height: bottom - top, rx: 30, class: 'mp-tray' }, layer);
    }
    shapeEls = round.shapes.map(drawShape);
    for (const p of round.pieces) {
      drawPiece(p);
      const [x, y] = pieceHome(round, p, G);
      place(p, x, y, trayScale(p));
    }
    busy = false;
  }

  // Glide a piece to (x, y) at size k, with an easing.
  async function glide(p, [x, y], k, ms, ease) {
    const from = { ...p.at };
    moving.add(p.slot);
    const ok = await tween(ms, (f) => {
      const e = ease(f);
      place(p, from.x + (x - from.x) * e, from.y + (y - from.y) * e, from.k + (k - from.k) * Math.min(1, e));
    });
    moving.delete(p.slot);
    return ok;
  }

  // The right gap: the piece settles in. A shape with no gap left glows, with a chime.
  async function snapIn(p, gapIdx, r) {
    p.el.classList.remove('mp-lift');
    p.el.classList.add('mp-in');
    await glide(p, partCentre(round, gapIdx, G), 1, SNAP_MS, easeInOut);
    if (!alive) return;
    const shapeIdx = round.gaps[gapIdx].shapeIdx;
    const whole = round.gaps.every((g, i) => g.shapeIdx !== shapeIdx || r.state.filled.includes(i));
    chime();
    if (whole) replay(shapeEls[shapeIdx], 'mp-whole');
    if (!r.done) return;
    busy = true;
    addMissingRound(level);
    later(() => { board.el.classList.add('gm-glow'); letterChime(); }, 300);
    later(() => (roundNo >= MISSING.roundsPerPlay ? onDone() : newRound()), ROUND_GLOW_MS);
  }

  // Jugnu, over a place on the board: { el, move({ x, y }) }.
  function jugnuAt(at) {
    const el = document.createElement('img');
    el.className = 'gm-jugnu';
    el.src = 'assets/jugnu.svg';
    el.alt = '';
    const move = ({ x, y }) => Object.assign(el.style, { left: `${x - jugnuSize / 2}px`, top: `${y - (board.phone ? 30 : 60) - jugnuSize * 0.7}px`, width: `${jugnuSize}px` });
    board.el.appendChild(el);
    buddy.classList.add('away');
    move(at);
    return { el, move };
  }

  // Jugnu carries piece `p` from its shelf to gap `gapIdx`. Resolves his
  // picture (still showing) when he arrives, or null if the game stopped.
  async function carry(p, gapIdx) {
    const { el: j, move: placeJ } = jugnuAt(p.at);
    const from = [p.at.x, p.at.y];
    const fromK = p.at.k;
    const to = partCentre(round, gapIdx, G);
    toFront(p);
    p.el.classList.add('mp-lift');
    moving.add(p.slot);
    const ok = await tween(CARRY_MS, (f) => {
      const e = easeInOut(f);
      const at = [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e - Math.sin(Math.PI * e) * 60];
      place(p, at[0], at[1], fromK + (1 - fromK) * e);
      placeJ({ x: at[0], y: at[1] });
    });
    moving.delete(p.slot);
    return ok ? j : null;
  }
  const flyAway = (j, then = () => {}) => {
    j.classList.add('gm-fading');
    later(() => { j.remove(); buddy.classList.remove('away'); then(); }, 450);
  };

  // Levels 5 and 6, after 3 wrong tries: the gap she last tried glows (look at its edges) and every
  // piece still waiting turns once all the way round, all alike.
  function showTurning(gapIdx) {
    const gap = layer.querySelector(`[data-gap="${gapIdx}"]`);
    replay(gap, 'mp-look');
    for (const p of round.pieces) if (!state.placed.includes(p.slot)) spin(p, 4, 4 * SHOW_TURN_MS);
    onNote(MISSING_HINT_NOTE);
  }

  // Levels 5 and 6, from the "?": Jugnu turns the first waiting piece all the way round, a quarter at
  // a time, lifts it in front of the shapes (between them, over no gap) and puts it back as it lay.
  async function showTurn() {
    const p = showMeTurn(round, state);
    if (!p) return false;
    busy = true;
    onNote(noteLine);
    logAttempt(showMeLogEntry({ game, set: roundNo, ms: performance.now() - opened }));
    const j = jugnuAt(p.at);
    toFront(p);
    for (let i = 0; i < 4; i++) {
      await spin(p, 1, SHOW_TURN_MS);
      if (!await tween(120, () => {})) return false;
    }
    p.el.classList.add('mp-lift');
    const from = { ...p.at };
    const [a, b] = shapeBoxes(round, G);
    const to = [(a.x0 + b.x0 + S) / 2, (a.y0 + b.y0 + S) / 2]; // side by side or one above the other
    const go = (back) => tween(CARRY_MS / 2, (f) => {
      const e = easeInOut(back ? 1 - f : f);
      place(p, from.x + (to[0] - from.x) * e, from.y + (to[1] - from.y) * e, from.k);
      j.move(p.at);
    });
    if (!await go(false) || !await go(true)) return false;
    p.el.classList.remove('mp-lift');
    flyAway(j.el);
    busy = false;
    return true;
  }

  // Show me (Slice 5J part 2): Jugnu carries the right piece to the first empty
  // gap, then it slides back to the shelf. Nothing is filled; state is
  // untouched, and the log gets a help entry.
  async function showMe() {
    if (busy || paused || drag) return false;
    if (turned) return showTurn();
    const p = showMeMissing(round, state);
    if (!p) return false;
    const gapIdx = p.right;
    busy = true;
    logAttempt(showMeLogEntry({ game, set: roundNo, ms: performance.now() - opened }));
    const j = await carry(p, gapIdx);
    if (!j) return false;
    p.el.classList.remove('mp-lift');
    flyAway(j);
    const [x, y] = pieceHome(round, p, G);
    await glide(p, [x, y], trayScale(p), SLIDE_BACK_MS, easeInOut);
    if (!alive) return false;
    busy = false;
    return true;
  }

  function release() {
    const d = drag;
    if (!d) return;
    drag = null;
    const p = d.piece;
    if (isPlainTap(d.moved, board.s)) {
      // A tap, not a drag: the piece wiggles in its place. Not a try, not logged.
      p.el.classList.remove('mp-lift');
      const [x, y] = pieceHome(round, p, G);
      place(p, x, y, trayScale(p));
      if (turned) {
        state = turnPiece(state, p);
        spin(p, 1, TURN_MS);
      } else replay(p.wig, 'wig');
      return;
    }
    const to = hitGap([p.at.x, p.at.y], round, state.filled, marginUnits(board.s), G);
    const r = dropPiece(state, round, p, to);
    state = r.state;
    log(p, to, r.ok);
    if (r.ok) { onNote(noteLine); return snapIn(p, to, r); }
    p.el.classList.remove('mp-lift');
    if (!r.counted) return glide(p, pieceHome(round, p, G), trayScale(p), FLOAT_MS, easeInOut);
    // A wrong gap: bounce gently back to its place, no sound.
    glide(p, pieceHome(round, p, G), trayScale(p), BOUNCE_MS, easeOutBack);
    if (r.hint !== null && turned) later(() => showTurning(to), HINT_DELAY_MS + BOUNCE_MS);
    else if (r.hint !== null) {
      const right = round.pieces.find((q) => q.slot === r.hint);
      later(() => replay(right.wig, 'wig'), HINT_DELAY_MS + BOUNCE_MS);
    }
  }

  const stopTracking = trackSinglePointer(board.el, {
    onStart: (pt) => {
      if (paused || busy || drag) return;
      const u = board.toUnits(pt);
      const p = hitPiece(u, round, [...state.placed, ...moving], marginUnits(board.s, 12), G);
      if (!p) return;
      drag = { piece: p, offset: [p.at.x - u[0], p.at.y - u[1]], down: u, moved: 0 };
      toFront(p);
      p.el.classList.add('mp-lift');
      place(p, p.at.x, p.at.y, 1);
    },
    onMove: (points) => {
      if (!drag) return;
      for (const pt of points) {
        const q = board.toUnits(pt);
        drag.moved = Math.max(drag.moved, Math.hypot(q[0] - drag.down[0], q[1] - drag.down[1]));
      }
      const u = board.toUnits(points[points.length - 1]);
      place(drag.piece, u[0] + drag.offset[0], u[1] + drag.offset[1], 1);
    },
    onEnd: () => release(),
  });

  // A piece she was dragging goes straight back, not logged (a resize, or the tablet upright).
  function dropDrag() {
    if (!drag) return;
    const p = drag.piece;
    drag = null;
    p.el.classList.remove('mp-lift');
    const [x, y] = pieceHome(round, p, G);
    place(p, x, y, trayScale(p));
  }
  board.onResize = dropDrag;

  newRound();

  return {
    showMe,
    pause() { paused = true; dropDrag(); },
    resume() { paused = false; },
    stop() {
      if (!alive) return;
      alive = false;
      for (const t of timers) clearTimeout(t);
      timers.clear();
      stopTracking();
      board.stop();
    },
  };
}
