// data/boards.js — written by `npm run art` (tools/art.js, Slice A2). Do not edit by hand.
// The practice pages' clay boards: each picture, its size, and, as shares of
// the picture ([x, y, w, h]), the writing surface (measured inside the frame)
// and the frame round it. WALL: the classroom wall in room-learn, the colour
// round a board. SWATCHES: the clay swatches (the middle 80% of each).

export const BOARD_ART = {
  "chalk": {
    "file": "assets/art/boards/board-chalk.webp",
    "width": 1920,
    "height": 1051,
    "surface": [
      0.1219,
      0.137,
      0.7625,
      0.6955
    ],
    "frame": [
      0.0563,
      0.0304,
      0.9068,
      0.9696
    ]
  },
  "paper": {
    "file": "assets/art/boards/board-paper.webp",
    "width": 1920,
    "height": 1051,
    "surface": [
      0.1229,
      0.1361,
      0.7641,
      0.7326
    ],
    "frame": [
      0.0563,
      0.0304,
      0.9063,
      0.9696
    ]
  },
  "takhti": {
    "file": "assets/art/boards/board-takhti.webp",
    "width": 1920,
    "height": 1080,
    "surface": [
      0.2198,
      0.187,
      0.6458,
      0.6315
    ],
    "frame": [
      0.0547,
      0.1352,
      0.8427,
      0.7352
    ]
  }
};

export const WALL = "#e5d7c6";

export const SWATCHES = {
  "cream": "assets/art/swatches/swatch-cream.webp",
  "honey": "assets/art/swatches/swatch-honey.webp",
  "blue": "assets/art/swatches/swatch-blue.webp",
  "yellow": "assets/art/swatches/swatch-yellow.webp",
  "red": "assets/art/swatches/swatch-red.webp",
  "green": "assets/art/swatches/swatch-green.webp"
};
