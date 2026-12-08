// tools/art/fit.js — pure: file formats, sizes and crops for the art pipeline (Slice A1).
// No packages: tested in tests/art-fit.test.js and used by tests/art-assets.test.js.

// The real format of an image file, from its first bytes (never its name:
// the raw files are JPEGs named ".png.jpg").
export function sniffFormat(bytes) {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  if (b.length >= 12 && String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return 'webp';
  if (b.length >= 6 && String.fromCharCode(...b.slice(0, 3)) === 'GIF') return 'gif';
  return 'unknown';
}

// Asset name from a raw file name: "grid-b17.png.jpg" -> "grid-b17".
export const baseName = (file) => file.replace(/(\.(png|jpe?g|webp))+$/i, '');

// Width and height of a WebP file (VP8, VP8L or VP8X), from its header.
export function webpSize(bytes) {
  if (sniffFormat(bytes) !== 'webp') return null;
  const tag = String.fromCharCode(...bytes.slice(12, 16));
  const u24 = (o) => bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16);
  if (tag === 'VP8X') return { width: u24(24) + 1, height: u24(27) + 1, alpha: !!(bytes[20] & 0x10) };
  if (tag === 'VP8L') {
    const b0 = bytes[21], b1 = bytes[22], b2 = bytes[23], b3 = bytes[24];
    return { width: 1 + (((b1 & 0x3f) << 8) | b0), height: 1 + (((b3 & 0xf) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6)), alpha: true };
  }
  if (tag === 'VP8 ') return { width: (bytes[26] | (bytes[27] << 8)) & 0x3fff, height: (bytes[28] | (bytes[29] << 8)) & 0x3fff, alpha: false };
  return null;
}

// Grow a box by `pad` (share of its larger side) and keep it inside `limit`.
export function padBox([x, y, w, h], pad, limit) {
  const p = Math.round(Math.max(w, h) * pad);
  const [lx, ly, lw, lh] = limit;
  const x0 = Math.max(lx, x - p), y0 = Math.max(ly, y - p);
  const x1 = Math.min(lx + lw, x + w + p), y1 = Math.min(ly + lh, y + h + p);
  return [x0, y0, x1 - x0, y1 - y0];
}

// Scale a box from detection pixels to source pixels.
export const scaleBox = (box, s) => [Math.floor(box[0] * s), Math.floor(box[1] * s), Math.ceil(box[2] * s), Math.ceil(box[3] * s)];

// Output size for a trimmed cut-out: its longer side becomes `longSide` px,
// never larger than the source (no upscaling).
export function fitLong(w, h, longSide) {
  const s = Math.min(1, longSide / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * s)), height: Math.max(1, Math.round(h * s)), scale: s };
}

// WebP [quality, alpha quality] pairs to try, best first, until a file fits its budget.
export const QUALITY_STEPS = [[86, 85], [82, 80], [78, 75], [74, 70], [70, 65], [66, 60], [62, 55]];
