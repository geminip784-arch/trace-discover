// rooms.js — pure functions only. No DOM, no storage, no audio.
// Slice H2: the four clay rooms behind the home's places. What each object in
// a room does, where the room picture sits on any screen, and which object a
// tap lands on (by the object's own cut-out shape, never a plain rectangle).
// The pictures and shapes come from data/rooms.js (written by `npm run art:rooms`).

import { MUSIC_CORNER, isShort } from './render.js';

export const TARGET = 88; // a child's tap target, CSS px (CLAUDE.md)

// ---- the cut-out shapes ----
// A shape is a grid of cells (`cell` picture px each) over the object's box,
// one bit per cell, row by row, packed 6 bits to a character of B64.
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function encodeBits(bits) {
  let s = '';
  for (let i = 0; i < bits.length; i += 6) {
    let v = 0;
    for (let k = 0; k < 6; k++) v = (v << 1) | (bits[i + k] ? 1 : 0);
    s += B64[v];
  }
  return s;
}
export function decodeBits(text, n) {
  const bits = new Uint8Array(n);
  for (let i = 0; i < text.length; i++) {
    const v = B64.indexOf(text[i]);
    for (let k = 0; k < 6; k++) if (i * 6 + k < n) bits[i * 6 + k] = (v >> (5 - k)) & 1;
  }
  return bits;
}
// A picture-sized 0/1 mask of an object ({ box: [x, y, w, h] in picture px }) to its cell grid.
// A cell is in the shape when at least `share` of its pixels are.
export function maskToCells(mask, picW, [bx, by, bw, bh], cell, share = 0.25) {
  const cols = Math.ceil(bw / cell), rows = Math.ceil(bh / cell);
  const bits = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let on = 0, all = 0;
    for (let y = by + r * cell; y < Math.min(by + bh, by + (r + 1) * cell); y++) {
      for (let x = bx + c * cell; x < Math.min(bx + bw, bx + (c + 1) * cell); x++) { all++; if (mask[y * picW + x]) on++; }
    }
    bits[r * cols + c] = all && on / all >= share ? 1 : 0;
  }
  return { cols, rows, bits: encodeBits(bits) };
}
