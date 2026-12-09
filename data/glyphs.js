// data/glyphs.js — exact definitions of every capital A to Z and digit 0 to 9,
// in a ball-and-stick school print style. `npm run glyphs` turns them into
// data/chars/<id>.json (tools/make-glyphs.js). Do not hand-edit those files.
//
// Line units: y = 0 sky line, 0.5 fence, 1 grass line. x = 0 is the left edge
// of the character box. Every character starts at the same left margin, and the
// file's width is rightmost x + leftmost x, so the right margin matches.
//
// Each stroke is a list of pieces drawn end to end, in drawing order:
//   line(p0, p1, ...)                 straight lines through the points
//   arc(cx, cy, rx, ry, from, to)     part of a circle (rx = ry) or ellipse.
//                                     Angles in degrees on screen: 0 = right,
//                                     90 = down, 180 = left, 270 (or -90) = up.
//                                     from < to goes clockwise on screen,
//                                     from > to goes anticlockwise.
// and says which guide line it starts and ends on (`from` and `to`: 'sky',
// 'fence', 'grass', or null for a point between lines). tests/glyphs.test.js
// checks them. Each stroke also has a short `part` name ('bar', 'tail'...)
// for the parent-facing lines (src/notes.js: "Almost! The bar is missing").
//
// Stroke count, order, direction and start follow data/stroke-order.js.
//
// Stroke plans (Slice 5J). `strokes` is the default plan: the one the model
// card and Jugnu show. `plans` lists the other ways she may draw the same
// letter: a split (B's bumps one at a time), a merge (K's "<" in one go) or
// another order (H: stem, bar, stem). Every plan is built from the same exact
// lines and arcs, so every plan has the same shape (tests/glyphs.test.js
// checks it), and no plan runs any part the other way, except M and N from the
// bottom (Slice 5J part 2), whose stem runs up. Joins the one-stroke
// rule already accepts (src/variants.js, L in one go) are listed too, so the
// whole list is visible on glyphs.html.

export const MARGIN = 0.08; // left edge of every character (x of a left stem)

// Body widths (from the left margin to the rightmost ink).
export const BODY = {
  narrow: 0.5,   // E F J L S, and the digits
  standard: 0.64, // A B D H K N P R T U V X Y Z
  wide: 0.84,    // M W
  circle: 1,     // O C G Q: a full circle from sky line to grass line
};

// Characters left alone by the generator: hand recordings from recorder.html
// that override the generated file. Empty for now.
export const OVERRIDES = [];

// Characters that look the same in a mirror (left to right). The test checks
// every point against the mirror image within 0.01.
export const MIRROR_SYMMETRIC = ['A', 'H', 'I', 'M', 'O', 'T', 'U', 'V', 'W', 'X', 'Y', '0'];

const line = (...points) => ({ type: 'line', points });
const arc = (cx, cy, rx, ry, from, to) => ({ type: 'arc', cx, cy, rx, ry, from, to });
const stroke = (part, from, to, ...pieces) => ({ part, from, to, pieces });

// The point at `angle` on an ellipse, as arc() measures angles.
export function arcPoint(cx, cy, rx, ry, angle) {
  const a = (angle * Math.PI) / 180;
  return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
}

// The angle on a circle where a clockwise arc leaves along a straight line
// that runs to `target` (the line touches the circle there, with no corner).
// Used for the slant of 2.
function clockwiseTangentTo(cx, cy, r, [tx, ty]) {
  const dx = tx - cx;
  const dy = ty - cy;
  const d = Math.hypot(dx, dy);
  // The touching point is at angle (direction to target) - acos(r / d) for a
  // clockwise (increasing angle) arc.
  return ((Math.atan2(dy, dx) - Math.acos(r / d)) * 180) / Math.PI;
}

const m = MARGIN;
const std = m + BODY.standard; // 0.72: right edge of a standard letter
const nar = m + BODY.narrow;   // 0.58: right edge of a narrow letter or digit
const wid = m + BODY.wide;     // 0.92: right edge of M and W
const mid = (m + std) / 2;     // 0.40: the middle of a standard letter
const R = BODY.circle / 2;     // 0.5: radius of O, C, G, Q
const oc = m + R;              // 0.58: centre x of O, C, G, Q
const bump = 0.25;             // radius of the half-circle bumps of B, P, R (sky to fence)

// 2: a circle over the top, then a slant that leaves it without a corner.
const two = { cx: m + 0.25, cy: 0.25, r: 0.25, foot: [m, 1] };
const twoLeave = clockwiseTangentTo(two.cx, two.cy, two.r, two.foot) + 360;

// 5: a straight drop, then a round belly.
// The belly runs clockwise from its upper left (220) round to its lower left (510, the same as 150).
const five = { r: 0.27, cy: 0.73, start: 220, end: 510 };
const fiveCx = m + 0.02 - five.r * Math.cos((five.start * Math.PI) / 180);
const fiveTop = arcPoint(fiveCx, five.cy, five.r, five.r, five.start);

// 8: a smaller circle on a bigger one, touching at `eightWaist`.
const eight = { cx: m + 0.27, ru: 0.23, rl: 0.27 };
const eightWaist = 2 * eight.ru; // 0.46


// Shared pieces, so every plan is drawn from exactly the same geometry.
const bTop = std - 0.06 - bump;   // centre x of B's upper bump
const bLow = std - bump;          // centre x of B's lower bump (and P's and R's bump)
const kArm = line([std, 0], [m, 0.5]);         // K: the arm, in to the stem at the fence
const kLeg = line([m, 0.5], [std, 1]);         // K: the leg, out from the same point
const rLegX = m + 0.22;                        // R: where the leg leaves the bump's return line
const mMid = (m + wid) / 2;
const wQ1 = m + (wid - m) / 4;
const wQ3 = wid - (wid - m) / 4;
const uR = (std - m) / 2;
const twoTop = arcPoint(two.cx, two.cy, two.r, two.r, twoLeave);

// Strokes used by more than one plan.
const S = {
  stem: stroke('stem', 'sky', 'grass', line([m, 0], [m, 1])),
  aLeft: stroke('left slant', 'sky', 'grass', line([mid, 0], [m, 1])),
  aRight: stroke('right slant', 'sky', 'grass', line([mid, 0], [std, 1])),
  bTopBump: stroke('top bump', 'sky', 'fence', line([m, 0], [bTop, 0]), arc(bTop, 0.25, bump, bump, -90, 90), line([bTop, 0.5], [m, 0.5])),
  bLowBump: stroke('bottom bump', 'fence', 'grass', line([m, 0.5], [bLow, 0.5]), arc(bLow, 0.75, bump, bump, -90, 90), line([bLow, 1], [m, 1])),
  eTop: stroke('top bar', 'sky', 'sky', line([m, 0], [nar, 0])),
  eMid: stroke('middle bar', 'fence', 'fence', line([m, 0.5], [nar - 0.08, 0.5])),
  eLow: stroke('bottom bar', 'grass', 'grass', line([m, 1], [nar, 1])),
  gCurve: stroke('curve', null, 'fence', arc(oc, 0.5, R, R, -45, -360)),
  gBar: stroke('bar', 'fence', 'fence', line([oc + R, 0.5], [oc + 0.2, 0.5])),
  hRight: stroke('right stem', 'sky', 'grass', line([std, 0], [std, 1])),
  hBar: stroke('bar', 'fence', 'fence', line([m, 0.5], [std, 0.5])),
  kArm: stroke('arm', 'sky', 'fence', kArm),
  kLeg: stroke('leg', 'fence', 'grass', kLeg),
  lFoot: stroke('foot', 'grass', 'grass', line([m, 1], [nar, 1])),
  rBump: stroke('bump', 'sky', 'fence', line([m, 0], [bLow, 0]), arc(bLow, 0.25, bump, bump, -90, 90), line([bLow, 0.5], [m, 0.5])),
  tStem: stroke('stem', 'sky', 'grass', line([mid, 0], [mid, 1])),
  tBar: stroke('top bar', 'sky', 'sky', line([m, 0], [std, 0])),
  xDown: stroke('first slant', 'sky', 'grass', line([m, 0], [std, 1])),
  xUp: stroke('second slant', 'sky', 'grass', line([std, 0], [m, 1])),
  yLeft: stroke('left arm', 'sky', 'fence', line([m, 0], [mid, 0.5])),
  oneFlag: stroke('flag', null, 'sky', line([m, 0.2], [m + 0.22, 0])),
  oneStem: stroke('stem', 'sky', 'grass', line([m + 0.22, 0], [m + 0.22, 1])),
  fourStem: stroke('stem', 'sky', 'grass', line([nar - 0.12, 0], [nar - 0.12, 1])),
  fourSlant: stroke('slant', 'sky', null, line([nar - 0.12, 0], [m, 0.7])),
  fourBar: stroke('bar', null, null, line([m, 0.7], [nar, 0.7])),
  sevenTop: stroke('top bar', 'sky', 'sky', line([m, 0], [nar, 0])),
  sevenSlant: stroke('slant', 'sky', 'grass', line([nar, 0], [m + 0.16, 1])),
  nineCircle: stroke('circle', null, null, arc(m + 0.25, 0.25, 0.25, 0.25, 0, -360)),
  nineStem: stroke('stem', 'sky', 'grass', line([nar, 0], [nar, 1])),
};
// The pieces of two strokes drawn as one (the second starts where the first ends).
const merge = (part, a, b) => stroke(part, a.from, b.to, ...a.pieces, ...b.pieces);

