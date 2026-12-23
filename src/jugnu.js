// Jugnu the firefly: an <img> floating on top of the writing area, with
// pointer-events: none so the whole screen stays writable underneath.
// Positions are in the character's line units; `toPx` turns them into area px.
// Every move runs on requestAnimationFrame and stop() ends it at once.
// pause() holds Jugnu still (her finger is down) and resume() carries on.
// rewind() sends a stroke he is in the middle of demonstrating back to its start.

import { cutoutWidth } from './rooms.js';

// Where Jugnu perches, relative to a start dot, so the dot stays visible.
export const PERCH = [-0.11, -0.13];
// Slice 9A: the four lines fill more of the screen, so the sky line is close
// to the top edge. On a dot this near the top (y below PERCH_TOP), Jugnu
// perches below and to the left of it instead, so he stays on screen.
export const PERCH_TOP = 0.15;
// Slice 5T: px his picture keeps from the screen's top edge before he perches low instead.
export const PERCH_SCREEN_TOP = 8;
export const PERCH_LOW = [-0.22, 0.2];
// Slice 10D: an Urdu letter (`rtl`) starts its strokes on the right and runs
// left, so on its left Jugnu would sit on the letter: he perches below and to
// the right of the dot instead (the same offsets, mirrored).
// Slice 10G: `avoid` ([{ at, r }], line units) are the rings of the letter's
// marks. آ's madd sits just above its short alif's start dot, so the usual perch
// would put him on the madd's ring: then he perches below and beside the dot
// (PERCH_CLEAR, mirrored for Urdu) instead. A mark's own start is not avoided.
export const PERCH_CLEAR = [-0.24, 0.22];
// Slice 5T: `low` forces the low perch (the screen's top edge is near: an Urdu
// letter now stands with its highest point just under the home button).
export const perchFor = (dot, rtl = false, avoid = [], low = false) => {
  const [dx, dy] = low || dot[1] < PERCH_TOP ? PERCH_LOW : PERCH;
  const usual = [dot[0] + (rtl ? -dx : dx), dot[1] + dy];
  const rings = avoid.filter((m) => Math.hypot(m.at[0] - dot[0], m.at[1] - dot[1]) > m.r);
  if (!rings.some((m) => boxMeetsRing(jugnuBox(usual), m))) return usual;
  return [dot[0] + (rtl ? -PERCH_CLEAR[0] : PERCH_CLEAR[0]), dot[1] + PERCH_CLEAR[1]];
};
// Jugnu's size, in line units.
export const SIZE = 0.32;
// The point of the picture that sits on the path: the glowing tail (jugnu.svg is 120 x 120).
export const ANCHOR = [60 / 120, 82 / 120];
// The box his picture covers with its tail at `tail` (line units).
export const jugnuBox = (tail) => ({
  x0: tail[0] - ANCHOR[0] * SIZE, x1: tail[0] + (1 - ANCHOR[0]) * SIZE,
  y0: tail[1] - ANCHOR[1] * SIZE, y1: tail[1] + (1 - ANCHOR[1]) * SIZE,
});
export const boxMeetsRing = (b, { at, r }) => {
  const nx = Math.min(Math.max(at[0], b.x0), b.x1);
  const ny = Math.min(Math.max(at[1], b.y0), b.y1);
  return Math.hypot(at[0] - nx, at[1] - ny) < r;
};

