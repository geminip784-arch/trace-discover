// src/clay.js — *pure*: clay made in code (PR E, E1).
//
// For the game pictures whose geometry must stay exact (the shapes game,
// Missing piece's shapes, the colors game's paint blobs, Odd one out's rule
// badges, the shadows game's silhouettes) no clay picture is painted: the
// drawing itself is kept, outline for outline, and clay is laid over it in
// code, in the same light as the clay art (from the top left):
//   - the texture of the matching clay swatch (assets/art/swatches, its flat
//     centre only), as a soft grain over the drawing's own colours;
//   - a soft highlight toward the top left and a lit edge there;
//   - a slightly darker rim, deeper toward the bottom right;
//   - a soft contact shadow under it.
// The drawing is never changed: its outline element, its colours and its
// box stay as they are (tests/games5f.test.js still measures the drawings),
// and everything here is drawn from the drawing's own silhouette.
//
// Each call gets its own ids (one page can hold many clay pictures).

export const SWATCH_DIR = 'assets/art/swatches';

// The six clay swatches, with each one's mean lightness (sRGB, 0..1), so its
// grain can be laid over any colour as a texture centred on mid-grey.
export const SWATCHES = {
  cream: { mean: 0.921, rgb: [242, 234, 219] },
  honey: { mean: 0.679, rgb: [217, 168, 95] },
  blue: { mean: 0.625, rgb: [95, 172, 223] },
  yellow: { mean: 0.809, rgb: [239, 210, 79] },
  red: { mean: 0.394, rgb: [212, 71, 63] },
  green: { mean: 0.504, rgb: [75, 150, 76] },
};
// How much the swatch's grain is lifted (its own grain is very fine: about 1.5 % of lightness).
const GRAIN = 7;

const hexRgb = (hex) => {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16));
};
const hueOf = ([r, g, b]) => {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) {
    if (max === R) h = 60 * (((G - B) / d) % 6);
    else if (max === G) h = 60 * ((B - R) / d + 2);
    else h = 60 * ((R - G) / d + 4);
  }
  return { h: (h + 360) % 360, s, l };
};

// The swatch whose clay matches a paint: by its hue (pink and red the red
// clay, orange and yellow the yellow, purple and blue the blue, green the
// green, brown the honey); pale or grey paints the cream.
export function swatchFor(paint) {
  const { h, s, l } = hueOf(hexRgb(paint));
  if (s < 0.22 || l > 0.9) return 'cream';
  if (l < 0.45 && h > 15 && h < 50) return 'honey';
  if (h >= 290 || h < 15) return 'red';
  if (h < 70) return 'yellow';
  if (h < 170) return 'green';
  return 'blue';
}

let next = 0;
const uid = () => `clay${(next += 1).toString(36)}`;

const num = (v) => Number(v.toFixed(2));

