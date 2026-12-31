import { resample, pathLength } from './geometry.js';
import { markCentre, markReach } from './variants.js';
import { shortColumn, shortCorner, shortTap, SHORT_SIZES } from './rooms.js';

// Guide lines (SVG) and her ink (canvas). Everything is sized in line units:
// 1 unit = sky line to grass line, worked out from the viewport height.

// Height the layout grows to. Above this the lines stop growing and stay centered.
export const MAX_HEIGHT = 800;

// Share of the (capped) height that one line unit takes. The four lines span
// 1.5 units (sky to tail line), which then fills ~83%. Unchanged by Slice 9A,
// so capitals and digits are the same size on screen as before.
const UNIT_SHARE = 0.55;
// Gap between each screen edge and the ends of the lines, in units.
const PAD_UNITS = 0.1;

export const LINES = [
  { y: 0,   color: '#5bb8ff', width: 0.012 },                       // sky
  { y: 0.5, color: '#9aa0b8', width: 0.008, dash: [0.05, 0.035] }, // fence
  { y: 1,   color: '#4cc25a', width: 0.012 },                       // grass
  { y: 1.5, color: '#b9834d', width: 0.018 },                       // tail line (Slice 9A; was the ground line at 1.3)
];
// The lowest line: the four lines span y = 0 to TAIL_LINE.
export const TAIL_LINE = 1.5;

// Slice 10G: Urdu screens show one writing band, as in her school workbook:
// two solid lines, blue on top (where the fence is in English) and green at
// the bottom (the grass line, the Urdu baseline). Above and below stay open
// for tall parts, marks and tails. The frame (0 to TAIL_LINE) is unchanged,
// so the letters keep their size.
export const URDU_BAND = { top: 0.5, bottom: 1 };
// Slice 5T: Urdu on ruled paper, as a Pakistani calligraphy school writes it:
// the blue line at the top of the tall letters (ا آ ل ط ظ ک گ, the alif's
// height, 0) and the green line the baseline (1), the same for every letter.
// No middle line: a short body such as ب reaches about halfway (URDU_BAND.top).
export const URDU_LINES = [
  { y: 0,                color: '#5bb8ff', width: 0.012 }, // the top of the tall letters
  { y: URDU_BAND.bottom, color: '#4cc25a', width: 0.012 }, // the baseline
];
// The guide lines for a character: the two ruled lines for Urdu, none for a shape (src/shapes.js), the four lines otherwise.
export const linesFor = (char) => (char?.script === 'urdu' ? URDU_LINES : char?.script === 'shape' ? [] : LINES);

// Slice 5T: one scale and one baseline for every Urdu letter, like ruled
// paper. URDU_EXTENT is the whole alphabet's height (tests/urdu-place.test.js
// checks it against data/chars/): from the blue line (0) down to the deepest
// tail (م, 1.43). The scale is the largest at which all of it fits between a
// margin under the home button (`top`) and the bottom edge (`bottom`): a unit
// (ا's height) of 454 px at 1280 x 800, so ب's body is 204 px, and 332 px at
// 1280 x 626. On a short screen (a phone) it starts `short` px down, with
// `pad` line units for the start dots.
export const URDU_EXTENT = { top: 0, bottom: 1.43 };
export const URDU_PLACE = { top: 16 + 96 + 7 + 16, bottom: 16, short: 12, pad: 0.12 };
export function urduFrame(width, height, place = URDU_PLACE) {
  const short = isShort(height);
  const h = Math.min(height, MAX_HEIGHT);
  const pad = short ? place.pad : 0;
  const start = short ? place.short : place.top;
  const unit = (h - start - place.bottom) / (URDU_EXTENT.bottom - URDU_EXTENT.top + pad);
  return { unit, top: start + (pad - URDU_EXTENT.top) * unit };
}
// An Urdu letter's layout at `unit` px, at most the frame's: always on the
// frame's baseline, so a letter made smaller to fit (a wide one beside the
// review's model card) still stands on the same line. `pen` (px per line unit)
// sizes what she touches: her ink, the track, the start dots, Jugnu and the
// tolerances (src/geometry.js withPen); by default the letter's own unit.
export function urduLayout(width, height, unit, pen) {
  const f = urduFrame(width, height);
  const u = Math.min(unit ?? Infinity, f.unit);
  return {
    unit: u,
    pen: pen ?? u,
    areaWidth: width,
    areaHeight: height,
    originX: PAD_UNITS * u,
    top: f.top + URDU_BAND.bottom * (f.unit - u),
    lineEnd: width - PAD_UNITS * u,
  };
}
// The size of what she touches on a layout: its pen, or its unit.
export const penOf = (layout) => layout.pen ?? layout.unit;

// Her ink: a strong blue, as in docs/mockups/mockup4.html (42, 26 and 12 px at 340 px).
// The glow is two soft layers under the core. Never red.
export const INK = {
  glow: [
    { color: '#4D6BFF', alpha: 0.28, width: 0.124 },
    { color: '#4D6BFF', alpha: 0.5, width: 0.076 },
  ],
  core: { color: '#1D2B8F', width: 0.035 },
  dimAlpha: 0.35, // off the path, or a stroke that started in the wrong place
  // Slice 5O part 2: while a reason is shown (a glowing part, Jugnu drawing a
  // missing stroke, a size outline), her ink goes this faint first, so the
  // correction on the layer above is always seen on top of it.
  faintAlpha: 0.22,
};

// Slice 5O part 2: a stroke's brightness `t` (0..1) of the way through a change
// from `from` to `to` (her ink going faint, coming back, or fading out).
export const alphaBetween = (from, to, t) => from + (to - from) * Math.min(1, Math.max(0, t));

// The button column on the left (src/session.js BOARD_BOX.left): her writing room starts right of it.
export const BUTTONS_RIGHT = 136;

// Slice 5Q: a short screen (a phone held sideways) is at most SHORT_SCREEN CSS
// px tall (index.html @media (max-height: 520px); tests/layout.test.js keeps
// the two equal). There, home and back stay top left, undo and show me go
// bottom left, and music moves to the top-right corner, away from her right
// palm. MUSIC_CORNER: the box music takes from the screen's top-right corner,
// with room round it (8 px from the top, 16 from the right, 96 across).
// Nothing she writes, and no round light or picture, may reach into it.
export const SHORT_SCREEN = 520;
export const isShort = (height) => height <= SHORT_SCREEN;
// PR I: a small tablet held sideways (a 7-inch tablet: 1024 x 600 installed,
// 1024 x 530 in a browser tab) is taller than SHORT_SCREEN but narrower than any
// iPad (1133 and up): the games' boards are scaled under 0.74 there. Its word
// labels fit their cards as on a phone (src/howto-view.js fitWordLabel).
export const NARROW_TABLET = 1100;
export const isNarrow = (width) => width < NARROW_TABLET;
export const MUSIC_CORNER = { w: 124, h: 112 };
// The corner's box on a w x h screen, { x0, x1, y0, y1 } in CSS px, or null when
// the screen is not short (music then sits bottom left, in the button column).
// PR G: the buttons on a short screen are sized by its height (src/rooms.js
// SHORT_SIZES), so the corner is too: the right-hand column's width, square.
// musicBox(h): { w, h }, MUSIC_CORNER's size on a short screen `h` px tall.
export const musicBox = (h) => (isShort(h) ? { w: shortColumn(h), h: shortCorner(h) } : MUSIC_CORNER);
export const musicCorner = (w, h) => (isShort(h) ? { x0: w - musicBox(h).w, x1: w, y0: 0, y1: musicBox(h).h } : null);
// PR G: where her room starts, right of the left-hand button column: BUTTONS_RIGHT,
// or on a short screen the slim column (src/rooms.js shortColumn); and how much
// the right-hand column takes on a short screen (0 otherwise).
export const leftRoom = (h) => (isShort(h) ? shortColumn(h) : BUTTONS_RIGHT);
export const rightRoom = (h) => (isShort(h) ? shortColumn(h) : 0);
// How big a copy may be (src/copy.js COPY_SIZE.max), and room to spare beside it, in units.
export const COPY_ROOM = { size: 1.25, spare: 0.25 };