export const GLYPHS = {
  A: { strokes: [
    S.aLeft,
    S.aRight,
    // Crossbar on the fence, from slant to slant.
    stroke('bar', 'fence', 'fence', line([(mid + m) / 2, 0.5], [(mid + std) / 2, 0.5])),
  ] },
  B: { strokes: [
    S.stem,
    stroke('bumps', 'sky', 'grass',
      line([m, 0], [bTop, 0]),
      arc(bTop, 0.25, bump, bump, -90, 90),
      line([bTop, 0.5], [m, 0.5], [bLow, 0.5]),
      arc(bLow, 0.75, bump, bump, -90, 90),
      line([bLow, 1], [m, 1])),
  ], plans: [
    // The bumps one at a time: the top bump comes back to the stem, the bottom one starts there.
    [S.stem, S.bTopBump, S.bLowBump],
  ] },
  C: { strokes: [
    stroke('curve', null, null, arc(oc, 0.5, R, R, -45, -315)),
  ] },
  D: { strokes: [
    S.stem,
    stroke('curve', 'sky', 'grass', line([m, 0], [std - 0.5, 0]), arc(std - 0.5, 0.5, 0.5, 0.5, -90, 90), line([std - 0.5, 1], [m, 1])),
  ], plans: [
    // Slice 5U: in one stroke: down the stem, back up it, then round.
    [stroke('stem and curve', 'sky', 'grass', line([m, 0], [m, 1], [m, 0], [std - 0.5, 0]), arc(std - 0.5, 0.5, 0.5, 0.5, -90, 90), line([std - 0.5, 1], [m, 1]))],
  ] },
  E: { strokes: [S.stem, S.eTop, S.eMid, S.eLow], plans: [
    // An L in one go first, then the top and middle bars.
    [merge('stem and bottom bar', S.stem, S.eLow), S.eTop, S.eMid],
    // Slice 5U: the top bar, down the stem and the bottom bar in one go, then the middle bar.
    [stroke('top, stem and bottom', 'sky', 'grass', line([nar, 0], [m, 0], [m, 1], [nar, 1])), S.eMid],
  ] },
  F: { strokes: [S.stem, S.eTop, S.eMid], plans: [
    // Slice 5U: the top bar and the stem in one go (from the bar's right end), then the middle bar.
    [stroke('top bar and stem', 'sky', 'grass', line([nar, 0], [m, 0], [m, 1])), S.eMid],
  ] },
  G: { strokes: [
    // Round like C, carrying on up to the fence on the right, then the bar.
    S.gCurve,
    S.gBar,
  ], plans: [
    [merge('curve and bar', S.gCurve, S.gBar)], // join
  ] },
  H: { strokes: [S.stem, S.hRight, S.hBar], plans: [
    [S.stem, S.hBar, S.hRight],
  ] },
  I: { strokes: [S.stem] },
  J: { strokes: [
    stroke('hook', 'sky', null, line([nar, 0], [nar, 0.75]), arc(nar - 0.25, 0.75, 0.25, 0.25, 0, 180)),
  ] },
  K: { strokes: [
    S.stem,
    // The arm comes in to the stem at the fence, and the leg goes out from the same point.
    S.kArm,
    S.kLeg,
  ], plans: [
    [S.stem, merge('arm and leg', S.kArm, S.kLeg)], // the "<" in one go (join)
  ] },
  L: { strokes: [S.stem, S.lFoot], plans: [
    [merge('stem and foot', S.stem, S.lFoot)], // join
  ] },
  M: { strokes: [
    S.stem,
    stroke('slants and right stem', 'sky', 'grass', line([m, 0], [mMid, 1], [wid, 0], [wid, 1])),
  ], plans: [
    [S.stem,
      stroke('first slant', 'sky', 'grass', line([m, 0], [mMid, 1])),
      stroke('second slant', 'grass', 'sky', line([mMid, 1], [wid, 0])),
      stroke('right stem', 'sky', 'grass', line([wid, 0], [wid, 1]))],
    // From the bottom (Slice 5J part 2): one stroke from the bottom left, up, down, up, down.
    [stroke('zigzag', 'grass', 'grass', line([m, 1], [m, 0], [mMid, 1], [wid, 0], [wid, 1]))],
  ] },
  N: { strokes: [
    S.stem,
    stroke('slant and right side', 'sky', 'sky', line([m, 0], [std, 1], [std, 0])),
  ], plans: [
    [S.stem,
      stroke('slant', 'sky', 'grass', line([m, 0], [std, 1])),
      stroke('right side', 'grass', 'sky', line([std, 1], [std, 0]))],
    // From the bottom (Slice 5J part 2): one stroke from the bottom left, up, diagonal down, up.
    [stroke('zigzag', 'grass', 'sky', line([m, 1], [m, 0], [std, 1], [std, 0]))],
  ] },
  O: { strokes: [
    stroke('circle', 'sky', 'sky', arc(oc, 0.5, R, R, -90, -450)),
  ] },
  P: { strokes: [S.stem, S.rBump], plans: [
    // Slice 5U: in one stroke: down the stem, back up it, then the bump.
    [stroke('stem and bump', 'sky', 'fence', line([m, 0], [m, 1], [m, 0], [bLow, 0]), arc(bLow, 0.25, bump, bump, -90, 90), line([bLow, 0.5], [m, 0.5]))],
  ] },
  Q: { strokes: [
    stroke('circle', 'sky', 'sky', arc(oc, 0.5, R, R, -90, -450)),
    // Tail along the 45 degree line from the centre, from inside the circle out to the grass line.
    stroke('tail', null, 'grass', line([oc + 0.21, 0.5 + 0.21], [oc + R, 1])),
  ] },
  R: { strokes: [
    S.stem,
    S.rBump,
    stroke('leg', 'fence', 'grass', line([rLegX, 0.5], [std, 1])),
  ], plans: [
    // The bump runs straight into the leg: its way back stops where the leg leaves.
    [S.stem, stroke('bump and leg', 'sky', 'grass',
      line([m, 0], [bLow, 0]), arc(bLow, 0.25, bump, bump, -90, 90), line([bLow, 0.5], [rLegX, 0.5], [std, 1]))],
    // Slice 5U: in one stroke: down the stem, back up it, the bump and the leg.
    [stroke('stem, bump and leg', 'sky', 'grass',
      line([m, 0], [m, 1], [m, 0], [bLow, 0]), arc(bLow, 0.25, bump, bump, -90, 90), line([bLow, 0.5], [rLegX, 0.5], [std, 1]))],
  ] },
  S: { strokes: [
    // Two half-height ovals, the lower one the upper turned round.
    stroke('curve', null, null, arc(m + 0.25, 0.25, 0.25, 0.25, -30, -270), arc(m + 0.25, 0.75, 0.25, 0.25, -90, 150)),
  ] },
  T: { strokes: [S.tStem, S.tBar], plans: [
    [S.tBar, S.tStem],
  ] },
  U: { strokes: [
    stroke('curve', 'sky', 'sky', line([m, 0], [m, 1 - uR]), arc(mid, 1 - uR, uR, uR, 180, 0), line([std, 1 - uR], [std, 0])),
  ] },
  V: { strokes: [
    stroke('slants', 'sky', 'sky', line([m, 0], [mid, 1], [std, 0])),
  ], plans: [
    [stroke('first slant', 'sky', 'grass', line([m, 0], [mid, 1])), stroke('second slant', 'grass', 'sky', line([mid, 1], [std, 0]))],
  ] },
  W: { strokes: [
    // The middle goes all the way up to the sky line.
    stroke('zigzag', 'sky', 'sky', line([m, 0], [wQ1, 1], [mMid, 0], [wQ3, 1], [wid, 0])),
  ], plans: [
    // Two V's.
    [stroke('first V', 'sky', 'sky', line([m, 0], [wQ1, 1], [mMid, 0])), stroke('second V', 'sky', 'sky', line([mMid, 0], [wQ3, 1], [wid, 0]))],
  ] },
  X: { strokes: [S.xDown, S.xUp], plans: [
    [S.xUp, S.xDown],
  ] },
  Y: { strokes: [
    S.yLeft,
    stroke('right arm and stem', 'sky', 'grass', line([std, 0], [mid, 0.5], [mid, 1])),
  ], plans: [
    [S.yLeft, stroke('right arm', 'sky', 'fence', line([std, 0], [mid, 0.5])), stroke('stem', 'fence', 'grass', line([mid, 0.5], [mid, 1]))],
  ] },
  Z: { strokes: [
    stroke('zigzag', 'sky', 'grass', line([m, 0], [std, 0], [m, 1], [std, 1])),
  ], plans: [
    [stroke('top bar', 'sky', 'sky', line([m, 0], [std, 0])),
      stroke('slant', 'sky', 'grass', line([std, 0], [m, 1])),
      stroke('bottom bar', 'grass', 'grass', line([m, 1], [std, 1]))],
  ] },

  // Digits: all narrow.
  0: { strokes: [
    // A narrow oval, so it is clearly not O.
    stroke('oval', 'sky', 'sky', arc(m + 0.25, 0.5, 0.25, 0.5, -90, -450)),
  ] },
  1: { strokes: [S.oneFlag, S.oneStem], plans: [
    [merge('flag and stem', S.oneFlag, S.oneStem)], // join
  ] },
  2: { strokes: [
    stroke('curve and foot', null, 'grass', arc(two.cx, two.cy, two.r, two.r, 200, twoLeave), line(twoTop, two.foot, [nar, 1])),
  ], plans: [
    [stroke('curve', null, 'grass', arc(two.cx, two.cy, two.r, two.r, 200, twoLeave), line(twoTop, two.foot)),
      stroke('foot', 'grass', 'grass', line(two.foot, [nar, 1]))],
  ] },
  3: { strokes: [
    stroke('bumps', null, null, arc(m + 0.25, 0.25, 0.25, 0.25, 200, 450), arc(m + 0.25, 0.75, 0.25, 0.25, -90, 160)),
  ], plans: [
    [stroke('top bump', null, 'fence', arc(m + 0.25, 0.25, 0.25, 0.25, 200, 450)),
      stroke('bottom bump', 'fence', null, arc(m + 0.25, 0.75, 0.25, 0.25, -90, 160))],
  ] },
  4: { strokes: [S.fourStem, S.fourSlant, S.fourBar], plans: [
    // The slant and the bar first (in one go too, by the join), then the stem.
    [S.fourSlant, S.fourBar, S.fourStem],
  ] },
  5: { strokes: [
    stroke('stem and belly', 'sky', null, line([fiveTop[0], 0], fiveTop), arc(fiveCx, five.cy, five.r, five.r, five.start, five.end)),
    stroke('flag', 'sky', 'sky', line([fiveTop[0], 0], [nar, 0])),
  ], plans: [
    // Slice 5U: the flag first, then the stem and belly.
    [stroke('flag', 'sky', 'sky', line([fiveTop[0], 0], [nar, 0])),
      stroke('stem and belly', 'sky', null, line([fiveTop[0], 0], fiveTop), arc(fiveCx, five.cy, five.r, five.r, five.start, five.end))],
  ] },
  6: { strokes: [
    // Down the left side of a tall oval, then round a circle at the bottom.
    stroke('curve', null, null, arc(m + 0.25, 0.75, 0.25, 0.75, -70, -180), arc(m + 0.25, 0.75, 0.25, 0.25, 180, -180)),
  ] },
  7: { strokes: [S.sevenTop, S.sevenSlant], plans: [
    [merge('top bar and slant', S.sevenTop, S.sevenSlant)], // join
  ] },
  8: { strokes: [
    // Over the small top circle to the waist, all round the bigger bottom
    // circle, then up the right side of the top circle back to the start.
    stroke('loops', null, null,
      arc(eight.cx, eight.ru, eight.ru, eight.ru, -30, -270),
      arc(eight.cx, eightWaist + eight.rl, eight.rl, eight.rl, -90, 270),
      arc(eight.cx, eight.ru, eight.ru, eight.ru, 90, -30)),
  ] },
  9: { strokes: [S.nineCircle, S.nineStem], plans: [
    // The circle running straight into the stem: down from where the circle
    // closes (its right side), so the stem's short top above that is left out.
    [stroke('circle and stem', null, 'grass', arc(m + 0.25, 0.25, 0.25, 0.25, 0, -360), line([nar, 0.25], [nar, 1]))],
  ] },
};

