// paper.js — free drawing (Slice 5E), and the pieces it shares with the
// dot-to-dot pictures (dots.js): an SVG ink layer (her lines between dots), the
// canvas crayon ink with its eraser (src/strokes.js) and the crayon row.
// Everything she draws is kept in board units (PR I: the paper, 1280 units wide,
// src/paper-board.js), so a resize or a rotation only rescales it. No scoring
// and no logging here. Child-screen rules: no text; PR F (F3): the box of 12
// crayons; PR I: they wait in a crayon box opened by a round button in the right
// button column (createCrayonBox); Jugnu the only character.

import { CRAYONS, clayCrayonSVG, CLEAR, ERASER } from '../data/drawings.js';
import { rainbowColor, crayonBox } from './drawing.js';
import { minTarget } from './rooms.js';
import { svgEl, replay as replayAnim, JUGNU_IMG } from './match.js';
import { mountPaper } from './paper-board.js';
import { fitDrawing } from './my-drawings.js';
import { inkStroke, eraseStroke, canvasSize, drawStroke, setUnits, replay, RAINBOW_CHUNK } from './strokes.js';
import { createHold } from './hold.js';
import { trackSinglePointer } from './input.js';
import { popSound } from './audio.js';
import { readDrawBoxSeen, saveDrawBoxSeen } from './storage.js';

const FADE_MS = 450;

// An ink layer in an SVG group (her lines between dots in dots.js). A stroke is { color, width, pts } (pts in
// units; color null for the rainbow). Drawing happens in requestAnimationFrame.
export function createInk(parent, { width = 20 } = {}) {
  const g = svgEl('g', { class: 'dw-ink' }, parent);
  let cur = null; // { stroke, el, len }
  let pending = false;

  function draw() {
    pending = false;
    if (!cur) return;
    const { stroke } = cur;
    const pts = stroke.pts.length === 1 ? [stroke.pts[0], stroke.pts[0]] : stroke.pts;
    if (stroke.color) {
      cur.el.setAttribute('d', `M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L')}`);
      return;
    }
    // Rainbow: a short piece every RAINBOW_CHUNK units, each a little further
    // round the colors. Pieces share their end points, so the line is unbroken.
    cur.el.replaceChildren();
    let len = 0;
    let pieceStart = 0;
    let piece = [pts[0]];
    const flush = () => {
      if (piece.length < 2) return;
      svgEl('path', {
        d: `M${piece.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L')}`,
        stroke: rainbowColor(pieceStart), 'stroke-width': stroke.width,
      }, cur.el);
    };
    for (let i = 1; i < pts.length; i++) {
      len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      piece.push(pts[i]);
      if (len - pieceStart >= RAINBOW_CHUNK) {
        flush();
        piece = [pts[i]];
        pieceStart = len;
      }
    }
    flush();
  }
  const request = () => {
    if (!pending) {
      pending = true;
      requestAnimationFrame(draw);
    }
  };

  return {
    // color: a crayon color, or null for the rainbow.
    begin(pt, color, w = width) {
      const stroke = { color, width: w, pts: [pt] };
      const el = color
        ? svgEl('path', { class: 'dw-line', stroke: color, 'stroke-width': w }, g)
        : svgEl('g', { class: 'dw-line dw-rainbow' }, g);
      cur = { stroke, el };
      request();
    },
    add(pts) {
      if (!cur) return;
      cur.stroke.pts.push(...pts);
      request();
    },
    // The stroke so far stays; a new one goes on from its last point.
    cut() {
      if (!cur) return;
      const { color, width: w, pts } = cur.stroke;
      draw();
      this.begin(pts[pts.length - 1], color, w);
    },
    // Lift: the stroke stays, or (fade) fades away quietly.
    end({ fade = false } = {}) {
      if (!cur) return;
      draw();
      const el = cur.el;
      cur = null;
      if (fade) {
        el.classList.add('dw-fading');
        setTimeout(() => el.remove(), FADE_MS);
      }
    },
    // The stroke she was drawing is dropped at once (the tablet turned upright).
    drop() {
      if (!cur) return;
      cur.el.remove();
      cur = null;
    },
    drawing: () => cur !== null,
    el: g,
  };
}

