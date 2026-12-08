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
};

// The app's names that use a differently named picture (decided in Slice A1).
export const APP_ALIASES = { cap: 'cap-blue', 'home-nest': 'nest', 'furniture-sofa': 'sofa' };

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
  // Jugnu's turnaround: front, side (for flying sideways) and back.
  { sheet: 'jugnu-master', layout: '3 in a row, no gutters', names: ['jugnu-front', 'jugnu-side', 'jugnu-back'] },
  // Jugnu's layers for flying. The glow is drawn in code (Slice A1 decision), so it is not exported.
  { sheet: 'jugnu-parts', layout: '4 in a row, no gutters', extra: [3], names: ['jugnu-body', 'jugnu-wing-left', 'jugnu-wing-right'] },
];

// One object on its own sheet.
export const SINGLES = [
  { name: 'home-tree', category: 'home-art', usedIn: ['home screen'] },
  { name: 'home-sun', category: 'home-art', usedIn: ['home screen'] },
  { name: 'logo-little-lanterns', category: 'logo', usedIn: ['home screen', 'credits'] },
  { name: 'section-slate', category: 'tile', usedIn: ['home screen: section tile'] },
  { name: 'section-takhti', category: 'tile', usedIn: ['home screen: section tile'] },
  { name: 'section-abacus', category: 'tile', usedIn: ['home screen: section tile'] },
  { name: 'section-kite-lattu', category: 'tile', usedIn: ['home screen: section tile'] },
  { name: 'section-storybook', category: 'tile', usedIn: ['home screen: section tile'] },
  { name: 'btn-drawing', category: 'tile', usedIn: ['home screen: Drawing book button'] },
  { name: 'btn-world', category: 'tile', usedIn: ['home screen: World book button'] },
  { name: 'btn-mydeen', category: 'tile', usedIn: ['home screen: My Deen book button'] },
  { name: 'btn-today', category: 'tile', usedIn: ["home screen: Today button (today's review letters)"] },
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
  { name: 'home-background', place: 'home', focal: { x: 0.5, y: 0.75 } },
];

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
  // The model barely sees the cloth's lower corner and the cow's white back: a fainter guess counts.
  flag: { faint: 0.03 },
  cow: { faint: 0.03 },
  // The takhti's cream writing face: the model reads it as paper.
  'section-takhti': { faint: 0.02 },
};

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
  if (COLOR_NAME.test(name)) return 'variant';
  return 'object';
}
export const variantColor = (name) => (COLOR_NAME.test(name) ? VARIANT_COLORS[name.match(COLOR_NAME)[1]] : null);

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
      const usedIn = usedBy.has(name) ? [...usedBy.get(name)] : (category === 'jugnu' ? ['Jugnu'] : []);
      list.push({ name, source: `${s.sheet}.png.jpg`, sheet: s.sheet, index: i, category, usedIn, color: variantColor(name), options: OPTIONS[name] ?? {} });
    });
  }
  for (const s of SINGLES) list.push({ name: s.name, source: `${s.name}.png.jpg`, sheet: null, index: 0, category: s.category, usedIn: s.usedIn, color: null, options: OPTIONS[s.name] ?? {} });
  for (const s of SCENES) list.push({ name: s.name, source: `${s.name}.png.jpg`, sheet: null, index: 0, category: 'scene', usedIn: [s.place === 'home' ? 'home screen background' : `find scene: ${s.place}`], color: null, focal: s.focal, options: {} });
  return list.map((a) => {
    const c = CATEGORIES[a.category];
    return { ...a, css: c.css, px: c.px, kb: c.kb, file: `assets/art/${c.dir}/${a.name}.webp` };
  });
}
