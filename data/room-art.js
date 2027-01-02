// data/room-art.js — the list `npm run art:rooms` works from (Slice H2). Dev only:
// the app reads what it writes, data/rooms.js, never this file.
//
// Each room is the full room picture (the objects painted in, with their light
// and contact shadows) and its empty layer, the picture the room was painted
// from. The objects she can tap are cut out of the full room, by the
// difference between the two (`diff`), or, where an object is the same brown
// as the floor or is painted in both pictures, by the cut-out model inside its
// box (`model`). `box`: [x0, y0, x1, y1] as shares of the picture; a pixel
// belongs to the first object whose box holds it. `noGreen`: leave out green
// clay (the My Deen bushes moved between the two pictures). `open`: the
// opening radius that trims thin slivers of wall off the edges (px at 1920).
// `cut`: boxes left out of the object (a strip of wall shadow beside it).
// `both`: the model's object, kept only near what the difference found (`near` px):
// for a big flat object whose soft wall shadow the difference would keep.
// Decor is already in the empty layer: it gets only a tap area, an ellipse
// `box`, and is never cut out (a tap gives a sound and a sparkle; it never moves).

// `also`: parts (as `poly`'s, below) added by hand to what the difference found, where
// the object is the same colour as the wall behind it. `keep`: [x, y, w, h] px, the part that must be
// whole on screen and clear of the corner buttons (src/rooms.js keepOf), else all of it. `inlay`: a picture laid into the
// object's cut-out: { file (art/incoming), box: [x, y, w, h] px of the 1920-wide picture, r }, or a list of
// them; `from`: only that part of the file, [x, y, w, h] px at 1920 wide.

import { WORLD_SHAPES } from './world-shapes.js';

