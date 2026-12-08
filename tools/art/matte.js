// tools/art/matte.js — pure: turn the cut-out model's guess into a clean alpha (Slice A1).
// The model (IS-Net, run by tools/art/model.js) gives each pixel a 0..1 "object"
// value. It is good at outlines but makes three kinds of mistakes on clay art:
//   - it can keep cream trapped inside a handle or loop (mug, kettle, key, net, scissors);
//   - it can drop a dark opening as if it were background (the igloo's door);
//   - it can keep part of the soft contact shadow.
// The fixes here compare each pixel with the background colour (Lab), never
// with a single colour key, so white and cream objects (egg, milk, igloo,
// bathtub, envelope, lamp shade, fridge) keep their own pixels.
// Then edge colours are cleaned of cream (decontaminate) so no pale fringe
// shows on dark scenes. Every array is row-major, w x h. No packages.

export const MATTE = {
  faint: 0.12,         // the model's guess above this is inside the object's silhouette
  faintUnsure: 0.05,   // ... for an asset marked unsure (a cream envelope on cream)
  solidAlpha: 0.6,     // in the outline band, model alpha at or above this is fully opaque
  band: 2,             // px: only this outline band keeps soft edges; inside is solid
  holeKeepDelta: 12,   // an enclosed gap that differs this much from the background is object (the igloo's door)
  holeKeepAlpha: 0.25, // ... or that the model gave this much on average
  trapDelta: 4.5,      // inside the object, a flat patch this close to the background is trapped cream
  trapMinFrac: 0.0015, // ... and at least this share of the crop
  speckFrac: 0.0008,   // a separate piece smaller than this share of the crop is dropped
};

const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

// Label the 4-connected components of `mask` (Uint8Array). Returns { labels, comps }:
// comps[k] = { area, touchesEdge, pixels? } for label k + 1.
export function components(mask, w, h, { keepPixels = false } = {}) {
  const labels = new Int32Array(w * h);
  const comps = [];
  const stack = new Int32Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || labels[s]) continue;
    const id = comps.length + 1;
    const comp = { area: 0, touchesEdge: false, pixels: keepPixels ? [] : null };
    let top = 0; stack[top++] = s; labels[s] = id;
    while (top) {
      const p = stack[--top];
      comp.area++;
      if (keepPixels) comp.pixels.push(p);
      const x = p % w, y = (p - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) comp.touchesEdge = true;
      if (x > 0 && mask[p - 1] && !labels[p - 1]) { labels[p - 1] = id; stack[top++] = p - 1; }
      if (x < w - 1 && mask[p + 1] && !labels[p + 1]) { labels[p + 1] = id; stack[top++] = p + 1; }
      if (y > 0 && mask[p - w] && !labels[p - w]) { labels[p - w] = id; stack[top++] = p - w; }
      if (y < h - 1 && mask[p + w] && !labels[p + w]) { labels[p + w] = id; stack[top++] = p + w; }
    }
    comps.push(comp);
  }
  return { labels, comps };
}

// Distance (in px, chessboard metric) from each pixel to the nearest set pixel of `mask`, capped.
export function distanceTo(mask, w, h, cap = 255) {
  const d = new Float32Array(w * h).fill(cap);
  for (let i = 0; i < w * h; i++) if (mask[i]) d[i] = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; let v = d[i];
    if (x > 0) v = Math.min(v, d[i - 1] + 1);
    if (y > 0) { v = Math.min(v, d[i - w] + 1); if (x > 0) v = Math.min(v, d[i - w - 1] + 1); if (x < w - 1) v = Math.min(v, d[i - w + 1] + 1); }
    d[i] = v;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x; let v = d[i];
    if (x < w - 1) v = Math.min(v, d[i + 1] + 1);
    if (y < h - 1) { v = Math.min(v, d[i + w] + 1); if (x < w - 1) v = Math.min(v, d[i + w + 1] + 1); if (x > 0) v = Math.min(v, d[i + w - 1] + 1); }
    d[i] = v;
  }
  return d;
}

