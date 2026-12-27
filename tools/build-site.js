// tools/build-site.js — the published site, built into _site/ (Slice A1).
// Run: node tools/build-site.js [outDir]     (GitHub Actions runs it on every push to main)
//
// GitHub Pages used to serve the whole repository, raw art (art/incoming,
// about 155 MB) and screenshots (docs/screenshots, about 130 MB) included.
// Now only what the app needs is published: index.html, manifest.webmanifest,
// src/, data/, assets/ and sw.js. Left out: the raw art, docs, tools, tests, and the dev pages
// (recorder, glyphs, finds, voice, viewport, art-review) with their own modules;
// PR H: and the files in assets/ that no screen draws (SITE.notShipped).
// Before finishing it follows every import and fetch from index.html and fails
// if the app would ask for a file the site does not have.
//
// PR J: last, it writes _site/sw.js, the service worker that keeps the app
// working with no internet: the repository's sw.js with the list of every
// published file (and its hash) and the version put in. The version is a hash of
// every published file's path and content, sw.js's own code included, so it
// changes when a published file changes and only then.

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeExploreFiles } from './explore-files.js';
import { POSES } from '../src/quest-art.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

export const SITE = {
  // Not .nojekyll (PR J): GitHub Pages runs no Jekyll on a site published by a
  // workflow, and one file it would not serve stops the service worker's install.
  files: ['index.html', 'manifest.webmanifest'],
  dirs: ['src', 'data', 'assets'],
  // Dev pages (never published) and the modules only they load.
  devPages: ['recorder.html', 'glyphs.html', 'finds.html', 'voice.html', 'viewport.html', 'art-review.html'],
  devModules: ['src/recorder.js', 'src/glyphs-page.js', 'src/finds-page.js', 'src/voice-page.js', 'src/art-review-page.js', 'data/art-assets.js', 'data/room-art.js', 'data/world-shapes.js'],
  // PR H: files in assets/ that no screen draws (made ahead by `npm run art`, for
  // screens still to come, or set aside): kept in the repository, not published.
  // A path ending in '/' or '-' leaves out everything that starts with it.
  notShipped: {
    // The jungle adventure draws some poses (src/quest-art.js POSES); the rest wait for the storybook.
    ...Object.fromEntries(['dino', 'dragon', 'duck', 'elephant', 'lion', 'rabbit', 'tortoise'].flatMap((who) => [1, 2, 3, 4, 5]
      .filter((n) => !POSES[who]?.includes(n)).map((n) => [`assets/art/story/story-${who}-${n}.webp`, 'the animal stories: the storybook is not built yet ("soon", src/rooms.js)']))),
    // The little lessons: take these off when the bookshelf opens them (src/lesson-view.js is not in a screen yet).
    'assets/art/lessons/': 'the little lessons: their bookshelf is not built yet',
    ...Object.fromEntries(['wolf-', 'snake-', 'monkey-parade-', 'nana-tortoise-', 'rabbit-no-scarf-'].map((who) => [`assets/art/story/story-${who}`, 'the little lessons: their bookshelf is not built yet'])),
    'assets/art/backdrops/scene-': 'the little lessons: their bookshelf is not built yet',
    'assets/flags/design/': "the flags' exact designs, for npm run flags: the app shows the clay ones",
    'assets/art/backdrops/story-': "the prophets' stories' paintings: no story screen yet",
    'assets/art/backdrops/inside-explore.webp': 'the old Explore room: the rooms use room-explore (Slice H2)',
    'assets/art/backdrops/inside-play.webp': 'the old Play room: the rooms use room-play (Slice H2)',
    'assets/art/backdrops/mydeen-base.webp': 'the old My Deen room: the rooms use room-mydeen (Slice H2)',
    'assets/art/backdrops/week-train.webp': 'the week train: not built yet',
    'assets/art/backdrops/gallery-frames.webp': 'the old gallery behind the Explore room\'s frame: it is the world map now',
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

// PR J: every file in a built site except sw.js, as [path, sha256 in base64], sorted by path.
export function siteFiles(out) {
  const list = (dir) => readdirSync(path.join(out, dir), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? list(path.posix.join(dir, e.name)) : [path.posix.join(dir, e.name)]));
  return list('').filter((f) => f !== 'sw.js').sort()
    .map((f) => [f, createHash('sha256').update(readFileSync(path.join(out, f))).digest('base64')]);
}

// Replaces `from`, which must be in `text` exactly once.
function putOnce(text, from, to, what) {
  if (text.split(from).length !== 2) throw new Error(`${what}: "${from}" must be there exactly once`);
  return text.replace(from, () => to);
}

// PR J: _site/sw.js from the repository's sw.js. Returns its version.
function writeServiceWorker(out, root) {
  const source = readFileSync(path.join(root, 'sw.js'), 'utf8');
  const files = siteFiles(out);
  const version = createHash('sha256').update(JSON.stringify([source, files])).digest('hex').slice(0, 12);
  let text = putOnce(source, "const VERSION = 'dev'; // BUILD:VERSION", `const VERSION = '${version}'; // generated by tools/build-site.js`, 'sw.js');
  text = putOnce(text, 'const FILES = []; // BUILD:FILES', `const FILES = [\n${files.map((f) => `  ${JSON.stringify(f)},\n`).join('')}]; // generated by tools/build-site.js`, 'sw.js');
  writeFileSync(path.join(out, 'sw.js'), text);
  return version;
}

export function buildSite(out = path.join(ROOT, '_site'), root = ROOT) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const f of SITE.files) if (existsSync(path.join(root, f))) cpSync(path.join(root, f), path.join(out, f));
  const skip = new Set(SITE.devModules.map((m) => path.join(root, m)));
  for (const d of SITE.dirs) {
    cpSync(path.join(root, d), path.join(out, d), { recursive: true, filter: (src) => !skip.has(src) && !notShipped(path.relative(root, src).split(path.sep).join('/')) });
  }
  writeExploreFiles(out, root); // PR K: the voice files and landmark pictures that are there now
  const missing = appFiles(root).filter((f) => !existsSync(path.join(out, f)));
  if (missing.length) throw new Error(`The site would miss files the app loads:\n- ${missing.join('\n- ')}`);
  // PR J: this copy is the shipped one: it registers the service worker (src/offline.js).
  const page = path.join(out, 'index.html');
  writeFileSync(page, putOnce(readFileSync(page, 'utf8'), '<meta name="shipped" content="no">', '<meta name="shipped" content="yes">', 'index.html'));
  writeServiceWorker(out, root);
  return out;
}

const size = (dir) => readdirSync(dir).reduce((s, n) => {
  const p = path.join(dir, n);
  return s + (statSync(p).isDirectory() ? size(p) : statSync(p).size);
}, 0);

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const out = buildSite(process.argv[2] ? path.resolve(process.argv[2]) : undefined);
  console.log(`Site built in ${path.relative(ROOT, out) || out}: ${(size(out) / 1048576).toFixed(1)} MB`);
  const files = siteFiles(out);
  const bytes = files.reduce((s, [f]) => s + statSync(path.join(out, f)).size, 0);
  console.log(`Kept for use offline: ${files.length} files, ${(bytes / 1048576).toFixed(1)} MB, version ${readFileSync(path.join(out, 'sw.js'), 'utf8').match(/VERSION = '(\w+)'/)[1]}`);
}