export const ROOM_ART = {
  learn: {
    // PR B: the new room-learn.jpg (the parrot gone; a child's desk with a blank
    // name plate and a red pencil, in front of the bench). Boxes measured on it.
    // The desk comes last, drawn on top: it stands in front (the takhti's cut
    // leaves the name plate's corner to it). The takhti and the abacus stop at the bench top (the bench is
    // no object). `poly`: traced by hand (below).
    full: 'room-learn.jpg', empty: 'inside-learn.png.jpg', backdrop: 'assets/art/backdrops/room-learn.webp',
    objects: [
      { id: 'blackboard', box: [0.13, 0.15, 0.515, 0.67], via: 'both', near: 10 },
      { id: 'takhti', box: [0.543, 0.385, 0.672, 0.728], via: 'model', cut: [[0.543, 0.634, 0.58, 0.728]] }, // the cut: the name plate's corner, in front
      { id: 'abacus', box: [0.674, 0.49, 0.827, 0.728], via: 'diff', cut: [[0.674, 0.49, 0.684, 0.7], [0.815, 0.49, 0.827, 0.7]] },
      { id: 'shapes', box: [0.25, 0.745, 0.41, 0.975], via: 'model', open: 5, cut: [[0.38, 0.745, 0.41, 0.865]] },
      // The desk is the same honey clay as the bench and the floor behind it:
      // neither the difference nor the model can tell them apart, so it is
      // traced (px of the 1920-wide picture): the name plate and its feet, the
      // pencil, the top, the two front legs and the back legs peeking out. The
      // bench's leg between the desk's legs (x 1054 to 1105) is left out.
      { id: 'desk', via: 'poly', parts: [
        { rect: [867, 672, 1111, 798], r: 20 },                 // the name plate
        { rect: [893, 786, 923, 816], r: 6 }, { rect: [1053, 786, 1082, 816], r: 6 }, // its feet
        { poly: [[1104, 818], [1116, 807], [1182, 795], [1192, 801], [1192, 813], [1120, 826]] }, // the pencil
        { poly: [[770, 797], [1245, 796], [1268, 803], [1281, 818], [1286, 840], [1286, 885], [1278, 898], [1262, 905], [755, 905], [742, 898], [736, 885], [736, 840], [741, 818], [752, 804]] }, // the top
        { rect: [781, 900, 852, 1046], r: 4 },                  // the front legs (to 5 px above the picture's edge, so the room still fills the screen)
        { rect: [1171, 900, 1243, 1046], r: 4 },
        { poly: [[850, 900], [868, 900], [868, 1028], [851, 1031]] },   // the back legs, peeking
        { poly: [[1156, 900], [1172, 900], [1172, 1030], [1157, 1027]] },
      ] },
      // The toy blocks: the flip books' door. Traced, front left, back left, back right, and the
      // one on top. `keep`: only the right-hand pair must stay clear of the music button.
      { id: 'blocks', via: 'poly', keep: [264, 784, 180, 204], parts: [
        { poly: [[97, 924], [104, 912], [143, 902], [230, 902], [241, 906], [246, 918], [246, 1000], [236, 1008], [186, 1020], [108, 1018], [99, 1008]] },
        { poly: [[185, 899], [190, 891], [222, 882], [319, 884], [320, 976], [312, 984], [250, 996], [240, 990]] },
        { poly: [[318, 888], [372, 880], [394, 876], [434, 884], [443, 895], [443, 971], [436, 979], [358, 986], [320, 974]] },
        { poly: [[276, 785], [360, 785], [371, 795], [373, 878], [363, 890], [276, 891], [266, 882], [264, 797]] },
      ] },
    ],
    decor: [
      { id: 'flowers', box: [0.82, 0.68, 0.93, 0.94] },
    ],
  },
  play: {
    full: 'room-play.png.jpg', empty: 'inside-play.png.jpg', backdrop: 'assets/art/backdrops/room-play.webp',
    objects: [
      { id: 'chest', box: [0.19, 0.43, 0.42, 0.88], via: 'both', near: 6 },
      { id: 'easel', box: [0.42, 0.18, 0.59, 0.75], via: 'model' },
      { id: 'storybook', box: [0.59, 0.52, 0.84, 0.88], via: 'model' },
    ],
    decor: [
      { id: 'slide', box: [0.0, 0.14, 0.2, 0.64] },
      { id: 'swing', box: [0.81, 0.0, 1.0, 0.6] },
      { id: 'ball-red', box: [0.025, 0.78, 0.115, 0.94] },
      { id: 'ball-blue', box: [0.885, 0.79, 0.975, 0.95] },
    ],
  },
  explore: {
    full: 'room-explore-shelf-2.jpg', empty: 'inside-explore.jpg', backdrop: 'assets/art/backdrops/room-explore-shelf-2.webp',
    objects: [
      // The board shows the clay world map (board-world.jpg: world-table.jpg's sea and land,
      // its sea carried on to the board's edges), under the rim's own soft shadow.
      { id: 'frame', box: [0.29, 0.09, 0.71, 0.6], via: 'diff', open: 6, inlay: { file: 'board-world.jpg', box: [622, 150, 686, 417], r: 22 } },
      // The sphere's right side is as green and blue as the wall, and the stand's leg as brown as
      // the skirting board: both are added by hand.
      { id: 'globe', box: [0.06, 0.42, 0.23, 0.83], via: 'diff', also: [{ rect: [152, 474, 425, 747], r: 137 }, { poly: [[283, 755], [320, 755], [322, 832], [280, 832]] }] },
      // The rolled map is painted in both pictures: the model finds it in its box.
      { id: 'map', box: [0.795, 0.48, 0.895, 0.8], via: 'model' },
      // The everyday shelf under the board, as brown as the floor it stands on: traced. The
      // week's train runs through its top row, a third in each cubby; three skies stand in the
      // first cubby under it, the weather in the next and two seasons' trees in the last.
      { id: 'shelf', via: 'poly', parts: [{ poly: [[568, 654], [594, 630], [1325, 630], [1351, 654], [1351, 996], [1343, 1003], [576, 1003], [568, 996]] }], inlay: [
        { file: 'week-train.jpg', from: [60, 478, 554, 289], box: [602, 686, 219, 114], r: 16 },
        { file: 'week-train.jpg', from: [690, 478, 554, 289], box: [851, 686, 219, 114], r: 16 },
        { file: 'week-train.jpg', from: [1320, 478, 554, 289], box: [1100, 686, 219, 114], r: 16 },
        { art: 'sky-noon', box: [613, 850, 64, 93] },
        { art: 'sky-sunset', box: [680, 850, 64, 93] },
        { art: 'sky-night', box: [747, 850, 64, 93] },
        { art: 'sun', dir: 'objects', box: [962, 850, 88, 88] },
        { art: 'weather-rain', dir: 'objects', box: [870, 850, 86, 94] },
        { art: 'season-spring', box: [1123, 846, 82, 99] },
        { art: 'season-autumn', box: [1217, 846, 82, 99] },
      ] },
    ],
    decor: [
      { id: 'window', box: [0.885, 0.17, 0.985, 0.48] },
      { id: 'rug', box: [0.0, 0.83, 0.33, 1.0] },
    ],
  },
  deen: {
    full: 'room-mydeen.jpg', empty: 'mydeen-base.jpg', backdrop: 'assets/art/backdrops/room-mydeen.webp',
    objects: [
      { id: 'arch', box: [0.02, 0.15, 0.267, 0.81], via: 'model', noGreen: true, cut: [[0.102, 0.46, 0.2, 0.515]] },
      { id: 'mat', box: [0.37, 0.71, 0.63, 0.92], via: 'both', near: 16, noGreen: true },
      { id: 'rehal', box: [0.63, 0.57, 0.82, 0.83], via: 'diff', noGreen: true },
      { id: 'lantern', box: [0.86, 0.22, 0.96, 0.49], via: 'diff', noGreen: true },
    ],
    decor: [
      { id: 'bush-left', box: [0.06, 0.58, 0.2, 0.72] },
      { id: 'bush-right', box: [0.8, 0.57, 0.93, 0.71] },
    ],
  },
};

