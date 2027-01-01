// data/art-assets.js — every production picture, from raw file to app asset (Slice A1).
// `npm run art` (tools/art.js) reads this list, cuts art/incoming/ into
// assets/art/**.webp and writes assets/art/manifest.json; art-review.html shows
// the result. Nothing here is wired into a screen yet (that is the swap slices).
// Letters, tracks, guide lines and start dots stay code-drawn, never images.
//
// Sizes: `css` is the largest size (longer side, CSS px) the asset is shown at
// on the tablet; the file is made at 2x that (`px`), never larger than the source.
// `kb` is the size budget per file: the script fails if a file goes over.

import { OBJECTS, URDU_OBJECTS, THINGS, BASKET, TOYBOX } from './finds.js';
import { COLORS, ODD_THINGS, SORT_SETS, SHAPE_THINGS, MISSING_PICTURES, SHADOW_THINGS, ANIMALS, HOMES, FURNITURE, LETTER_WORDS } from './games.js';
import { ANIMAL_ART } from '../src/art.js';
import { outputName } from '../tools/art/adjust.js';

// The cut-out model: downloaded once by `npm run art:setup`, kept outside the repo.
export const MODEL = {
  name: 'IS-Net general use (DIS)',
  file: 'isnet-general-use.onnx',
  url: 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx',
  sha256: '60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a',
  bytes: 178648008,
  license: 'Apache-2.0',
  licenseUrl: 'https://raw.githubusercontent.com/xuebinqin/DIS/main/LICENSE.md',
  project: 'https://github.com/xuebinqin/DIS',
  size: 1024, // the model's input is 1024 x 1024
};

// The four colours of the colour variants (Slice A1): exact body colours.
export const VARIANT_COLORS = { red: '#E53935', blue: '#42A5F5', yellow: '#FDD835', green: '#43A047' };
// How close (OKLab distance x 100) a variant's body colour must land to its target.
export const VARIANT_TOLERANCE = 4;

// Per category: largest display size (CSS px, longer side), file size (px) and budget (KB).
export const CATEGORIES = {
  object:    { css: 200, px: 400, kb: 30, dir: 'objects',   note: 'find scenes, shelf of finds, game cards' },
  variant:   { css: 200, px: 400, kb: 30, dir: 'variants',  note: 'colour games (Match colors, Odd one out, Sort it)' },
  avatar:    { css: 160, px: 320, kb: 22, dir: 'avatars',   note: "a child's picture: door, switch, children page" },
  home:      { css: 240, px: 480, kb: 40, dir: 'homes',     note: 'Animal homes game' },
  furniture: { css: 240, px: 480, kb: 40, dir: 'furniture', note: 'Furniture rooms game' },
  prop:      { css: 240, px: 480, kb: 40, dir: 'props',     note: 'Sort it baskets, the toy box' },
  jugnu:     { css: 240, px: 480, kb: 40, dir: 'jugnu',     note: 'Jugnu: poses for reactions, layers for flying' },
  tile:      { css: 300, px: 600, kb: 60, dir: 'ui',        note: 'home screen: book buttons and sections' },
  logo:      { css: 640, px: 1280, kb: 100, dir: 'ui',      note: 'home screen and credits' },
  'home-art': { css: 400, px: 800, kb: 80, dir: 'ui',       note: 'home screen tree and sun' },
  scene:     { css: 1280, px: 1920, kb: 250, dir: 'scenes', note: 'find and count scenes; the home background' },
  // Slice A2. Full-screen pictures are made 1920 px wide: the tablet shows
  // them at about 1280 CSS px, and its screen has 1.5 device px per CSS px.
  backdrop:  { css: 1280, px: 1920, kb: 150, dir: 'backdrops', note: 'rooms, bases, story scenes, the play table: whole, never cropped' },
  board:     { css: 1280, px: 1920, kb: 150, dir: 'boards',   note: 'the practice pages: the clay blackboard and the takhti' },
  story:     { css: 220, px: 440, kb: 25, dir: 'story',       note: 'story animals, five poses each' },
  lesson:    { css: 220, px: 440, kb: 25, dir: 'lessons',     note: 'the little lessons: the things in their pictures' },
  kit:       { css: 240, px: 480, kb: 30, dir: 'ui',          note: 'the games: the reward star, card backs and faces (PR D)' },
  landmark:  { css: 400, px: 800, kb: 60, dir: 'landmarks',    note: 'Explore: a landmark on its clay tile, whole, on a square of plain wall (PR K)' },
  swatch:    { css: 128, px: 256, kb: 14, dir: 'swatches',    note: 'clay textures for buttons' },
};
// Categories shown full screen: made at 1.5x (the tablet's device pixel ratio), not 2x.
export const FULL_SCREEN = ['scene', 'backdrop', 'board'];

// The app's names that use a differently named picture (decided in Slice A1).
export const APP_ALIASES = { cap: 'cap-blue', 'home-nest': 'nest', 'furniture-sofa': 'sofa' };