// Refine the model's alpha. lab: { L, a, b } planes of the crop; bg: the
// background's Lab colour. Options per asset (data/art-assets.js OPTIONS):
//   holes: 'auto' (default) or 'keep' (never clear trapped cream: for cream objects)
//   shadow: 'remove' (default) or 'keep'
//   unsure: true for a cream object shaded in cream (the envelope): a fainter
//           guess counts as the silhouette and nothing is read as shadow
//   faint: a lower silhouette threshold for one asset whose pale parts the model barely sees
// Returns { alpha, report } where report counts what each step changed.
//
// The steps:
//   1. Silhouette: every pixel the model gives at least a little (MATTE.faint).
//      The model is sure of outlines but often only half sure of white or pale
//      parts (a cow's white body, a flag's sky-blue cloth, a watch's cream dial),
//      so a faint guess inside the outline still counts. Solid parts touching
//      the crop's edge belong to a neighbour (a wing tip of the next pose) and
//      are taken out first; tiny separate specks are dropped.
//   2. Shadow: half-sure pixels joined to the outside that are just a darker
//      version of the cream paper (same hue) are contact shadow, not object.
//   3. Gaps: an enclosed gap in the silhouette stays transparent when it looks
//      like the paper (cream, the model near 0, nothing inside it: a mug's
//      handle, a net's mesh); otherwise it is object and is filled.
//   4. Trapped cream the model kept: a flat paper-coloured patch with object
//      on every side is cleared.
//   5. Alpha: solid inside the silhouette; only the outline band (MATTE.band)
//      keeps the model's soft edge.
export function refineAlpha({ alpha: modelAlpha, lab, w, h, bg, holes = 'auto', shadow = 'remove', unsure = false, faint = null }) {
  const n = w * h;
  const delta = new Float32Array(n);
  for (let i = 0; i < n; i++) delta[i] = Math.hypot(lab.L[i] - bg[0], lab.a[i] - bg[1], lab.b[i] - bg[2]);
  const report = { neighbourParts: 0, specks: 0, shadowCleared: 0, gapsCleared: 0, gapsFilled: 0, trappedCleared: 0, softEdge: 0 };
  const bgHue = Math.atan2(bg[2], bg[1]);
  const bgC = Math.hypot(bg[1], bg[2]);
  // Shadow-coloured: the paper's own hue, a little darker. White, grey and coloured parts are not.
  const shadowLike = (i) => {
    const dL = lab.L[i] - bg[0];
    if (dL >= 1 || dL <= -40) return false;
    const C = Math.hypot(lab.a[i], lab.b[i]);
    if (C < bgC * 0.6 || C > bgC * 1.6 + 2) return false;
    let dh = Math.abs(Math.atan2(lab.b[i], lab.a[i]) - bgHue); if (dh > Math.PI) dh = 2 * Math.PI - dh;
    return dh < 0.45;
  };
  const a = Float32Array.from(modelAlpha);

  // 1. Neighbours' solid parts out (with a small margin), then the faint silhouette.
  {
    const hard = new Uint8Array(n);
    for (let i = 0; i < n; i++) hard[i] = a[i] > 0.5 ? 1 : 0;
    const { labels, comps } = components(hard, w, h);
    if (comps.some((c) => !c.touchesEdge)) {
      const theirs = new Uint8Array(n);
      for (let i = 0; i < n; i++) if (labels[i] && comps[labels[i] - 1].touchesEdge) { theirs[i] = 1; report.neighbourParts++; }
      const near = distanceTo(theirs, w, h, 4);
      for (let i = 0; i < n; i++) if (near[i] <= 3) a[i] = 0;
    }
  }
  const T = faint ?? (unsure ? MATTE.faintUnsure : MATTE.faint);
  const sil = new Uint8Array(n);
  for (let i = 0; i < n; i++) sil[i] = a[i] > T ? 1 : 0;

  // 2. Contact shadow.
  if (shadow !== 'keep' && !unsure) {
    const soft = new Uint8Array(n);
    for (let i = 0; i < n; i++) soft[i] = a[i] < 0.5 ? 1 : 0;
    const { labels, comps } = components(soft, w, h);
    for (let i = 0; i < n; i++) {
      if (sil[i] && soft[i] && comps[labels[i] - 1].touchesEdge && shadowLike(i)) { sil[i] = 0; report.shadowCleared++; }
    }
  }

  // Specks and pieces touching the crop's edge (what is left of a neighbour).
  {
    const { labels, comps } = components(sil, w, h);
    const keep = comps.map((c) => c.area >= MATTE.speckFrac * n);
    const inner = comps.some((c, k) => keep[k] && !c.touchesEdge);
    for (let i = 0; i < n; i++) {
      if (!labels[i]) continue;
      const k = labels[i] - 1;
      if (!keep[k] || (inner && comps[k].touchesEdge)) { sil[i] = 0; report.specks++; }
    }
  }

  // 3. Enclosed gaps.
  {
    const open = new Uint8Array(n);
    for (let i = 0; i < n; i++) open[i] = sil[i] ? 0 : 1;
    const { labels: gapLabels, comps: gaps } = components(open, w, h, { keepPixels: true });
    // Gaps that hold a separate solid piece (a watch's hands inside its dial).
    const { labels: pieceLabels, comps: pieces } = components(sil, w, h);
    let main = 0;
    pieces.forEach((c, k) => { if (c.area > pieces[main].area) main = k; });
    const withIsland = new Set();
    for (let i = 0; i < n; i++) {
      if (!pieceLabels[i] || pieceLabels[i] - 1 === main) continue;
      for (const q of [i - 1, i + 1, i - w, i + w]) if (q >= 0 && q < n && gapLabels[q]) withIsland.add(gapLabels[q]);
    }
    gaps.forEach((c, k) => {
      if (c.touchesEdge) return;
      const ds = c.pixels.map((p) => delta[p]).sort((x, y) => x - y);
      const meanAlpha = c.pixels.reduce((s, p) => s + modelAlpha[p], 0) / c.area;
      if (ds[ds.length >> 1] > MATTE.holeKeepDelta || meanAlpha > MATTE.holeKeepAlpha || withIsland.has(k + 1)) {
        for (const p of c.pixels) sil[p] = 1;
        report.gapsFilled += c.area;
      } else report.gapsCleared += c.area;
    });
  }

  // 4. Trapped cream the model kept.
  if (holes !== 'keep' && !unsure) {
    const trap = new Uint8Array(n);
    for (let i = 0; i < n; i++) trap[i] = sil[i] && a[i] > 0.5 && delta[i] < MATTE.trapDelta ? 1 : 0;
    const { comps } = components(trap, w, h, { keepPixels: true });
    for (const c of comps) {
      if (c.area < MATTE.trapMinFrac * n) continue;
      let open = false;
      for (const p of c.pixels) {
        const x = p % w, y = (p - x) / w;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !sil[p - 1] || !sil[p + 1] || !sil[p - w] || !sil[p + w]) { open = true; break; }
      }
      if (open) continue;
      for (const p of c.pixels) sil[p] = 0;
      report.trappedCleared += c.area;
    }
  }

  // 5. Solid inside, soft only in the outline band.
  const outside = new Uint8Array(n);
  for (let i = 0; i < n; i++) outside[i] = sil[i] ? 0 : 1;
  const dist = distanceTo(outside, w, h, MATTE.band + 2);
  const alpha = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (!sil[i]) continue;
    if (dist[i] > MATTE.band) { alpha[i] = 1; continue; }
    const v = Math.min(1, Math.max(0, (a[i] - T) / (MATTE.solidAlpha - T)));
    alpha[i] = v < 0.02 ? 0 : v > 0.98 ? 1 : v;
    if (v < 1) report.softEdge++;
  }
  return { alpha, report };
}

// Remove the background's colour from semi-transparent edge pixels:
// observed = a * object + (1 - a) * background, so object = (observed - (1 - a) * bg) / a.
// rgb: Uint8 RGB (3 channels); returns Uint8ClampedArray RGBA.
export function decontaminate(rgb, alpha, w, h, bgRgb) {
  const out = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const a = alpha[i];
    const o = i * 3, q = i * 4;
    if (a <= 0) { out[q + 3] = 0; continue; }
    if (a >= 1) { out[q] = rgb[o]; out[q + 1] = rgb[o + 1]; out[q + 2] = rgb[o + 2]; out[q + 3] = 255; continue; }
    const ae = Math.max(a, 0.25); // very faint pixels would blow up: limit the correction
    for (let c = 0; c < 3; c++) out[q + c] = (rgb[o + c] - (1 - ae) * bgRgb[c]) / ae;
    out[q + 3] = Math.round(a * 255);
  }
  return out;
}

// The tight box around alpha > thr: [x, y, w, h], or null when empty.
export function alphaBox(alpha, w, h, thr = 0.03) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (alpha[y * w + x] > thr) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}
