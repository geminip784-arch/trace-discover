// quest-art.js — pure: the pictures of the jungle adventure (src/quest-game.js,
// src/maze-view.js), all from the clay art. The friends' poses drawn here are the
// ones the site ships (tools/build-site.js SITE.notShipped; tests/quest.test.js).

import { WORLDS } from './quest-worlds.js';

// The poses the adventure draws: 1 waving, 2 sad, 4 on the move, 5 cheering.
export const POSES = { dragon: [1, 5], rabbit: [1, 4, 5], duck: [1, 2, 4, 5], tortoise: [1, 2, 5], elephant: [1, 2, 4, 5], lion: [2, 5] };
export const storyArt = (who, pose) => `assets/art/story/story-${who}-${pose}.webp`;
// Anyone in a maze (src/quest-worlds.js): their pose where they have poses (the
// cheering one stands in for one not drawn), else their one clay picture.
export const castArt = (who, pose) => (POSES[who] ? storyArt(who, POSES[who].includes(pose) ? pose : 5) : `assets/art/objects/${who}.webp`);
export const goalArt = (world) => `assets/art/${world.goal}.webp`;

const svg = (box, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" aria-hidden="true">${inner}</svg>`;
// A rolled piece of clay: its dark edge, its color, its light.
const roll = (d, [edge, base, light], w) => [[edge, w + 5, ''], [base, w, ''], [light, w * 0.3, ` transform="translate(0 ${-w * 0.2})"`]]
  .map(([c, sw, t]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${t}/>`).join('');
const HEDGE = WORLDS['quest-duck'].walls;
export const WOOD = ['#6B4423', '#B07A42', '#DDB07A'];
export const GOLD = ['#C98A12', '#FFD043', '#FFF0B0'];

// What each friend does, on its tile: Dragon's warm light, Rabbit's hop over a hedge.
export const POWER_ART = {
  dragon: svg('0 0 100 100', '<circle cx="50" cy="50" r="46" fill="#24453A"/><circle cx="50" cy="50" r="36" fill="#FFC93C" opacity=".35"/><circle cx="50" cy="50" r="24" fill="#FFD95E" opacity=".7"/><circle cx="50" cy="50" r="13" fill="#FFF3C4"/>'),
  rabbit: svg('0 0 100 100', `<circle cx="50" cy="50" r="46" fill="#CFE6B8"/>${roll('M50 52 V80', HEDGE, 14)}${roll('M22 66 C24 22 74 18 78 58', GOLD, 7)}${roll('M66 50 L78 62 L88 47', GOLD, 7)}`),
};
// Walk on: a path arrow.
export const WALK_ART = svg('0 0 200 150', roll('M24 104 C60 60 110 116 164 60', ['#A9834B', '#E8CB91', '#FFF1CF'], 26) + roll('M138 40 L172 54 L158 90', ['#A9834B', '#E8CB91', '#FFF1CF'], 20));
export const ARROW = svg('0 0 100 100', '<path d="M24 50 H72 M52 28 L74 50 L52 72" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>');

// The gate in a wall, drawn along x from -50 to 50 round its middle; open: swung back on its left post.
export function gateArt(open) {
  const bars = roll('M-32 -9 H32 M-32 9 H32 M-14 -16 V16 M14 -16 V16', WOOD, 7);
  return `<g${open ? ' transform="translate(-40 0) rotate(-78) translate(40 0)"' : ''}>${bars}</g>${roll('M-44 -12 V12', WOOD, 13)}${roll('M44 -12 V12', WOOD, 13)}`;
}

// The net over a caught animal, a round clay rope mesh in three parts; each tap takes one off (`left`: 3 to 1).
const NET = [
  ['M51 4 Q76 24 96 49', 'M4 49 Q24 24 49 4', 'M4 51 Q24 76 49 96'],
  ['M51 96 Q76 76 96 51', 'M26 11 Q59 41 89 74', 'M11 74 Q41 41 74 11'],
  ['M50 4 A46 46 0 1 1 49.9 4', 'M11 26 Q41 59 74 89', 'M26 89 Q59 59 89 26'],
];
export const netArt = (left = 3) => (left < 1 ? '' : svg('0 0 100 100', NET.slice(3 - left).flat()
  .map((d) => [['#8A6A3B', 4.4], ['#E8CB97', 2.8]].map(([c, w]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`).join('')).join(''))
  .replace('<svg ', '<svg class="qs-net" '));

// ---- the mazes on the shelf and in their menu ----
// Inner walls in squares, for a picture of a maze (never one she plays).
const SIGN_WALLS = 'M0 1H1M2 1H3M4 1H5M1 1V2M3 1V2M1 2V3M2 2V3M3 2V3M4 2V3M3 3H4M4 3H5M2 3V4';
const TILE_WALLS = {
  'quest-duck': 'M1 1H2M2 1H3M3 1H4M2 1V2M2 2H3M1 2V3M1 3H2M2 3H3M2 3V4',
  'quest-fish': 'M1 1H2M2 1H3M0 2H1M1 2H2M3 1V2M2 2H3M2 3H3M1 3V4M3 3V4',
  'quest-elephant': 'M1 0V1M1 1H2M1 1V2M3 1V2M2 2H3M0 3H1M1 3H2M3 2V3M3 3V4',
  'quest-chick': 'M2 0V1M2 1H3M1 1V2M3 1V2M1 2V3M2 2V3M1 3H2M3 2V3M1 3V4',
};
const wallsArt = (d, cols, rows, colors, x, y, cell) => `<g transform="translate(${x} ${y}) scale(${cell})">`
  + colors.map((c, i) => `<path d="M0 0H${cols}V${rows}H0Z${d}" fill="none" stroke="${c}" stroke-width="${[13, 9, 3][i] / 38}" stroke-linecap="round" stroke-linejoin="round"${i === 2 ? ' transform="translate(0 -.05)"' : ''}/>`).join('') + '</g>';
const image = (href, x, y, w, h, fit = 'xMidYMid meet') => `<image href="${href}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="${fit}"/>`;
// Its spot on the games shelf: a clay maze standing on the shelf's top, Dragon beside it (src/rooms.js CUBBIES' box, 390 x 255).
export const QUEST_SHELF_ART = svg('0 0 300 196', '<ellipse cx="150" cy="184" rx="145" ry="9" fill="#5A3A1A" opacity=".24"/>'
  + '<rect x="66" y="2" width="226" height="182" rx="18" fill="#B07A42"/><rect x="69" y="3" width="220" height="60" rx="16" fill="#C9935A"/><rect x="74" y="10" width="210" height="166" rx="12" fill="#E3C48F"/>'
  + wallsArt(SIGN_WALLS, 5, 4, HEDGE, 82, 16, 38.8) + image(castArt('duck', 1), 239, 134, 36, 40) + image(storyArt('dragon', 1), -14, 64, 104, 122));
// A maze's menu tile: its place, its walls, and who is lost there.
export const questTile = (game) => {
  const w = WORLDS[game];
  return svg('0 0 200 160', `<clipPath id="qt-${game}"><rect x="4" y="2" width="192" height="156" rx="20"/></clipPath><g clip-path="url(#qt-${game})">`
    + `${image(`assets/art/scenes/scene-${w.place}.webp`, -45, 2, 290, 164, 'xMidYMid slice')}<rect width="200" height="160" fill="${w.dark}" opacity=".45"/></g>`
    + wallsArt(TILE_WALLS[game], 4, 4, w.walls, 28, 8, 36) + image(castArt(w.lost, 1), 48, 34, 104, 112));
};