const LESSONS_USE = ['the little lessons'];
const FLIP_USE = ['the flip books'];
// Grid and free-layout sheets. Names in reading order (top row first, left to right).
// `extra`: object numbers (0-based, reading order) that are on the sheet but not wanted.
export const SHEETS = [
  { sheet: 'grid-b06', names: ['avatar-cat', 'avatar-dog', 'avatar-rabbit', 'avatar-bear', 'avatar-owl', 'avatar-fox', 'avatar-elephant', 'avatar-fish', 'egg'] },
  { sheet: 'grid-b07', names: ['eraser', 'elephant', 'fan', 'flag', 'fork', 'frock', 'hat', 'heart', 'honey'] },
  { sheet: 'grid-b08', names: ['ice-cream', 'ink', 'insect', 'lamp', 'lemon', 'lunchbox', 'teddy', 'tiger', 'tomato'] },
  { sheet: 'grid-b09', names: ['apple', 'ant', 'alligator', 'ball', 'banana', 'bus', 'cat', 'cup', 'cake'] },
  { sheet: 'grid-b10', names: ['dog', 'duck', 'drum', 'envelope', 'fish', 'goat', 'gift', 'grapes', 'horse'] },
  { sheet: 'grid-b11', names: ['igloo', 'jug', 'jellyfish', 'juice', 'kite', 'key', 'kettle', 'lion', 'moon'] },
  { sheet: 'grid-b12', names: ['mango', 'milk', 'nest', 'nut', 'net', 'octopus', 'orange', 'olive', 'pencil'] },
  { sheet: 'grid-b13', names: ['pear', 'parrot', 'queen', 'quilt', 'rabbit', 'ring', 'rainbow', 'sun', 'sock'] },
  { sheet: 'grid-b14', names: ['star', 'umbrella', 'umpire', 'van', 'vase', 'violin', 'watch', 'whale', 'worm'] },
  { sheet: 'grid-b15', names: ['yoyo', 'yak', 'yogurt', 'zebra', 'zip', 'butterfly', 'door', 'dhol', 'bear'] },
  { sheet: 'grid-b16', names: ['car', 'giraffe', 'sofa', 'glasses', 'balloon', 'scissors', 'cow', 'nose', 'chair'] },
  { sheet: 'grid-b17', names: ['tea', 'strawberry', 'aubergine', 'carrot', 'plum', 'crayon', 'book', 'tshirt', 'socks'] },
  { sheet: 'grid-b18', names: ['scarf', 'jeans', 'chick', 'frog', 'pig', 'bee', 'bird', 'spider', 'tree'] },
  { sheet: 'grid-b19', names: ['pink-heart', 'spoon', 'cookie', 'flower', 'block', 'clock', 'window', 'roof', 'slice'] },
  { sheet: 'grid-b20', names: ['button', 'dice', 'tent', 'party-hat', 'phone', 'fridge', 'ball-red', 'ball-blue', 'ball-yellow'] },
  { sheet: 'grid-b21', names: ['ball-green', 'car-red', 'car-blue', 'car-yellow', 'car-green', 'balloon-red', 'balloon-blue', 'balloon-yellow', 'balloon-green'] },
  { sheet: 'grid-b22', names: ['sock-red', 'sock-blue', 'sock-yellow', 'sock-green', 'tshirt-red', 'tshirt-blue', 'tshirt-yellow', 'tshirt-green', 'cap-red'] },
  { sheet: 'grid-b23', layout: '3/4/2', names: ['cap-blue', 'cap-yellow', 'cap-green', 'cup-red', 'cup-blue', 'cup-yellow', 'cup-green', 'crayon-red', 'crayon-blue'] },
  // B24 holds a 10th object, a terracotta blob (row 2, far right): discarded.
  { sheet: 'grid-b24', layout: '3/4/3', extra: [6], names: ['crayon-yellow', 'crayon-green', 'home-hive', 'home-pond', 'home-kennel', 'home-bowl', 'home-hutch', 'home-barn', 'home-web'] },
  { sheet: 'grid-b25', layout: '3/2, no gutters', names: ['furniture-bed', 'furniture-stove', 'furniture-bathtub', 'basket', 'toybox'] },
  // Jugnu's poses (Slice A1 decision: poses for reactions).
  { sheet: 'B02', layout: '5 in a row, no gutters', names: ['jugnu-wave', 'jugnu-cheer', 'jugnu-point', 'jugnu-think', 'jugnu-sleep'] },
  // PR D (D2): the games' clay pieces: the reward star, a card's back (a star on it) and a card's face.
  { sheet: 'grid-ui-kit', source: 'grid-ui-kit.jpg', layout: '3 in a row, no gutters', split: 'columns', names: ['reward-star', 'card-back', 'card-front'] },
  // Telling the time (src/telling.js): the clock's face and its two hands, each with the hole it turns on.
  { sheet: 'clock-kit', source: 'clock-kit.jpg', layout: '3 in a row, no gutters', split: 'columns', usedIn: ['Telling the time'], names: ['clock-face', 'clock-hand-short', 'clock-hand-long'] },
  // Day and night (src/skies.js): the sky at five times of a day, each in its clay window.
  { sheet: 'grid-skies-5', source: 'grid-skies-5.jpg', layout: '5 in a row, no gutters', split: 'columns', usedIn: ['Day and night'], names: ['sky-dawn', 'sky-noon', 'sky-afternoon', 'sky-sunset', 'sky-night'] },
  // The seasons (src/seasons.js): one tree through the year, each on its clay tile.
  { sheet: 'grid-seasons', source: 'grid-seasons.jpg', layout: '4 in a row, no gutters', split: 'columns', usedIn: ['The seasons'], names: ['season-spring', 'season-summer', 'season-autumn', 'season-winter'] },
  // The weather (src/weather.js). The sun is the app's own.
  { sheet: 'grid-weather', source: 'grid-weather.jpg', layout: '5 in a row, no gutters', split: 'columns', usedIn: ['The weather'], names: ['weather-cloud', 'weather-rain', 'weather-snow', 'snowman', 'weather-wind'] },
  // Jugnu's turnaround: front, side (for flying sideways) and back.
  { sheet: 'jugnu-master', layout: '3 in a row, no gutters', names: ['jugnu-front', 'jugnu-side', 'jugnu-back'] },
  // Jugnu's layers for flying. The glow is drawn in code (Slice A1 decision), so it is not exported.
  { sheet: 'jugnu-parts', layout: '4 in a row, no gutters', extra: [3], names: ['jugnu-body', 'jugnu-wing-left', 'jugnu-wing-right'] },
  // Slice A2: the story animals, five poses each in a row (no gutters), named by place: -1 is the far left.
  ...['dino', 'dragon', 'duck', 'elephant', 'lion', 'rabbit', 'tortoise'].map((animal) => ({
    // Tails and paws overlap: the row is cut at its emptiest columns (tools/art/adjust.js splitColumns).
    sheet: `story-${animal}`, source: `story-${animal}.jpg`, layout: '5 in a row, no gutters', split: 'columns',
    names: [1, 2, 3, 4, 5].map((n) => `story-${animal}-${n}`),
  })),
  // The little lessons (data/lesson-scenes.js): the same five poses for Nana Tortoise and for
  // Rabbit without her scarf, six poses in two rows for the others.
  ...['nana-tortoise', 'rabbit-no-scarf'].map((who) => ({
    sheet: `story-${who}`, source: `story-${who}.jpg`, layout: '5 in a row, no gutters', split: 'columns', usedIn: LESSONS_USE,
    names: [1, 2, 3, 4, 5].map((n) => `story-${who}-${n}`),
  })),
  ...['wolf-pup', 'snake', 'monkey-parade'].map((who) => ({
    sheet: `story-${who}`, source: `story-${who}.jpg`, usedIn: LESSONS_USE, names: [1, 2, 3, 4, 5, 6].map((n) => `story-${who}-${n}`),
  })),
  { sheet: 'story-wolf-family', source: 'story-wolf-family.jpg', layout: '4 in a row, no gutters', split: 'columns', usedIn: LESSONS_USE, names: ['story-wolf-mama-1', 'story-wolf-mama-2', 'story-wolf-friend-1', 'story-wolf-friend-2'] },
  // The closed shell and the peeping face; his other poses are the app's own tortoise (story-tortoise).
  { sheet: 'story-tortoise-shell', source: 'story-tortoise-shell.jpg', layout: '2 in a row, no gutters', split: 'columns', usedIn: LESSONS_USE, names: ['story-tortoise-shell-1', 'story-tortoise-shell-2'] },
  { sheet: 'story-lamb', source: 'story-lamb.jpg', usedIn: LESSONS_USE, names: [1, 2, 3, 4, 5, 6].map((n) => `story-lamb-${n}`) },
  { sheet: 'story-farm-family', source: 'story-farm-family.jpg', usedIn: LESSONS_USE, names: ['story-lamb-mama-1', 'story-lamb-mama-2', 'story-dog-1', 'story-dog-2', 'story-fox-1', 'story-fox-2'] },
  // `extra` here: the monkey's jar and the frog are for lessons in reserve.
  { sheet: 'grid-lesson-things-1', extra: [4], names: ['lesson-berry-ice', 'lesson-moon', 'lesson-stew', 'lesson-bush', 'lesson-scarf'] },
  { sheet: 'grid-lesson-things-2', extra: [4], names: ['lesson-melon', 'lesson-lantern', 'lesson-honey-cake', 'lesson-drum', 'lesson-picnic'] },
  { sheet: 'grid-lesson-things-3', names: ['lesson-cart', 'lesson-wheel', 'lesson-kite-patched', 'lesson-kite-shiny', 'lesson-tower-leaning', 'lesson-tower'] },
  { sheet: 'grid-lesson-things-3-plain', extra: [0, 1, 3, 4, 5], names: ['lesson-kite-sun'] },
  { sheet: 'grid-lesson-things-4', names: ['lesson-jar-coins', 'lesson-bag', 'lesson-pot', 'lesson-pot-sprout', 'lesson-yellow-flower', 'lesson-orange-flower'] },
  { sheet: 'grid-lesson-things-5', names: ['lesson-ducklings', 'lesson-duckling', 'lesson-seed', 'lesson-three-jars', 'lesson-whistle', 'lesson-bell'] },
  { sheet: 'grid-lesson-things-6', names: ['lesson-kite-fish', 'lesson-cart-broken', 'lesson-jar-one-coin', 'lesson-red-flower', 'lesson-blue-flower', 'lesson-leaf'] },
  // The flip books (data/flip-words.js, data/flip-scenes.js). `extra`: the thumb, the moth, the ship and the cardboard box are for later books.
  { sheet: 'grid-words-1', source: 'grid-words-1.jpg', extra: [7, 8], usedIn: FLIP_USE, names: ['tap', 'pin', 'pan', 'map', 'mat', 'pot', 'bag'] },
  { sheet: 'grid-words-2', source: 'grid-words-2.jpg', extra: [5, 6], usedIn: FLIP_USE, names: ['log', 'bun', 'hut', 'wig', 'jet', 'bin', 'cot'] },
  { sheet: 'grid-flip-words', source: 'grid-flip-words.jpg', usedIn: FLIP_USE, names: ['can', 'man', 'rat', 'bat', 'rug', 'hen'] },
  { sheet: 'grid-flip-words-2', source: 'grid-flip-words-2.jpg', usedIn: FLIP_USE, names: ['pen', 'top', 'men', 'dig', 'dot', 'run', 'hug', 'cut', 'mop'] },
  { sheet: 'grid-flip-words-3', source: 'grid-flip-words-3.jpg', usedIn: FLIP_USE, names: ['ram', 'pat', 'rag', 'fin', 'win', 'fig', 'fix', 'hop', 'hot'] },
  { sheet: 'grid-flip-words-4', source: 'grid-flip-words-4.jpg', usedIn: FLIP_USE, names: ['pop', 'tag', 'tug', 'wet', 'hit', 'bud', 'cab', 'cob', 'cub'] },
  { sheet: 'grid-flip-words-5', source: 'grid-flip-words-5.jpg', usedIn: FLIP_USE, names: ['lip', 'rip', 'mix', 'sip', 'sit', 'six', 'ten', 'mud', 'sad'] },
  { sheet: 'grid-flip-words-6', source: 'grid-flip-words-6.jpg', usedIn: FLIP_USE, names: ['peg', 'web', 'lid', 'bib', 'pad', 'pod', 'red', 'rod', 'jam'] },
  // The toy box shut, for something to sit on; the other five things are the treasure hunt's.
  { sheet: 'grid-treasure-things', source: 'grid-treasure-things.jpg', extra: [1, 2, 3, 4, 5], usedIn: FLIP_USE, names: ['toybox-shut'] },
].map((s) => (s.sheet.startsWith('grid-lesson-') ? { ...s, source: `${s.sheet}.jpg`, usedIn: LESSONS_USE } : s));

