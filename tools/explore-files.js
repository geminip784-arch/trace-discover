// tools/explore-files.js — writes data/explore/files.js: which of Explore's pictures and
// voice files are there (PR K), so the app never asks for a file that is not.
// Run: npm run explore-files     (npm run art and npm run build-site write it too)
//   voice: the lines with a recording, assets/voice/explore/<line id>.mp3
//   tiles: the landmarks with a picture, assets/art/landmarks/<tile>.webp
// A voice file whose name is no line's id is left out, and named here: usually a typing slip.

import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COUNTRIES } from '../data/explore/countries.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const landmarks = COUNTRIES.flatMap((c) => c.regions.flatMap((r) => r.landmarks));
const LINE_IDS = new Set(landmarks.flatMap((l) => l.lines.map((line) => line.id)));
const TILES = new Set(landmarks.map((l) => l.tile));

const names = (dir, ext) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(ext)).map((f) => f.slice(0, -ext.length)).sort() : []);

// What is in `root`'s assets: { voice, tiles, unknown (voice files that are no line's) }.
export function exploreFiles(root = ROOT) {
  const voice = names(path.join(root, 'assets/voice/explore'), '.mp3');
  return {
    voice: voice.filter((id) => LINE_IDS.has(id)),
    tiles: names(path.join(root, 'assets/art/landmarks'), '.webp').filter((t) => TILES.has(t)),
    unknown: voice.filter((id) => !LINE_IDS.has(id)),
  };
}

const list = (ids) => (ids.length ? `[\n${ids.map((id) => `  '${id}',\n`).join('')}]` : '[]');
export const filesModule = ({ voice, tiles }) => `// data/explore/files.js — written by tools/explore-files.js (npm run explore-files). Do not edit by hand.
// The voice files and the landmark pictures that are there. The app asks for no others.

export const VOICE_FILES = ${list(voice)};

export const TILE_FILES = ${list(tiles)};
`;

// Writes it for the files in `root`, into `out` (the repository, or the site being built).
export function writeExploreFiles(out = ROOT, root = ROOT) {
  const files = exploreFiles(root);
  writeFileSync(path.join(out, 'data/explore/files.js'), filesModule(files));
  return files;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { voice, tiles, unknown } = writeExploreFiles();
  console.log(`data/explore/files.js: ${voice.length} of ${LINE_IDS.size} lines have a voice file, ${tiles.length} of ${TILES.size} landmarks have a picture`);
  if (unknown.length) {
    console.error(`These voice files are no line's id, so the app does not use them: ${unknown.map((u) => `${u}.mp3`).join(', ')}`);
    process.exitCode = 1;
  }
}
