// data/match-levels.js — what Match's levels 2 and 3 show (rules: src/match-levels.js).
// Everything is made in code from pictures the app already has, in the clay look of data/games.js.

import { blob, COLORS, SHAPES, shapeArt, shapeThingArt, SHAPE_THINGS } from './games.js';
import { clayWrap, clayPictureTinted, flatMatrix, SILHOUETTE } from '../src/clay.js';

const svg = (vb, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" class="art" style="overflow:visible">${body}</svg>`;
const fillOf = (body) => body.match(/fill="(#[0-9A-Fa-f]{6})"/)[1];
// A picture (one <svg>) set inside another, in the box x, y, w, h.
const inset = (art, x, y, w, h) => art.replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${h}" `);
const paintBlob = (paint) => clayWrap(blob('red').replaceAll(COLORS.red.paint, paint).replaceAll(COLORS.red.edge, paint), { paint });

// ---- colors, level 2: light and dark ----
// Four colors whose light and dark both keep the color's name (a light red would be pink).
export const SHADES = {
  blue: { light: '#A3CEFF', dark: '#1D4FB8' },
  green: { light: '#A6E3A4', dark: '#1F7A3E' },
  purple: { light: '#CFB6F7', dark: '#6630B3' },
  pink: { light: '#FFC4E7', dark: '#CC3A8B' },
};
// One plain thing in all the set's colors, so that only the color tells. mean: how light its blue picture is.
export const SHADE_THINGS = { sock: 0.576, cup: 0.558, tshirt: 0.577, cap: 0.571 };
export const shadeBlob = (color, tone) => paintBlob(SHADES[color][tone]);
// Like tintMatrix, but a light color keeps only some of the shading, so pale clay does not turn blotchy.
const softTint = (hex, mean, keep) => {
  const row = (i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return `${[0.2126, 0.7152, 0.0722].map((w) => ((w * c * keep) / mean).toFixed(3)).join(' ')} 0 ${(c * (1 - keep)).toFixed(3)}`;
  };
  return `${row(1)}  ${row(3)}  ${row(5)}  0 0 0 1 0`;
};
export const shadeThing = (thing, color, tone) => clayPictureTinted(
  `assets/art/variants/${thing}-blue.webp`, 60, softTint(SHADES[color][tone], SHADE_THINGS[thing], tone === 'light' ? 0.4 : 1), { swatch: 'blue', shadow: false });

// ---- colors, level 3: two paints make a third ----
// What is painted in the third: that color's things in the colors game.
export const MIXES = {
  orange: ['red', 'yellow'], green: ['blue', 'yellow'], purple: ['red', 'blue'], pink: ['red', 'white'],
};
const mixPaint = (color) => COLORS[color]?.paint ?? '#FFFDF8';
export const mixArt = (a, b) => svg('0 0 140 64', inset(paintBlob(mixPaint(a)), 2, 4, 56, 56) + inset(paintBlob(mixPaint(b)), 82, 4, 56, 56)
  + '<path d="M70 24 V40 M62 32 H78" stroke="#8A5A2E" stroke-width="5" stroke-linecap="round"/>');

// ---- shadows ----
// Level 2: shadows that are close and can still be told apart (chosen on a sheet of them all).
// Not here: horse and zebra, and the bus and the van, whose outlines are the same.
export const SHADOW_CLOSE = [
  ['goat', 'yak', 'horse'], ['goat', 'yak', 'zebra'], ['cat', 'dog', 'lion'], ['honey', 'ink'], ['honey', 'milk'], ['jellyfish', 'octopus'], ['fish', 'whale'],
  ['kettle', 'jug', 'cup'], ['igloo', 'rainbow', 'hat'], ['apple', 'pear', 'lemon'], ['cake', 'drum', 'gift'],
];
// Level 3 turns the shadows. Left out: the ones that say little once they are turned.
export const TURN_LEFT_OUT = ['egg', 'nest', 'insect', 'eraser', 'ice-cream', 'yoyo', 'bus', 'van', 'queen', 'umpire', 'milk', 'ink', 'watch', 'octopus', 'grapes', 'parrot'];
export const TURNS = [90, 180, 270];
export const turnedShadow = (id, turn) => {
  const art = clayPictureTinted(`assets/art/objects/${id}.webp`, 100, flatMatrix(SILHOUETTE), { swatch: 'blue', shadow: false });
  return svg('0 0 100 100', `<g transform="rotate(${turn} 50 50)">${inset(art, 0, 0, 100, 100)}</g>`);
};

// ---- shapes ----
// Level 2: an oval and a diamond join the circle, the square and the rectangle. Each thing is
// drawn on its shape's own outline, as in data/games.js.
const oval = (f, e) => `<ellipse class="outline" cx="50" cy="50" rx="27" ry="41" fill="${f}" stroke="${e}" stroke-width="4"/>`;
const diamond = (f, e) => `<polygon class="outline" points="50,7 81,50 50,93 19,50" fill="${f}" stroke="${e}" stroke-width="4" stroke-linejoin="round"/>`;
const MORE = {
  oval: oval('#FF9A1F', '#E07B00'),
  diamond: diamond('#9B5DE5', '#7B3FC4'),
};
const MORE_THINGS = {
  egg: oval('#F6DDB8', '#D9B27C') + '<g fill="#D9A066"><circle cx="40" cy="34" r="3"/><circle cx="58" cy="44" r="3.5"/><circle cx="44" cy="62" r="3"/><circle cx="60" cy="68" r="2.5"/></g>',
  mirror: oval('#B7814A', '#8A5A2E') + '<ellipse cx="50" cy="50" rx="19" ry="33" fill="#CDEBFF"/><path d="M42 36 L54 24 M42 50 L60 32" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>',
  rug: oval('#4D96FF', '#2F74D9') + '<ellipse cx="50" cy="50" rx="19" ry="32" fill="none" stroke="#FFD43B" stroke-width="4"/><ellipse cx="50" cy="50" rx="9" ry="19" fill="#FF8FD6"/>',
  kite: diamond('#35C46A', '#23994F') + '<path d="M50 9 V91 M21 50 H79" stroke="#FFF6E5" stroke-width="4"/><circle cx="50" cy="50" r="6" fill="#FFD43B"/>',
  sign: diamond('#FFD43B', '#E0A400') + '<path d="M50 66 V40 M39 48 L50 36 L61 48" stroke="#3B3B4F" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  tile: diamond('#4D96FF', '#2F74D9') + '<polygon points="50,24 69,50 50,76 31,50" fill="#FFF6E5"/><circle cx="50" cy="50" r="8" fill="#FF9A1F"/>',
};
export const CLOSE_SHAPES = {
  circle: SHAPES.circle.things, square: SHAPES.square.things, rectangle: SHAPES.rectangle.things,
  oval: ['egg', 'mirror', 'rug'], diamond: ['kite', 'sign', 'tile'],
};
// The pairs of shapes that are easy to take for each other.
export const SHAPE_COUPLES = [['circle', 'oval'], ['square', 'rectangle'], ['square', 'diamond'], ['rectangle', 'oval']];
const clayOf = (body) => clayWrap(svg('0 0 100 100', body), { paint: fillOf(body) });
const flatShape = (shape) => (MORE[shape] ? svg('0 0 100 100', MORE[shape]) : shapeArt(shape));
const shapePaint = (shape) => (MORE[shape] ? fillOf(MORE[shape]) : SHAPES[shape].paint);
export const closeShapeArt = (shape) => clayWrap(flatShape(shape), { paint: shapePaint(shape) });
export const closeShapeThing = (thing) => (MORE_THINGS[thing] ? clayOf(MORE_THINGS[thing])
  : clayWrap(shapeThingArt(thing), { paint: fillOf(SHAPE_THINGS[thing].match(/<[^>]*class="outline"[^>]*>/)[0].replace('"#fff"', '"#FFFFFF"')) }));

// Level 3: a thing made of two shapes, and the two shapes side by side. No two entries use the same two shapes.
const part = {
  circle: (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`,
  rect: (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${f}"/>`,
  tri: (pts, f) => `<polygon points="${pts}" fill="${f}" stroke="${f}" stroke-width="3" stroke-linejoin="round"/>`,
};
export const JOINED = [
  { shapes: ['triangle', 'square'], things: ['house'] },
  { shapes: ['circle', 'triangle'], things: ['ice-cream', 'clown'] },
  { shapes: ['triangle', 'rectangle'], things: ['rocket', 'tree'] },
  { shapes: ['circle', 'rectangle'], things: ['lollipop', 'mushroom'] },
  { shapes: ['circle', 'circle'], things: ['snowman'] },
  { shapes: ['square', 'circle'], things: ['camera', 'washer'] },
];
const JOINED_THINGS = {
  house: part.rect(24, 44, 52, 50, '#F2B872') + part.tri('50,7 86,43 14,43', '#D9694F')
    + '<rect x="42" y="66" width="16" height="28" rx="3" fill="#8A5A2E"/>',
  'ice-cream': part.tri('27,46 73,46 50,95', '#D9A066') + part.circle(50, 30, 25, '#FF9ECF'),
  clown: part.circle(50, 66, 28, '#FFD9B0') + part.tri('50,4 70,40 30,40', '#4D96FF')
    + '<circle cx="40" cy="60" r="4" fill="#3B3B4F"/><circle cx="60" cy="60" r="4" fill="#3B3B4F"/><circle cx="50" cy="70" r="5" fill="#FF9A1F"/><path d="M38 79 Q50 89 62 79" stroke="#3B3B4F" stroke-width="3" fill="none" stroke-linecap="round"/>',
  rocket: part.rect(33, 38, 34, 56, '#E8ECF2') + part.tri('50,5 68,37 32,37', '#FF9A1F')
    + '<circle cx="50" cy="56" r="8" fill="#4D96FF"/>',
  tree: part.rect(40, 62, 20, 33, '#9B6B43') + part.tri('50,6 84,62 16,62', '#35A853'),
  lollipop: part.rect(44, 52, 12, 44, '#F6EAD3') + part.circle(50, 32, 27, '#9B5DE5')
    + '<path d="M50 32 q7 -5 8 3 q-1 10 -11 9 q-13 -3 -11 -15 q4 -13 18 -11" stroke="#E3D0FB" stroke-width="4" fill="none" stroke-linecap="round"/>',
  mushroom: part.rect(38, 46, 24, 48, '#F6EAD3') + part.circle(50, 34, 29, '#E8835A')
    + '<g fill="#FFF6E5"><circle cx="40" cy="26" r="5"/><circle cx="60" cy="24" r="4"/><circle cx="54" cy="42" r="5"/></g>',
  snowman: part.circle(50, 67, 28, '#F4F7FB') + part.circle(50, 24, 19, '#F4F7FB')
    + '<g fill="#3B3B4F"><circle cx="44" cy="21" r="2.5"/><circle cx="56" cy="21" r="2.5"/><circle cx="50" cy="58" r="3"/><circle cx="50" cy="70" r="3"/></g><path d="M50 27 L62 30 L50 31 Z" fill="#FF9A1F"/>',
  camera: part.rect(12, 12, 76, 76, '#5B6B8C') + part.circle(50, 52, 24, '#CDEBFF')
    + '<circle cx="50" cy="52" r="11" fill="#2A2370"/><rect x="66" y="19" width="14" height="8" rx="3" fill="#FFD43B"/>',
  washer: part.rect(12, 12, 76, 76, '#EAF1F8') + part.circle(50, 56, 25, '#7FB8FF')
    + '<path d="M29 58 q10 -8 21 0 t21 0" stroke="#FFFFFF" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="24" cy="22" r="4" fill="#FF9A1F"/><rect x="58" y="18" width="20" height="8" rx="4" fill="#9AA6B5"/>',
};
export const joinedThing = (thing) => clayOf(JOINED_THINGS[thing]);
export const joinedShapes = ([a, b]) => svg('0 0 180 90', inset(closeShapeArt(a), 2, 5, 80, 80) + inset(closeShapeArt(b), 98, 5, 80, 80));