// Every plan of a character: the default first, then the others.
export const plansOf = (glyph) => [glyph.strokes, ...(glyph.plans ?? [])];

// ---------------------------------------------------------------------------
// Lowercase a to z (Slice 9A). Plain print to match the capitals: round parts
// are true circles, sticks are straight. Kept together here so the style can be
// swapped in one place if the school's handwriting sheet differs.
//
// Four lines: sky 0, fence 0.5, grass 1, tail line 1.5 (src/render.js LINES).
// Small letters (a c e m n o r s u v w x z) sit between the fence and the grass.
// Tall letters (b d f h k l) reach the sky, t a little short of it. Tails
// (g j p q y) reach the tail line. i and j have a `dot` stroke: a tap target,
// scored with scoreDot.
//
// The one-go plans of a b d g h m n p q r u y run back over part of a stick
// ("down, back up, and round"), the way children draw them in one go: the only
// plans besides M and N from the bottom that run a part the other way
// (tests/glyphs.test.js lists them).

export const LOW = {
  bowl: 0.25,      // radius of the round part of a b c d e g o p q (fence to grass)
  bowlY: 0.75,     // its centre: halfway between the fence and the grass
  tail: 1.5,       // the tail line
  tTop: 0.2,       // t's stick starts a little below the sky line
  dotY: 0.25,      // the dot of i and j: halfway between the sky and the fence
  jHook: 0.2,      // radius of j's hook
  fHook: 0.17,     // radius of f's hook
  mArch: 0.21,     // radius of each arch of m (m is as wide as M)
  sBowl: 0.125,    // radius of each half of s (S at half size)
  kArm: 0.4,       // how far k's arm and leg reach right of the stick
  tBar: 0.4,       // length of t's and f's bar
};

// A dot stroke: one target point (the dot of i and j).
const dot = (part, x, y) => ({ part, kind: 'dot', from: null, to: null, at: [x, y] });

const lr = LOW.bowl;
const lc = m + lr;              // 0.33: centre x of the round part
const ly = LOW.bowlY;
const lx = m + 2 * lr;          // 0.58: the right side of the round part (the stick of a d g q)
const tl = LOW.tail;
const fx = m + LOW.fHook;       // f's stick
const jx = m + 2 * LOW.jHook;   // j's stick
const tx = m + LOW.tBar / 2;    // t's stick, in the middle of its bar
const mr = LOW.mArch;
const sr = LOW.sBowl;

// The round part of a d g q: anticlockwise from the upper right, round to its right side.
const lRound = () => arc(lc, ly, lr, lr, -45, -360);
// The round part of b p: from the stick at its middle, up and round clockwise.
const bRound = () => arc(lc, ly, lr, lr, 180, 540);
// An arch over from the stick (h n r m): from its left side up over the top.
const arch = (cx, r, to = 360) => arc(cx, 0.5 + r, r, r, 180, to);

