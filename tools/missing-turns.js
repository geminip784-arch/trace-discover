// tools/missing-turns.js — run with: npm run missing-turns (after new art for Missing piece's pictures)
// Measures, once, what Missing piece level 6 may ask, and writes data/missing-turns.js. There every
// piece has been turned, so the picture on it must say which way is up. For each picture, the
// quarters, halves and corners whose piece is at least MIN_PICTURE picture and looks clearly
// different in each of its four turns. (A corner's outline always says which way it goes.)
// It looks at the clay pictures, as the game draws them, in a headless browser, so it needs
// Playwright (installed in the cloud session; not needed to run the app or the tests).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { PARTS, partPoly, bbox } from '../src/missing-rules.js';
import { MISSING_PICTURES, COLORS, clayMissingPicture } from '../data/games.js';

const MIN_PICTURE = 0.25; // of the piece
const CLEAR = 0.11;       // how unlike itself a turned piece must be (mean color difference, 0..1)
const S = 120;            // the card, in pixels
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: S, height: S } });
const shot = async (markup, ground) => {
  await page.setContent(`<body style="margin:0;background:${ground}"><svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" style="display:block">${markup}</svg></body>`);
  await page.waitForTimeout(60);
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(async ({ png, S }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${png}`;
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: S, height: S });
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    return Array.from(g.getImageData(0, 0, S, S).data);
  }, { png, S });
};
const tint = (hex, white = 0.78) => `rgb(${[1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(v + (255 - v) * white); }).join(',')})`;

function inside([x, y], poly) {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (Math.abs(c) < 1e-9) continue;
    if (sign === 0) sign = Math.sign(c);
    else if (Math.sign(c) !== sign) return false;
  }
  return true;
}
// How unlike a part is from itself turned `turn` quarters clockwise: null when the turned outline does
// not lie on it, else the mean color difference over the piece.
function unlike(px, part, turn) {
  const poly = partPoly('card', part);
  const b = bbox(poly);
  const [cx, cy] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
  const at = ([x, y]) => (Math.min(S - 1, Math.floor(y * S)) * S + Math.min(S - 1, Math.floor(x * S))) * 4;
  let [sum, n, out] = [0, 0, 0];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const p = [(x + 0.5) / S, (y + 0.5) / S];
      if (!inside(p, poly)) continue;
      // Back through the turn, to the place on the piece that lies here now.
      let [dx, dy] = [p[0] - cx, p[1] - cy];
      for (let t = 0; t < turn; t++) [dx, dy] = [dy, -dx];
      const q = [cx + dx, cy + dy];
      n += 1;
      if (!inside(q, poly)) { out += 1; continue; }
      const [i, j] = [at(p), at(q)];
      sum += [0, 1, 2].reduce((a, k) => a + Math.abs(px[i + k] - px[j + k]), 0) / 765;
    }
  }
  return out / n > 0.05 ? null : sum / (n - out);
}

const found = {};
for (const [id, color] of Object.entries(MISSING_PICTURES)) {
  const art = clayMissingPicture(id, [S * 0.08, S * 0.08, S * 0.84, S * 0.84])
    .replace(/href="(assets\/[^"]+)"/g, (_, f) => `href="data:image/webp;base64,${readFileSync(new URL(f, root)).toString('base64')}"`);
  const onCard = await shot(art, tint(COLORS[color].paint));
  const onGreen = await shot(art, '#00FF00');
  const share = (part) => {
    const poly = partPoly('card', part);
    let all = 0;
    let pic = 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (!inside([(x + 0.5) / S, (y + 0.5) / S], poly)) continue;
      all += 1;
      const k = (y * S + x) * 4;
      if (!(onGreen[k] < 60 && onGreen[k + 1] > 200 && onGreen[k + 2] < 60)) pic += 1;
    }
    return pic / all;
  };
  const closest = (part) => Math.min(...[1, 2, 3].map((t) => unlike(onCard, part, t) ?? Infinity));
  const parts = PARTS.card.filter((p) => share(p) >= MIN_PICTURE && closest(p) >= CLEAR);
  found[id] = parts;
  console.log(id.padEnd(8), PARTS.card.map((p) => `${p} ${share(p).toFixed(2)}/${closest(p).toFixed(2)}`).join('  '));
}
await browser.close();

writeFileSync(new URL('data/missing-turns.js', root), `// data/missing-turns.js — written by tools/missing-turns.js (npm run missing-turns). Do not hand-edit.
// Missing piece level 6: each picture's parts whose piece says which way is up.
export const MISSING_TURNS = {
${Object.entries(found).map(([id, parts]) => `  ${id}: [${parts.map((v) => `'${v}'`).join(', ')}],`).join('\n')}
};
`);
console.log('wrote data/missing-turns.js');