// The biggest unit (px) at which a character `charWidth` units wide, written
// at COPY_ROOM.size, still fits between the buttons and the copy round's model
// card (Slice 9B part 2: 20 on the full screen). The other rounds use the same
// unit, so the character keeps its size through every round.
export function fitUnit(width, charWidth) {
  const units = COPY_ROOM.size * charWidth + COPY_ROOM.spare + PAD_UNITS
    + CARD.scale * (charWidth + 2 * CARD.pad) + CARD.gap;
  return (width - BUTTONS_RIGHT) / units;
}

// Pure maths, no DOM: sizes for a viewport of width x height CSS px.
// charWidth (optional, line units): the lines shrink for a character too wide
// to copy at full size (fitUnit); no capital, digit or lowercase letter is.
export function computeLayout(width, height, charWidth = 0) {
  const capped = Math.min(height, MAX_HEIGHT);
  const unit = Math.min(UNIT_SHARE * capped, charWidth > 0 ? fitUnit(width, charWidth) : Infinity);
  const areaWidth = width;
  return {
    unit,
    areaWidth,
    areaHeight: height,
    originX: PAD_UNITS * unit,             // x = 0 of the character box, in area px
    top: (height - TAIL_LINE * unit) / 2,  // sky line, in area px: the four lines centred
    lineEnd: areaWidth - PAD_UNITS * unit, // right end of the lines, in area px
  };
}