const L = {
  aRound: stroke('round', null, null, lRound()),
  aStick: stroke('stick', 'fence', 'grass', line([lx, 0.5], [lx, 1])),
  tallStem: stroke('stick', 'sky', 'grass', line([m, 0], [m, 1])),
  smallStem: stroke('stick', 'fence', 'grass', line([m, 0.5], [m, 1])),
  tailStem: stroke('stick', 'fence', 'tail', line([m, 0.5], [m, tl])),
  bRound: stroke('round', null, null, bRound()),
  hArch: stroke('arch', null, 'grass', arch(lc, lr), line([lx, ly], [lx, 1])),
  eBar: stroke('bar', null, null, line([m, ly], [lx, ly])),
  eCurve: stroke('curve', null, null, arc(lc, ly, lr, lr, 0, -315)),
  fHook: stroke('hook and stick', null, 'grass', arc(fx + LOW.fHook, LOW.fHook, LOW.fHook, LOW.fHook, -30, -180), line([fx, LOW.fHook], [fx, 1])),
  fBar: stroke('bar', 'fence', 'fence', line([m, 0.5], [m + LOW.tBar, 0.5])),
  gTail: stroke('stick and tail', 'fence', null, line([lx, 0.5], [lx, tl - lr]), arc(lc, tl - lr, lr, lr, 0, 180)),
  iStick: stroke('stick', 'fence', 'grass', line([m, 0.5], [m, 1])),
  iDot: dot('dot', m, LOW.dotY),
  jTail: stroke('stick and tail', 'fence', null, line([jx, 0.5], [jx, tl - LOW.jHook]), arc(m + LOW.jHook, tl - LOW.jHook, LOW.jHook, LOW.jHook, 0, 180)),
  jDot: dot('dot', jx, LOW.dotY),
  kArm: stroke('arm', 'fence', null, line([m + LOW.kArm, 0.5], [m, ly])),
  kLeg: stroke('leg', null, 'grass', line([m, ly], [m + LOW.kArm, 1])),
  mArch1: stroke('first arch', null, 'grass', arch(m + mr, mr), line([m + 2 * mr, 0.5 + mr], [m + 2 * mr, 1])),
  mArch2: stroke('second arch', null, 'grass', arch(m + 3 * mr, mr), line([m + 4 * mr, 0.5 + mr], [m + 4 * mr, 1])),
  qStick: stroke('stick', 'fence', 'tail', line([lx, 0.5], [lx, tl])),
  rShoulder: stroke('shoulder', null, null, arch(lc, lr, 315)),
  tStick: stroke('stick', null, 'grass', line([tx, LOW.tTop], [tx, 1])),
  tBar: stroke('bar', 'fence', 'fence', line([m, 0.5], [m + LOW.tBar, 0.5])),
  uCup: stroke('cup', 'fence', 'fence', line([m, 0.5], [m, ly]), arc(lc, ly, lr, lr, 180, 0), line([lx, ly], [lx, 0.5])),
  uStick: stroke('stick', 'fence', 'grass', line([lx, 0.5], [lx, 1])),
  vSlant1: stroke('first slant', 'fence', 'grass', line([m, 0.5], [lc, 1])),
  vSlant2: stroke('second slant', 'grass', 'fence', line([lc, 1], [lx, 0.5])),
  xDown: stroke('first slant', 'fence', 'grass', line([m, 0.5], [lx, 1])),
  xUp: stroke('second slant', 'fence', 'grass', line([lx, 0.5], [m, 1])),
  yLeft: stroke('left arm', 'fence', 'grass', line([m, 0.5], [lc, 1])),
  yRight: stroke('right arm and tail', 'fence', 'tail', line([lx, 0.5], [lc, 1], [m, tl])),
};
// w: four slants between the fence and the grass, its middle up to the fence.
const wStep = 0.18;
const wx = (i) => m + i * wStep;

export const LOWERCASE = {
  a: { strokes: [L.aRound, L.aStick], plans: [
    [stroke('round and stick', null, 'grass', lRound(), line([lx, ly], [lx, 0.5], [lx, 1]))],
  ] },
  b: { strokes: [L.tallStem, L.bRound], plans: [
    [stroke('stick and round', 'sky', null, line([m, 0], [m, 1], [m, ly]), bRound())],
  ] },
  c: { strokes: [stroke('curve', null, null, arc(lc, ly, lr, lr, -45, -315))] },
  d: { strokes: [L.aRound, stroke('tall stick', 'sky', 'grass', line([lx, 0], [lx, 1]))], plans: [
    [stroke('round and stick', null, 'grass', lRound(), line([lx, ly], [lx, 0], [lx, 1]))],
  ] },
  e: { strokes: [merge('bar and curve', L.eBar, L.eCurve)], plans: [
    [L.eBar, L.eCurve],
  ] },
  f: { strokes: [L.fHook, L.fBar], plans: [
    [L.fBar, L.fHook], // Slice 5U: the bar first
  ] },
  g: { strokes: [L.aRound, L.gTail], plans: [
    [stroke('round and tail', null, null, lRound(), line([lx, ly], [lx, 0.5], [lx, tl - lr]), arc(lc, tl - lr, lr, lr, 0, 180))],
  ] },
  h: { strokes: [L.tallStem, L.hArch], plans: [
    [stroke('stick and arch', 'sky', 'grass', line([m, 0], [m, 1], [m, ly]), arch(lc, lr), line([lx, ly], [lx, 1]))],
  ] },
  i: { strokes: [L.iStick, L.iDot], plans: [
    [L.iDot, L.iStick],
  ] },
  j: { strokes: [L.jTail, L.jDot], plans: [
    [L.jDot, L.jTail],
  ] },
  k: { strokes: [L.tallStem, L.kArm, L.kLeg], plans: [
    [L.tallStem, merge('arm and leg', L.kArm, L.kLeg)],
  ] },
  l: { strokes: [L.tallStem] },
  m: { strokes: [L.smallStem, stroke('arches', null, 'grass',
    arch(m + mr, mr), line([m + 2 * mr, 0.5 + mr], [m + 2 * mr, 1], [m + 2 * mr, 0.5 + mr]),
    arch(m + 3 * mr, mr), line([m + 4 * mr, 0.5 + mr], [m + 4 * mr, 1]))], plans: [
    [L.smallStem, L.mArch1, L.mArch2],
    [stroke('stick and arches', 'fence', 'grass', line([m, 0.5], [m, 1], [m, 0.5 + mr]),
      arch(m + mr, mr), line([m + 2 * mr, 0.5 + mr], [m + 2 * mr, 1], [m + 2 * mr, 0.5 + mr]),
      arch(m + 3 * mr, mr), line([m + 4 * mr, 0.5 + mr], [m + 4 * mr, 1]))],
  ] },
  n: { strokes: [L.smallStem, L.hArch], plans: [
    [stroke('stick and arch', 'fence', 'grass', line([m, 0.5], [m, 1], [m, ly]), arch(lc, lr), line([lx, ly], [lx, 1]))],
  ] },
  o: { strokes: [stroke('circle', 'fence', 'fence', arc(lc, ly, lr, lr, -90, -450))] },
  p: { strokes: [L.tailStem, L.bRound], plans: [
    [stroke('stick and round', 'fence', null, line([m, 0.5], [m, tl], [m, ly]), bRound())],
  ] },
  q: { strokes: [L.aRound, L.qStick], plans: [
    [stroke('round and stick', null, 'tail', lRound(), line([lx, ly], [lx, 0.5], [lx, tl]))],
  ] },
  r: { strokes: [L.smallStem, L.rShoulder], plans: [
    [stroke('stick and shoulder', 'fence', null, line([m, 0.5], [m, 1], [m, ly]), arch(lc, lr, 315))],
  ] },
  s: { strokes: [
    // S at half size: two small circles' parts, the lower one the upper turned round.
    stroke('curve', null, null, arc(m + sr, 0.5 + sr, sr, sr, -30, -270), arc(m + sr, 1 - sr, sr, sr, -90, 150)),
  ] },
  t: { strokes: [L.tStick, L.tBar], plans: [
    [L.tBar, L.tStick],
  ] },
  u: { strokes: [L.uCup, L.uStick], plans: [
    [merge('cup and stick', L.uCup, L.uStick)],
  ] },
  v: { strokes: [stroke('slants', 'fence', 'fence', line([m, 0.5], [lc, 1], [lx, 0.5]))], plans: [
    [L.vSlant1, L.vSlant2],
  ] },
  w: { strokes: [stroke('zigzag', 'fence', 'fence', line([wx(0), 0.5], [wx(1), 1], [wx(2), 0.5], [wx(3), 1], [wx(4), 0.5]))], plans: [
    [stroke('first V', 'fence', 'fence', line([wx(0), 0.5], [wx(1), 1], [wx(2), 0.5])),
      stroke('second V', 'fence', 'fence', line([wx(2), 0.5], [wx(3), 1], [wx(4), 0.5]))],
  ] },
  x: { strokes: [L.xDown, L.xUp], plans: [
    [L.xUp, L.xDown],
  ] },
  y: { strokes: [L.yLeft, L.yRight], plans: [
    [stroke('arms and tail', 'fence', 'tail', line([m, 0.5], [lc, 1], [lx, 0.5], [lc, 1], [m, tl]))],
  ] },
  z: { strokes: [stroke('zigzag', 'fence', 'grass', line([m, 0.5], [lx, 0.5], [m, 1], [lx, 1]))], plans: [
    [stroke('top', 'fence', 'fence', line([m, 0.5], [lx, 0.5])),
      stroke('slant', 'fence', 'grass', line([lx, 0.5], [m, 1])),
      stroke('bottom', 'grass', 'grass', line([m, 1], [lx, 1]))],
  ] },
};

