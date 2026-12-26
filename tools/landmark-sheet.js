// tools/landmark-sheet.js — the contact sheets of Explore's landmark tiles (PR K), one a country.
//   node tools/landmark-sheet.js [id ...]   writes docs/screenshots/pr-k/contact-sheet-<id>.png
//                                           (no id: every country)
// Every shipped tile (assets/art/landmarks/, as `npm run art` wrote it), one region a
// row, in the order of docs/explore-facts-<country>.md, with the landmark's id, its
// name there, and the grid and place it was cut from. A thin grey line marks each
// picture's own edge. Dev only (sharp); check it after a change to LANDMARK_GRIDS.

import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { artAssets } from '../data/art-assets.js';
import { factsDocs } from './explore-facts.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = path.join(ROOT, 'docs/screenshots/pr-k');
const TILE = 420, GAP = 24, HEAD = 56, TEXT = 78;
const esc = (t) => t.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

const art = new Map(artAssets().filter((a) => a.category === 'landmark').map((a) => [a.name, a]));

async function sheet({ id, regions }) {
  const width = GAP + 4 * (TILE + GAP);
  const rowH = HEAD + TILE + TEXT;
  const parts = [], text = [];
  for (const [r, region] of regions.entries()) {
    const top = r * rowH;
    text.push(`<text x="${GAP}" y="${top + 40}" font-size="28" font-weight="bold">${r + 1}. ${esc(region.name)}</text>`);
    for (const [i, l] of region.landmarks.entries()) {
      const a = art.get(l.id);
      const x = GAP + i * (TILE + GAP), y = top + HEAD;
      if (a) parts.push({ input: await sharp(path.join(ROOT, a.file)).resize(TILE, TILE).png().toBuffer(), left: x, top: y });
      text.push(`<rect x="${x - 0.5}" y="${y - 0.5}" width="${TILE + 1}" height="${TILE + 1}" fill="none" stroke="#BBB"/>`,
        `<text x="${x}" y="${y + TILE + 24}" font-size="18" font-weight="bold">${l.id}: ${esc(l.name)}</text>`,
        `<text x="${x}" y="${y + TILE + 48}" font-size="16" fill="#555">${a ? `${a.source}, tile ${a.index + 1}` : 'NO TILE'}</text>`);
    }
  }
  const file = path.join(OUT, `contact-sheet-${id}.png`);
  const height = regions.length * rowH;
  await sharp({ create: { width, height, channels: 3, background: '#FFFFFF' } })
    .composite([...parts, { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="DejaVu Sans, sans-serif" fill="#222">${text.join('')}</svg>`), left: 0, top: 0 }])
    .png({ palette: true, quality: 90 }).toFile(file);
  console.log(`${path.relative(ROOT, file)}: ${regions.length} regions, ${regions.reduce((s, g) => s + g.landmarks.length, 0)} landmarks, ${parts.length} tiles`);
}

const only = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
for (const country of factsDocs().filter((c) => !only.length || only.includes(c.id))) await sheet(country);
