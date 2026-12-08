// tools/art/cutout.js — one object, from its box on the sheet to a trimmed RGBA cut-out (Slice A1).
// Used by tools/art.js (and by hand when checking a single object), so both always agree.

import sharp from 'sharp';
import { labPlanes, normalizeVariant } from './color.js';
import { borderLab } from './grid.js';
import { refineAlpha, decontaminate, alphaBox } from './matte.js';
import { predictAlpha } from './model.js';

const median = (arr) => { const s = [...arr].sort((a, b) => a - b); return s[s.length >> 1]; };
export function borderRgb(rgb, w, h) {
  const R = [], G = [], B = [];
  const t = Math.max(2, Math.round(Math.min(w, h) * 0.02));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x >= t && x < w - t && y >= t && y < h - t) continue;
    const o = (y * w + x) * 3; R.push(rgb[o]); G.push(rgb[o + 1]); B.push(rgb[o + 2]);
  }
  return [median(R), median(G), median(B)];
}

// crop: [x, y, w, h] in source pixels. workLong: the longest side to matte at.
// Returns { rgba, w, h, box (trimmed, in work pixels), workScale, report, color, modelAlpha, alpha, rgb }.
export async function cutOut({ bytes, crop, workLong, session, options = {}, color = null }) {
  const workScale = Math.min(1, workLong / Math.max(crop[2], crop[3]));
  const w = Math.max(8, Math.round(crop[2] * workScale)), h = Math.max(8, Math.round(crop[3] * workScale));
  const rgb = await sharp(bytes).extract({ left: crop[0], top: crop[1], width: crop[2], height: crop[3] })
    .resize(w, h, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
  const lab = labPlanes(rgb, w, h, 3);
  const bg = borderLab(lab, w, h);
  const bgRgb = borderRgb(rgb, w, h);
  const modelAlpha = await predictAlpha(session, rgb, w, h, bgRgb);
  const { alpha, report } = refineAlpha({ alpha: modelAlpha, lab, w, h, bg, ...options });
  let rgba = decontaminate(rgb, alpha, w, h, bgRgb);
  let colorCheck = null;
  if (color) {
    const norm = normalizeVariant(rgba, w, h, color);
    rgba = norm.data;
    colorCheck = { target: color, before: norm.before, after: norm.after?.hex ?? null, distance: norm.after ? Math.round(norm.after.distance * 10) / 10 : null, passes: norm.passes };
  }
  return { rgba, w, h, box: alphaBox(alpha, w, h), workScale, report, color: colorCheck, modelAlpha, alpha, rgb };
}
