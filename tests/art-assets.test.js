// Run: node --test tests/art-assets.test.js
// Slice A1: the art list (data/art-assets.js) and what `npm run art` made from it.
// No packages: reads files and headers only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { artAssets, appUses, APP_ALIASES, SHEETS, VARIANT_COLORS, VARIANT_TOLERANCE, CATEGORIES, FULL_SCREEN, NOT_YET, BOARDS, STORY_COLORS, DINO_GREEN } from '../data/art-assets.js';
import { BOARD_ART, WALL, SWATCHES } from '../data/boards.js';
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
    if (a.category === 'backdrop' || a.category === 'board') {
      // Slice A2: whole, never cropped: 1920 wide at the masters' own shape.
      // Kept at its own shape: the 4K paintings are a little wider than the 2K lesson places (16:9).
      assert.deepEqual([size.width, size.height], [1920, a.name.startsWith('scene-') || a.name === 'room-reading-corner' || a.name === 'board-takhti' ? 1080 : 1051], a.name);
      assert.equal(size.alpha, false, a.name);
    } else if (a.category === 'landmark') {
      // PR K: a whole clay tile on a square of plain wall.
      assert.deepEqual([size.width, size.height, size.alpha], [a.px, a.px, false], a.name);
    } else if (a.category === 'swatch') {
      assert.deepEqual([size.width, size.height], [a.px, a.px], a.name);
    } else if (a.category === 'scene') {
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
  assert.ok(total <= 14 * 1024 * 1024, `art is ${total} bytes, over 14 MB`);
  // Slice A2: nothing shipped is over 200 KB.
  assert.deepEqual(list.filter((a) => byName.get(a.name).bytes > 200 * 1024).map((a) => a.name), []);
});

