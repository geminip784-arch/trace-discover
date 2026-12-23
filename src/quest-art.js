// quest-art.js — pure: the pictures of the jungle adventure (src/quest-game.js,
// src/maze-view.js), all from the clay art. The friends' poses drawn here are the
// ones the site ships (tools/build-site.js SITE.notShipped; tests/quest.test.js).

// The poses the adventure draws: 1 waving, 2 sad, 4 on the move, 5 cheering.
export const POSES = { dragon: [1, 5], rabbit: [1, 4, 5], duck: [1, 2, 4, 5], tortoise: [1, 2, 5] };
export const storyArt = (who, pose) => `assets/art/story/story-${who}-${pose}.webp`;
export const POND = 'assets/art/homes/home-pond.webp';

const svg = (box, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" aria-hidden="true">${inner}</svg>`;
// A rolled piece of clay: its dark edge, its color, its light.
const roll = (d, [edge, base, light], w) => [[edge, w + 5, ''], [base, w, ''], [light, w * 0.3, ` transform="translate(0 ${-w * 0.2})"`]]
  .map(([c, sw, t]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${t}/>`).join('');
export const HEDGE = ['#27502F', '#4B8F4A', '#83C274'];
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
