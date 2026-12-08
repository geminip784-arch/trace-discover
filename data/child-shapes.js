// data/child-shapes.js — extra shapes for the copy-it round's recognizer
// (Slice 5J part 2). Each is a letter as a 4-year-old writes it, crudely but
// recognizably: M with its middle point stopping above the grass line, N with
// a short diagonal, W with a shallow middle, B with uneven bumps.
//
// They are only templates for shape judging (src/copy.js). They are never a
// track, a start dot, a stroke plan or the model card, and Jugnu never draws
// them: she always sees the model letter. A copy nearest a child shape is
// judged against it, part by part, as against the model.
//
// Line units, like data/glyphs.js: y = 0 sky line, 0.5 fence, 1 grass line.
// Stroke order and direction make no difference to $P; parts are named for the
// parent-facing lines ("Almost! The right leg is missing").

const m = 0.08;   // left margin (the stem)
const std = 0.72; // right edge of a standard letter
const wid = 0.92; // right edge of M and W
const mid = (m + wid) / 2;

// Straight lines through the key points.
const line = (...points) => points;
// Part of a circle or ellipse, from angle a0 to a1 (degrees on screen: 0 right, 90 down).
function arc(cx, cy, rx, ry, a0, a1, step = 6) {
  const n = Math.max(8, Math.ceil(Math.abs(a1 - a0) / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
}
const part = (name, points) => ({ part: name, points });

// M: the middle point stops at `d` (the model's reaches the grass line, 1).
const shallowM = (d) => [
  part('stem', line([m, 0], [m, 1])),
  part('first slant', line([m, 0], [mid, d])),
  part('second slant', line([mid, d], [wid, 0])),
  part('right stem', line([wid, 0], [wid, 1])),
];

// Lowercase m and w (Slice 9A): radius of m's arches and the left edge.
const lr = 0.21;

// ط and ظ as they were before Slice 10G (stem from the sky line, loop up to the fence).
// Slice 5T: ا آ ل ط ظ as they were from Slice 10G to 5T (from the band's top
// line; آ with its madd on it): also `legacy`, so she is never marked wrong for them.
const BAND_TOE = [
  part('stem', [[0.08, 0.5], [0.081, 0.557], [0.083, 0.613], [0.084, 0.67], [0.085, 0.727], [0.087, 0.784], [0.088, 0.84], [0.089, 0.897], [0.09, 0.935]]),
  part('body', [[0.09, 0.935], [0.214, 0.971], [0.344, 0.968], [0.47, 0.939], [0.56, 0.848], [0.483, 0.758], [0.355, 0.738], [0.229, 0.766], [0.127, 0.846], [0.1, 0.88]]),
];
const OLD_TOE = [
  part('body', [[0.08, 0.85], [0.229, 0.933], [0.395, 0.971], [0.566, 0.973], [0.736, 0.964], [0.897, 0.913], [1.011, 0.787], [1.014, 0.628], [0.88, 0.527], [0.712, 0.508], [0.554, 0.568], [0.434, 0.689], [0.331, 0.825], [0.29, 0.9]]),
  part('stem', [[0.35, 0], [0.363, 0.196], [0.376, 0.391], [0.389, 0.587], [0.4, 0.75]]),
];

export const CHILD_SHAPES = {
  M: [
    { name: 'middle at 0.6', strokes: shallowM(0.6) },
    { name: 'middle at 0.72', strokes: shallowM(0.72) },
    // Legs splayed out like a tent (the tops 0.08 in from the feet), the middle
    // point at 0.6. More splay than 0.08 lets the right leg stand in for a
    // missing second slant (tests/crude.test.js).
    { name: 'splayed, middle at 0.6', strokes: [
      part('stem', line([m + 0.08, 0], [m, 1])),
      part('first slant', line([m + 0.08, 0], [mid, 0.6])),
      part('second slant', line([mid, 0.6], [wid - 0.08, 0])),
      part('right stem', line([wid - 0.08, 0], [wid, 1])),
    ] },
  ],
  N: [
    // The diagonal stops at 0.8, and the right side goes up from there, short of the sky line.
    { name: 'short diagonal and right side', strokes: [
      part('stem', line([m, 0], [m, 1])),
      part('slant', line([m, 0], [std, 0.8])),
      part('right side', line([std, 0.8], [std, 0.12])),
    ] },
  ],
  W: [
    // The middle peak comes down only to 0.4.
    { name: 'middle at 0.4', strokes: [
      part('first V', line([m, 0], [0.29, 1], [mid, 0.4])),
      part('second V', line([mid, 0.4], [0.71, 1], [wid, 0])),
    ] },
  ],
  // Lowercase (Slice 9A). An m with pointed tops, like a small zigzag from the
  // grass line; a w with round bottoms, like two u's. Children write both, and
  // they make an m turned upside down read as w, and a w turned upside down as m.
  m: [
    { name: 'pointed tops', strokes: [
      part('first arch', line([m, 1], [m + lr, 0.5], [m + 2 * lr, 1])),
      part('second arch', line([m + 2 * lr, 1], [m + 3 * lr, 0.5], [m + 4 * lr, 1])),
    ] },
  ],
  w: [
    { name: 'round bottoms', strokes: [
      part('first V', [...line([m, 0.5], [m, 1 - lr]), ...arc(m + lr, 1 - lr, lr, lr, 180, 0), ...line([m + 2 * lr, 1 - lr], [m + 2 * lr, 0.5])]),
      part('second V', [...line([m + 2 * lr, 0.5], [m + 2 * lr, 1 - lr]), ...arc(m + 3 * lr, 1 - lr, lr, lr, 180, 0), ...line([m + 4 * lr, 1 - lr], [m + 4 * lr, 0.5])]),
    ] },
  ],
  B: [
    // A small top bump down to 0.42, a big bottom bump below it.
    { name: 'small top bump, big bottom bump', strokes: [
      part('stem', line([m, 0], [m, 1])),
      part('top bump', [...line([m, 0], [0.3, 0]), ...arc(0.3, 0.21, 0.21, 0.21, -90, 90), ...line([0.3, 0.42], [m, 0.42])]),
      part('bottom bump', [...line([m, 0.42], [0.42, 0.42]), ...arc(0.42, 0.71, 0.29, 0.29, -90, 90), ...line([0.42, 1], [m, 1])]),
    ] },
  ],
  // Slice 5U: accepted forms. Common ways children are taught or write these,
  // other than the model (`alt: true`): a fair reading never lets one of them
  // win over a character whose every part she drew (src/copy.js rivalBeats).
  // Jugnu's model and demonstrations stay as they are.
  r: [
    // The arch short (a third of the model's), from part-way up the stick.
    { name: 'short arch', alt: true, strokes: [
      part('stick', line([m, 0.5], [m, 1])),
      part('shoulder', arc(0.21, 0.72, 0.13, 0.19, 180, 305)),
    ] },
    // The stick up past the fence line (toward the sky line), the arch as the model's.
    { name: 'tall stick', alt: true, strokes: [
      part('stick', line([m, 0.32], [m, 1])),
      part('shoulder', arc(0.29, 0.75, 0.21, 0.24, 180, 315)),
    ] },
  ],
  y: [
    // Rounded: a u with a tail (the right arm runs on down and curls left).
    { name: 'rounded, like u with a tail', alt: true, strokes: [
      part('left arm', [...line([m, 0.5], [m, 0.78]), ...arc(0.33, 0.78, 0.25, 0.22, 180, 90)]),
      part('right arm and tail', [...line([0.58, 0.5], [0.58, 1.28]), ...arc(0.36, 1.28, 0.22, 0.2, 0, 150)]),
    ] },
  ],
  4: [
    // Open at the top: down and across (an L), then the long stem.
    { name: 'open, slanted', alt: true, strokes: [
      part('slant', line([0.3, 0], [m, 0.68])),
      part('bar', line([m, 0.68], [0.6, 0.68])),
      part('stem', line([0.46, 0.3], [0.46, 1])),
    ] },
    { name: 'open, upright', alt: true, strokes: [
      part('slant', line([m, 0], [m, 0.68])),
      part('bar', line([m, 0.68], [0.6, 0.68])),
      part('stem', line([0.46, 0], [0.46, 1])),
    ] },
  ],
  1: [
    // A plain stick, no flag.
    { name: 'plain stick', alt: true, strokes: [part('stem', line([0.3, 0], [0.3, 1]))] },
  ],
  J: [
    // With a bar on top.
    { name: 'with a top bar', alt: true, strokes: [
      part('top bar', line([0.36, 0], [0.8, 0])),
      part('hook', [...line([0.58, 0], [0.58, 0.75]), ...arc(0.33, 0.75, 0.25, 0.24, 0, 180)]),
    ] },
  ],
  I: [
    // With bars on top and bottom.
    { name: 'with bars', alt: true, strokes: [
      part('top bar', line([-0.14, 0], [0.3, 0])),
      part('stem', line([m, 0], [m, 1])),
      part('bottom bar', line([-0.14, 1], [0.3, 1])),
    ] },
  ],
  // Urdu (Slice 10G). Her school workbook writes ا ل and ط's stem from the
  // band's top line, and آ with a short alif; the app's letters followed it.
  // Before that they were twice as tall, and she may have learned them so:
  // the old tall shapes stay templates (`legacy`), and a copy that size is not
  // too big. Old ط's body began at a little left foot; its stem was apart.
  'ur-alif': [
    { name: 'tall, from the sky line', legacy: true, strokes: [
      part('alif', [[0.08, 0], [0.08, 0.25], [0.08, 0.5], [0.08, 0.75], [0.08, 1]]),
    ] },
    { name: "from the band's top line", legacy: true, strokes: [
      part('alif', [[0.08, 0.5], [0.08, 0.565], [0.08, 0.63], [0.08, 0.696], [0.08, 0.761], [0.08, 0.826], [0.08, 0.891], [0.08, 0.957], [0.08, 1]]),
    ] },
  ],
  'ur-alif-madd': [
    { name: 'tall alif', legacy: true, strokes: [
      part('alif', [[0.26, 0.24], [0.26, 0.43], [0.26, 0.62], [0.26, 0.81], [0.26, 1]]),
    ] },
    { name: "short alif, madd on the top line", legacy: true, strokes: [
      part('alif', [[0.26, 0.68], [0.26, 0.722], [0.26, 0.763], [0.26, 0.805], [0.26, 0.847], [0.26, 0.889], [0.26, 0.93], [0.26, 0.972], [0.26, 1]]),
    ] },
  ],
  'ur-lam': [
    { name: 'tall, from the sky line', legacy: true, strokes: [
      part('body', [[0.626, 0], [0.64, 0.172], [0.655, 0.344], [0.67, 0.516], [0.684, 0.689], [0.699, 0.861], [0.699, 1.033], [0.639, 1.192], [0.503, 1.295], [0.335, 1.331], [0.175, 1.275], [0.086, 1.131], [0.098, 0.961], [0.111, 0.92]]),
    ] },
    { name: "from the band's top line", legacy: true, strokes: [
      part('body', [[0.641, 0.5], [0.658, 0.627], [0.676, 0.753], [0.696, 0.879], [0.701, 1.007], [0.676, 1.131], [0.601, 1.233], [0.493, 1.299], [0.37, 1.331], [0.244, 1.315], [0.141, 1.241], [0.085, 1.128], [0.086, 1.001], [0.111, 0.92]]),
    ] },
  ],
  'ur-toe': [{ name: 'tall stem, high loop', legacy: true, strokes: OLD_TOE }, { name: 'stem from the band', legacy: true, strokes: BAND_TOE }],
  'ur-zoe': [{ name: 'tall stem, high loop', legacy: true, strokes: OLD_TOE }, { name: 'stem from the band', legacy: true, strokes: BAND_TOE }],
};
