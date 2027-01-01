// odd-art.js — pure: how Odd one out draws a card and a row's rule picture
// (src/odd-rules.js), from the clay pictures. Everything is an SVG.

import { oddThingArt, clayArt, clayRuleArt } from '../data/games.js';
import { shadeThing, shadeBlob } from '../data/match-levels.js';
import { clayWrap } from './clay.js';

const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" class="art" style="overflow:visible">${inner}</svg>`;
const pic = (art, x, y, size, more = '') => `<image${more} href="assets/art/${art}.webp" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/>`;

export const ODD_SMALL_SIZE = 0.58; // a small thing beside the big ones

// Where a counted group stands on its card: its lines, as `lines` says.
export function countBoxes({ lines, size }) {
  const top = 50 - (lines.length * size) / 2;
  return lines.flatMap((k, r) => Array.from({ length: k }, (_, i) => ({ x: 50 + (i - k / 2) * size, y: top + r * size, size })));
}

function lookArt(t) {
  if (t.arts?.length === 3) return svg(t.arts.map((a, i) => pic(a, i * 33.5, 33, 33)).join(''));
  if (t.arts) return svg(pic(t.arts[0], 0, 26, 48) + pic(t.arts[1], 52, 26, 48));
  if (t.with) return svg(pic(t.art, 0, 0, 78) + pic(`variants/ball-${t.with}`, 62, 62, 38));
  const size = 96 * (t.small ? ODD_SMALL_SIZE : 1);
  const it = pic(t.art, 50 - size / 2, 50 - size / 2, size);
  return svg(t.flip ? `<g transform="translate(100 0) scale(-1 1)">${it}</g>` : it);
}

export function oddCardArt(row, place) {
  const t = row.items[place];
  if (row.by === 'count') return svg(countBoxes(t).map((b) => pic(t.art, b.x + b.size * 0.04, b.y + b.size * 0.04, b.size * 0.92, ' class="od-one"')).join(''));
  if (row.by === 'small') return lookArt(t);
  if (row.by === 'close') return t.tone ? shadeThing(t.thing, t.color, t.tone) : svg(pic(t.art, 2, 2, 96)); // src/odd-levels.js
  return clayArt(t.id) ?? oddThingArt(t.id); // PR D: its clay picture
}

// The newer sets' rule pictures: what to look at, never which card.
const HONEY = '#C98A3E';
const shapes = (inner) => clayWrap(svg(inner), { paint: HONEY, swatch: 'honey' });
const LOOK = {
  count: () => svg([[50, 20], [28, 60], [72, 60]].map(([x, y], i) => `<circle cx="${x}" cy="${y + 8}" r="19" fill="${HONEY}" stroke="#9C6A38" stroke-width="2"/>`
    + `<text x="${x}" y="${y + 17}" font-size="26" font-family="Fredoka, sans-serif" font-weight="700" text-anchor="middle" fill="#fff">${i + 1}</text>`).join('')),
  way: () => shapes(`<path d="M4 34 L32 12 V25 H92 V43 H32 V56 Z" fill="${HONEY}"/><path d="M96 70 L68 48 V61 H8 V79 H68 V92 Z" fill="${HONEY}"/>`),
  size: () => shapes(`<circle cx="36" cy="50" r="33" fill="${HONEY}"/><circle cx="85" cy="70" r="13" fill="${HONEY}"/>`),
  paint: () => svg(['red', 'blue', 'yellow'].map((c, i) => pic(`variants/ball-${c}`, [27, 2, 52][i], [4, 48, 48][i], 46)).join('')),
  order: () => shapes(`<circle cx="24" cy="70" r="20" fill="${HONEY}"/><rect x="57" y="51" width="38" height="38" rx="7" fill="${HONEY}"/><path d="M22 36 Q50 4 74 26 L82 16 L88 44 L60 42 L68 34 Q50 20 31 42 Z" fill="${HONEY}"/>`),
  // Levels 2 and 3 (src/odd-levels.js).
  kind: () => svg(['variants/cup-blue', 'variants/crayon-red', 'variants/sock-yellow'].map((a, i) => pic(a, [27, 2, 52][i], [4, 48, 48][i], 46)).join('')),
  home: () => svg(pic('objects/bird', 27, 2, 46) + pic('objects/fish', 2, 50, 46) + pic('objects/dog', 52, 50, 46)),
  real: () => svg(pic('objects/elephant', 0, 14, 70) + pic('objects/ant', 70, 56, 28)),
  shape: () => shapes(`<circle cx="26" cy="50" r="23" fill="${HONEY}"/><rect x="55" y="28" width="43" height="43" rx="5" fill="${HONEY}"/>`),
  hue: () => LOOK.paint(),
  tone: () => svg(['light', 'dark'].map((tone, i) => shadeBlob('blue', tone).replace('<svg ', `<svg x="${i * 50}" y="25" width="50" height="50" `)).join('')),
};
export const oddRulePicture = (rule, color = null) => LOOK[rule]?.() ?? clayRuleArt(rule, color);