test('nothing else is in assets/art', () => {
  const want = new Set([...list.map((a) => a.file), 'assets/art/manifest.json']);
  const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
  assert.deepEqual(walk('assets/art').filter((f) => !want.has(f)), []);
  for (const [name, c] of Object.entries(CATEGORIES)) {
    assert.ok(c.dir, name);
    if (FULL_SCREEN.includes(name)) assert.equal(c.px, 1920, `${name}: full-screen art is 1920 px wide (1.5x the tablet's 1280)`);
    else assert.equal(c.px, c.css * 2, `${name}: art is made at twice its size on screen`);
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

test('Slice A2: every raw file is either processed or set aside with a reason; inside-explore is the one den', () => {
  // PR B: the old place tiles are gone; home's objects are cut out of home-scene (data/room-art.js HOME_SCENE).
  const sources = new Set(list.map((a) => a.source));
  const raw = fs.readdirSync(path.join(ROOT, 'art/incoming')).filter((f) => f !== 'README.md');
  assert.deepEqual(raw.filter((f) => !sources.has(f) && !NOT_YET[f]), []);
  for (const f of Object.keys(NOT_YET)) assert.ok(!sources.has(f), `${f} is both used and set aside`);
  assert.ok(sources.has('inside-explore.jpg'));
  assert.deepEqual(raw.filter((f) => f.startsWith('inside-explore') && f !== 'inside-explore.jpg'), []);
});

test('Slice A2: names drop only the extra ".png"; story scenes keep their full names', () => {
  const names = new Set(list.map((a) => a.name));
  for (const n of ['room-learn', 'room-explore-shelf-2', 'room-play', 'room-mydeen', 'inside-explore', 'play-table', 'story-Prophet_Nuh_A.S-flood', 'story-Prophet_Yunus_A.S-fish', 'story-Prophet_Sulayman_A.S-ants']) {
    assert.ok(names.has(n), n);
  }
  assert.ok(![...names].some((n) => n.includes('.png')));
});

test('Slice A2: the dino green is one named setting, RGB(109, 152, 97), used nowhere else as a literal', () => {
  assert.equal(DINO_GREEN.toUpperCase(), '#6D9861');
  for (const f of ['data/art-assets.js', 'tools/art.js', 'tools/art-before-after.js']) {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.equal((text.match(/#6D9861/gi) ?? []).length, f === 'data/art-assets.js' ? 1 : 0, f);
  }
});

test('Slice A2: the dino is recoloured to its green, the lion has its shadow', () => {
  for (const n of [1, 2, 3, 4, 5]) {
    const d = build.assets.find((a) => a.name === `story-dino-${n}`);
    assert.equal(d.color.target, STORY_COLORS[`story-dino-${n}`]);
    assert.equal(STORY_COLORS[`story-dino-${n}`], DINO_GREEN);
    assert.ok(d.color.distance <= VARIANT_TOLERANCE, `${d.name}: ${d.color.after}`);
    assert.equal(list.find((a) => a.name === `story-lion-${n}`).options.contactShadow, true);
  }
  const lifted = build.assets.filter((a) => a.lift);
  assert.deepEqual(lifted.map((a) => a.name).sort(), ['inside-explore', 'room-explore-shelf-2']);
  assert.equal(lifted[0].lift.lift, lifted[1].lift.lift, 'the same lift on both');
});

test('Slice A2: data/boards.js matches the build (run `npm run art` after changing a board)', () => {
  for (const b of BOARDS) {
    const key = b.name.replace('board-', '');
    const a = build.assets.find((x) => x.name === b.name);
    assert.deepEqual(BOARD_ART[key], { file: a.file, width: a.width, height: a.height, surface: a.board.surface, frame: a.board.frame });
    const [sx, sy, sw, sh] = a.board.surface;
    const [fx, fy, fw, fh] = a.board.frame;
    assert.ok(fx < sx && fy < sy && fx + fw > sx + sw && fy + fh >= sy + sh, `${b.name}: the frame is round the surface`);
  }
  // The app reads the surface and frame only from this measurement: the same
  // numbers as the manifest's (a new board picture needs only `npm run art`).
  for (const [key, art] of Object.entries(BOARD_ART)) {
    const m = byName.get(`board-${key}`);
    assert.deepEqual([art.file, art.width, art.height, art.surface, art.frame], [m.file, m.width, m.height, m.surface, m.frame], key);
  }
  assert.match(WALL, /^#[0-9a-f]{6}$/);
  assert.deepEqual(Object.keys(SWATCHES).sort(), ['blue', 'cream', 'green', 'honey', 'red', 'yellow']);
  for (const f of Object.values(SWATCHES)) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
});

// PR #77 fix: an old design must never stay shipped. Every shipped picture was
// built from today's master in art/incoming (the same checksum `npm run art`
// recorded as sourceSha), and is the very file it wrote (fileSha). Changing a
// master without running `npm run art`, or putting an old WebP back by hand, fails here.
const sha256 = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
test('every shipped picture matches its current master in art/incoming, and is the file the pipeline wrote', () => {
  const stale = [];
  for (const a of manifest.assets) {
    assert.match(a.sourceSha ?? '', /^[0-9a-f]{64}$/, `${a.name}: no source checksum`);
    const listed = list.find((l) => l.name === a.name);
    assert.equal(a.source, listed.source, a.name);
    if (sha256(path.join(ROOT, 'art/incoming', a.source)) !== a.sourceSha) stale.push(`${a.name}: built from an older ${a.source}`);
    if (sha256(path.join(ROOT, a.file)) !== a.fileSha) stale.push(`${a.name}: ${a.file} is not the file npm run art wrote`);
  }
  assert.deepEqual(stale, []);
});

test('the shipped logo is the approved master: yellow letters on the light-blue plaque, cut from its cream background', () => {
  const logo = byName.get('logo-little-lanterns');
  assert.equal(logo.source, 'logo-little-lanterns.png.jpg');
  assert.equal(logo.sourceSha, sha256(path.join(ROOT, 'art/incoming/logo-little-lanterns.png.jpg')));
  assert.equal(logo.fileSha, sha256(path.join(ROOT, logo.file)));
  // The plaque's shape (about 2.1 : 1), not the old two-line coloured letters (2.5 : 1).
  assert.ok(logo.width / logo.height < 2.3, `${logo.width} x ${logo.height}`);
});