// One object on its own sheet.
export const SINGLES = [
  { name: 'logo-little-lanterns', category: 'logo', usedIn: ['home screen', 'credits'] },
  // One leaf of the wind in grid-weather.jpg, on its own: leaves in the wind, and the autumn's card.
  { name: 'autumn-leaf', source: 'autumn-leaf.jpg', category: 'object', usedIn: ['The weather', 'The seasons'] },
];

// Full-bleed pictures. Exported whole at 16:9 (1920 x 1080), never pre-cropped:
// the app's scene area is about 2:1, so the swap slice crops on screen with
// CSS (object-fit: cover; object-position: focal x% y%). `focal` is the point
// to keep in view, as shares of width and height: chosen to keep the floor or
// ground (where objects stand) on screen.
export const SCENES = [
  { name: 'scene-living', place: 'living', focal: { x: 0.5, y: 0.78 } },
  { name: 'scene-kitchen', place: 'kitchen', focal: { x: 0.5, y: 0.78 } },
  { name: 'scene-study', place: 'study', focal: { x: 0.5, y: 0.78 } },
  { name: 'scene-bedroom', place: 'bedroom', focal: { x: 0.5, y: 0.78 } },
  { name: 'scene-garden', place: 'garden', focal: { x: 0.5, y: 0.8 } },
  { name: 'scene-zoo', place: 'zoo', focal: { x: 0.5, y: 0.8 } },
  { name: 'scene-sea', place: 'sea', focal: { x: 0.5, y: 0.8 } },
];