Object.assign(GLYPHS, LOWERCASE);

// Lowercase letters that look the same in a mirror (checked like the capitals).
MIRROR_SYMMETRIC.push('i', 'l', 'o', 't', 'v', 'w', 'x');

// ---- Numbers 10 to 20 (Slice 9B) ----
// Two digits side by side, built from the digit glyphs above: the left digit's
// strokes, then the right digit's moved right, so stroke order is always left
// digit first. The right digit's ink starts NUMBER_GAP after the left digit's
// ink ends (the same gap for every number, whatever the digits' widths). Both
// digits keep their height. Every plan is one plan of the left digit followed by
// one plan of the right (every pairing; the default pairs the two defaults).
// `digits` says which digits a number is made of and how far each is moved
// (x, line units): the copy-it round (Slice 9B part 2) judges each digit on its own.

export const NUMBER_GAP = 0.25; // line units between the two digits' ink
export const NUMBER_IDS = Array.from({ length: 11 }, (_, k) => String(10 + k));

// The leftmost and rightmost x of a glyph's ink (every plan has the same shape; the default is measured).
function inkSpan(glyph) {
  const xs = [];
  for (const s of glyph.strokes) {
    for (const p of s.pieces) {
      if (p.type === 'line') for (const [x] of p.points) xs.push(x);
      else {
        const steps = Math.max(8, Math.ceil(Math.abs(p.to - p.from) / 0.25));
        for (let i = 0; i <= steps; i++) xs.push(arcPoint(p.cx, p.cy, p.rx, p.ry, p.from + ((p.to - p.from) * i) / steps)[0]);
      }
    }
  }
  return { left: Math.min(...xs), right: Math.max(...xs) };
}

// How far a number's right digit is moved right: its ink starts NUMBER_GAP after
// the left digit's ink ends (3's ink, for one, starts a little right of MARGIN).
export const numberShift = (id) => inkSpan(GLYPHS[id[0]]).right + NUMBER_GAP - inkSpan(GLYPHS[id[1]]).left;

const shiftPiece = (p, dx) => (p.type === 'line'
  ? { ...p, points: p.points.map(([x, y]) => [x + dx, y]) }
  : { ...p, cx: p.cx + dx });
const shiftStroke = (s, dx) => ({ ...s, pieces: s.pieces.map((p) => shiftPiece(p, dx)) });

export function numberGlyph(id) {
  const [left, right] = id.split('');
  const dx = numberShift(id);
  const pairs = plansOf(GLYPHS[left]).flatMap((a) => plansOf(GLYPHS[right]).map((b) => [...a, ...b.map((s) => shiftStroke(s, dx))]));
  const [strokes, ...plans] = pairs;
  return { digits: [{ id: left, x: 0 }, { id: right, x: Math.round(dx * 1000) / 1000 }], strokes, ...(plans.length ? { plans } : {}) };
}

export const NUMBERS = Object.fromEntries(NUMBER_IDS.map((id) => [id, numberGlyph(id)]));
Object.assign(GLYPHS, NUMBERS);

// ---------------------------------------------------------------------------
// Urdu letters (Slice 10). The isolated (stand-alone) form only, in a plain
// Naskh print as in a qaida. Slice 10A drew six samples; Slice 10B all 39
// letters, for review on glyphs.html. They are not in the app yet (not in
// GLYPHS, no character files: Slice 10D).
//
// Urdu letters are curved, so they add a third kind of piece:
//   curve(p0, p1, p2, ...)   a smooth curve through every point, in order
//                            (centripetal Catmull-Rom). Where two pieces of a
//                            stroke meet there may be a corner (the tip of ج's
//                            head); inside one curve there never is.
//
// Lines: the grass line is the Urdu baseline. Tall letters (ا) reach the sky
// line; bodies sit on the grass line; tails (ج ع) dip to just above the tail
// line; dots below sit about halfway to the tail line, dots inside ج on the
// grass line. The shapes follow Noto Naskh Arabic (assets/fonts/), drawn at the
// size where its alif runs from the sky line to the grass line (URDU_FONT).
//
// Each letter is drawn here in the font's own coordinates (x = 0 at the font
// letter's origin), then moved right or left so its leftmost ink sits at
// MARGIN, like every other character. `fontX` keeps where the font letter's
// origin lands, so glyphs.html can draw the font letter faintly behind it.
//
// Strokes: the body first, then the dots, which are taps (`dot`, scored with
// scoreDot like the dot of i and j), and small marks (`mark`: the little ṭ and
// the madd, judged by their place). Most strokes run right to left; the head
// of ج (and چ ح خ) runs left to right, as it is written, before turning back
// into the tail.

// The font size, in line units, at which the font's alif (671 of its 1000 units
// per em) runs from the sky line to the grass line. The font's baseline is the grass line.
export const URDU_FONT = { family: 'Noto Naskh Arabic', size: 1000 / 671, baseline: 1 };

const curve = (...points) => ({ type: 'curve', points });

// One smooth curve through `points`, cut in two at points[k] (where one plan's
// stroke ends and the next begins). Each half remembers its neighbour across
// the cut (`before`, `after`), so the two halves join with no corner.
const splitCurve = (points, k) => [
  { type: 'curve', points: points.slice(0, k + 1), after: points[k + 1] },
  { type: 'curve', points: points.slice(k), before: points[k - 1] },
];

// Points along a smooth curve through `points` (centripetal Catmull-Rom: no
// loops or overshoots between close points), `steps` per span, in order.
// The ends carry on in the direction of their neighbour, or bend towards
// `before` and `after` when given (the two halves of a cut curve).
export function curvePoints(points, steps = 120, before = null, after = null) {
  if (points.length < 2) return points.map((p) => [...p]);
  const ext = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]];
  const P = [before ?? ext(points[0], points[1]), ...points, after ?? ext(points[points.length - 1], points[points.length - 2])];
  const knot = (t, a, b) => t + Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1]));
  const out = [[...points[0]]];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const t0 = 0;
    const t1 = knot(t0, p0, p1);
    const t2 = knot(t1, p1, p2);
    const t3 = knot(t2, p2, p3);
    const lerp = (a, b, ta, tb, t) => (tb === ta ? [...a] : [
      ((tb - t) * a[0] + (t - ta) * b[0]) / (tb - ta),
      ((tb - t) * a[1] + (t - ta) * b[1]) / (tb - ta),
    ]);
    for (let s = 1; s <= steps; s++) {
      const t = t1 + ((t2 - t1) * s) / steps;
      const a1 = lerp(p0, p1, t0, t1, t);
      const a2 = lerp(p1, p2, t1, t2, t);
      const a3 = lerp(p2, p3, t2, t3, t);
      const b1 = lerp(a1, a2, t0, t2, t);
      const b2 = lerp(a2, a3, t1, t3, t);
      out.push(s === steps ? [...p2] : lerp(b1, b2, t1, t2, t));
    }
  }
  return out;
}

// Fine points along any piece, in drawing order (line, arc or curve).
export function piecePath(piece) {
  if (piece.type === 'line') return piece.points.map((p) => [...p]);
  if (piece.type === 'curve') return curvePoints(piece.points, 120, piece.before, piece.after);
  const steps = Math.max(8, Math.ceil(Math.abs(piece.to - piece.from) / 0.25));
  return Array.from({ length: steps + 1 }, (_, i) => arcPoint(piece.cx, piece.cy, piece.rx, piece.ry, piece.from + ((piece.to - piece.from) * i) / steps));
}

