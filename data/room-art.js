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

export const ROOM_ART = {
  learn: {
    full: 'room-learn.png.jpg', empty: 'inside-learn.png.jpg', backdrop: 'assets/art/backdrops/room-learn.webp',
    objects: [
      { id: 'blackboard', box: [0.13, 0.15, 0.515, 0.67], via: 'both', near: 10 },
      { id: 'takhti', box: [0.535, 0.38, 0.666, 0.735], via: 'diff' },
      { id: 'abacus', box: [0.666, 0.49, 0.815, 0.735], via: 'diff', cut: [[0.666, 0.49, 0.6775, 0.703], [0.8015, 0.49, 0.815, 0.703]] },
      { id: 'shapes', box: [0.24, 0.73, 0.458, 0.985], via: 'model' },
      { id: 'parrot', box: [0.447, 0.62, 0.53, 0.995], via: 'model' },
    ],
    decor: [
      { id: 'blocks', box: [0.05, 0.74, 0.235, 0.96] },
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
    full: 'room-explore.png.jpg', empty: 'inside-explore.jpg', backdrop: 'assets/art/backdrops/room-explore.webp',
    objects: [
      { id: 'frame', box: [0.29, 0.09, 0.71, 0.6], via: 'diff', open: 6 },
      { id: 'globe', box: [0.06, 0.42, 0.23, 0.83], via: 'diff' },
      // The rolled map is painted in both pictures: the model finds it in its box.
      { id: 'map', box: [0.795, 0.48, 0.895, 0.8], via: 'model' },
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

// The four place pictures for the home screen, cut out whole by the model.
export const PLACE_ART = {
  learn: 'place-learn.png.jpg',
  play: 'place-play.png.jpg',
  explore: 'place-explore.png.jpg',
  deen: 'place-mydeen.png.jpg',
};

// Output: every room picture is 1920 wide (the backdrops' width). The places
// are cut out at most PLACE_PX on their long side. Quality: WebP.
export const ROOM_OUT = { dir: 'assets/rooms', width: 1920, placePx: 560, quality: 80, alphaQuality: 90, cell: 8 };