// Slice A2: full-screen pictures (rooms, bases, story scenes, the play table),
// kept whole at their own shape (5376 x 2944, so 1920 x 1051) and never
// cropped: the swap slices place them on screen. Raw names lose the extra
// ".png" ("room-learn.png.jpg" -> room-learn); story scenes keep their full
// names, prophet names with A.S included.
const STORY_SCENES = [
  'story-Prophet_Nuh_A.S-build', 'story-Prophet_Nuh_A.S-animals', 'story-Prophet_Nuh_A.S-flood', 'story-Prophet_Nuh_A.S-calm', 'story-Prophet_Nuh_A.S-land',
  'story-Prophet_Sulayman_A.S-ants', 'story-Prophet_Sulayman_A.S-ants-safe',
  'story-Prophet_Yunus_A.S-town', 'story-Prophet_Yunus_A.S-storm', 'story-Prophet_Yunus_A.S-fish', 'story-Prophet_Yunus_A.S-dark', 'story-Prophet_Yunus_A.S-shore',
  // Dec 17 upload: the Hijrah (not drawn by any screen yet: the Stories book comes later).
  'story-Prophet_Muhammad_SAW-hijrah-desert', 'story-Prophet_Muhammad_SAW-hijrah-cave', 'story-Prophet_Muhammad_SAW-hijrah-cave-web', 'story-Prophet_Muhammad_SAW-hijrah-madinah',
];
export const BACKDROPS = [
  // PR B: the new Learn room (the parrot gone, a child's desk with a name plate).
  { source: 'room-learn.jpg', usedIn: ['Learn room; its wall colour fills round the practice boards'] },
  { source: 'room-explore-shelf-2.jpg', usedIn: ['Explore room, with its everyday shelf'], high: 1051 }, // high: a pixel less than its shape gives, the height of every room picture,
  { source: 'room-play.png.jpg', usedIn: ['Play room (swap slice)'] },
  { source: 'room-mydeen.jpg', usedIn: ['My Deen room (swap slice)'] },
  { source: 'inside-learn.png.jpg', usedIn: ['inside Learn (swap slice)'] },
  // The bright empty den: only this file (the brief). explore-base.png.jpg, a near copy, is not used.
  { source: 'inside-explore.jpg', usedIn: ['inside Explore (swap slice)'] },
  { source: 'inside-play.png.jpg', usedIn: ['inside Play (swap slice)'] },
  { source: 'mydeen-base.jpg', usedIn: ['My Deen base (swap slice)'] },
  { source: 'games-shelf.png.jpg', usedIn: ['games shelf (swap slice)'] },
  { source: 'play-table.jpg', usedIn: ['play table (swap slice)'] },
  // Dec 17 upload: the Explore room's World topic (not drawn yet: Explore topics come later).
  { source: 'world-table.jpg', usedIn: ['Explore: the world map'] },
  { source: 'week-train.jpg', usedIn: ['week train (swap slice)'] },
  { source: 'number-path.jpg', usedIn: ['number path (swap slice)'] },
  { source: 'gallery-frames.jpg', usedIn: ['her gallery (swap slice)'] },
  // PR B: the whole home in one painting (its five objects are cut out of it by
  // `npm run art:rooms`, against home-empty), and the front door, shut and open.
  // Its school was made in Blender and laid into the painting (Dec 28); the rest is the first painting.
  { source: 'home-scene.jpg', usedIn: ['home screen (the five objects are cut out of it)'] },
  { source: 'front-door.jpg', usedIn: ['front door: the children\'s tiles on its path'] },
  // The little lessons' bookcase: the books stand on its shelves (src/bookshelf.js).
  { source: 'room-reading-corner.jpg', usedIn: ['the little lessons: the bookcase'] },
  { source: 'front-door-open.jpg', usedIn: ['front door: open, as a child goes in'] },
  ...['snow-evening', 'slide-hill', 'windy-hill', 'river', 'party-garden', 'party-garden-after', 'field', 'nana-shop', 'farm-gate', 'flower-field']
    .map((n) => ({ source: `scene-${n}.jpg`, usedIn: LESSONS_USE })),
  ...STORY_SCENES.map((n) => ({ source: `${n}.jpg`, usedIn: ['Stories book (Slice 12)'] })),
];

// Slice A2: the explore rooms are darker than inside-play. Both get the same
// brightness lift (a gamma curve, tools/art/adjust.js liftTable): the one that
// brings their average brightness to inside-play's, but at most `most`, so
// the clay's shading is not washed out (a full match needs about 2.0).
export const LIFT = { rooms: ['room-explore-shelf-2', 'inside-explore'], matchTo: 'inside-play', most: 1.6 };