// Move a letter drawn in font coordinates so its leftmost ink sits at MARGIN.
const movePoint = ([x, y], dx) => [x + dx, y];
const movePiece = (p, dx) => (p.type === 'arc' ? { ...p, cx: p.cx + dx } : {
  ...p,
  points: p.points.map((q) => movePoint(q, dx)),
  ...(p.before ? { before: movePoint(p.before, dx) } : {}),
  ...(p.after ? { after: movePoint(p.after, dx) } : {}),
});
const moveStroke = (s, dx) => (s.kind === 'dot' ? { ...s, at: [s.at[0] + dx, s.at[1]] } : { ...s, pieces: s.pieces.map((p) => movePiece(p, dx)) });
function atMargin(glyph) {
  const xs = glyph.strokes.flatMap((s) => (s.kind === 'dot' ? [s.at[0]] : s.pieces.flatMap((p) => piecePath(p).map(([x]) => x))));
  const dx = MARGIN - Math.min(...xs);
  const r = (v) => Math.round(v * 1000) / 1000;
  return {
    ...glyph,
    fontX: r(dx),
    strokes: glyph.strokes.map((s) => moveStroke(s, dx)),
    ...(glyph.plans ? { plans: glyph.plans.map((plan) => plan.map((s) => moveStroke(s, dx))) } : {}),
  };
}

// A small mark (Slice 10B): the little ṭ on ٹ ڈ ڑ and the madd on آ. It is
// drawn in its own shape (the model card, Jugnu), but judged only by where it
// is: a tap or any small stroke at its place counts, like a dot.
const mark = (part, ...pieces) => ({ part, kind: 'mark', from: null, to: null, pieces });

// Curves cut where an alternative plan lifts the pen (no corner there).
const SEEN_CUT = splitCurve([[0.73, 0.68], [0.78, 0.83], [0.8, 0.97], [0.78, 1.15], [0.66, 1.28], [0.47, 1.36], [0.3, 1.36], [0.17, 1.27], [0.12, 1.12], [0.12, 1.0], [0.15, 0.93]], 2);
const FE_CUT = splitCurve([[1.06, 0.71], [0.9, 0.69], [0.8, 0.62], [0.775, 0.5], [0.83, 0.39], [0.93, 0.35], [1.05, 0.4], [1.12, 0.52], [1.15, 0.68], [1.14, 0.8],
  [1.08, 0.88], [0.92, 0.92], [0.68, 0.955], [0.42, 0.965], [0.24, 0.935], [0.16, 0.83], [0.145, 0.64]], 9);
const QAF_CUT = splitCurve([[0.74, 0.92], [0.6, 0.93], [0.48, 0.85], [0.45, 0.73], [0.5, 0.62], [0.6, 0.565], [0.71, 0.6], [0.8, 0.72], [0.855, 0.88],
  [0.87, 1.02], [0.8, 1.18], [0.65, 1.31], [0.45, 1.37], [0.27, 1.33], [0.15, 1.22], [0.115, 1.07], [0.13, 0.93]], 8);
const MEEM_CUT = splitCurve([[0.65, 0.79], [0.5, 0.86], [0.3, 0.875], [0.17, 0.91], [0.145, 0.97], [0.15, 1.2], [0.17, 1.43]], 4);

// Shared pieces (font coordinates), so every letter of a family and every plan
// is drawn from the same geometry.
const U = {
  // ب پ ت ٹ ث: the body from its right tip, down and along the grass line, up to its left tip.
  be: curve([1.007, 0.42], [1.037, 0.7], [0.957, 0.86], [0.587, 0.935], [0.257, 0.89], [0.147, 0.73], [0.152, 0.58]),
  // ج چ ح خ: the head, from its left end along the top to its right tip (a corner),
  // then the tail back down to the left, round below the grass, and out to the right.
  jeemHead: curve([0.127, 0.56], [0.237, 0.495], [0.517, 0.515], [0.857, 0.56]),
  jeemTail: curve([0.857, 0.56], [0.637, 0.64], [0.337, 0.78], [0.177, 1.03], [0.237, 1.28], [0.507, 1.385], [0.907, 1.3]),
  // د ڈ ذ: from the top, slanting down to the right, round and back along the grass line to the left.
  dal: curve([0.387, 0.43], [0.477, 0.62], [0.527, 0.8], [0.467, 0.93], [0.297, 0.965], [0.097, 0.88]),
  // ر ڑ ز ژ: from the top, slanting down to the right, then curving below the grass to the left.
  re: curve([0.35, 0.52], [0.4, 0.65], [0.45, 0.8], [0.46, 0.93], [0.42, 1.08], [0.32, 1.2], [0.17, 1.27], [0, 1.23], [-0.08, 1.2]),
  // س ش: three teeth from the right (each tooth's tip a corner), then down into the bowl.
  teeth: [
    curve([1.32, 0.52], [1.36, 0.75], [1.34, 0.93], [1.26, 0.955], [1.19, 0.91]),
    line([1.19, 0.91], [1.12, 0.64]),
    curve([1.12, 0.64], [1.13, 0.85], [1.06, 0.95], [0.93, 0.955], [0.85, 0.92]),
    line([0.85, 0.92], [0.73, 0.68]),
    SEEN_CUT[0],
  ],
  seenBowl: SEEN_CUT[1],
  // ص ض: the loop from its lower left, up and round to the right, back along the grass line;
  // then up to the tooth's tip (a corner), down, and round the bowl to the left tip.
  suadLoop: curve([0.8, 0.88], [0.96, 0.69], [1.12, 0.56], [1.29, 0.5], [1.46, 0.59], [1.52, 0.71], [1.42, 0.82], [1.22, 0.92], [1.0, 0.94], [0.8, 0.905]),
  suadTooth: line([0.8, 0.905], [0.71, 0.68]),
  suadBowl: curve([0.71, 0.68], [0.72, 0.9], [0.75, 1.06], [0.67, 1.19], [0.52, 1.31], [0.36, 1.36], [0.22, 1.32], [0.14, 1.19], [0.13, 1.02], [0.16, 0.92]),
  // ط ظ (Slice 10G, as in her school workbook): the stem from the band's top
  // line down to the grass line; the body from the stem's foot along the grass
  // line to the right, round a low loop (half the band high) and back to the stem.
  toeStem: line([0.36, 0], [0.37, 0.935]), // Slice 5T: from the alif line, the blue line (10G: the band's top)
  toeBody: curve([0.37, 0.935], [0.45, 0.966], [0.556, 0.97], [0.717, 0.953], [0.808, 0.895], [0.843, 0.83], [0.787, 0.77], [0.661, 0.738], [0.528, 0.758], [0.437, 0.815], [0.38, 0.88]),
  // ع غ: the small head from its top right, round to the left and back to the
  // right arm's tip (a corner), then the tail as for ج.
  ainHead: curve([0.527, 0.42], [0.367, 0.335], [0.187, 0.4], [0.167, 0.58], [0.337, 0.7], [0.667, 0.6]),
  ainTail: curve([0.667, 0.6], [0.437, 0.71], [0.257, 0.86], [0.197, 1.09], [0.287, 1.33], [0.557, 1.405], [0.917, 1.3]),
  // ف: the loop from the grass side up round and back, then along the grass line to the left tip.
  feLoop: FE_CUT[0],
  feBody: FE_CUT[1],
  // ق: the loop, then the deep bowl round to the left tip.
  qafLoop: QAF_CUT[0],
  qafBowl: QAF_CUT[1],
  // ک گ: the slant from the top right down to the left (a corner), then round
  // and back along the grass line to the left tip. Its top is a little lower
  // than the font's, so گ's second slant fits under the sky line.
  kafSlant: line([1.0, 0.15], [0.47, 0.38]),
  kafBody: curve([0.47, 0.38], [0.62, 0.44], [0.8, 0.58], [0.91, 0.75], [0.88, 0.87], [0.72, 0.94], [0.49, 0.96], [0.26, 0.94], [0.15, 0.87], [0.13, 0.72]),
  gafTop: line([1.0, 0.01], [0.45, 0.24]),
  // م: the round head from its left, over the top, round (a corner on the right)
  // and back along its bottom, then straight down the tail.
  meemHead: [
    curve([0.18, 0.7], [0.27, 0.55], [0.36, 0.505], [0.47, 0.55], [0.58, 0.68], [0.65, 0.79]),
    MEEM_CUT[0],
  ],
  meemTail: MEEM_CUT[1],
  // ھ: from the top middle round the right eye (a corner at its foot), back
  // along the grass line, round the left eye, and out to the tail at the left.
  heRight: curve([0.43, 0.37], [0.62, 0.43], [0.77, 0.58], [0.84, 0.76], [0.79, 0.99]),
  heLeft: curve([0.79, 0.99], [0.66, 0.93], [0.54, 0.87], [0.44, 0.8], [0.36, 0.71], [0.33, 0.6], [0.38, 0.53], [0.46, 0.52], [0.53, 0.6], [0.54, 0.72], [0.48, 0.83], [0.38, 0.92], [0.24, 0.95], [0.12, 0.93], [0.03, 0.91]),
  // ء: the small head from its top right, round and back to the right (a corner), then the bar right to left.
  hamzaHead: curve([0.44, 0.74], [0.44, 0.65], [0.35, 0.605], [0.24, 0.64], [0.19, 0.74], [0.24, 0.86], [0.38, 0.9], [0.6, 0.875]),
  hamzaBar: curve([0.6, 0.875], [0.4, 0.935], [0.22, 0.98], [0.1, 1.01]),
};