// Her crayon ink and the eraser, on one canvas over the board (src/strokes.js).
// The canvas is 1280 x 640 CSS px inside the board, so it takes the board's
// scale; its pixels are sized for that scale and the screen's devicePixelRatio,
// and after every resize it is redrawn from the stroke list, in order.
// The stroke she is drawing goes on the canvas a few segments at a time, in
// requestAnimationFrame. clip: the paper's rounded edge in units, or null.
// strokes: what is on it from the start (a drawing from her shelf).
// Returns { begin, erase, add, end, drop, resize, clearFade, stop, strokes, drawing }.
export function createCanvasInk(board, { clip = null, strokes: before = [] } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'dw-canvas';
  board.el.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  let strokes = [...before];
  let cur = null;   // the stroke she is drawing (also the last in strokes)
  let drawn = 0;    // how many of its points are on the canvas
  let size = null;
  let pending = false;
  let clearing = null;

  function fit() {
    size = canvasSize(board.s, globalThis.devicePixelRatio || 1, { w: board.w, h: board.h }, board.cam);
    canvas.style.height = `${board.h}px`; // PR G: a short screen's board may be taller than 640
    canvas.width = size.width; // this also resets the context
    canvas.height = size.height;
    setUnits(ctx, size.k, clip);
    replay(ctx, strokes, size);
    if (cur) drawn = cur.pts.length;
  }
  function frame() {
    pending = false;
    if (!cur) return;
    drawStroke(ctx, cur, drawn);
    drawn = cur.pts.length;
  }
  const request = () => {
    if (!pending) {
      pending = true;
      requestAnimationFrame(frame);
    }
  };
  // The fade of a clear finishes now: the canvas is empty and shows again.
  function finishClear() {
    if (clearing === null) return;
    clearTimeout(clearing);
    clearing = null;
    strokes = [];
    replay(ctx, strokes, size);
    canvas.classList.remove('dw-fading');
  }
  function start(stroke) {
    finishClear();
    cur = stroke;
    drawn = 0;
    strokes.push(stroke);
    request();
  }
  function drop() {
    if (!cur) return;
    strokes = strokes.filter((s) => s !== cur);
    cur = null;
    replay(ctx, strokes, size);
  }

  fit();
  return {
    // color: a crayon color, or null for the rainbow.
    begin(pt, color, width) { start(inkStroke(pt, color, width)); },
    erase(pt) { start(eraseStroke(pt)); },
    add(pts) {
      if (!cur) return;
      cur.pts.push(...pts);
      request();
    },
    end() {
      if (!cur) return;
      frame();
      cur = null;
    },
    // The stroke she was drawing is dropped (a resize, or the page paused).
    drop,
    resize: fit,
    // Everything fades, then the canvas is empty.
    clearFade() {
      drop();
      if (clearing !== null || !strokes.length) return;
      canvas.classList.add('dw-fading');
      clearing = setTimeout(finishClear, FADE_MS);
    },
    stop() { if (clearing !== null) clearTimeout(clearing); },
    strokes: () => strokes,
    drawing: () => cur !== null,
  };
}