// Slice A2: the practice pages' clay boards. `seed` (shares of the picture) is
// a point on the writing surface; tools/art/adjust.js measureBoard finds the
// surface round it and the frame round that. Written to data/boards.js for the app.
export const BOARDS = [
  {
    name: 'board-chalk', source: 'board-chalk.png.jpg', usedIn: ['practice pages: English letters, numbers, her name'],
    seed: [0.5, 0.45],
    isSurface: (r, g, b) => g > r + 12 && g < 175,   // the dark green slate
    isFrame: (r, g, b) => r > 110 && r - b > 55,      // the honey clay frame and its chalk ledge
    frameSides: ['top', 'right', 'bottom', 'left'],
    span: 0.9, // wide enough to stop above the chalk and the eraser on the ledge
  },
  {
    // PR I: the blackboard's frame with white paper on it: the Drawing book's paper.
    name: 'board-paper', source: 'board-paper.png.jpg', usedIn: ['the Drawing book: free drawing, dot to dot and its colouring'],
    seed: [0.5, 0.45],
    isSurface: (r, g, b) => r > 200 && g > 200 && b > 195 && r - b < 30, // the white paper
    isFrame: (r, g, b) => r > 110 && r - b > 55,                      // the honey clay frame and its ledge
    frameSides: ['top', 'right', 'bottom', 'left'],
  },
  {
    // The takhti on its side, the handle on the left.
    name: 'board-takhti', source: 'board-takhti-wide.jpg', usedIn: ['practice pages: Urdu letters'],
    seed: [0.54, 0.47],
    isSurface: (r, g, b) => r > 185 && g > 165 && r - b < 64, // the cream face
    isFrame: (r, g, b) => r > 138 && r - b > 58,              // the clay rim and handle, not the shadow beside it
    // It stands on a bench of the same clay, and its left side is the handle: its bottom rim is as thick as its top one.
    frameSides: ['top', 'right', 'left'], bottomLike: 'top',
    gap: 0.03, // the hole in the handle
  },
];
// The classroom wall in room-learn (a plain patch right of the takhti, shares
// of the picture): the colour round a board where the screen is wider or taller than it.
export const WALL = { source: 'room-learn.jpg', box: [0.6, 0.17, 0.25, 0.18] };

// Slice A2: the six clay swatches (two rows of three), as shares of the sheet,
// measured by eye on the master. Only the middle 80% of each is used: the
// edges are shaded.
export const SWATCHES = {
  source: 'clay-swatches.jpg', share: 0.8,
  swatches: [
    { name: 'swatch-cream', box: [0.111, 0.037, 0.242, 0.440] },
    { name: 'swatch-honey', box: [0.381, 0.037, 0.241, 0.440] },
    { name: 'swatch-blue', box: [0.653, 0.037, 0.241, 0.440] },
    { name: 'swatch-yellow', box: [0.111, 0.523, 0.242, 0.435] },
    { name: 'swatch-red', box: [0.381, 0.523, 0.241, 0.435] },
    { name: 'swatch-green', box: [0.653, 0.523, 0.241, 0.435] },
  ],
};

// PR K: Explore's landmark grids: the landmark on each clay tile, left to right,
// by what the tile shows (null: a tile that matches no landmark). The names are
// the landmarks' ids in docs/explore-facts-<country>.md. tools/art/landmarks.js
// finds the tiles and puts each one, whole, on a square of `wall`.
export const LANDMARK_GRIDS = [
  { source: 'landmarks-pk-punjab.jpg', names: ['pk-badshahi', 'pk-minar', 'pk-faisal', 'pk-khewra'] },
  { source: 'landmarks-pk-sindh.jpg', names: ['pk-mohenjo', 'pk-mazar', 'pk-thatta', 'pk-ranikot'] },
  { source: 'landmarks-pk-kpk-2.jpg', names: ['pk-khyber', 'pk-saiful', 'pk-takhtibahi', 'pk-tirich'] },
  { source: 'landmarks-pk-balochistan.jpg', names: ['pk-ziarat', 'pk-bolan'] },
  { source: 'landmarks-pk-balochistan-2.jpg', names: ['pk-princess', 'pk-gwadar'] },
  { source: 'landmarks-pk-gilgit-baltistan.jpg', names: ['pk-k2', 'pk-baltit', 'pk-attabad', 'pk-deosai'] },
  { source: 'landmarks-pk-ajk.jpg', names: ['pk-redfort', 'pk-neelum', 'pk-arangkel', 'pk-mangla'] },
  { source: 'landmarks-qatar-1.jpg', names: ['qa-mia', 'qa-nmoq', 'qa-souq', 'qa-aspire'] },
  { source: 'landmarks-saudi.jpg', names: ['sa-elephant', 'sa-edge', 'sa-masmak', 'sa-balad'] },
  // The mosque in the Türkiye grid has 4 minarets, the real one 6: it has a picture of its own.
  { source: 'landmark-blue-mosque.jpg', names: ['tr-bluemosque'] },
  { source: 'landmarks-turkiye.jpg', names: [null, 'tr-cappadocia', 'tr-pamukkale', 'tr-galata'] },
  { source: 'landmarks-australia-1.jpg', names: ['au-opera', 'au-uluru', 'au-reef', 'au-bridge'] },
  { source: 'landmarks-australia-2.jpg', names: ['au-apostles', 'au-daintree', 'au-sisters', 'au-outback'] },
  { source: 'landmarks-brazil.jpg', names: ['br-amazon', 'br-iguazu', 'br-sugarloaf', 'br-copacabana'] },
  { source: 'landmarks-china.jpg', names: ['cn-wall', 'cn-forbidden', 'cn-li', 'cn-panda'] },
  { source: 'landmarks-egypt-2.jpg', names: ['eg-giza', 'eg-nile', 'eg-azhar', 'eg-redsea'] },
  { source: 'landmarks-france.jpg', names: ['fr-eiffel', 'fr-msm', 'fr-lavender', 'fr-montblanc'] },
  { source: 'landmarks-india.jpg', names: ['in-taj', 'in-redfort', 'in-kerala', 'in-darjeeling'] },
  { source: 'landmarks-italy.jpg', names: ['it-colosseum', 'it-pisa', 'it-venice', 'it-trecime'] },
  { source: 'landmarks-jordan.jpg', names: ['jo-petra', 'jo-rum', 'jo-deadsea', 'jo-jerash'] },
  { source: 'landmarks-mexico.jpg', names: ['mx-chichen', 'mx-cenote', 'mx-tulum', 'mx-copper'] },
  { source: 'landmarks-peru-2.jpg', names: ['pe-machu', 'pe-rainbow', 'pe-titicaca', 'pe-huacachina'] },
  { source: 'landmarks-usa.jpg', names: ['us-golden', 'us-grand', 'us-niagara', 'us-faithful'] },
];
// Landmarks with approved facts but no picture she may see yet, and why: the app hides
// them. When the picture is settled, take the name out here and put it in its grid above.
export const LANDMARK_HIDDEN = {};
// The one wall colour round every tile, and how strong every grid's blue skies are
// made (OKLCH chroma), so tiles from different grids look like one set.
export const LANDMARK_LOOK = { wall: '#F7EBD3', sky: 0.040 };

