// tools/art/patch.js — pure: three small repairs to a finished cut-out, asked for per asset
// (`patch` in data/art-assets.js OPTIONS) where the cut-out model gets one part wrong:
//   grow: true        add the parts joined to the object that are clearly not paper and not its
//                     shadow, but that the model dropped (the picnic blanket). { darker, within }
//                     also takes parts that much darker than the paper, whatever their hue, in
//                     one box (shares of the crop): the monkey's gray wall
//   open: [[x, y, d, hue]] clear the paper seen through a loop, from these points (shares of the
//                     trimmed cut-out: a bag's strap, a lantern's handle); d: how far from the
//                     paper's colour it may be, where PATCH.paperDelta is too much or too little;
//                     hue: how far from its hue (the paper glows orange beside an orange strap)
//   biggest: true     keep only the biggest piece (a neighbour's glasses beside Nana Tortoise)
// rgba, rgb: 8-bit; lab: { L, a, b } planes; bg: the paper's Lab colour; box: the trimmed cut-out.

import { components } from './matte.js';

export const PATCH = {
  farDelta: 16,      // this far from the paper's colour can be object
  hueApart: 0.5,     // radians from the paper's hue: a coloured part
  grayShare: 0.55,   // or less than this share of the paper's chroma: a gray part
  paperDelta: 30,    // in a loop, paper in the shade is still within this
};

const hueGap = (lab, i, bg) => {
  const d = Math.abs(Math.atan2(lab.b[i], lab.a[i]) - Math.atan2(bg[2], bg[1]));
  return d > Math.PI ? 2 * Math.PI - d : d;
};

export function patchCutout({ rgba, rgb, lab, w, h, bg, box }, { grow = false, open = [], biggest = false }) {
  const out = Uint8ClampedArray.from(rgba);
  const paper = Math.hypot(bg[1], bg[2]);
  const delta = (i) => Math.hypot(lab.L[i] - bg[0], lab.a[i] - bg[1], lab.b[i] - bg[2]);
  const paperHued = (i, apart = PATCH.hueApart) => Math.hypot(lab.a[i], lab.b[i]) >= paper * PATCH.grayShare && hueGap(lab, i, bg) < apart;
  const flood = (seeds, may) => {
    const seen = new Uint8Array(w * h);
    const stack = seeds.filter((i) => may(i));
    for (const i of stack) seen[i] = 1;
    while (stack.length) {
      const i = stack.pop(), x = i % w;
      for (const q of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (q >= 0 && q < w * h && !seen[q] && may(q)) { seen[q] = 1; stack.push(q); }
      }
    }
    return seen;
  };
  if (grow) {
    const solid = [];
    for (let i = 0; i < w * h; i++) if (rgba[i * 4 + 3] > 200) solid.push(i);
    const { darker = Infinity, within: [x0, y0, x1, y1] = [0, 0, 1, 1] } = grow;
    const inBox = (i) => { const x = (i % w) / w, y = i / w / h; return x >= x0 && x <= x1 && y >= y0 && y <= y1; };
    const seen = flood(solid, (i) => rgba[i * 4 + 3] > 200 || (delta(i) > PATCH.farDelta && !paperHued(i)) || (bg[0] - lab.L[i] > darker && inBox(i)));
    for (let i = 0; i < w * h; i++) {
      if (!seen[i] || rgba[i * 4 + 3] === 255) continue;
      for (let c = 0; c < 3; c++) out[i * 4 + c] = rgb[i * 3 + c];
      out[i * 4 + 3] = 255;
    }
    // Gaps inside the grown part (a bright thread, a crease) are the object too.
    const outside = Uint8Array.from({ length: w * h }, (_, i) => (out[i * 4 + 3] < 128 ? 1 : 0));
    const { labels, comps } = components(outside, w, h);
    for (let i = 0; i < w * h; i++) if (labels[i] && !comps[labels[i] - 1].touchesEdge) {
      for (let c = 0; c < 3; c++) out[i * 4 + c] = rgb[i * 3 + c];
      out[i * 4 + 3] = 255;
    }
  }
  for (const [x, y, d = PATCH.paperDelta, apart] of open) {
    const seen = flood([Math.round(box[1] + y * box[3]) * w + Math.round(box[0] + x * box[2])], (i) => paperHued(i, apart) && delta(i) < d);
    for (let i = 0; i < w * h; i++) if (seen[i]) out[i * 4 + 3] = 0;
  }
  if (biggest) {
    const { labels, comps } = components(Uint8Array.from({ length: w * h }, (_, i) => (out[i * 4 + 3] ? 1 : 0)), w, h);
    const top = comps.reduce((m, c, k) => (c.area > comps[m].area ? k : m), 0) + 1;
    for (let i = 0; i < w * h; i++) if (labels[i] !== top) out[i * 4 + 3] = 0;
  }
  return out;
}
