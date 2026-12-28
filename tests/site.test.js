// Run: node --test tests/site.test.js
// Slice A1: the published site (tools/build-site.js). Only the app goes out:
// no raw art, docs, tools, tests or dev pages; and nothing the app loads is missing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildSite, appFiles, SITE, notShipped } from '../tools/build-site.js';

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
buildSite(out);
const has = (f) => fs.existsSync(path.join(out, f));

test('the site holds the app and every file it loads', () => {
  for (const f of ['index.html', 'sw.js', 'src/offline.js', 'src/screens.js', 'assets/art/manifest.json', 'assets/fonts/OFL.txt', 'manifest.webmanifest', 'assets/icons/icon-512.png']) assert.ok(has(f), f);
  const files = appFiles();
  assert.ok(files.length > 100);
  assert.deepEqual(files.filter((f) => !has(f)), []);
});

test('raw art, docs, tools, tests and dev pages are left out', () => {
  for (const f of ['art', 'docs', 'tools', 'tests', 'node_modules', 'package.json', 'CLAUDE.md', ...SITE.devPages, ...SITE.devModules]) {
    assert.ok(!has(f), `${f} would be published`);
  }
  assert.deepEqual(fs.readdirSync(out).sort(), ['assets', 'data', 'index.html', 'manifest.webmanifest', 'src', 'sw.js']);
});

test('no dev module is loaded by the app', () => {
  const files = new Set(appFiles());
  for (const m of SITE.devModules) assert.ok(!files.has(m), m);
});

// PR H: art no screen draws stays in the repository but is not published.
test('PR H: the files no screen draws are kept in the repository and left out of the site', () => {
  const list = (d) => fs.readdirSync(d).flatMap((n) => (fs.statSync(path.join(d, n)).isDirectory() ? list(path.join(d, n)) : [path.join(d, n)]));
  const inRepo = list('assets').map((f) => f.split(path.sep).join('/'));
  for (const k of Object.keys(SITE.notShipped)) assert.ok(inRepo.some((f) => notShipped(f) && f.startsWith(k)), `${k}: nothing in the repository matches it`);
  const left = inRepo.filter(notShipped);
  assert.ok(left.length >= 50, `${left.length} files left out`);
  for (const f of left) assert.ok(!has(f), `${f} is published`);
  for (const f of left) assert.ok(!appFiles().includes(f), `${f} is loaded by the app`);
  assert.ok(has('assets/art/jugnu/jugnu-wave.webp') && has('assets/art/story/story-duck-1.webp') && !has('assets/art/story/story-monkey-parade-4.webp') && has('assets/fonts/noto-naskh-arabic-arabic-700-normal.woff2'));
});

test.after(() => fs.rmSync(out, { recursive: true, force: true }));