// Raw files in art/incoming/ that this slice does not process, and why.
export const NOT_YET = {
  'board-world.jpg': 'the world map made for the Explore room\'s board, from world-table.jpg: read by npm run art:rooms only (data/room-art.js inlay)',
  'explore-base.png.jpg': 'a near copy of the empty den: inside-explore.jpg is used instead (the brief)',
  'grid-deen-objects.jpg': 'an object sheet: the room-objects slice',
  // PR B: the old meadow home and its pieces, the old Today button and the four
  // place tiles: the home is one painting now (home-scene), so they are no longer shipped.
  'home-background.png.jpg': 'the old meadow home: replaced by home-scene (PR B)',
  'home-sun.png.jpg': 'the old meadow home: replaced by home-scene (PR B)',
  'home-tree.png.jpg': 'the old meadow home: replaced by home-scene (PR B)',
  'btn-today.png.jpg': 'the old Today button: the lantern in home-scene is Today now (PR B)',
  'place-learn.png.jpg': 'an old home place: the schoolhouse is cut out of home-scene now (PR B)',
  'place-play.png.jpg': 'an old home place: the playground is cut out of home-scene now (PR B)',
  'place-explore.png.jpg': 'an old home place: the globe table is cut out of home-scene now (PR B)',
  'place-mydeen.png.jpg': 'an old home place: the mosque is cut out of home-scene now (PR B)',
  // The old meadow's section tiles and round book buttons (Slice H1): no screen draws them since the rooms (H2).
  ...Object.fromEntries(['section-slate', 'section-takhti', 'section-abacus', 'section-kite-lattu', 'section-storybook', 'btn-drawing', 'btn-world', 'btn-mydeen']
    .map((n) => [`${n}.png.jpg`, 'the old meadow home (Slice H1): no screen draws it since the rooms (H2) and the clay home (PR B)'])),
  // The landmark grids that no country uses, and why.
  'landmarks-pk-kpk.jpg': 'replaced by landmarks-pk-kpk-2.jpg (Shandur dropped)',
  'landmarks-qatar-2.jpg': 'not used: Qatar shows one set of 4, landmarks-qatar-1.jpg',
  'landmarks-saudi-holy.jpg': 'no facts approved; waiting for the scholar',
  'landmarks-egypt.jpg': 'replaced by landmarks-egypt-2.jpg (a stray box on Al-Azhar\'s wall taken away)',
  'landmarks-peru.jpg': 'replaced by landmarks-peru-2.jpg (Machu Picchu\'s stones are gray, not red)',
  // The story and lesson pictures checked on Dec 27: the slice that builds each one takes it off this list.
  ...Object.fromEntries(['scene-jungle', 'story-book-yard', 'story-book-yard-tall', 'story-child-boy', 'story-child-girl']
    .map((n) => [`${n}.jpg`, 'the treasure hunt story (later)'])),
  ...Object.fromEntries(['grid-sports', 'scene-little-bridge', 'scene-mango-tree', 'story-goats', 'story-monkey']
    .map((n) => [`${n}.jpg`, 'in reserve: a story or lesson not planned yet'])),
  // The pictures checked on Dec 28.
  ...Object.fromEntries(['scene-cave', 'scene-heart-lake', 'scene-market', 'scene-old-gate', 'scene-sky']
    .map((n) => [`${n}.jpg`, 'the treasure hunt story (later)'])),
  'room-explore.png.jpg': 'the Explore room before its everyday shelf: room-explore-shelf-2.jpg replaced it',
  ...Object.fromEntries(['body-boy', 'body-girl']
    .map((n) => [`${n}.jpg`, 'the body topic in Explore (later)'])),
  'grid-urdu-words.jpg': 'pictures for six Urdu letters (later)',
  'board-takhti.png.jpg': 'the upright takhti: board-takhti-wide.jpg (on its side) replaced it',
  'grid-flip-words-7.jpg': 'flip book words with sh, ch, ck and ng (later): shop, chop, chip, rock, lock, kick, sack, wing, king',
  // The pictures checked on Dec 29. The children in them have no faces: small noses that Flow added were smoothed away.
  // Never cut the bow (position 4) from deen-pray-boy, deen-pray-boy-2 or deen-pray-girl-2: its back slopes. Use
  // deen-pray-bow-boy and deen-pray-bow-girl. In deen-pray-girl-2, deen-pray-girl-3 replaces positions 5 and 8.
  // deen-pray-boy-3 replaces position 8 (looking right) in deen-pray-boy and deen-pray-boy-2: the right foot is upright.
  // Positions 5 and 8 in deen-pray-girl-1 (the way Hanafi women are taught) are wrong too: deen-pray-girl-low replaces 5
  // and deen-pray-girl-low-2 replaces 8.
  ...Object.fromEntries(['deen-pray-bow-boy', 'deen-pray-bow-girl', 'deen-pray-girl-3', 'deen-pray-girl-low', 'deen-pray-girl-low-2', 'deen-pray-boy', 'deen-pray-boy-2', 'deen-pray-boy-3', 'deen-pray-girl-1', 'deen-pray-girl-2', 'deen-wudu-boy', 'grid-deen-wudu', 'landmark-kaaba']
    .map((n) => [`${n}.jpg`, 'My Deen (later): waiting for the scholar'])),
  ...Object.fromEntries(['grid-deen-hajj', 'grid-deen-manners', 'grid-deen-ramadan', 'landmarks-hajj', 'scene-eid-morning', 'scene-iftar', 'scene-mosque-inside', 'scene-wudu-place']
    .map((n) => [`${n}.jpg`, 'My Deen (later)'])),
  ...Object.fromEntries(['scene-old-well', 'scene-river-basket', 'scene-zamzam-valley']
    .map((n) => [`${n}.jpg`, 'a My Deen story (later): not written yet, and waiting for the scholar'])),
  'home-empty.jpg': 'the home without its five objects: only `npm run art:rooms` reads it (the difference that cuts them out), never shipped',
};