// A stroke's path for drawing it, flying it or making it sparkle: a dot (a
// single point: the dot of i and j) becomes a tiny circle round it, so Jugnu
// shows it as a little tap and the glow has something to draw.
export const DOT_MARK_RADIUS = 0.04; // line units
export function markPath(points, r = DOT_MARK_RADIUS) {
  if (points.length !== 1) return points;
  const [cx, cy] = points[0];
  return Array.from({ length: 13 }, (_, i) => {
    const a = -Math.PI / 2 + (i / 12) * 2 * Math.PI;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}

// Area px -> line units.
export function toUnits(px, py, layout) {
  return { x: (px - layout.originX) / layout.unit, y: (py - layout.top) / layout.unit };
}

// Letter units (x = 0 at the left of the character box, `offset` units from the
// start of the lines) <-> area px. The guide, the track, her ink, the effects and
// Jugnu all use these two, so they always agree, whatever size the screen is.
export function letterToPx(layout, offset) {
  return ([x, y]) => [layout.originX + (offset + x) * layout.unit, layout.top + y * layout.unit];
}
export function pxToLetter(p, layout, offset) {
  const u = toUnits(p.x, p.y, layout);
  return [u.x - offset, u.y];
}

// Canvas transform [a, b, c, d, e, f] that draws letter units at device px
// (`scale` device px per CSS px).
export function inkTransform(layout, offset, scale) {
  const [ex, ey] = letterToPx(layout, offset)([0, 0]);
  const k = scale * layout.unit;
  return [k, 0, 0, k, scale * ex, scale * ey];
}

// The screen changed size: area px drawn for (`from`, `fromOffset`) -> area px for
// (`to`, `toOffset`), as a uniform scale k plus a shift. Effects already on
// screen are moved with this, so they stay on the letter.
export function remapPx(from, fromOffset, to, toOffset) {
  const k = to.unit / from.unit;
  const [fx, fy] = letterToPx(from, fromOffset)([0, 0]);
  const [tx, ty] = letterToPx(to, toOffset)([0, 0]);
  return { k, dx: tx - k * fx, dy: ty - k * fy };
}

// Landscape only: a screen taller than it is wide pauses the app.
export const isUpright = (width, height) => height > width;

const SVG_NS = 'http://www.w3.org/2000/svg';

// The writing board (mockup4): a white board with a soft frame, inset from the
// screen edges so the light page background shows round it. CSS px.
export const BOARD = { inset: 12, radius: 32, frame: 8, fill: '#FFFFFF', frameColor: '#D6E6F5' };

export function drawLines(svg, layout, lines = LINES) {
  const { unit, areaWidth, areaHeight, originX, top, lineEnd } = layout;
  svg.setAttribute('viewBox', `0 0 ${areaWidth} ${areaHeight}`);
  svg.replaceChildren();
  // Slice A2: on a clay board (the practice pages) the board is a picture under the page, not drawn here.
  if (look.paperBoard) {
    const board = document.createElementNS(SVG_NS, 'rect');
    const edge = BOARD.inset + BOARD.frame / 2;
    for (const [k, v] of Object.entries({
      class: 'paper-board', x: edge, y: edge, width: areaWidth - 2 * edge, height: areaHeight - 2 * edge,
      rx: BOARD.radius, fill: BOARD.fill, stroke: BOARD.frameColor, 'stroke-width': BOARD.frame,
    })) board.setAttribute(k, v);
    svg.appendChild(board);
  }
  // Slice 5Q: her name on two rows (src/name.js wrapName) has a second set of lines.
  const rows = Array.from({ length: layout.rows ?? 1 }, (_, r) => r * (layout.rowStep ?? 0));
  for (const line of rows.flatMap((dy) => lines.map((l) => ({ ...l, y: l.y + dy, color: lineColor(l), at: l.y })))) {
    const el = document.createElementNS(SVG_NS, 'line');
    const y = top + line.y * unit;
    el.setAttribute('data-y', line.at); // which line it is (0 sky, 0.5 fence, 1 grass, 1.5 tail), for the browser checks
    el.setAttribute('x1', originX);
    el.setAttribute('x2', lineEnd);
    el.setAttribute('y1', y);
    el.setAttribute('y2', y);
    el.setAttribute('stroke', line.color);
    el.setAttribute('stroke-width', line.width * unit);
    el.setAttribute('stroke-linecap', 'round');
    if (line.dash) el.setAttribute('stroke-dasharray', line.dash.map((d) => d * unit).join(' '));
    svg.appendChild(el);
  }
}

// Where the character box starts, in units from the left end of the lines,
// so a character `charWidth` units wide sits in the middle of the screen.
export function letterOffset(layout, charWidth) {
  const available = (layout.lineEnd - layout.originX) / layout.unit;
  return (available - charWidth) / 2;
}

const TRACK = {
  path: { color: 'rgba(255, 255, 255, 0.16)', width: 0.14 },
  start: { color: 'rgba(255, 255, 255, 0.4)', radius: 0.06 },
};

// The faint track of a character, added on top of the guide lines (call after drawLines).
// `offset` is the character box's x in units, from letterOffset.
export function drawTrack(svg, layout, char, offset) {
  const { unit } = layout;
  const px = letterToPx(layout, offset);
  for (const stroke of char.strokes) {
    const pts = stroke.points.map(px);
    if (stroke.kind === 'line') {
      const el = document.createElementNS(SVG_NS, 'polyline');
      el.setAttribute('points', pts.map((p) => p.join(',')).join(' '));
      el.setAttribute('fill', 'none');
      el.setAttribute('stroke', TRACK.path.color);
      el.setAttribute('stroke-width', TRACK.path.width * unit);
      el.setAttribute('stroke-linecap', 'round');
      el.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(el);
    }
    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('cx', pts[0][0]);
    dot.setAttribute('cy', pts[0][1]);
    dot.setAttribute('r', TRACK.start.radius * unit);
    dot.setAttribute('fill', TRACK.start.color);
    svg.appendChild(dot);
  }
}

// The game's track for one stage, added on top of the guide lines (call after drawLines).
// Every width here is a fixed look from docs/mockups/mockup4.html (its pixel sizes
// divided by its 340 px letter height). None of them comes from the scoring
// tolerance: that stays invisible (tests/track.test.js checks this).
// Stage 1: a soft band with a dotted centre line. Stage 2: a thinner band.
// Stage 3: a faint band. A finished stroke: a gold core with a soft halo.
// `done[i]`: stroke i is finished and stays lit.
export const TRACK_COLOR = '#4D6BFF';
export const TRACK_LOOKS = {
  1: { band: 0.18, opacity: 0.16, dots: { color: '#2F4BD6', opacity: 0.85, width: 0.018, gap: 0.047 } },
  2: { band: 0.09, opacity: 0.12 },
  3: { band: 0.065, opacity: 0.05 },
};
export const DONE_LOOK = { core: 0.08, halo: 0.19, shine: 0.03, color: '#FFD43B', haloOpacity: 0.4, shineColor: '#FFFBE0' };
export const trackLook = (stage) => TRACK_LOOKS[stage] ?? TRACK_LOOKS[3];

// Every width the track draws for a stage, in line units (the tests read this).
export function trackWidths(stage) {
  const look = trackLook(stage);
  const widths = [look.band, DONE_LOOK.core, DONE_LOOK.halo, DONE_LOOK.shine];
  if (look.dots) widths.push(look.dots.width);
  return widths;
}

// A dot stroke's target on the track (line units): a soft round band at least
// `min` across, with a small solid core in round 1.
export const DOT_TARGET = { min: 0.07, core: 0.025 };
// Slice 10D: an Urdu mark's target: a dashed ring (line units) and its shape at this share of the track's band.
export const MARK_RING = { width: 0.012, dash: 0.03, band: 0.5 };

export const START_DOT_RADIUS = 0.075; // line units, the big numbered dot (26 px in mockup4)

// The start markers, in line units, worked out without the DOM (the tests use this).
// Only the next stroke (`current`, the first unfinished in the recorded order)
// gets a big dot. Stage 1: the big dot is numbered with an arrow beside it, and
// every other unfinished stroke gets a small number about 18% along its own path
// (never at its start, where it would hide under another dot). A small number
// that would touch another marker slides further along until it is clear.
// Stage 2: only the next stroke's start dot, no number. Stage 3: one small start
// dot before the first stroke only.
export const MARKERS = {
  ring: 0.012,                    // white ring round every dot
  big: START_DOT_RADIUS,
  small: { radius: 0.042, at: 0.18, step: 0.02, upTo: 0.9 },
  arrow: { radius: 0.042, along: 0.135 },
  stage2: 0.059,                  // 20 px in mockup4
  stage3: 0.038,                  // 13 px in mockup4
  gap: 0.01,                      // markers keep at least this apart
};

// Point and direction (radians) at distance d along a stroke.
function pointAlong(points, d) {
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    const seg = Math.hypot(bx - ax, by - ay);
    if (seg > 0 && (d <= seg || i === points.length - 1)) {
      const t = Math.min(1, d / seg);
      return { at: [ax + t * (bx - ax), ay + t * (by - ay)], angle: Math.atan2(by - ay, bx - ax) };
    }
    d -= seg;
  }
  return { at: points[0], angle: 0 };
}

export const outerRadius = (m) => m.r + (m.kind === 'arrow' ? 0 : MARKERS.ring);

export function startMarkers(char, done, stage) {
  const current = done.indexOf(false);
  if (current === -1) return [];
  const first = char.strokes[current].points;
  if (stage === 2) return [{ kind: 'dot', stroke: current, at: first[0], r: MARKERS.stage2 }];
  if (stage !== 1) {
    return done.every((d) => !d) ? [{ kind: 'dot', stroke: current, at: first[0], r: MARKERS.stage3 }] : [];
  }
  const out = [{ kind: 'big', stroke: current, at: first[0], r: MARKERS.big, label: current + 1 }];
  if (char.strokes[current].kind === 'line' && pathLength(first) > MARKERS.arrow.along) {
    const { at, angle } = pointAlong(first, MARKERS.arrow.along);
    out.push({ kind: 'arrow', stroke: current, at, angle, r: MARKERS.arrow.radius });
  }
  const clearance = (m) => Math.min(...out.map((o) => Math.hypot(m.at[0] - o.at[0], m.at[1] - o.at[1]) - outerRadius(o) - outerRadius(m)));
  char.strokes.forEach((stroke, i) => {
    if (done[i] || i === current) return;
    const { radius, at, step, upTo } = MARKERS.small;
    const len = pathLength(stroke.points);
    let best = null;
    for (let f = at; f <= upTo + 1e-9; f += step) {
      const m = { kind: 'small', stroke: i, at: pointAlong(stroke.points, f * len).at, r: radius, label: i + 1, f };
      const c = clearance(m);
      if (!best || c > best.c) best = { m, c };
      if (c >= MARKERS.gap) break;
    }
    out.push(best.m);
  });
  return out;
}

const GAME_TRACK = {
  dot: { color: '#35D07F', ring: '#fff' },
  number: { color: '#fff', size: 0.1 },
  small: { fill: '#fff', ring: '#35D07F', color: '#2F4BD6', size: 0.058 },
  arrow: { color: '#2F4BD6', size: 0.042 },
};

// markers: false draws the track alone, with no start dots. PR F (F1): her
// name's letters still to come show theirs at markerFade opacity (AHEAD_FADE).
export const AHEAD_FADE = 0.5;
export function drawStageTrack(svg, layout, char, offset, { stage, done, markers: withMarkers = true, markerFade = 1 }) {
  const unit = penOf(layout); // Slice 5T: every size here is her pen's (the places come from letterToPx)
  const look = trackLook(stage);
  const { track: TRACK_COLOR, trackDots, done: DONE_LOOK, marker: GAME_TRACK } = currentLook();
  const px = letterToPx(layout, offset);
  const make = (tag, attrs) => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    svg.appendChild(el);
    return el;
  };
  const path = (points, color, width, extra = {}) => make('polyline', {
    points: points.map(px).map((p) => p.join(',')).join(' '),
    fill: 'none',
    stroke: color,
    'stroke-width': width * unit,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    ...extra,
  });
  const label = (cx, cy, text, color, size) => {
    const el = make('text', {
      x: cx,
      y: cy,
      fill: color,
      'font-size': size * unit,
      'font-family': 'Fredoka, sans-serif',
      'font-weight': '600',
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
    });
    el.textContent = String(text);
  };

  // A dot (the dot of i and j, Slice 9A): a round target where she taps, gold once done.
  const disc = (at, r, color, extra = {}) => {
    const [cx, cy] = px(at);
    make('circle', { cx, cy, r: r * unit, fill: color, ...extra });
  };
  char.strokes.forEach((stroke, i) => {
    if (stroke.kind === 'dot') {
      const at = stroke.points[0];
      if (done[i]) {
        disc(at, DONE_LOOK.halo / 2, DONE_LOOK.color, { 'fill-opacity': DONE_LOOK.haloOpacity });
        disc(at, DONE_LOOK.core / 2 + DOT_TARGET.core, DONE_LOOK.color);
      } else {
        disc(at, Math.max(look.band / 2, DOT_TARGET.min), TRACK_COLOR, { 'fill-opacity': look.opacity });
        if (look.dots) disc(at, DOT_TARGET.core, trackDots, { 'fill-opacity': look.dots.opacity });
      }
      return;
    }
    if (stroke.kind === 'mark') {
      // Slice 10D: an Urdu mark (the little ṭ, the madd): its small shape, and a
      // dashed ring round it where its middle may be (markReach). Gold once done.
      // Close up (`near`, src/mark-zoom.js) there is no ring: the shape is what she draws.
      if (done[i]) {
        path(stroke.points, DONE_LOOK.color, DONE_LOOK.core);
        return;
      }
      const [cx, cy] = px(markCentre(stroke.points));
      if (!layout.near) make('circle', {
        cx, cy, r: markReach(stage) * unit, fill: TRACK_COLOR, 'fill-opacity': look.opacity * 0.35,
        stroke: TRACK_COLOR, 'stroke-opacity': look.opacity, 'stroke-width': MARK_RING.width * unit,
        'stroke-dasharray': `${MARK_RING.dash * unit} ${MARK_RING.dash * unit}`,
      });
      path(stroke.points, TRACK_COLOR, look.band * MARK_RING.band, { 'stroke-opacity': look.opacity });
      return;
    }
    if (stroke.kind !== 'line') return;
    if (done[i]) {
      path(stroke.points, DONE_LOOK.color, DONE_LOOK.halo, { 'stroke-opacity': DONE_LOOK.haloOpacity });
      path(stroke.points, DONE_LOOK.color, DONE_LOOK.core);
      path(stroke.points, DONE_LOOK.shineColor, DONE_LOOK.shine);
      return;
    }
    path(stroke.points, TRACK_COLOR, look.band, { 'stroke-opacity': look.opacity });
    if (look.dots) {
      const { opacity, width, gap } = look.dots;
      path(stroke.points, trackDots, width, { 'stroke-opacity': opacity, 'stroke-dasharray': `0.1 ${gap * unit}` });
    }
  });

  // Small numbers first, the next stroke's dot last, so nothing covers it.
  const markers = withMarkers ? startMarkers(char, done, stage) : [];
  markers.sort((a, b) => (a.kind === 'small' ? 0 : 1) - (b.kind === 'small' ? 0 : 1));
  const ring = MARKERS.ring * unit;
  const before = svg.childNodes.length;
  for (const m of markers) {
    const [cx, cy] = px(m.at);
    if (m.kind === 'arrow') {
      const s = GAME_TRACK.arrow.size * unit;
      make('polygon', {
        points: `${s},0 ${-s * 0.7},${-s * 0.8} ${-s * 0.7},${s * 0.8}`,
        fill: GAME_TRACK.arrow.color,
        transform: `translate(${cx} ${cy}) rotate(${m.angle * 180 / Math.PI})`,
      });
    } else if (m.kind === 'small') {
      const { fill, ring: ringColor, color, size } = GAME_TRACK.small;
      make('circle', { cx, cy, r: m.r * unit, fill, stroke: ringColor, 'stroke-width': ring });
      label(cx, cy, m.label, color, size);
    } else {
      make('circle', { cx, cy, r: m.r * unit, fill: GAME_TRACK.dot.color, stroke: GAME_TRACK.dot.ring, 'stroke-width': ring });
      if (m.label) label(cx, cy, m.label, GAME_TRACK.number.color, GAME_TRACK.number.size);
    }
  }
  if (markerFade < 1) for (const el of [...svg.childNodes].slice(before)) el.setAttribute('opacity', String(markerFade));
}

