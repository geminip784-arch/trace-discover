// pattern-art.js — pure: how Finish the pattern draws a thing (src/pattern.js),
// from the clay pictures. Every thing is an SVG in a 100 x 100 box.

const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" class="art" aria-hidden="true">${inner}</svg>`;
const pic = (art, x, y, size) => `<image href="assets/art/${art}.webp" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/>`;
const number = (n, y, size) => `<text x="50" y="${y}" font-size="${size}" font-family="Fredoka, sans-serif" font-weight="600" text-anchor="middle" fill="#1D2B8F">${n}</text>`;

export const SMALL = 0.5; // a small thing beside its big one

// How a growing group stands: things per line.
export const GROUP_LINES = { 1: [1], 2: [2], 3: [1, 2], 4: [2, 2], 5: [2, 3], 6: [3, 3], 7: [2, 3, 2], 8: [3, 2, 3], 9: [3, 3, 3], 10: [3, 4, 3] };
// The group's things in the box above its number, as big as they fit.
export function groupBoxes(n) {
  const lines = GROUP_LINES[n];
  const size = Math.min(44, 94 / Math.max(...lines), 66 / lines.length);
  const top = 1 + (66 - lines.length * size) / 2;
  return lines.flatMap((k, r) => Array.from({ length: k }, (_, i) => ({ x: 50 + (i - k / 2) * size, y: top + r * size, size })));
}

// Counting in twos: the number, and under it that many clay beads, two by two.
export function pairBeads(n) {
  const pairs = Math.ceil(n / 2);
  const step = Math.min(13, 92 / pairs);
  return Array.from({ length: n }, (_, i) => ({ x: 50 + (Math.floor(i / 2) - (pairs - 1) / 2) * step, y: 74 + (i % 2) * Math.min(13, step + 2), r: Math.min(5.6, step * 0.45) }));
}
// Behind what is new in a group since the one before it: a glow, seen only while
// the row shows its rule (index.html .pt-grown).
const glow = (x, y, r) => `<circle class="pt-new" cx="${x}" cy="${y}" r="${r}" fill="#FFD43B" opacity="0"/>`;
const bead = ({ x, y, r }) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#E8792B" stroke="#B9560F" stroke-width="1"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.32}" fill="#fff" opacity=".55"/>`;

// A thing of the row or of a card.
export function patternArt(thing) {
  if (thing.n === undefined) {
    const size = thing.small ? 96 * SMALL : 96;
    return svg(pic(thing.art, 50 - size / 2, thing.small ? 98 - size : 2, size)); // a small one stands on the same ground
  }
  if (thing.art) return svg(groupBoxes(thing.n).slice(-1).map((b) => glow(b.x + b.size / 2, b.y + b.size / 2, b.size * 0.56)).join('')
    + groupBoxes(thing.n).map((b) => pic(thing.art, b.x, b.y, b.size)).join('') + number(thing.n, 96, 32));
  return svg(pairBeads(thing.n).slice(-2).map((b) => glow(b.x, b.y, b.r * 1.7)).join('') + number(thing.n, 58, 62) + pairBeads(thing.n).map(bead).join(''));
}