// Jugnu's flying rig: where each layer turns, as shares of its own trimmed
// picture, and where the wings sit on the body. Suggested values: the swap
// slice tunes them on the tablet (art-review.html shows the rig flapping).
export const JUGNU_RIG = {
  body: { wingLeftAt: { x: 0.36, y: 0.5 }, wingRightAt: { x: 0.64, y: 0.5 } },
  'wing-left': { pivot: { x: 0.95, y: 0.6 } },
  'wing-right': { pivot: { x: 0.05, y: 0.6 } },
  glow: 'drawn in code: a soft radial light behind Jugnu',
};

// One look for every object placed on a scene (Slice A1): a thin warm-white
// outline and a soft drop shadow, so a green frog on the lawn or a white egg
// on white shelves always stands out. Baked contact shadows are removed from
// every cut-out; this replaces them. The swap slice uses this exact value.
export const SCENE_OBJECT_FILTER = 'drop-shadow(0 0 1.5px rgba(255, 250, 240, 0.95)) drop-shadow(0 0 1px rgba(255, 250, 240, 0.9)) drop-shadow(0 6px 5px rgba(70, 45, 20, 0.28))';

// Per-asset cut-out options (see tools/art/matte.js). Added after checking the
// review page; most assets need none.
export const OPTIONS = {
  // Ivory paper on cream, shaded in cream: the model's faint outline is the envelope.
  envelope: { unsure: true },
  map: { holes: 'keep', shadow: 'keep', faint: 0.01, patch: { biggest: true } }, // the flip books: its cream paper edge
  bag: { patch: { open: [[0.155, 0.45, 43, 0.8], [0.85, 0.42, 47, 0.8], [0.88, 0.66, 40, 0.8]] } }, // inside its straps
  web: { patch: { grow: true } }, // its tile's right edge
  mat: { faint: 0.005 }, // and the mat's thin orange fringe
  // The model barely sees the cloth's lower corner and the cow's white back: a fainter guess counts.
  flag: { faint: 0.03 },
  cow: { faint: 0.03 },
  // The paper seen through the clock hands' holes: the clock's own peg shows there.
  'clock-hand-short': { patch: { open: [[0.49, 0.825]] } },
  'clock-hand-long': { patch: { open: [[0.49, 0.878]] } },
  // Slice A2: the lion is honey on honey floors: a soft contact shadow keeps him standing on them.
  ...Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`story-lion-${n}`, { contactShadow: true }])),
  // The dragon's cream wing and belly look like the paper: the cream inside him stays (no holes).
  'story-dragon-3': { holes: 'keep', shadow: 'keep', faint: 0.02 },
  'story-dragon-5': { holes: 'keep' },
  // The little lessons (tools/art/patch.js): the blanket and the wall that the model dropped, the
  // paper it kept inside loops, and a piece of the next Nana Tortoise beside two of them.
  'lesson-picnic': { patch: { grow: true, open: [[0.405, 0.07, 46]] } },
  'story-monkey-parade-2': { patch: { grow: { darker: 16, within: [0, 0.6, 0.5, 1] }, open: [[0.27, 0.63]] } },
  'lesson-bag': { patch: { open: [[0.9, 0.72]] } },
  'lesson-drum': { patch: { open: [[0.868, 0.735, 46]] } },
  'lesson-lantern': { patch: { open: [[0.52, 0.17, 9]] } },
  'story-nana-tortoise-3': { patch: { biggest: true } },
  'story-nana-tortoise-5': { patch: { biggest: true } },
  // The weather's white clay on cream paper (`at`: its box on the sheet, in source px).
  'weather-cloud': { at: [255, 1185, 890, 575], patch: { white: true } },
  'weather-snow': { at: [2350, 1055, 765, 830], patch: { white: true } },
  snowman: { at: [3505, 1055, 435, 840], patch: { white: true } },
  'weather-wind': { at: [4210, 1120, 920, 705], patch: { white: true } },
  // Crumbs of the clay tiles behind the trees.
  'season-autumn': { patch: { clear: [[0.78, 0.59, 0.84, 0.67]] } },
  'season-winter': { holes: 'keep', patch: { biggest: true, fill: true, clear: [[0.396, 0.43, 0.41, 0.458], [0.24, 0.34, 0.33, 0.4], [0.315, 0.38, 0.365, 0.415], [0.36, 0.41, 0.395, 0.435], [0.905, 0.805, 1, 0.87], [0.93, 0.805, 1, 0.89], [0.955, 0.805, 1, 0.91], [0.98, 0.805, 1, 0.93]] } },
};

// Slice A2: the dino's body green, RGB(109, 152, 97): the one setting for it.
// The median of all its green pixels, shading included, moves to this; each
// pixel keeps its own shading (tools/art/color.js normalizeVariant, as the colour
// variants). Change it here and run `npm run art`.
export const DINO_GREEN = '#6D9861';
export const STORY_COLORS = Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`story-dino-${n}`, DINO_GREEN]));