// Her ink. Every point is stored in letter units ({ x, y }, as the character
// file), never in px, so after any change of screen size (rotation, the browser
// bar, split screen) resize() redraws all of it exactly on the letter again.
// Finished strokes are baked into an off-screen canvas; each frame the
// visible canvas copies that and redraws only the stroke she is drawing now.
// The glow is wide semi-transparent lines under the strong core (no shadowBlur).
// Each point carries a style { dim, glow }: the segment that ends at it is drawn
// dimmed (off the path) and/or without its glow (she went the wrong way).
// Runs of segments with the same style are one path, so the glow never darkens
// where its own segments meet.
const FULL = { dim: false, glow: true };

// Slice 5O follow-up: points from..to of a stroke (line units) all at one place: drawn as a dot.
export function isDot(points, from = 0, to = points.length - 1) {
  for (let i = from + 1; i <= to; i++) {
    if (Math.abs(points[i].x - points[from].x) > 1e-9 || Math.abs(points[i].y - points[from].y) > 1e-9) return false;
  }
  return true;
}

export function createInk(canvas) {
  const ctx = canvas.getContext('2d');
  const baked = document.createElement('canvas');
  const bakedCtx = baked.getContext('2d');
  let strokes = []; // finished strokes: { id, points (line units), styles, alpha, fade }
  // fade: { ms, start, from, to, drop }: alpha moves from `from` to `to`; drop: forget the stroke at the end
  let current = null;
  let nextId = 1;
  let layout = null;
  let offset = 0;
  let scale = 1;
  let framePending = false;
  let fading = false;

  function setUnitTransform(c) {
    c.setTransform(...inkTransform(layout, offset, scale));
  }

  function strokeRun(c, points, from, to, style, alpha) {
    const base = alpha * (style.dim ? INK.dimAlpha : 1);
    const ink = look.ink; // Slice A2: chalk on the blackboard, takhti ink on the takhti
    const k = layout ? penOf(layout) / layout.unit : 1; // Slice 5T: her ink at her pen's size
    // A tap (or a stroke that never moved) shows as a round dot of ink, as thick
    // as her line, with the same glow (Slice 5O follow-up): a path from a point
    // to the same point is not painted at all.
    if (isDot(points, from, to)) {
      const { x, y } = points[from];
      const disc = (width, color, a) => {
        c.beginPath();
        c.arc(x, y, width / 2, 0, Math.PI * 2);
        c.globalAlpha = a;
        c.fillStyle = color;
        c.fill();
      };
      if (style.glow) for (const layer of ink.glow) disc(layer.width * k, layer.color, base * layer.alpha);
      disc(ink.core.width * k, ink.core.color, base);
      return;
    }
    c.beginPath();
    c.moveTo(points[from].x, points[from].y);
    for (let i = from + 1; i <= to; i++) c.lineTo(points[i].x, points[i].y);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (style.glow) {
      for (const layer of ink.glow) {
        c.globalAlpha = base * layer.alpha;
        c.strokeStyle = layer.color;
        c.lineWidth = layer.width * k;
        c.stroke();
      }
    }
    c.globalAlpha = base;
    c.strokeStyle = ink.core.color;
    c.lineWidth = ink.core.width * k;
    c.stroke();
  }

  function drawStroke(c, s) {
    const { points, styles } = s;
    const same = (a, b) => a.dim === b.dim && a.glow === b.glow;
    if (points.length === 1) {
      strokeRun(c, points, 0, 0, styles[0], s.alpha);
    } else {
      let from = 0;
      for (let i = 2; i <= points.length; i++) {
        if (i === points.length || !same(styles[i], styles[from + 1])) {
          strokeRun(c, points, from, i - 1, styles[from + 1], s.alpha);
          from = i - 1;
        }
      }
    }
    c.globalAlpha = 1;
  }

  function rebake() {
    bakedCtx.setTransform(1, 0, 0, 1, 0, 0);
    bakedCtx.clearRect(0, 0, baked.width, baked.height);
    setUnitTransform(bakedCtx);
    for (const s of strokes) drawStroke(bakedCtx, s);
  }

  function frame(now) {
    framePending = false;
    if (fading) {
      for (const s of strokes) {
        if (!s.fade) continue;
        s.fade.start ??= now;
        const t = s.fade.ms > 0 ? (now - s.fade.start) / s.fade.ms : 1;
        s.alpha = alphaBetween(s.fade.from, s.fade.to, t);
        if (t >= 1) s.fade = s.fade.drop ? { ...s.fade, done: true } : null;
      }
      strokes = strokes.filter((s) => !s.fade?.done);
      fading = strokes.some((s) => s.fade);
      rebake();
      if (fading) requestFrame();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(baked, 0, 0);
    if (current) {
      setUnitTransform(ctx);
      drawStroke(ctx, current);
    }
  }

  function requestFrame() {
    if (!framePending) {
      framePending = true;
      requestAnimationFrame(frame);
    }
  }

  return {
    // A new screen size: `newOffset` is the character box's x, from letterOffset.
    resize(newLayout, newOffset = 0) {
      layout = newLayout;
      offset = newOffset;
      scale = window.devicePixelRatio || 1;
      const w = Math.round(layout.areaWidth * scale);
      const h = Math.round(layout.areaHeight * scale);
      canvas.width = baked.width = w;
      canvas.height = baked.height = h;
      rebake();
      requestFrame();
    },
    begin(point, style = FULL) {
      current = { points: [point], styles: [style], alpha: 1 };
      requestFrame();
    },
    // styles: one per point, or one style for all of them.
    add(points, styles = FULL) {
      if (!current) return;
      points.forEach((p, i) => {
        current.points.push(p);
        current.styles.push(Array.isArray(styles) ? styles[i] : styles);
      });
      requestFrame();
    },
    // Returns the finished stroke's id (for fade), or null.
    end() {
      if (!current) return null;
      const s = { ...current, id: nextId++ };
      strokes.push(s);
      setUnitTransform(bakedCtx);
      drawStroke(bakedCtx, s);
      current = null;
      requestFrame();
      return s.id;
    },
    // Forget the stroke her finger is drawing now, without finishing it.
    drop() {
      current = null;
      requestFrame();
    },
    // Fade one finished stroke out over `ms` (from how bright it is now), then forget it. Other strokes stay.
    fade(id, ms) {
      const s = strokes.find((t) => t.id === id);
      if (!s) return;
      s.fade = { ms, start: null, from: s.alpha, to: 0, drop: true };
      fading = true;
      requestFrame();
    },
    // Slice 5O part 2: change finished strokes' brightness to `alpha` over `ms`
    // and keep them (INK.faintAlpha while a reason shows; 1 to bring them back).
    // ids: the strokes, or every finished stroke when left out. A stroke already
    // fading out keeps fading out.
    dimTo(alpha, ms, ids = null) {
      for (const s of strokes) {
        if (ids && !ids.includes(s.id)) continue;
        if (s.fade?.drop) continue;
        s.fade = { ms, start: null, from: s.alpha, to: alpha, drop: false };
        fading = true;
      }
      requestFrame();
    },
    // The ids of every finished stroke still on the lines.
    ids() {
      return strokes.filter((s) => !s.fade?.drop).map((s) => s.id);
    },
    // Slice 5O: take one finished stroke away at once (undo). Other strokes stay.
    // Returns true if it was there.
    remove(id) {
      const before = strokes.length;
      strokes = strokes.filter((t) => t.id !== id);
      if (strokes.length === before) return false;
      fading = strokes.some((t) => t.fade);
      rebake();
      requestFrame();
      return true;
    },
    // Finish every fade at once (her finger is down: nothing may animate): a
    // stroke fading out goes, one going faint (or coming back) is there at once.
    settle() {
      if (!fading) return;
      for (const s of strokes) if (s.fade && !s.fade.drop) { s.alpha = s.fade.to; s.fade = null; }
      strokes = strokes.filter((s) => !s.fade);
      fading = false;
      rebake();
      requestFrame();
    },
    clear() {
      strokes = [];
      current = null;
      fading = false;
      rebake();
      requestFrame();
    },
  };
}

// Short effects on an SVG layer above her ink: sparkle, pulse, glow.
// They use the Web Animations API; clear() stops them all at once.
const FX = {
  sparkle: { color: '#FFC21A', count: 9, radius: 0.035 },
  pulse: { color: '#35D07F', width: 0.025 },
  glow: { color: 'rgba(77, 107, 255, 0.5)' },
  letter: { color: '#FFD43B', glow: 'rgba(255, 212, 59, 0.45)' },
  // Slice 5J: why a copy failed. Calm blue and gold, never red.
  outline: { color: '#4D6BFF', width: 0.03, dash: 0.09, radius: 0.08 },
  beside: { color: '#1D2B8F', back: '#FFFFFF', frame: '#C9DBF0' },
};

// Effects are drawn in area px. Each screen size gets its own group; when the
// size changes, the older groups are moved (remapPx) so they stay on the letter.
export function createFx(svg) {
  let layout = null;
  let offset = 0;
  let group = null; // { el, layout, offset }: where new effects go
  let groups = [];
  const live = new Set();

  function target() {
    if (!group) {
      group = { el: document.createElementNS(SVG_NS, 'g'), layout, offset };
      svg.appendChild(group.el);
      groups.push(group);
    }
    return group.el;
  }

  function add(tag, attrs, keyframes, options) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.style.transformBox = 'fill-box';
    el.style.transformOrigin = 'center';
    target().appendChild(el);
    live.add(el);
    const anim = el.animate(keyframes, { fill: 'both', ...options });
    anim.onfinish = () => { el.remove(); live.delete(el); };
    return el;
  }

  const polyAttrs = (pts, width, color) => ({
    points: pts.map((p) => p.join(',')).join(' '),
    fill: 'none',
    stroke: color,
    'stroke-width': width,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });

  return {
    resize(newLayout, newOffset = 0) {
      layout = newLayout;
      offset = newOffset;
      svg.setAttribute('viewBox', `0 0 ${layout.areaWidth} ${layout.areaHeight}`);
      groups = groups.filter((g) => g.el.isConnected && g.el.childNodes.length > 0);
      for (const g of groups) {
        const { k, dx, dy } = remapPx(g.layout, g.offset, layout, offset);
        g.el.setAttribute('transform', `translate(${dx} ${dy}) scale(${k})`);
      }
      group = null; // effects from now on are drawn for the new size
    },
    // Little stars twinkle along the stroke, start to end. pts in area px.
    sparkle(pts, ms) {
      const { count, radius, color } = FX.sparkle;
      resample(pts, count).forEach(([cx, cy], i) => {
        add('circle', { cx, cy, r: radius * layout.unit, fill: color },
          [{ opacity: 0, transform: 'scale(0.3)' }, { opacity: 1, transform: 'scale(1.2)' }, { opacity: 0, transform: 'scale(0.6)' }],
          { duration: ms / 2, delay: (i * ms) / (2 * count), easing: 'ease-out' });
      });
    },
    // A ring grows out of the start dot twice.
    pulse([cx, cy], radius, ms) {
      add('circle', { cx, cy, r: radius, fill: 'none', stroke: look.fx.pulse, 'stroke-width': FX.pulse.width * layout.unit },
        [{ opacity: 0.9, transform: 'scale(0.8)' }, { opacity: 0, transform: 'scale(2.2)' }],
        { duration: ms / 2, iterations: 2, easing: 'ease-out' });
    },
    // The track of one stroke glows once.
    glowPath(pts, width, ms) {
      add('polyline', polyAttrs(pts, width, look.fx.glow),
        [{ opacity: 0 }, { opacity: 0.7 }, { opacity: 0 }], { duration: ms, easing: 'ease-in-out' });
    },
    // The whole letter glows (placeholder reward). strokes: arrays of area px.
    letterGlow(strokes, width, ms) {
      for (const pts of strokes) {
        add('polyline', polyAttrs(pts, width * 1.6, look.fx.letter.glow),
          [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0.8, offset: 0.8 }, { opacity: 0 }], { duration: ms });
        add('polyline', polyAttrs(pts, width * 0.5, look.fx.letter.color),
          [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0.9, offset: 0.8 }, { opacity: 0 }], { duration: ms });
      }
    },
    // Slice 5J: a dashed outline at the right size (a box in area px:
    // { x, y, w, h }), shown for `ms` and faded in and out.
    outline({ x, y, w, h }, ms) {
      const u = layout.unit;
      add('rect', {
        x, y, width: w, height: h, rx: FX.outline.radius * u, fill: 'none',
        stroke: FX.outline.color, 'stroke-width': FX.outline.width * u,
        'stroke-dasharray': `${FX.outline.dash * u} ${FX.outline.dash * u * 0.7}`,
      }, [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: ms });
    },
    // Slice 5J: her letter, small, on a little card of its own beside the
    // model card (strokes and card box in area px), shown for `ms`.
    beside(strokes, box, width, ms) {
      const keys = [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.88 }, { opacity: 0 }];
      add('rect', {
        x: box.x, y: box.y, width: box.w, height: box.h, rx: FX.outline.radius * layout.unit,
        fill: FX.beside.back, stroke: FX.beside.frame, 'stroke-width': FX.outline.width * layout.unit * 0.5,
      }, keys, { duration: ms });
      for (const pts of strokes) add('polyline', polyAttrs(pts, width, FX.beside.color), keys, { duration: ms });
    },
    // Slice 5J: a part of the model glows gold, softly, twice (pts in area px).
    partGlow(pts, width, ms) {
      const keys = [{ opacity: 0 }, { opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }, { opacity: 0 }];
      add('polyline', polyAttrs(pts, width * 2.2, look.fx.letter.glow), keys, { duration: ms, easing: 'ease-in-out' });
      add('polyline', polyAttrs(pts, width, look.fx.letter.color), keys, { duration: ms, easing: 'ease-in-out' });
    },
    // Slice 5T: where a part she left out goes on her own letter: a dashed gold
    // line that glows twice (pts in area px), drawn above her faint ink.
    guide(pts, width, ms) {
      const keys = [{ opacity: 0 }, { opacity: 1 }, { opacity: 0.45 }, { opacity: 1 }, { opacity: 0 }];
      const dash = FX.outline.dash * layout.unit;
      add('polyline', { ...polyAttrs(pts, width, look.fx.letter.color), 'stroke-dasharray': `${dash} ${dash * 0.8}` }, keys, { duration: ms, easing: 'ease-in-out' });
    },
    // Jugnu's glowing trail along a stroke (pts in area px). set(f) shows the first
    // f (0..1) of it; fadeOut(ms) fades it away. clear() removes it too.
    trail(pts, width) {
      const els = [
        polyAttrs(pts, width * 1.6, look.fx.letter.glow),
        polyAttrs(pts, width * 0.5, look.fx.letter.color),
      ].map((attrs) => {
        const el = document.createElementNS(SVG_NS, 'polyline');
        for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
        el.setAttribute('pathLength', '1');
        el.setAttribute('stroke-dasharray', '0 2');
        target().appendChild(el);
        live.add(el);
        return el;
      });
      return {
        set(f) {
          for (const el of els) el.setAttribute('stroke-dasharray', `${Math.max(0, Math.min(1, f))} 2`);
        },
        fadeOut(ms) {
          for (const el of els) {
            const anim = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'both' });
            anim.onfinish = () => { el.remove(); live.delete(el); };
          }
        },
      };
    },
    clear() {
      for (const el of live) {
        for (const a of el.getAnimations()) a.cancel();
        el.remove();
      }
      live.clear();
      for (const g of groups) g.el.remove();
      groups = [];
      group = null;
    },
  };
}

