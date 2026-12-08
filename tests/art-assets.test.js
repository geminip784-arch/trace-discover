// Run: node --test tests/art-assets.test.js
// Slice A1: the art list (data/art-assets.js) and what `npm run art` made from it.
// No packages: reads files and headers only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { artAssets, appUses, APP_ALIASES, SHEETS, VARIANT_COLORS, VARIANT_TOLERANCE, CATEGORIES } from '../data/art-assets.js';
import { sniffFormat, webpSize } from '../tools/art/fit.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const list = artAssets();
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/art/manifest.json'), 'utf8'));
const build = JSON.parse(fs.readFileSync(path.join(ROOT, 'art/art-build.json'), 'utf8'));
const byName = new Map(manifest.assets.map((a) => [a.name, a]));

test('every picture name the app uses has art (through the three renames)', () => {
  const names = new Set(list.map((a) => a.name));
  const missing = [...appUses().keys()].filter((n) => !names.has(APP_ALIASES[n] ?? n));
  assert.deepEqual(missing, []);
  assert.deepEqual(APP_ALIASES, { cap: 'cap-blue', 'home-nest': 'nest', 'furniture-sofa': 'sofa' });
});

test('names and output files are unique', () => {
  assert.equal(new Set(list.map((a) => a.name)).size, list.length);
  assert.equal(new Set(list.map((a) => a.file)).size, list.length);
});

test('every source picture is in art/incoming, and is a JPEG whatever its name says', () => {
  for (const source of new Set(list.map((a) => a.source))) {
    const file = path.join(ROOT, 'art/incoming', source);
    assert.ok(fs.existsSync(file), `${source} is missing`);
    assert.equal(sniffFormat(fs.readFileSync(file).subarray(0, 16)), 'jpeg', source);
  }
});

test('every listed asset was made, with the size and budget its category gives', () => {
  assert.equal(manifest.assets.length, list.length);
  let total = 0;
  for (const a of list) {
    const m = byName.get(a.name);
    assert.ok(m, `${a.name} is not in the manifest`);
    assert.equal(m.file, a.file);
    const bytes = fs.readFileSync(path.join(ROOT, a.file));
    const size = webpSize(bytes);
    assert.ok(size, `${a.file} is not a WebP`);
    assert.deepEqual([size.width, size.height], [m.width, m.height], a.name);
    assert.equal(bytes.length, m.bytes, a.name);
    assert.ok(bytes.length <= a.kb * 1024, `${a.name}: ${bytes.length} bytes is over ${a.kb} KB`);
    if (a.category === 'scene') {
      assert.deepEqual([size.width, size.height], [1920, 1080], a.name);
      assert.ok(a.focal.x >= 0 && a.focal.x <= 1 && a.focal.y >= 0 && a.focal.y <= 1, a.name);
      assert.deepEqual(m.focal, a.focal);
    } else {
      assert.ok(size.alpha, `${a.name} has no transparency`);
      assert.ok(Math.max(size.width, size.height) <= a.px, `${a.name} is larger than ${a.px} px`);
    }
    total += bytes.length;
  }
  assert.equal(manifest.totalBytes, total);
  assert.ok(total <= 8 * 1024 * 1024, `art is ${total} bytes, over 8 MB`);
});

test('nothing else is in assets/art', () => {
  const want = new Set([...list.map((a) => a.file), 'assets/art/manifest.json']);
  const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
  assert.deepEqual(walk('assets/art').filter((f) => !want.has(f)), []);
  for (const [name, c] of Object.entries(CATEGORIES)) {
    assert.ok(c.dir, name);
    if (name !== 'scene') assert.equal(c.px, c.css * 2, `${name}: art is made at twice its size on screen`);
  }
});

test('each sheet held exactly the objects listed (plus its known extras)', () => {
  for (const s of SHEETS) {
    const b = build.sheets.find((x) => x.sheet === s.sheet);
    assert.ok(b, `${s.sheet} is not in the build record`);
    assert.equal(b.objects.length, s.names.length + (s.extra?.length ?? 0), s.sheet);
    assert.deepEqual(b.objects.filter((o) => o.name).map((o) => o.name), s.names, s.sheet);
    assert.deepEqual(b.objects.filter((o) => !o.name).map((o) => o.slot), s.extra ?? [], s.sheet);
  }
});

test('colour variants are within tolerance of the four app colours', () => {
  const variants = build.assets.filter((a) => a.category === 'variant');
  assert.equal(variants.length, 32);
  for (const v of variants) {
    const colour = v.name.split('-').pop();
    assert.equal(v.color.target, VARIANT_COLORS[colour], v.name);
    assert.ok(v.color.distance <= VARIANT_TOLERANCE, `${v.name}: ${v.color.after} is ${v.color.distance} from ${v.color.target}`);
  }
});

test('the build record matches the published files (run `npm run art` after changing the list)', () => {
  for (const a of build.assets) assert.equal(a.bytes, byName.get(a.name)?.bytes, a.name);
  assert.equal(build.totals.bytes, manifest.totalBytes);
});