// The hard cases the review page lists first.
export const HARD_CASES = [
  'cup', 'cup-red', 'kettle', 'key', 'net', 'scissors', 'jug', 'egg', 'milk', 'igloo', 'furniture-bathtub',
  'envelope', 'lamp', 'fridge', 'rabbit', 'avatar-rabbit',
  'sock-red', 'sock-blue', 'sock-yellow', 'sock-green', 'tshirt-red', 'tshirt-blue', 'tshirt-yellow', 'tshirt-green', 'cap-red',
  'frog', 'kite',
];

const COLOR_NAME = /-(red|blue|yellow|green)$/;
export function categoryOf(name) {
  if (name.startsWith('avatar-')) return 'avatar';
  if (name.startsWith('home-')) return 'home';
  if (name.startsWith('furniture-')) return 'furniture';
  if (name.startsWith('jugnu-')) return 'jugnu';
  if (name === 'basket' || name === 'toybox') return 'prop';
  if (name.startsWith('story-')) return 'story';
  if (name.startsWith('lesson-')) return 'lesson';
  if (['reward-star', 'card-back', 'card-front'].includes(name)) return 'kit';
  if (name.startsWith('sky-')) return 'kit'; // five stand in a row across the screen
  if (name.startsWith('season-')) return 'kit';
  if (name === 'clock-face') return 'home-art'; // it fills the screen's height
  if (COLOR_NAME.test(name)) return 'variant';
  return 'object';
}
export const variantColor = (name) => STORY_COLORS[name] ?? (COLOR_NAME.test(name) ? VARIANT_COLORS[name.match(COLOR_NAME)[1]] : null);

// Every name the app uses for a picture, with where. Keys are app names
// (before APP_ALIASES). Built from the app's own data, so it never drifts.
export function appUses() {
  const uses = new Map();
  const add = (name, where) => { if (!uses.has(name)) uses.set(name, new Set()); uses.get(name).add(where); };
  for (const o of OBJECTS) { add(o.id, o.finds === false ? 'shelf of finds' : 'find scenes'); }
  for (const o of URDU_OBJECTS) add(o.id, 'Urdu find scenes');
  for (const id of Object.keys(THINGS)) add(id, 'count scenes');
  for (const [letter, words] of Object.entries(LETTER_WORDS)) for (const w of words) add(w, 'Letter to picture');
  for (const id of SHADOW_THINGS) add(id, 'Shadow game');
  for (const c of Object.values(COLORS)) for (const t of c.things) add(t, 'Match colors');
  for (const t of Object.values(ODD_THINGS)) { add(t.id, 'Odd one out'); add(t.object, 'Odd one out'); }
  for (const set of Object.values(SORT_SETS)) for (const b of set) { add(b.sample, 'Sort it'); for (const t of b.things) add(t, 'Sort it'); }
  for (const id of Object.keys(SHAPE_THINGS)) add(id, 'Shape to thing');
  for (const id of Object.keys(MISSING_PICTURES)) add(id, 'Missing piece');
  for (const id of Object.keys(ANIMALS)) add(id, 'Animal homes');
  for (const id of Object.keys(HOMES)) add(`home-${id}`, 'Animal homes');
  for (const id of Object.keys(FURNITURE)) add(`furniture-${id}`, 'Furniture rooms');
  for (const id of Object.keys(ANIMAL_ART)) add(`avatar-${id}`, "child's picture");
  if (BASKET) add('basket', 'find scenes (basket)');
  if (TOYBOX) add('toybox', 'home screen (toy box)');
  return uses;
}

// The flat asset list: one entry per output file.
export function artAssets() {
  const uses = appUses();
  const usedBy = new Map();
  for (const [name, where] of uses) {
    const art = APP_ALIASES[name] ?? name;
    if (!usedBy.has(art)) usedBy.set(art, new Set());
    for (const w of where) usedBy.get(art).add(name === art ? w : `${w} (as "${name}")`);
  }
  const list = [];
  for (const s of SHEETS) {
    s.names.forEach((name, i) => {
      const category = categoryOf(name);
      const usedIn = usedBy.has(name) ? [...usedBy.get(name)] : (category === 'jugnu' ? ['Jugnu'] : category === 'kit' && !s.usedIn ? ['the games (PR D)'] : s.usedIn ?? []);
      list.push({ name, source: s.source ?? `${s.sheet}.png.jpg`, sheet: s.sheet, index: i, category, usedIn, color: variantColor(name), options: OPTIONS[name] ?? {} });
    });
  }
  for (const s of SINGLES) list.push({ name: s.name, source: s.source ?? `${s.name}.png.jpg`, sheet: null, index: 0, category: s.category, usedIn: s.usedIn, color: null, options: OPTIONS[s.name] ?? {} });
  for (const s of SCENES) list.push({ name: s.name, source: `${s.name}.png.jpg`, sheet: null, index: 0, category: 'scene', usedIn: [s.place === 'home' ? 'home screen background' : `find scene: ${s.place}`], color: null, focal: s.focal, options: {} });
  for (const b of BACKDROPS) {
    const name = outputName(b.source);
    list.push({ name, source: b.source, sheet: null, index: 0, category: 'backdrop', usedIn: b.usedIn, color: null, options: { ...(LIFT.rooms.includes(name) ? { lift: true } : {}), ...(b.high ? { high: b.high } : {}) } });
  }
  for (const b of BOARDS) list.push({ name: b.name, source: b.source, sheet: null, index: 0, category: 'board', usedIn: b.usedIn, color: null, options: {} });
  for (const s of SWATCHES.swatches) list.push({ name: s.name, source: SWATCHES.source, sheet: null, index: 0, category: 'swatch', usedIn: ['practice pages: button faces'], color: null, options: { box: s.box, share: SWATCHES.share } });
  for (const g of LANDMARK_GRIDS) {
    g.names.forEach((name, i) => { if (name) list.push({ name, source: g.source, sheet: null, index: i, category: 'landmark', usedIn: ['Explore'], color: null, options: {} }); });
  }
  return list.map((a) => {
    const c = CATEGORIES[a.category];
    return { ...a, css: c.css, px: c.px, kb: c.kb, file: `assets/art/${c.dir}/${a.name}.webp` };
  });
}