// ---------------------------------------------------------------------------
// The model card (Slice 5I, the copy-it round). The finished letter, small, on
// a card at the right end of the lines, with a numbered start dot and an arrow
// on every stroke. The writing lines stop short of it. The card is part of the
// guide layer, so it ignores touches and is redrawn on every change of size.
// Sizes are in line units of the card's own letter (CARD.scale main units each).
export const CARD = {
  scale: 0.4,      // 1 card unit = this many main line units
  pad: 0.16,       // card units round the letter's lines
  gap: 0.14,       // main units between the end of the writing lines and the card
  radius: 0.08,    // corner radius, main units
  frame: 0.014,    // frame width, main units
  fill: '#F6FAFF',
  frameColor: '#C9DBF0',
  letter: { color: '#1D2B8F', width: 0.075 },  // card units
  lineWidth: 0.022,                             // card units, the four little lines
  dot: { r: 0.1, ring: 0.02, color: '#35D07F', number: '#fff', size: 0.15 },
  arrow: { size: 0.07, color: '#2F4BD6', after: 0.1 }, // arrow sits this far past its dot's edge
  slide: { step: 0.02, upTo: 0.8, gap: 0.02 },  // a dot on top of another slides along its stroke (up to 80% of it: a's short stick, Slice 9A)
};