// Output: every room picture is 1920 wide (the backdrops' width). Quality: WebP.
// (PR B: the four place pictures, cut out of their own tiles, are gone: the
// home's objects are cut out of the home painting, HOME_SCENE below.)
export const ROOM_OUT = { dir: 'assets/rooms', width: 1920, quality: 80, alphaQuality: 90, cell: 8 };

// PR B: the home, one painting (home-scene) with five objects, and the same
// painting without them (home-empty). Each object is cut out the same way as
// a room's: `both` keeps the model's object only where the difference also
// found it, so the path pieces and the sandbox that also changed between the
// two pictures stay out. `holes`: keep the holes the model would fill (the
// grass seen through the swing frame); its tap shape is still whole.
// `npm run art:rooms` writes HOME_ART in data/rooms.js.
export const HOME_SCENE = {
  full: 'home-scene.jpg', empty: 'home-empty.jpg', backdrop: 'assets/art/backdrops/home-scene.webp',
  objects: [
    { id: 'learn', box: [0.055, 0.15, 0.274, 0.585], via: 'both', near: 10 },
    { id: 'play', box: [0.275, 0.3, 0.5, 0.6], via: 'both', near: 6, holes: true },
    { id: 'explore', box: [0.555, 0.33, 0.735, 0.715], via: 'both', near: 10 },
    { id: 'deen', box: [0.735, 0.19, 0.9, 0.475], via: 'both', near: 10 },
    { id: 'today', box: [0.805, 0.435, 0.965, 0.925], via: 'both', near: 10, holes: true },
  ],
  decor: [],
};

// The world map behind the Explore room's board: one painting, its seven continents
// cut out along their traced outlines (data/world-shapes.js), so each can glow and take
// a tap by its own shape. Nothing is painted in, so `full` and `empty` are the same
// picture. `npm run art:rooms` writes WORLD_ART in data/rooms.js.
export const WORLD_MAP = {
  full: 'world-table.jpg', empty: 'world-table.jpg', backdrop: 'assets/art/backdrops/world-table.webp',
  objects: Object.entries(WORLD_SHAPES).map(([id, outlines]) => ({ id, via: 'poly', parts: outlines.map((poly) => ({ poly })) })),
  decor: [],
};
