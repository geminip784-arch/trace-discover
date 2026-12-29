// tools/flip-stand-ins.cjs — `npm run flip-stand-ins` (dev only; needs Playwright and sharp).
// Draws a clay-looking picture for each flip book word that has no real clay art yet, in code:
// flat shapes, lit from the top left like the app's clay. Writes assets/flip-words/<word>.webp,
// 400 px, see-through. When a word's real picture is in assets/art, point data/flip-words.js at
// it and delete the word here.

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const sharp = require('sharp');

const OUT = path.join(__dirname, '../assets/flip-words');
const SIZE = 400;

// One lump of clay: every shape in it has one color and its own soft edge.
const clay = (color, shapes) => `<g filter="url(#clay)" fill="${color}" stroke="${color}" stroke-linejoin="round" stroke-linecap="round" stroke-width="6">${shapes}</g>`;
const line = (color, width, d) => clay(color, `<path d="${d}" fill="none" stroke-width="${width}"/>`);
const SKIN = '#D9A075', HAIR = '#4A3024';

const WORDS = {
  can: clay('#B9C3CC', '<path d="M95 85 h210 v240 q-105 45 -210 0Z"/>')
    + clay('#D9553F', '<path d="M92 130 q108 38 216 0 v150 q-108 38 -216 0Z"/>')
    + clay('#DCE3E8', '<ellipse cx="200" cy="86" rx="105" ry="32"/>')
    + clay('#F6D352', '<circle cx="200" cy="226" r="46"/>')
    + clay('#5FA850', '<path d="M200 182 q8 -26 32 -24 q-4 24 -32 24Z"/>')
    + clay('#A3AEB8', '<ellipse cx="215" cy="84" rx="34" ry="9"/>'),
  man: clay('#3F5E8C', '<path d="M138 268 H262 L258 366 H214 L200 300 L186 366 H142Z"/>') // trousers
    + clay('#6B4226', '<ellipse cx="160" cy="372" rx="33" ry="14"/><ellipse cx="240" cy="372" rx="33" ry="14"/>')
    + line('#3E9C8F', 34, 'M140 194 L98 258 M260 194 L302 258')
    + clay(SKIN, '<circle cx="93" cy="270" r="18"/><circle cx="307" cy="270" r="18"/><rect x="180" y="145" width="40" height="40"/>')
    + clay('#3E9C8F', '<path d="M145 172 Q200 192 255 172 L268 282 H132Z"/>')
    + clay(SKIN, '<circle cx="129" cy="102" r="13"/><circle cx="271" cy="102" r="13"/><path d="M134 92 a66 64 0 0 1 132 0 q2 74 -66 76 q-68 -2 -66 -76Z"/>')
    + clay(HAIR, '<path d="M130 88 q-6 -66 70 -68 q76 2 70 68 q-14 -8 -20 -28 q-50 16 -100 0 q-6 20 -20 28Z"/><path d="M168 129 q32 -18 64 0 q-32 9 -64 0Z"/>')
    + '<g fill="#33241A"><circle cx="176" cy="100" r="7"/><circle cx="224" cy="100" r="7"/></g><path d="M181 145 q19 14 38 0" fill="none" stroke="#8A4B35" stroke-width="6" stroke-linecap="round"/>',
  rat: line('#E3A0A0', 14, 'M312 296 Q388 300 366 226 Q352 182 384 160') // tail
    + clay('#8E8A93', '<path d="M118 304 Q112 184 218 172 Q332 172 336 300 Q300 322 118 304Z"/>') // body
    + clay('#E3A0A0', '<ellipse cx="162" cy="316" rx="26" ry="11"/><ellipse cx="284" cy="318" rx="34" ry="12"/>')
    + clay('#8E8A93', '<circle cx="176" cy="138" r="38"/><path d="M36 246 Q74 152 160 148 Q214 158 206 222 Q180 276 104 268 Q52 268 36 246Z"/>')
    + clay('#EDB3B3', '<circle cx="177" cy="140" r="22"/>')
    + clay('#E08A92', '<circle cx="38" cy="244" r="13"/>')
    + '<circle cx="108" cy="204" r="10" fill="#2B2430"/><circle cx="104.5" cy="200" r="3" fill="#fff"/><path d="M70 236 L26 208 M66 246 L16 236 M72 256 L28 276" stroke="#5E5A64" stroke-width="4" stroke-linecap="round"/>',
  bat: clay('#E3B878', '<path d="M120 370 q-50 -8 -58 -50 L215 120 L272 165Z"/>')
    + line('#CF9F5C', 14, 'M95 335 L238 148')
    + line('#3E7FC4', 36, 'M250 135 L325 40')
    + clay('#D9453A', '<circle cx="300" cy="295" r="46"/>')
    + line('#F6E7D8', 7, 'M272 268 q38 24 50 62'),
  rug: clay('#7E5BB5', '<ellipse cx="200" cy="215" rx="178" ry="112"/>')
    + clay('#F0C24B', '<ellipse cx="200" cy="211" rx="138" ry="84"/>')
    + clay('#E57F92', '<ellipse cx="200" cy="208" rx="98" ry="57"/>')
    + clay('#FBF1DC', '<ellipse cx="200" cy="206" rx="54" ry="29"/>'),
};

// The light: a bumpy surface with rounded edges, one lamp at the top left, a soft shine.
const FILTER = `<filter id="clay" filterUnits="userSpaceOnUse" x="0" y="0" width="400" height="400" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="2" seed="4" result="bumps"/>
  <feGaussianBlur in="SourceAlpha" stdDeviation="9" result="round"/>
  <feComposite in="round" in2="bumps" operator="arithmetic" k1=".35" k2=".85" result="surface"/>
  <feDiffuseLighting in="surface" surfaceScale="13" diffuseConstant="1.25" lighting-color="#fff" result="light"><feDistantLight azimuth="235" elevation="52"/></feDiffuseLighting>
  <feComposite in="SourceGraphic" in2="light" operator="arithmetic" k1=".68" k2=".38" result="lit"/>
  <feSpecularLighting in="round" surfaceScale="7" specularConstant=".35" specularExponent="16" lighting-color="#fff" result="shine"><feDistantLight azimuth="235" elevation="52"/></feSpecularLighting>
  <feComposite in="lit" in2="shine" operator="arithmetic" k2="1" k3=".6" result="shiny"/>
  <feComposite in="shiny" in2="SourceAlpha" operator="in"/>
</filter>`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
  for (const [word, art] of Object.entries(WORDS)) {
    await page.setContent(`<body style="margin:0;background:transparent"><svg width="${SIZE}" height="${SIZE}" viewBox="0 0 400 400"><defs>${FILTER}</defs>${art}</svg>`);
    const png = await page.screenshot({ omitBackground: true });
    // Cut to the picture, then centered in a square with a little room, so every word is drawn about as big.
    const cut = await sharp(png).trim().toBuffer();
    await sharp(cut).resize(SIZE - 24, SIZE - 24, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .extend({ top: 12, bottom: 12, left: 12, right: 12, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 86 }).toFile(path.join(OUT, `${word}.webp`));
  }
  await browser.close();
  console.log(`${Object.keys(WORDS).length} pictures in assets/flip-words/`);
})();
