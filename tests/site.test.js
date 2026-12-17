// Run: node --test tests/site.test.js
// Slice A1: the published site (tools/build-site.js). Only the app goes out:
// no raw art, docs, tools, tests or dev pages; and nothing the app loads is missing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildSite, appFiles, SITE } from '../tools/build-site.js';

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
buildSite(out);
const has = (f) => fs.existsSync(path.join(out, f));

test('the site holds the app and every file it loads', () => {
  for (const f of ['index.html', '.nojekyll', 'src/screens.js', 'assets/art/manifest.json', 'assets/fonts/OFL.txt', 'manifest.webmanifest', 'assets/icons/icon-512.png']) assert.ok(has(f), f);
  const files = appFiles();
  assert.ok(files.length > 100);
  assert.deepEqual(files.filter((f) => !has(f)), []);
});

test('raw art, docs, tools, tests and dev pages are left out', () => {
  for (const f of ['art', 'docs', 'tools', 'tests', 'node_modules', 'package.json', 'CLAUDE.md', ...SITE.devPages, ...SITE.devModules]) {
    assert.ok(!has(f), `${f} would be published`);
  }
  assert.deepEqual(fs.readdirSync(out).sort(), ['.nojekyll', 'assets', 'data', 'index.html', 'manifest.webmanifest', 'src']);
});

test('no dev module is loaded by the app', () => {
  const files = new Set(appFiles());
  for (const m of SITE.devModules) assert.ok(!files.has(m), m);
});

test.after(() => fs.rmSync(out, { recursive: true, force: true }));