// PR I: the crayons, the eraser and one more button (clear, or the tick) in
// the right button column, top to bottom: the crayon button (a round clay
// button showing her crayon upright, or the eraser when she is erasing), the
// eraser, then the last button. A tap on the crayon button opens the crayon box:
// a clay panel over the paper's top-right corner, next to the button, with the
// 12 crayons upright in their order, her crayon glowing (src/drawing.js
// crayonBox: 6 x 2 on a taller screen; on a short one the grid that keeps every
// crayon 64 px). A crayon picks it and closes the box; the paper or the button
// again closes it and keeps her crayon; no line starts while it is open.
// With hold: true the last button acts only after a press-and-hold (src/hold.js):
// a ring fills round it; a short tap only wiggles it. `open`: the box starts open.
// Returns { covers(), color(), eraser(), isOpen(), cancelHold(), remove(), place() }.
export function createCrayonBox(view, board, { button, buttonClass = 'dw-clear', onButton, hold = false, open: startOpen = false }) {
  let picked = CRAYONS.find((c) => c.id === 'dark-blue'); // blue to start; or 'eraser'
  let open = false;
  const made = [];
  const btn = (cls, label, art) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn dw-side ${cls}`;
    b.setAttribute('aria-label', label);
    b.innerHTML = art;
    view.appendChild(b);
    made.push(b);
    return b;
  };
  const pick = btn('dw-pick', 'crayons', '');
  const rub = btn('dw-rub', 'eraser', ERASER);
  const last = btn(buttonClass, buttonClass === 'dw-tick' ? 'done' : 'clear', button);

  const panel = document.createElement('div');
  panel.className = 'dw-box';
  panel.hidden = true;
  view.appendChild(panel);
  made.push(panel);
  const cells = CRAYONS.map((c) => {
    const el = document.createElement('div');
    el.className = 'dw-crayon';
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', c.id);
    el.innerHTML = clayCrayonSVG(c);
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      picked = c;
      popSound();
      show();
      setOpen(false);
    });
    panel.appendChild(el);
    return el;
  });

  function show() {
    pick.innerHTML = picked === 'eraser' ? ERASER : clayCrayonSVG(picked);
    rub.classList.toggle('on', picked === 'eraser');
    cells.forEach((el, i) => el.classList.toggle('on', CRAYONS[i] === picked));
  }
  function setOpen(on) {
    open = on;
    panel.hidden = !on;
    pick.classList.toggle('on', on);
  }
  // The box's grid and place on this screen: next to the crayon button, its right
  // edge at the button column, as high as the button (lower where it would not fit).
  function place() {
    const w = view.clientWidth || innerWidth, h = view.clientHeight || innerHeight;
    const sf = board.surface; // the paper's px
    const box = crayonBox({ w: sf.w, h: h - 16 }, minTarget(h));
    const right = w - pick.getBoundingClientRect().left + 8; // 8 px left of the button column
    const top = Math.max(8, Math.min(pick.getBoundingClientRect().top, h - 8 - box.h));
    Object.assign(panel.style, { width: `${box.w}px`, height: `${box.h}px`, top: `${top}px`, right: `${right}px` });
    panel.style.setProperty('--cw', `${box.cell.w}px`);
    cells.forEach((el, i) => Object.assign(el.style, { left: `${box.slots[i].x}px`, top: `${box.slots[i].y}px`, width: `${box.cell.w}px`, height: `${box.cell.h}px` }));
  }

  const own = (el, fn) => el.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); fn(e); });
  own(pick, () => { popSound(); setOpen(!open); if (open) place(); });
  own(rub, () => { popSound(); picked = 'eraser'; show(); setOpen(false); });
  // A touch on the box itself (between crayons) does nothing.
  own(panel, () => {});

  let holder = null;
  if (!hold) {
    own(last, () => { setOpen(false); onButton(); });
  } else {
    last.insertAdjacentHTML('beforeend', '<svg class="dw-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" pathLength="100"/></svg>');
    const ring = last.querySelector('.dw-ring circle');
    let holdId = null;
    holder = createHold({
      onProgress: (f) => {
        ring.style.strokeDashoffset = String(100 * (1 - f));
        last.classList.toggle('holding', f > 0 && f < 1);
      },
      onDone: () => { holdId = null; onButton(); },
      onShort: () => replayAnim(last, 'wig'),
    });
    const step = (now) => {
      if (!holder.holding()) return;
      holder.tick(now);
      requestAnimationFrame(step);
    };
    last.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      setOpen(false);
      if (holdId !== null) return;
      holdId = e.pointerId;
      try { last.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      holder.press(performance.now());
      requestAnimationFrame(step);
    });
    const letGo = (e) => {
      if (e.pointerId !== holdId) return;
      holdId = null;
      holder.release(performance.now());
    };
    last.addEventListener('pointerup', letGo);
    last.addEventListener('lostpointercapture', letGo);
    last.addEventListener('pointercancel', (e) => {
      if (e.pointerId !== holdId) return;
      holdId = null;
      holder.cancel();
    });
  }

  show();
  if (startOpen) { setOpen(true); requestAnimationFrame(place); place(); }
  return {
    // A touch on the paper: while the box is open it only closes it (no line starts).
    covers: () => {
      if (!open) return false;
      setOpen(false);
      return true;
    },
    color: () => (picked === 'eraser' ? null : picked.color),
    eraser: () => picked === 'eraser',
    isOpen: () => open,
    place: () => { if (open) place(); },
    cancelHold: () => holder?.cancel(),
    remove: () => { for (const el of made) el.remove(); },
  };
}

// The free-drawing page: the paper (board-paper in the soft Play room, PR I),
// the crayon button, the eraser and the clear button (press and hold) in the
// right column. The first time she opens it the crayon box starts open.
// drawing: one from her shelf to draw on ({ h, strokes }), or null: a new sheet.
// onChange({ h, strokes }): after every stroke, so nothing is lost however she
// leaves; onNewSheet(): she cleared the paper, and what she draws next is another
// drawing (the one before stays on her shelf). src/drawing-screens.js saves them.
// Returns { stop, pause, resume }.
export function playPaper(view, { drawing = null, onChange = () => {}, onNewSheet = () => {} } = {}) {
  view.innerHTML = JUGNU_IMG;
  const board = mountPaper(view);
  const ink = createCanvasInk(board, { strokes: drawing ? fitDrawing(drawing, board.h).strokes : [] });
  let paused = false;
  let tall = board.h; // the tallest the paper has been: all she drew is inside it
  const finish = () => {
    if (!ink.drawing()) return;
    ink.end();
    onChange({ h: tall, strokes: ink.strokes() });
  };
  const first = !readDrawBoxSeen();
  if (first) saveDrawBoxSeen();
  const crayons = createCrayonBox(view, board, {
    button: CLEAR,
    hold: true,
    open: first,
    onButton: () => { if (!paused) { popSound(); ink.clearFade(); onNewSheet(); } },
  });

  const stopTracking = trackSinglePointer(board.el, {
    onStart: (p) => {
      if (paused || crayons.covers()) return;
      const u = board.toUnits(p);
      if (crayons.eraser()) ink.erase(u);
      else ink.begin(u, crayons.color(), 22);
    },
    onMove: (points) => ink.add(points.map(board.toUnits)),
    onEnd: finish,
  });
  // The stroke she was drawing is dropped; everything else is redrawn to fit.
  board.onResize = () => { ink.drop(); ink.resize(); tall = Math.max(tall, board.h); crayons.place(); };

  return {
    pause() { paused = true; crayons.cancelHold(); ink.drop(); },
    resume() { paused = false; },
    stop() { finish(); stopTracking(); ink.stop(); board.stop(); },
  };
}