// Pure: where the card sits for this screen. `offset` is the main letter box's x.
// Returns { x, y, w, h } in area px, the card letter's origin in area px, the
// writing lines' new right end, and toMain(p): card letter units -> main letter
// units (so Jugnu and the effects can draw on the card).
export function modelCard(layout, offset, char) {
  const { unit } = layout;
  const k = CARD.scale * unit;
  const w = (char.width + 2 * CARD.pad) * k;
  const h = (TAIL_LINE + 2 * CARD.pad) * k;
  const x = layout.lineEnd - w;
  // Slice 5T: an Urdu letter's card stands level with the Urdu lines, inside the screen.
  const urdu = char.script === 'urdu';
  const y = urdu
    ? Math.max(8, Math.min(layout.areaHeight - URDU_PLACE.bottom - h, layout.top + ((URDU_EXTENT.top + URDU_EXTENT.bottom) / 2) * unit - h / 2))
    : layout.top + (TAIL_LINE / 2) * unit - h / 2;
  const origin = [x + CARD.pad * k, y + CARD.pad * k];
  const toMain = ([px, py]) => [
    (origin[0] - layout.originX) / unit - offset + px * CARD.scale,
    (origin[1] - layout.top) / unit + py * CARD.scale,
  ];
  return { x, y, w, h, origin, k, lineEnd: x - CARD.gap * unit, toMain };
}

// Pure: where a character's screen puts things (src/game.js applyLayout): the
// lines, the character box's x (`offset`) and, in the copy-it round (`copy`),
// the model card, with the writing lines stopping short of it.
export function writingLayout(w, h, char, copy = false) {
  // Slice 5T: an Urdu letter at the Urdu frame's size (urduFrame), placed with
  // its highest point just under the home button (urduLayout): the same in
  // rounds 1 and 2. In the review copy round a letter too wide to copy beside
  // the model card at that size is made smaller (fitUnit), and only then.
  const urdu = char.script === 'urdu';
  const full = urdu
    // Rounds 1 and 2: her pen as on the tablet before (the English unit); a review copy scales it with the letter.
    // On a short screen (a phone) a wide letter, centred, also stays clear of the music corner (top right).
    ? (copy ? urduLayout(w, h, fitUnit(w, char.width)) : urduLayout(w, h, (w - (isShort(h) ? 2 * Math.max(leftRoom(h), musicBox(h).w) : BUTTONS_RIGHT)) / (char.width + 2 * PAD_UNITS), computeLayout(w, h).unit))
    : computeLayout(w, h, char.width); // a wide character gets smaller lines (Slice 9B)
  // Slice 5Q: on a short screen the model card ends left of the music corner (top right).
  if (copy && isShort(h)) full.lineEnd = Math.min(full.lineEnd, w - musicBox(h).w);
  if (!copy) {
    const offset = letterOffset(full, char.width);
    return { layout: full, offset, card: null };
  }
  const layout = { ...full, lineEnd: modelCard(full, 0, char).lineEnd };
  const offset = letterOffset(layout, char.width);
  return { layout, offset, card: modelCard(full, offset, char) };
}

// The round lights (index.html #rounds .rl), top right, in CSS px: at most four
// (Slice 5T: four, the letter practice page's fireflies), each `size` across with a `shadow` below.
// tests/lights.test.js checks these against index.html, and that no letter's
// model ink (Urdu marks above ک گ آ included) ever reaches them.
// On a short screen (Slice 5Q) they stand one under another below music, in
// the right-hand column (PR G: the slim column, sized by the height),
// so the top of the screen is all hers. Names and practice pages already stop
// left of that column (MUSIC_CORNER.w).
export const ROUND_LIGHTS = { top: 6, right: 28, size: 44, gap: 10, shadow: 4, most: 4 }; // Slice 5T: a letter's practice page has 4 fireflies (was 3)
// Their box on a screen `width` px wide (and `height` tall: a short screen
// stacks them under music): { x0, x1, y0, y1 }.
export function roundLightsBox(width, lights = ROUND_LIGHTS, height = Infinity) {
  const run = lights.most * lights.size + (lights.most - 1) * lights.gap;
  if (isShort(height)) {
    // PR G: the right-hand slim column under music (index.html; src/rooms.js shortColumn):
    // the lights (or the practice stars, under the check and the wipe) stand anywhere in it.
    const t = shortTap(height);
    return { x0: width - 8 - t, x1: width - 8, y0: 8 + t + SHORT_SIZES.gap, y1: height - 8 };
  }
  const x1 = width - lights.right;
  return { x0: x1 - run, x1, y0: lights.top, y1: lights.top + lights.size + lights.shadow };
}