// The little ṭ mark (ٹ ڈ ڑ): a short stem down, then a small loop to the right,
// placed where the font puts it (dx, dy: moved from its place on ٹ).
const tMark = (dx = 0, dy = 0) => mark('small ṭ',
  line([0.49 + dx, 0.22 + dy], [0.515 + dx, 0.445 + dy]),
  curve([0.515 + dx, 0.445 + dy], [0.6 + dx, 0.48 + dy], [0.68 + dx, 0.43 + dy], [0.66 + dx, 0.35 + dy], [0.58 + dx, 0.335 + dy], [0.52 + dx, 0.4 + dy]));

// Strokes used by more than one letter.
const body = (part, ...pieces) => stroke(part, null, null, ...pieces);
const B = {
  be: body('body', U.be),
  jeem: body('head and tail', U.jeemHead, U.jeemTail),
  jeemHead: body('head', U.jeemHead),
  jeemTail: body('tail', U.jeemTail),
  dal: body('body', U.dal),
  re: body('body', U.re),
  seen: body('teeth and bowl', ...U.teeth, U.seenBowl),
  seenTeeth: body('teeth', ...U.teeth),
  seenBowl: body('bowl', U.seenBowl),
  suad: body('loop and bowl', U.suadLoop, U.suadTooth, U.suadBowl),
  suadLoop: body('loop', U.suadLoop),
  suadBowl: body('tooth and bowl', U.suadTooth, U.suadBowl),
  toeBody: body('body', U.toeBody),
  toeStem: stroke('stem', null, null, U.toeStem), // Slice 5T: from the alif line
  toeOne: stroke('stem and body', null, null, U.toeStem, U.toeBody),
  ain: body('head and tail', U.ainHead, U.ainTail),
  ainHead: body('head', U.ainHead),
  ainTail: body('tail', U.ainTail),
  kaf: body('slant and body', U.kafSlant, U.kafBody),
  kafSlant: body('slant', U.kafSlant),
  kafBody: body('body', U.kafBody),
  gafTop: body('top slant', U.gafTop),
};
const d = (x, y) => dot('dot', x, y);
// A letter's strokes in every plan: the family's plans, each followed by the same dots and marks.
const withMarks = (plans, ...marks) => {
  const [strokes, ...rest] = plans.map((p) => [...p, ...marks]);
  return rest.length ? { strokes, plans: rest } : { strokes };
};
const JEEM = [[B.jeem], [B.jeemHead, B.jeemTail]];
const SEEN = [[B.seen], [B.seenTeeth, B.seenBowl]];
const SUAD = [[B.suad], [B.suadLoop, B.suadBowl]];
// Slice 10G: stem first (her workbook), then the body; also stem and body in
// one go, and the old order (body first), which she may have learned.
const TOE = [[B.toeStem, B.toeBody], [B.toeOne], [B.toeBody, B.toeStem]];
const AIN = [[B.ain], [B.ainHead, B.ainTail]];

// Slice 5T: the calligraphy sheet's proportions. Per family, the letter is made
// `sx` times as wide and its part above the baseline `sy` times as tall; tails
// below the baseline keep their depth. Measured on the sheet against the
// alif's height (docs/screenshots/slice-5t/urdu-proportions.md):
//   ب family  1.63 wide (was 0.90), 0.45 tall (0.58)     د family 0.82 wide (0.43), 0.41 tall (0.57)
//   ج family  1.03 wide (0.78), 0.72 tall (0.51)          س ش      1.84 wide (1.25), 0.65 tall (0.48)
//   ص ض       1.9 wide (1.39), 0.97 tall (0.50)           ع غ      1.08 wide (0.76), 0.74 tall (0.66)
//   ق 1.58 wide (0.76)  ف 1.8 wide (1.01)  ک گ about 1.85 wide (0.87)  ل 1.1 wide (0.62)
//   ط ظ 0.66 wide (0.48)  ن 0.53 wide (0.65), 0.18 tall (0.45)  ے 1.3 wide (0.98)
// A height is capped where it would rise past the blue line (ج خ ص ض ع غ).
export const SHEET = {
  be: { ids: ['ur-be', 'ur-pe', 'ur-te', 'ur-tte', 'ur-se'], sx: 1.8, sy: 0.78 },
  dal: { ids: ['ur-dal', 'ur-ddal', 'ur-zal'], sx: 1.9, sy: 0.72 },
  jeem: { ids: ['ur-jeem', 'ur-che', 'ur-bari-he', 'ur-khe'], sx: 1.32, sy: 1.3 },
  seen: { ids: ['ur-seen', 'ur-sheen'], sx: 1.47, sy: 1.35 },
  suad: { ids: ['ur-suad', 'ur-zuad'], sx: 1.37, sy: 1.29 },
  ain: { ids: ['ur-ain', 'ur-ghain'], sx: 1.42, sy: 1.1 },
  qaf: { ids: ['ur-qaf'], sx: 2.0, sy: 1 },
  fe: { ids: ['ur-fe'], sx: 1.8, sy: 1 },
  kaf: { ids: ['ur-kaf', 'ur-gaf'], sx: 2.1, sy: 1 },
  lam: { ids: ['ur-lam'], sx: 1.75, sy: 1 },
  toe: { ids: ['ur-toe', 'ur-zoe'], sx: 1.3, sy: 1 },
  noon: { ids: ['ur-noon'], sx: 0.85, sy: 0.5 },
  bariYe: { ids: ['ur-bari-ye'], sx: 1.33, sy: 1 },
};
function proportioned(id, glyph) {
  const f = Object.values(SHEET).find((e) => e.ids.includes(id));
  if (!f) return glyph;
  const pt = ([x, y]) => [x * f.sx, y < 1 ? 1 - (1 - y) * f.sy : y];
  const walk = (v, map, inMark = false) => {
    if (Array.isArray(v)) return v.length === 2 && typeof v[0] === 'number' ? map(v) : v.map((x) => walk(x, map, inMark));
    if (v && typeof v === 'object') {
      // A small mark (the little ṭ) keeps its shape: it only moves with its first point.
      if (v.kind === 'mark' && !inMark) {
        const first = v.pieces[0].points[0];
        const [nx, ny] = pt(first);
        return walk(v, ([x, y]) => [x + nx - first[0], y + ny - first[1]], true);
      }
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ['part', 'from', 'to', 'kind', 'type', 'letter'].includes(k) ? x : walk(x, map, inMark)]));
    }
    return v;
  };
  return walk(glyph, pt);
}