// Slice 5O part 2: where Jugnu rests on the writing screens, out of her way and
// never behind a button: in the left button column (index.html .btn: 96 px at
// left 16, with a 7 px shadow), in the gap between the undo button (top 240)
// and the music button (bottom 16). In px: `x` the column's middle, `below` the
// highest his picture's top may be (undo's bottom and its shadow, plus a gap),
// `above` the room kept free at the bottom (music and a gap), `edge` the least
// gap to the screen's left edge (on a big screen he is wider than the column).
export const REST = { x: 64, below: 240 + 96 + 7 + 8, above: 16 + 96 + 8, edge: 4 };
// His resting place in line units, for a screen's layout (unit, originX, top,
// areaHeight) and its character box's x (`offset`): just under the undo button.
// Like a start dot, it is where he perches beside: hopTo(spot) and restAt(spot)
// put his tail at perchFor(spot), which is the place in the column.
// Slice 5T: on a short screen (a phone held sideways, index.html at most 520 px
// tall) home and back stay top left (8 and 112) and undo goes bottom left, so
// he rests just under back instead (under undo he was on top of it).
export const REST_SHORT = { below: 112 + 96 + 7 + 8, shortScreen: 520, columnRight: 16 + 96 + 8 };
export const REST_TIGHT = { below: 16 + 96 + 7 + 8 };
export function restingSpot(layout, offset, rest = REST, rtl = false) {
  const h = SIZE * (layout.near ?? layout.unit); // near: the page is close up on a small mark (src/mark-zoom.js)
  const cut = cutoutWidth(); // an iPhone's camera cutout (src/rooms.js): the column stands past it
  const x = cut + Math.max(rest.x, ANCHOR[0] * h + rest.edge);
  const short = rest === REST && layout.areaHeight <= REST_SHORT.shortScreen;
  // A very short screen has no room for him between back and undo (bottom 8 px
  // up, 96 px tall): he rests just right of the button column there.
  const besideColumn = short && REST_SHORT.below + h > layout.areaHeight - (8 + 96 + 4);
  const xs = besideColumn ? cut + REST_SHORT.columnRight + ANCHOR[0] * h : x;
  // PR I: a screen just taller than SHORT_SCREEN (a small tablet in a browser tab,
  // 521-530 px) may have no room for him between undo and music (`above`): in a
  // round, back is hidden, so he rests between home and undo instead.
  const tight = !short && rest === REST && rest.below + h > layout.areaHeight - rest.above;
  const top = tight ? REST_TIGHT.below : short ? REST_SHORT.below : rest.below;
  const y = top + ANCHOR[1] * h; // his tail, with his whole picture below undo (or, short, below back; tight, below home)
  const tail = [(xs - layout.originX) / layout.unit - offset, (y - layout.top) / layout.unit];
  // That tail is the perch of this point (it lies below PERCH_TOP's band); mirrored for an Urdu letter.
  return [tail[0] - (rtl ? -PERCH[0] : PERCH[0]), tail[1] - PERCH[1]];
}
// The practice pages (PR C, C4): Jugnu rests in the bottom-right corner of
// the screen, `edge` px from both edges, away from the button column and the
// stars (top right). `button`, `size`: the column's fourth button ("show me"
// or done, index.html), which he stays clear of.
export const PRACTICE_REST = { button: 352, size: 112, edge: 10 };
// PR E (E4): on the practice pages Jugnu is one fixed size, the same on the
// blackboard and the takhti (as on the letter boards), not the letters' scale.
// `px`: his picture's side; jugnuUnit gives createJugnu's resize() for it.
export const PRACTICE_JUGNU = { px: 88 };
export const jugnuUnit = (px = PRACTICE_JUGNU.px) => px / SIZE;
// `size`: his picture's side in px (PR E: PRACTICE_JUGNU.px); by default the letters' scale.
export function practiceRest(layout, offset, rtl = false, size = SIZE * layout.unit) {
  const h = size;
  const xs = layout.areaWidth - cutoutWidth() - PRACTICE_REST.edge - (1 - ANCHOR[0]) * h;
  const ys = layout.areaHeight - PRACTICE_REST.edge - (1 - ANCHOR[1]) * h;
  const tail = [(xs - layout.originX) / layout.unit - offset, (ys - layout.top) / layout.unit];
  return [tail[0] - (rtl ? -PERCH[0] : PERCH[0]), tail[1] - PERCH[1]];
}
// His picture's box in px when his tail is at [x, y] (for checks).
export function pictureBox([x, y], unit) {
  const w = SIZE * unit;
  return { x0: x - ANCHOR[0] * w, x1: x + (1 - ANCHOR[0]) * w, y0: y - ANCHOR[1] * w, y1: y + (1 - ANCHOR[1]) * w };
}
// How high a hop arcs, in line units.
const HOP_HEIGHT = 0.15;

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