// The clay layers round a drawing (SVG markup, no outer <svg>), for a picture
// whose drawing lies in box [x, y, w, h] (its viewBox). Returns markup to put
// where the drawing was. Options:
//   swatch: which clay (SWATCHES key); default from `paint`, or cream.
//   paint:  the drawing's main colour (picks the swatch).
//   shadow: the contact shadow under it (default true).
//   tone:   a colour to turn the whole drawing into first (the silhouettes: plum-grey clay).
export function clayLayers(body, box, { swatch = null, paint = null, shadow = true, tone = null } = {}) {
  const [x, y, w, h] = box;
  const s = Math.min(w, h);
  const sw = SWATCHES[swatch ?? (paint ? swatchFor(paint) : 'cream')] ? (swatch ?? (paint ? swatchFor(paint) : 'cream')) : 'cream';
  const mean = SWATCHES[sw].mean;
  const id = uid();
  const pad = s * 0.25;
  const region = `x="${num(x - pad)}" y="${num(y - pad)}" width="${num(w + 2 * pad)}" height="${num(h + 2 * pad)}"`;
  const user = `filterUnits="userSpaceOnUse" ${region} color-interpolation-filters="sRGB"`;
  const grey = `${num(GRAIN * 0.2126)} ${num(GRAIN * 0.7152)} ${num(GRAIN * 0.0722)} 0 ${num(0.5 - GRAIN * mean)}`;
  const toneM = tone ? (() => {
    const [r, g, b] = hexRgb(tone).map((c) => num(c / 255));
    return `<filter id="${id}k" ${user}><feColorMatrix type="matrix" values="0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  0 0 0 1 0"/></filter>`;
  })() : '';
  // The swatch's flat centre: the middle of the swatch, zoomed so its worn edges never show.
  const zoom = 1.8;
  const tex = `<pattern id="${id}t" patternUnits="userSpaceOnUse" x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}">`
    + `<image href="${SWATCH_DIR}/swatch-${sw}.webp" x="${num(-(zoom - 1) * w / 2)}" y="${num(-(zoom - 1) * h / 2)}" width="${num(w * zoom)}" height="${num(h * zoom)}" preserveAspectRatio="none"/></pattern>`;
  const blur = num(s * 0.035);
  const off = num(s * 0.022);
  return `<defs>`
    + `<g id="${id}b">${tone ? `<g filter="url(#${id}k)">${body}</g>` : body}</g>${toneM}`
    // white silhouette: the drawing's own shape, strokes and all, as a mask
    + `<filter id="${id}w" ${user}><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0"/></filter>`
    + `<mask id="${id}m" maskUnits="userSpaceOnUse" ${region}><use href="#${id}b" filter="url(#${id}w)"/></mask>`
    // the contact shadow: warm brown, soft, a little below
    + `<filter id="${id}s" ${user}><feGaussianBlur in="SourceAlpha" stdDeviation="${num(s * 0.03)}"/>`
    + `<feOffset dy="${num(s * 0.045)}"/><feColorMatrix type="matrix" values="0 0 0 0 0.3  0 0 0 0 0.19  0 0 0 0 0.08  0 0 0 0.34 0"/></filter>`
    // the rim: a soft dark band inside the edge all round, deeper toward the bottom right
    + `<filter id="${id}r" ${user}><feGaussianBlur in="SourceAlpha" stdDeviation="${blur}" result="bl"/>`
    + `<feComposite in="SourceAlpha" in2="bl" operator="arithmetic" k2="1" k3="-1" result="all"/>`
    + `<feOffset in="bl" dx="${-off}" dy="${-off}" result="sh"/>`
    + `<feComposite in="SourceAlpha" in2="sh" operator="arithmetic" k2="1" k3="-1" result="br"/>`
    + `<feFlood flood-color="#3A2410" flood-opacity="0.16"/><feComposite in2="all" operator="in" result="a"/>`
    + `<feFlood flood-color="#3A2410" flood-opacity="0.3"/><feComposite in2="br" operator="in" result="b"/>`
    + `<feMerge><feMergeNode in="a"/><feMergeNode in="b"/></feMerge></filter>`
    // the lit edge toward the top left
    + `<filter id="${id}l" ${user}><feGaussianBlur in="SourceAlpha" stdDeviation="${blur}"/>`
    + `<feOffset dx="${off}" dy="${off}" result="sh"/>`
    + `<feComposite in="SourceAlpha" in2="sh" operator="arithmetic" k2="1" k3="-1" result="tl"/>`
    + `<feFlood flood-color="#FFFFFF" flood-opacity="0.5"/><feComposite in2="tl" operator="in"/></filter>`
    // the grain: the swatch as greys round mid-grey, laid on with overlay
    + `<filter id="${id}g" ${user}><feGaussianBlur stdDeviation="${num(s * 0.006)}"/><feColorMatrix type="matrix" values="${grey}  ${grey}  ${grey}  0 0 0 1 0"/></filter>`
    + tex
    // the soft highlight toward the top left
    + `<radialGradient id="${id}h" cx="0.3" cy="0.24" r="0.55"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.42"/>`
    + `<stop offset="0.6" stop-color="#FFFFFF" stop-opacity="0.08"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>`
    + `</defs>`
    + (shadow ? `<use class="clay-shadow" href="#${id}b" filter="url(#${id}s)"/>` : '')
    + `<use class="clay-body" href="#${id}b"/>`
    + `<rect class="clay-grain" x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" fill="url(#${id}t)" filter="url(#${id}g)" mask="url(#${id}m)" style="mix-blend-mode:overlay" opacity="0.8" pointer-events="none"/>`
    + `<rect class="clay-light" x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" fill="url(#${id}h)" mask="url(#${id}m)" pointer-events="none"/>`
    + `<use class="clay-rim" href="#${id}b" filter="url(#${id}r)" pointer-events="none"/>`
    + `<use class="clay-lit" href="#${id}b" filter="url(#${id}l)" pointer-events="none"/>`;
}

// A whole SVG picture (as the games' data makes them: one <svg> with a
// viewBox) wrapped in clay. Its opening tag stays (class "clay-made" added),
// its drawing goes inside clayLayers unchanged.
export function clayWrap(art, opts = {}) {
  const open = art.match(/^<svg[^>]*>/)[0];
  // The drawings' glossy white shine marks are left out: clay has its own soft light.
  art = art.replace(/<ellipse [^>]*fill="#fff" opacity="\.(4|45|55)"[^>]*\/>/g, '');
  const vb = open.match(/viewBox="([^"]+)"/)[1].trim().split(/[\s,]+/).map(Number);
  const body = art.slice(open.length, art.length - '</svg>'.length);
  const tag = /class="/.test(open) ? open.replace(/class="([^"]*)"/, 'class="$1 clay-made"') : open.replace('<svg ', '<svg class="clay-made" ');
  return `${tag}${clayLayers(body, vb, opts)}</svg>`;
}

// The shadows game's silhouettes: deep plum-grey clay.
export const SILHOUETTE = '#4B4058';

// A clay picture (a cut-out WebP) in a box, turned into a colour of clay
// with the same treatment: Colors' pink sock (from the plain clay sock, in
// code) and the shadows' silhouettes. `tint` is a colour matrix's 20 values.
export function clayPictureTinted(file, box, matrix, opts = {}) {
  const body = tintedImage(file, [0, 0, box, box], matrix);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box} ${box}" class="art clay-made" style="overflow:visible">${clayLayers(body, [0, 0, box, box], opts)}</svg>`;
}
// A clay picture in box [x, y, w, h] with a colour matrix laid on it (markup, no outer <svg>).
export function tintedImage(file, [x, y, w, h], matrix) {
  const id = uid();
  return `<filter id="${id}p" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${matrix}"/></filter>`
    + `<image href="${file}" x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" preserveAspectRatio="xMidYMid meet" filter="url(#${id}p)"/>`;
}

// A colour matrix that keeps a picture's shading (its lightness) but turns
// its colour to `hex`, at the given mean lightness of the source (so the
// source's middle tone lands on `hex`).
export function tintMatrix(hex, sourceMean) {
  const [r, g, b] = hexRgb(hex).map((c) => c / 255);
  const row = (c) => `${num(0.2126 * c / sourceMean)} ${num(0.7152 * c / sourceMean)} ${num(0.0722 * c / sourceMean)} 0 0`;
  return `${row(r)}  ${row(g)}  ${row(b)}  0 0 0 1 0`;
}
// A flat colour keeping only the picture's outline (its alpha).
export function flatMatrix(hex) {
  const [r, g, b] = hexRgb(hex).map((c) => num(c / 255));
  return `0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  0 0 0 1 0`;
}