// All 39 letters (Slice 10B), keyed by their ASCII ids (src/session.js URDU), in qaida order.
// Several dots are listed right to left, the lower ones before a dot above them;
// she may tap them in any order (wired in Slice 10D).
export const URDU_GLYPHS = Object.fromEntries(Object.entries({
  // Slice 5T: Urdu on ruled paper, after a Pakistani calligraphy school's sheet.
  // The blue line (0) is the top of the tall letters (ا آ ل ط ظ ک گ), the
  // green line (1) the baseline; a short body such as ب reaches about halfway.
  // آ alif madd (Slice 5T, as in her workbook): the madd just inside the row's
  // top line (the alif line), then the alif from just under it down to the grass line.
  'ur-alif-madd': { letter: 'آ', strokes: [
    stroke('alif', null, 'grass', line([0.18, 0.34], [0.18, 1])), // just clear of the madd's tap ring (its start dot and the ring never overlap)
    mark('madd', curve([0.36, 0.05], [0.27, 0.1], [0.17, 0.1], [0.08, 0.07], [0, 0.12])),
  ] },
  // ا alif: one stroke, from the alif line straight down to the grass line (Slice 5T; 10G: from the band's top).
  'ur-alif': { letter: 'ا', strokes: [stroke('alif', null, 'grass', line([0.197, 0], [0.197, 1]))] },
  'ur-be': { letter: 'ب', ...withMarks([[B.be]], d(0.56, 1.204)) },
  'ur-pe': { letter: 'پ', ...withMarks([[B.be]], d(0.684, 1.154), d(0.471, 1.173), d(0.581, 1.283)) },
  'ur-te': { letter: 'ت', ...withMarks([[B.be]], d(0.645, 0.68), d(0.42, 0.7)) },
  'ur-tte': { letter: 'ٹ', ...withMarks([[B.be]], tMark()) },
  'ur-se': { letter: 'ث', ...withMarks([[B.be]], d(0.651, 0.7), d(0.437, 0.72), d(0.545, 0.586)) },
  'ur-jeem': { letter: 'ج', ...withMarks(JEEM, d(0.554, 0.86)) },
  'ur-che': { letter: 'چ', ...withMarks(JEEM, d(0.662, 0.8), d(0.449, 0.82), d(0.559, 0.93)) },
  'ur-bari-he': { letter: 'ح', ...withMarks(JEEM) },
  'ur-khe': { letter: 'خ', ...withMarks(JEEM, d(0.501, 0.237)) },
  'ur-dal': { letter: 'د', ...withMarks([[B.dal]]) },
  'ur-ddal': { letter: 'ڈ', ...withMarks([[B.dal]], tMark(-0.216, -0.192)) },
  'ur-zal': { letter: 'ذ', ...withMarks([[B.dal]], d(0.319, 0.213)) },
  'ur-re': { letter: 'ر', ...withMarks([[B.re]]) },
  'ur-rre': { letter: 'ڑ', ...withMarks([[B.re]], tMark(-0.238, -0.101)) },
  'ur-ze': { letter: 'ز', ...withMarks([[B.re]], d(0.297, 0.304)) },
  'ur-zhe': { letter: 'ژ', ...withMarks([[B.re]], d(0.412, 0.325), d(0.199, 0.344), d(0.307, 0.211)) },
  'ur-seen': { letter: 'س', ...withMarks(SEEN) },
  'ur-sheen': { letter: 'ش', ...withMarks(SEEN, d(1.178, 0.429), d(0.965, 0.449), d(1.073, 0.315)) },
  'ur-suad': { letter: 'ص', ...withMarks(SUAD) },
  'ur-zuad': { letter: 'ض', ...withMarks(SUAD, d(1.077, 0.23)) },
  'ur-toe': { letter: 'ط', ...withMarks(TOE) },
  'ur-zoe': { letter: 'ظ', ...withMarks(TOE, d(0.62, 0.56)) },
  'ur-ain': { letter: 'ع', ...withMarks(AIN) },
  'ur-ghain': { letter: 'غ', ...withMarks(AIN, d(0.332, 0.1)) },
  'ur-fe': { letter: 'ف', ...withMarks([[body('loop and body', U.feLoop, U.feBody)], [body('loop', U.feLoop), body('body', U.feBody)]], d(0.914, 0.095)) },
  'ur-qaf': { letter: 'ق', ...withMarks([[body('loop and bowl', U.qafLoop, U.qafBowl)], [body('loop', U.qafLoop), body('bowl', U.qafBowl)]], d(0.709, 0.315), d(0.484, 0.336)) },
  // ک گ (Slice 10G, as in her workbook): from where the slant meets the body,
  // down and along the grass line, then the slant (and گ's top slant); the old
  // order (slant and body in one go) stays accepted.
  'ur-kaf': { letter: 'ک', ...withMarks([[B.kafBody, B.kafSlant], [B.kaf]]) },
  'ur-gaf': { letter: 'گ', ...withMarks([[B.kafBody, B.kafSlant, B.gafTop], [B.kaf, B.gafTop]]) },
  // ل lam: from the alif line (Slice 5T; 10G: the band's top line) down, round
  // the bowl below the grass, up to the left tip.
  'ur-lam': { letter: 'ل', strokes: [stroke('body', null, null, curve([0.66, 0], [0.68, 0.5], [0.71, 0.72], [0.74, 0.95], [0.72, 1.12], [0.62, 1.25], [0.42, 1.33], [0.25, 1.3], [0.14, 1.18], [0.12, 1.03], [0.15, 0.92]))] },
  'ur-meem': { letter: 'م', ...withMarks([[body('head and tail', ...U.meemHead, U.meemTail)], [body('head', ...U.meemHead), body('tail', U.meemTail)]]) },
  // ن noon: from the right tip, down round the deep bowl, up to the left tip; then the dot above.
  'ur-noon': { letter: 'ن', strokes: [
    body('body', curve([0.705, 0.69], [0.755, 0.9], [0.765, 1.07], [0.69, 1.24], [0.52, 1.34], [0.36, 1.37], [0.21, 1.32], [0.13, 1.17], [0.12, 1.02], [0.145, 0.94])),
    d(0.405, 0.55),
  ] },
  // و wao: the round head from its bottom, round to the left, up over the top, and down its right side into the tail curving left.
  'ur-wao': { letter: 'و', strokes: [body('head and tail', curve([0.55, 0.88], [0.4, 0.935], [0.25, 0.88], [0.2, 0.75], [0.26, 0.6], [0.39, 0.555], [0.52, 0.63], [0.585, 0.8], [0.58, 0.98], [0.5, 1.14], [0.36, 1.255], [0.19, 1.27], [0.06, 1.2]))] },
  // ہ chhoti he: from the small tip at the top, round to the right, down, and back along the grass line to close the loop.
  'ur-chhoti-he': { letter: 'ہ', strokes: [body('loop', curve([0.26, 0.41], [0.35, 0.47], [0.45, 0.57], [0.51, 0.7], [0.49, 0.83], [0.42, 0.93], [0.29, 0.97], [0.17, 0.93], [0.12, 0.8], [0.16, 0.67], [0.26, 0.57], [0.36, 0.5]))] },
  'ur-do-chashmi-he': { letter: 'ھ', ...withMarks([[body('eyes and tail', U.heRight, U.heLeft)], [body('right eye', U.heRight), body('left eye, tail', U.heLeft)]]) },
  'ur-hamza': { letter: 'ء', ...withMarks([[body('head and bar', U.hamzaHead, U.hamzaBar)], [body('head', U.hamzaHead), body('bar', U.hamzaBar)]]) },
  // ی chhoti ye: from the top right, curving down to the left, back right, round the deep bowl, up to the left tip.
  'ur-chhoti-ye': { letter: 'ی', strokes: [body('body', curve([0.84, 0.62], [0.79, 0.535], [0.7, 0.51], [0.58, 0.59], [0.5, 0.72], [0.49, 0.86], [0.58, 0.945], [0.75, 0.985], [0.83, 1.07], [0.81, 1.19], [0.66, 1.3], [0.42, 1.37], [0.25, 1.35], [0.15, 1.25], [0.12, 1.1], [0.14, 0.95]))] },
  // ے bari ye: from the top right down to the left (a corner on the grass
  // line), then the long sweep back to the right, ending in a point.
  'ur-bari-ye': { letter: 'ے', strokes: [
    body('body',
      curve([0.537, 0.55], [0.427, 0.68], [0.227, 0.745], [0.147, 0.81], [0.122, 0.91]),
      curve([0.122, 0.91], [0.257, 0.96], [0.597, 0.985], [0.897, 0.965], [1.107, 0.84])),
  ] },
}).map(([id, g]) => [id, atMargin(proportioned(id, g))]));

// Slice 10D: the Urdu letters are in the app: `npm run glyphs` writes their files.
Object.assign(GLYPHS, URDU_GLYPHS);
