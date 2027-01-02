// sort-art.js — pure: how Sort it draws its things and its clay baskets
// (src/sort-rules.js). Everything is an SVG.

import { sortThingArt, clayArt, clayBasketArt, clayBlob } from '../data/games.js';
import { MIXES, mixArt } from '../data/match-levels.js';

const pic = (art, x, y, size, cls = '') => `<image${cls ? ` class="${cls}"` : ''} href="assets/art/${art}.webp" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/>`;
const svg = (box, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box} ${box}" class="art" style="overflow:visible">${inner}</svg>`;

export const sortArt = (t) => (t.art ? svg(100, pic(t.art, 4, 4, 92)) : clayArt(t.id) ?? sortThingArt(t.id));

// The basket with a cream clay badge on its front, and `inner` on the badge.
const basket = (badge, inner) => svg(150, `${pic('props/basket', 3, 6, 144)}${badge('#F6EAD3', '#C99A5E', 4)}${inner}`);
const round = (fill, edge, w) => `<circle cx="75" cy="106" r="31" fill="${fill}" stroke="${edge}" stroke-width="${w}"/><circle cx="75" cy="106" r="26" fill="none" stroke="#fff" stroke-width="2" opacity=".5"/>`;
const wide = (fill, edge, w) => `<rect x="8" y="82" width="134" height="52" rx="18" fill="${fill}" stroke="${edge}" stroke-width="${w}"/><rect x="12.5" y="86.5" width="125" height="43" rx="14" fill="none" stroke="#fff" stroke-width="2" opacity=".5"/>`;

// What a basket shows on its front: a sample, a blob of paint, two paints that make its color, or (Find the
// rule) the two or three things that belong in it.
export function sortBasketArt(b) {
  if (b.seeds) {
    const size = 39;
    const step = 41;
    return basket(wide, b.seeds.map((s, i) => pic(s.art, 75 - size / 2 + (i - (b.seeds.length - 1) / 2) * step, 88.5, size, 'st-seed')).join(''));
  }
  if (b.mix) return basket(wide, mixArt(...MIXES[b.mix]).replace('<svg ', '<svg x="25" y="85" width="100" height="46" ')); // two paints: what do they make?
  if (b.paint) return basket(round, clayBlob(b.paint).replace('<svg ', '<svg x="52" y="83" width="46" height="46" '));
  return b.art ? basket(round, pic(b.art, 52, 83, 46)) : clayBasketArt(b.sample);
}