// Pure: the card's markers, in card units. Every stroke gets a numbered start
// dot; a dot that would sit on an earlier one (A's two legs start together)
// slides along its own stroke until it is clear. Every line stroke gets an arrow
// just past its dot, pointing the way to go.
export function cardMarkers(char) {
  const { dot, arrow, slide } = CARD;
  const dots = [];
  const arrows = [];
  char.strokes.forEach((stroke, i) => {
    // Slice 10D: dots side by side (an Urdu letter's two or three) may be
    // tapped in any order, so only the first of them has a numbered dot; the
    // others show as the letter's own dots.
    if (stroke.kind === 'dot' && char.strokes[i - 1]?.kind === 'dot') return;
    const pts = stroke.points;
    const len = stroke.kind === 'line' ? pathLength(pts) : 0;
    // How far a dot here is from the nearest earlier dot, edge to edge, less the gap.
    const clearance = (at) => Math.min(Infinity, ...dots.map((d) => Math.hypot(at[0] - d.at[0], at[1] - d.at[1]) - 2 * (dot.r + dot.ring) - slide.gap));
    let along = 0;
    let at = pts[0];
    if (len === 0 && clearance(at) < 0) {
      // Slice 10D: a dot (ذ's, near its body's start) has no stroke to slide
      // along: its number moves straight away from the nearest earlier one until
      // clear. The dot itself stays drawn in its place.
      const near = dots.reduce((a, d) => (Math.hypot(at[0] - d.at[0], at[1] - d.at[1]) < Math.hypot(at[0] - a.at[0], at[1] - a.at[1]) ? d : a));
      const dx = at[0] - near.at[0];
      const dy = at[1] - near.at[1];
      const d = Math.hypot(dx, dy) || 1;
      const need = 2 * (dot.r + dot.ring) + slide.gap;
      at = [near.at[0] + (dx / d) * need, near.at[1] + (dy / d) * need];
    }
    if (len > 0 && clearance(at) < 0) {
      // Slide along until clear; if it never is, keep the clearest place.
      let best = { along, at, c: clearance(at) };
      for (let d = slide.step; d <= slide.upTo * len + 1e-9; d += slide.step) {
        const p = pointAlong(pts, d).at;
        const c = clearance(p);
        if (c > best.c) best = { along: d, at: p, c };
        if (c >= 0) break;
      }
      ({ along, at } = best);
    }
    dots.push({ stroke: i, at, along, r: dot.r, label: i + 1 });
    if (len > 0) {
      const d = Math.min(len, along + dot.r + dot.ring + arrow.after + arrow.size);
      const p = pointAlong(pts, d);
      arrows.push({ stroke: i, at: p.at, angle: p.angle, r: arrow.size });
    }
  });
  return { dots, arrows };
}

// Draw the card on the guide layer (call after drawLines).
// `groups` (Slice 9C, her name): the characters whose start dots are numbered
// on their own (each letter 1, 2...), drawn in place of the whole char's.
export function drawModelCard(svg, layout, card, char, groups = [char]) {
  const { unit } = layout;
  const make = (tag, attrs, parent = svg) => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [key, v] of Object.entries(attrs)) el.setAttribute(key, v);
    parent.appendChild(el);
    return el;
  };
  const g = make('g', { class: 'model-card' });
  const c = look.card; // Slice A2: the card's colours on a clay board
  make('rect', {
    x: card.x, y: card.y, width: card.w, height: card.h, rx: CARD.radius * unit,
    fill: c.fill, stroke: c.frame, 'stroke-width': CARD.frame * unit,
  }, g);
  const px = ([x, y]) => [card.origin[0] + x * card.k, card.origin[1] + y * card.k];
  // The little guide lines across the card (the band, for Urdu).
  for (const line of linesFor(char)) {
    const [x1, y] = px([-CARD.pad / 2, line.y]);
    const [x2] = px([char.width + CARD.pad / 2, line.y]);
    const el = make('line', {
      x1, x2, y1: y, y2: y, stroke: lineColor(line), 'stroke-width': CARD.lineWidth * card.k, 'stroke-linecap': 'round',
    }, g);
    if (line.dash) el.setAttribute('stroke-dasharray', line.dash.map((d) => d * card.k).join(' '));
  }
  // The letter itself.
  for (const stroke of char.strokes) {
    if (stroke.kind !== 'line') continue;
    make('polyline', {
      points: stroke.points.map(px).map((p) => p.join(',')).join(' '),
      fill: 'none', stroke: c.letter, 'stroke-width': CARD.letter.width * card.k,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    }, g);
  }
  for (const stroke of char.strokes) {
    if (stroke.kind !== 'dot') continue;
    const [cx, cy] = px(stroke.points[0]);
    make('circle', { cx, cy, r: CARD.letter.width * card.k, fill: c.letter }, g);
  }
  // Slice 10D: a small Urdu mark (the little ṭ, the madd), a little thinner than the letter.
  for (const stroke of char.strokes) {
    if (stroke.kind !== 'mark') continue;
    make('polyline', {
      points: stroke.points.map(px).map((p) => p.join(',')).join(' '),
      fill: 'none', stroke: c.letter, 'stroke-width': 0.7 * CARD.letter.width * card.k,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    }, g);
  }
  const marks = groups.map(cardMarkers);
  const dots = marks.flatMap((m) => m.dots);
  const arrows = marks.flatMap((m) => m.arrows);
  for (const a of arrows) {
    const [cx, cy] = px(a.at);
    const s = a.r * card.k;
    make('polygon', {
      points: `${s},0 ${-s * 0.7},${-s * 0.8} ${-s * 0.7},${s * 0.8}`,
      fill: c.arrow,
      transform: `translate(${cx} ${cy}) rotate(${a.angle * 180 / Math.PI})`,
    }, g);
  }
  for (const d of dots) {
    const [cx, cy] = px(d.at);
    make('circle', {
      cx, cy, r: d.r * card.k, fill: c.dot, stroke: c.dotRing, 'stroke-width': CARD.dot.ring * card.k,
    }, g);
    const t = make('text', {
      x: cx, y: cy, fill: c.number, 'font-size': CARD.dot.size * card.k,
      'font-family': 'Fredoka, sans-serif', 'font-weight': '600',
      'text-anchor': 'middle', 'dominant-baseline': 'central',
    }, g);
    t.textContent = String(d.label);
  }
}

// ---- The fading helper in the copy-it round (Slice 5J part 2) ----
// Drawn on the writing lines, where her letter goes (the letter box at
// `offset`), under her ink. Level 1: a faint dotted ghost of the whole letter,
// and the first stroke's start dot until she has drawn a stroke. Level 2: a
// start dot (numbered) for every stroke of the plan her strokes read as so
// far that she has not drawn yet. Level 3: nothing.
export const HELPER_LOOK = {
  ghost: { color: TRACK_COLOR, opacity: 0.3, width: 0.035, gap: 0.075 }, // line units: a dotted line
  dot: MARKERS.stage2,
  number: 0.075,
};

// Pure: what the helper shows, in letter units. `char` is the plan to show (its
// strokes); `done` the strokes of it she has drawn (null: none yet).
// Returns { ghost: [paths], dots: [{ at, label }] }.
export function copyHelperMarks(char, level, done = null) {
  const none = !done || done.every((d) => !d);
  if (level === 1) {
    const first = char.strokes[0];
    // A dot stroke (i, j) is in the ghost as a tiny dotted circle round its place.
    const ghost = char.strokes.filter((s) => s.kind === 'line' || s.kind === 'dot').map((s) => markPath(s.points));
    return { ghost, dots: none ? [{ at: first.points[0], label: null }] : [] };
  }
  if (level === 2) {
    // A dot that would sit on an earlier one (M's two strokes start together)
    // slides along its own stroke until it is clear, as on the model card.
    const r = HELPER_LOOK.dot + MARKERS.ring;
    const dots = [];
    char.strokes.forEach((s, i) => {
      if (done?.[i]) return;
      const len = s.kind === 'line' ? pathLength(s.points) : 0;
      const clear = (at) => dots.every((d) => Math.hypot(at[0] - d.at[0], at[1] - d.at[1]) >= 2 * r + MARKERS.gap);
      let at = s.points[0];
      for (let d = 0.02; !clear(at) && d <= 0.6 * len; d += 0.02) at = pointAlong(s.points, d).at;
      dots.push({ at, label: i + 1 });
    });
    return { ghost: [], dots };
  }
  return { ghost: [], dots: [] };
}