// `rtl` (Slice 10D): he perches to the right of start dots (an Urdu letter).
export function createJugnu(img, toPx, { rtl = false, avoid = [] } = {}) {
  let pos = [0, 0];
  let unit = 1;
  let raf = 0;
  let run = 0; // bumped by stop(), so a running sequence knows to give up
  let paused = false;
  let pausedSince = 0;
  let pausedTotal = 0; // ms spent paused, ever; a move subtracts what it saw
  let rewinds = 0;     // bumped by rewind(); a demonstrated stroke starts over when it sees a new value
  let demoRun = -1;    // Slice 5O: the run of the stroke being demonstrated now (undo waits for it), else -1
  // Slice 5T: the move under way resolves false at once when it is stopped or
  // replaced (before, its promise was left waiting, so a screen that awaited a
  // demonstration her touch had stopped would never go on).
  let settle = null;
  const settleNow = () => { const s = settle; settle = null; s?.(false); };

  function place() {
    const [x, y] = toPx(pos);
    const w = SIZE * unit;
    img.style.width = `${w}px`;
    img.style.height = `${w}px`;
    img.style.transform = `translate(${x - ANCHOR[0] * w}px, ${y - ANCHOR[1] * w}px)`;
  }

  // Move along `points` (line units), starting from where Jugnu is now, over `ms`.
  // Resolves true when it arrives, false when stopped. onProgress(f) gets 0..1.
  // `rewindable`: this move is a stroke being demonstrated, and rewind() restarts it.
  function moveAlong(points, ms, myRun, onProgress, rewindable = false) {
    const path = [pos, ...points];
    const lengths = [0];
    for (let i = 1; i < path.length; i++) {
      lengths.push(lengths[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    }
    const total = lengths[lengths.length - 1];
    settleNow();
    return new Promise((done) => {
      const resolve = (v) => { if (settle === finish) settle = null; done(v); };
      const finish = (v) => done(v);
      settle = finish;
      if (myRun !== run) return resolve(false);
      if (total === 0 || ms <= 0) {
        pos = path[path.length - 1];
        place();
        return resolve(true);
      }
      let start = null;
      let pausedAtStart = 0;
      let seenRewinds = rewinds;
      const step = (now) => {
        if (myRun !== run) return resolve(false);
        if (paused) {
          raf = requestAnimationFrame(step);
          return;
        }
        if (rewindable && seenRewinds !== rewinds) {
          seenRewinds = rewinds;
          start = null; // back to the first point of the stroke
        }
        if (start === null) {
          start = now;
          pausedAtStart = pausedTotal;
        }
        const t = Math.min(1, Math.max(0, (now - start - (pausedTotal - pausedAtStart)) / ms));
        const d = easeInOut(t) * total;
        let i = 1;
        while (i < path.length - 1 && lengths[i] < d) i++;
        const seg = lengths[i] - lengths[i - 1];
        const f = seg > 0 ? (d - lengths[i - 1]) / seg : 1;
        const a = path[i - 1];
        const b = path[i];
        pos = [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])];
        place();
        onProgress?.(total > 0 ? d / total : 1);
        if (t < 1) raf = requestAnimationFrame(step);
        else resolve(true);
      };
      raf = requestAnimationFrame(step);
    });
  }

  function hopPath(to) {
    const mid = [(pos[0] + to[0]) / 2, Math.min(pos[1], to[1]) - HOP_HEIGHT];
    return [mid, to];
  }

  // Slice 5T: where his usual perch would put his picture off the top of the
  // screen, he perches below the dot instead.
  // Close up on a small mark (src/mark-zoom.js): beside a start dot of that mark
  // he perches `by` (line units), off its shape. null: as always.
  let beside = null; // { points, by }
  const perchOf = (dot) => {
    if (beside?.points.includes(dot)) return [dot[0] + beside.by[0], dot[1] + beside.by[1]];
    const usual = perchFor(dot, rtl, avoid);
    const top = toPx([usual[0], jugnuBox(usual).y0])[1];
    return top < PERCH_SCREEN_TOP ? perchFor(dot, rtl, avoid, true) : usual;
  };

  return {
    resize(newUnit) {
      unit = newUnit;
      place();
    },
    closeUp(b) { beside = b; },
    // Jump straight there, no animation.
    restAt(dot) {
      this.stop();
      pos = perchOf(dot);
      place();
    },
    placeAt(point) {
      this.stop();
      pos = point;
      place();
    },
    // A little arc onto the perch beside `dot`.
    hopTo(dot, ms) {
      const myRun = ++run;
      cancelAnimationFrame(raf);
      settleNow();
      return moveAlong(hopPath(perchOf(dot)), ms, myRun);
    },
    // Fly along a stroke once (points in line units), then perch at its start dot.
    // onProgress(f) reports how far along the stroke itself Jugnu is (0..1).
    async demo(points, ms, hopMs, onProgress) {
      const myRun = ++run;
      demoRun = myRun;
      cancelAnimationFrame(raf);
      settleNow();
      if (!(await moveAlong([points[0]], hopMs, myRun))) return false;
      onProgress?.(0);
      if (!(await moveAlong(points.slice(1), ms, myRun, onProgress, true))) return false;
      if (demoRun === myRun) demoRun = -1;
      onProgress?.(1);
      return moveAlong(hopPath(perchOf(points[0])), hopMs, myRun);
    },
    // Stop whatever Jugnu is doing, right where it is.
    stop() {
      run++;
      cancelAnimationFrame(raf);
      settleNow();
      this.resume();
    },
    pause() {
      if (paused) return;
      paused = true;
      pausedSince = performance.now();
    },
    resume() {
      if (!paused) return;
      paused = false;
      pausedTotal += performance.now() - pausedSince;
    },
    // If Jugnu is part way along a stroke he is demonstrating, start that stroke
    // again from its first point (on his next frame). Otherwise nothing changes.
    rewind() {
      rewinds++;
    },
    // Slice 5O: is Jugnu flying a stroke now (a demonstration, or drawing one for her)?
    // Any other move (a hop, a stop) ends it.
    demoing: () => demoRun === run,
    sleep(point) {
      this.placeAt(point);
      img.classList.add('sleeping');
    },
  };
}
