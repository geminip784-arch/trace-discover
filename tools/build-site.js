// tools/build-site.js — the published site, built into _site/ (Slice A1).
// Run: node tools/build-site.js [outDir]     (GitHub Actions runs it on every push to main)
//
// GitHub Pages used to serve the whole repository, raw art (art/incoming,
// about 155 MB) and screenshots (docs/screenshots, about 130 MB) included.
// Now only what the app needs is published: index.html, src/, data/, assets/
// and .nojekyll. Left out: the raw art, docs, tools, tests, and the dev pages
// (recorder, glyphs, finds, voice, viewport, art-review) with their own modules;
// PR H: and the files in assets/ that no screen draws (SITE.notShipped).
// Before finishing it follows every import and fetch from index.html and fails
// if the app would ask for a file the site does not have.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

export const SITE = {
  files: ['index.html', '.nojekyll', 'manifest.webmanifest'],
  dirs: ['src', 'data', 'assets'],
  // Dev pages (never published) and the modules only they load.
  devPages: ['recorder.html', 'glyphs.html', 'finds.html', 'voice.html', 'viewport.html', 'art-review.html'],
  devModules: ['src/recorder.js', 'src/glyphs-page.js', 'src/finds-page.js', 'src/voice-page.js', 'src/art-review-page.js', 'data/art-assets.js', 'data/room-art.js'],
  // PR H: files in assets/ that no screen draws (made ahead by `npm run art`, for
  // screens still to come, or set aside): kept in the repository, not published.
  // A path ending in '/' or '-' leaves out everything that starts with it.
  notShipped: {
    'assets/art/story/': 'the animal stories: the storybook is not built yet ("soon", src/rooms.js)',
    'assets/art/backdrops/story-': "the prophets' stories' paintings: no story screen yet",
    'assets/art/backdrops/inside-explore.webp': 'the old Explore room: the rooms use room-explore (Slice H2)',
    'assets/art/backdrops/inside-play.webp': 'the old Play room: the rooms use room-play (Slice H2)',
    'assets/art/backdrops/mydeen-base.webp': 'the old My Deen room: the rooms use room-mydeen (Slice H2)',
    'assets/art/backdrops/week-train.webp': 'the week train: not built yet',
    'assets/art/backdrops/world-table.webp': 'the World table: not built yet (Explore, after the freeze)',
    ...Object.fromEntries(['back', 'body', 'front', 'point', 'side', 'sleep', 'wing-left', 'wing-right']
      .map((n) => [`assets/art/jugnu/jugnu-${n}.webp`, "a Jugnu pose or rig piece no screen uses (the app draws assets/jugnu.svg; home uses wave, cheer and think)"])),
    'assets/fonts/noto-naskh-arabic-arabic-400-normal.woff2': 'Regular Urdu: index.html declares only the Bold (700) face',
    'assets/fonts/README.md': 'where the fonts came from: a note for the repository, not the app',
  },
};
// PR H: whether a file (a path from the repository's root) is left out of the site (SITE.notShipped).
export const notShipped = (rel) => Object.keys(SITE.notShipped).some((k) => (/[/-]$/.test(k) ? rel.startsWith(k) || `${rel}/` === k : rel === k));

// Every file the app can load, starting from index.html: static and dynamic
// imports, src/href attributes, and fetches of fixed paths. data/chars/ is
// fetched by id at run time, so it is included whole.
export function appFiles(root = ROOT) {
  const seen = new Set();
  const queue = ['index.html'];
  const add = (from, ref) => {
    if (/^(https?:|data:|blob:|#|mailto:)/.test(ref) || ref.includes('${')) return;
    const clean = ref.split(/[?#]/)[0];
    if (!clean) return;
    const rel = path.posix.normalize(path.posix.join(path.posix.dirname(from), clean));
    if (!seen.has(rel)) queue.push(rel);
  };
  while (queue.length) {
    const file = queue.shift();
    if (seen.has(file)) continue;
    seen.add(file);
    const full = path.join(root, file);
    if (!existsSync(full) || !/\.(html|js|css)$/.test(file)) continue;
    const text = readFileSync(full, 'utf8');
    for (const m of text.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) add(file, m[1]);
    for (const m of text.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) add(file, m[1]);
    for (const m of text.matchAll(/\bimport\s+['"]([^'"]+)['"]/g)) add(file, m[1]);
    if (file.endsWith('.html')) for (const m of text.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)) add(file, m[1]);
    if (!file.endsWith('.js')) for (const m of text.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) add(file, m[1]);
    // fetch('data/...') paths are relative to the page, not the module.
    for (const m of text.matchAll(/\bfetch\(\s*['"]([^'"]+)['"]/g)) add('index.html', m[1]);
  }
  const listDir = (dir) => readdirSync(path.join(root, dir)).flatMap((n) => {
    const rel = `${dir}/${n}`;
    return statSync(path.join(root, rel)).isDirectory() ? listDir(rel) : [rel];
  });
  if (existsSync(path.join(root, 'data/chars'))) for (const f of listDir('data/chars')) seen.add(f);
  return [...seen].sort();
}

export function buildSite(out = path.join(ROOT, '_site'), root = ROOT) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const f of SITE.files) if (existsSync(path.join(root, f))) cpSync(path.join(root, f), path.join(out, f));
  const skip = new Set(SITE.devModules.map((m) => path.join(root, m)));
  for (const d of SITE.dirs) {
    cpSync(path.join(root, d), path.join(out, d), { recursive: true, filter: (src) => !skip.has(src) && !notShipped(path.relative(root, src).split(path.sep).join('/')) });
  }
  const missing = appFiles(root).filter((f) => !existsSync(path.join(out, f)));
  if (missing.length) throw new Error(`The site would miss files the app loads:\n- ${missing.join('\n- ')}`);
  return out;
}

const size = (dir) => readdirSync(dir).reduce((s, n) => {
  const p = path.join(dir, n);
  return s + (statSync(p).isDirectory() ? size(p) : statSync(p).size);
}, 0);

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const out = buildSite(process.argv[2] ? path.resolve(process.argv[2]) : undefined);
  console.log(`Site built in ${path.relative(ROOT, out) || out}: ${(size(out) / 1048576).toFixed(1)} MB`);
}