// Draw the helper on the guide layer (after drawLines and the model card).
// `marks` ({ ghost, dots }, as copyHelperMarks gives) draws those instead (the practice pages' page 2).
// PR A: `faint` multiplies the ghost's opacity (practice page 3's very faint
// ghost); `dot` replaces the start dots' colours ({ color, ring }: page 3's green start dot).
export const START_GREEN = { color: '#3FB56B', ring: '#FFFFFF' };
export const PAGE3_FAINT = 0.4;
export function drawCopyHelper(svg, layout, char, offset, { level, done = null, marks = null, faint = 1, dot = null }) {
  const { unit } = layout;
  const px = letterToPx(layout, offset);
  const make = (tag, attrs) => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    svg.appendChild(el);
    return el;
  };
  const { ghost, dots } = marks ?? copyHelperMarks(char, level, done);
  const g = { ...HELPER_LOOK.ghost, ...look.ghost };
  const GAME_TRACK = look.marker;
  for (const points of ghost) {
    make('polyline', {
      class: 'copy-ghost',
      points: points.map(px).map((p) => p.join(',')).join(' '),
      fill: 'none', stroke: g.color, 'stroke-opacity': g.opacity * faint, 'stroke-width': g.width * unit,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': `0.1 ${g.gap * unit}`,
    });
  }
  // The lower numbers on top, where two strokes start together.
  for (const d of [...dots].reverse()) {
    const [cx, cy] = px(d.at);
    make('circle', {
      class: 'copy-dot', cx, cy, r: HELPER_LOOK.dot * unit,
      fill: (dot ?? GAME_TRACK.dot).color, stroke: (dot ?? GAME_TRACK.dot).ring, 'stroke-width': MARKERS.ring * unit,
    });
    if (d.label) {
      const t = make('text', {
        x: cx, y: cy, fill: GAME_TRACK.number.color, 'font-size': HELPER_LOOK.number * unit,
        'font-family': 'Fredoka, sans-serif', 'font-weight': '600', 'text-anchor': 'middle', 'dominant-baseline': 'central',
      });
      t.textContent = String(d.label);
    }
  }
}

// Slice 5T: the picture word beside the letter (Slice 10E part 2, wordPictureSpot)
// is gone: the find scene after the letter is its one letter-and-word activity.

// ---- Slice A2: the clay looks of the practice pages ----
// 'paper' is every screen as before (the constants above, unchanged). The
// practice pages set 'chalk' (English letters, numbers, her name: the clay
// blackboard) or 'takhti' (Urdu: the cream takhti) while they show, and put
// 'paper' back when they stop. Only colours change, never a size or a place.
// On the blackboard everything she follows is chalk white and soft yellow and
// her ink is bright white-yellow chalk; on the takhti the guides are soft
// brown and her ink is takhti ink, dark blue-black. Jugnu's "show me" trail is
// always a colour her ink never is: sky-blue chalk on the blackboard, gold on the takhti.
const PAPER = {
  name: 'paper',
  paperBoard: true,
  lines: null, // each line's own colour
  track: TRACK_COLOR,
  trackDots: TRACK_LOOKS[1].dots.color,
  done: DONE_LOOK,
  marker: GAME_TRACK,
  ghost: { color: HELPER_LOOK.ghost.color, opacity: HELPER_LOOK.ghost.opacity },
  ink: INK,
  fx: { pulse: FX.pulse.color, glow: FX.glow.color, letter: FX.letter },
  card: { fill: CARD.fill, frame: CARD.frameColor, letter: CARD.letter.color, arrow: CARD.arrow.color, dot: CARD.dot.color, dotRing: '#fff', number: CARD.dot.number },
};
export const LOOKS = {
  paper: PAPER,
  chalk: {
    name: 'chalk',
    paperBoard: false,
    // Sky, fence, grass, tail: chalk white with a hint of their colour, so the four stay apart.
    lines: { 0: '#F4FAFF', 0.5: 'rgba(255, 255, 255, 0.6)', 1: '#F7EE9C', 1.5: '#EBCB97' },
    track: '#FFFFFF',
    trackDots: '#FFF3B0',
    done: { ...DONE_LOOK, color: '#FFD84D', shineColor: '#FFFBE0' },
    marker: {
      dot: { color: '#FFE066', ring: '#FFFFFF' },
      number: { color: '#2E5B3F', size: GAME_TRACK.number.size },
      small: { fill: 'rgba(255, 255, 255, 0.15)', ring: '#FFE066', color: '#FFFFFF', size: GAME_TRACK.small.size },
      arrow: { color: '#FFF3B0', size: GAME_TRACK.arrow.size },
    },
    ghost: { color: '#FFFFFF', opacity: 0.55 },
    ink: {
      glow: [{ color: '#FFF3A6', alpha: 0.22, width: 0.124 }, { color: '#FFF6C2', alpha: 0.45, width: 0.076 }],
      core: { color: '#FFFCE8', width: 0.035 },
    },
    fx: { pulse: '#FFE066', glow: 'rgba(255, 255, 255, 0.45)', letter: { color: '#8FD8FF', glow: 'rgba(143, 216, 255, 0.45)' } },
    card: { fill: 'rgba(255, 255, 255, 0.08)', frame: 'rgba(255, 255, 255, 0.55)', letter: '#FFFCE8', arrow: '#FFF3B0', dot: '#FFE066', dotRing: '#FFFFFF', number: '#2E5B3F' },
  },
  takhti: {
    name: 'takhti',
    paperBoard: false,
    // The top of the tall letters and the baseline: soft brown, the baseline a little darker.
    lines: { 0: '#C4A27A', 1: '#A88158' },
    track: '#8A5A2B',
    trackDots: '#7A4E26',
    done: { ...DONE_LOOK, color: '#E3A21A', shineColor: '#FFF1C2' },
    marker: {
      dot: { color: '#94592A', ring: '#FFF8EA' },
      number: { color: '#FFFFFF', size: GAME_TRACK.number.size },
      small: { fill: '#FFF8EA', ring: '#94592A', color: '#7A4E26', size: GAME_TRACK.small.size },
      arrow: { color: '#8A5A2B', size: GAME_TRACK.arrow.size },
    },
    ghost: { color: '#8A5A2B', opacity: 0.45 },
    ink: {
      glow: [{ color: '#2B3A7A', alpha: 0.14, width: 0.124 }, { color: '#2B3A7A', alpha: 0.25, width: 0.076 }],
      core: { color: '#161B36', width: 0.035 },
    },
    fx: { pulse: '#94592A', glow: 'rgba(138, 90, 43, 0.35)', letter: { color: '#F0A81C', glow: 'rgba(240, 168, 28, 0.45)' } },
    card: { fill: 'rgba(255, 252, 240, 0.6)', frame: '#C9A878', letter: '#161B36', arrow: '#8A5A2B', dot: '#94592A', dotRing: '#FFF8EA', number: '#FFFFFF' },
  },
};
let look = PAPER;
// Set the look ('paper', 'chalk' or 'takhti'); an unknown name is paper.
export function setLook(name) { look = LOOKS[name] ?? PAPER; }
export const currentLook = () => look;
// A guide line's colour in the current look (by its height: sky 0, fence 0.5, grass 1, tail 1.5).
export function lineColor(line) {
  return look.lines?.[line.y] ?? line.color;
}
