// Run: node --test tests/explore.test.js
// PR K: Explore by country: the approved facts word for word, the navigation, what is
// hidden, the generated list of files, and the tiles' layout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COUNTRIES } from '../data/explore/countries.js';
import { PAKISTAN } from '../data/explore/pk.js';
import { VOICE_FILES, TILE_FILES } from '../data/explore/files.js';
import {
  visibleCountries, exploreStart, exploreOpen, exploreBack, exploreTiles, nextLine, hasVoice, voiceFile, tileFile, tileGrid, landmarkOf,
} from '../src/explore.js';
import { exploreFiles, filesModule } from '../tools/explore-files.js';
import { navigate, tuneFor } from '../src/session.js';
import { cornerButtons } from '../src/screen-parts.js';
import { leftRoom, rightRoom, isShort } from '../src/render.js';
import { minTarget } from '../src/rooms.js';
import { openFromHome } from './rooms-nav.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const facts = read('docs/explore-facts-pakistan.md').split('**Kept for later')[0];
const heading = (part) => part.split('\n')[0].replace(/\s*\(.*$/, '').trim();
const landmarks = PAKISTAN.regions.flatMap((r) => r.landmarks);

test('Pakistan is exactly the approved facts: regions, landmarks, order and every line, word for word', () => {
  const doc = facts.split(/^## /m).slice(1).map((part) => ({
    name: heading(part),
    landmarks: part.split(/^### /m).slice(1).map((l) => ({ name: heading(l), lines: [...l.matchAll(/^\| (pk-[a-z0-9]+-\d) \| (.*?) \| /gm)].map((m) => ({ id: m[1], text: m[2] })) })),
  }));
  assert.equal(doc.length, 6);
  assert.deepEqual(PAKISTAN.regions.map((r) => ({ name: r.name, landmarks: r.landmarks.map(({ name, lines }) => ({ name, lines })) })), doc);
});

test('4 landmarks a region, 3 lines a landmark, unique ids pk-<slug>-1 to 3; nothing kept for later', () => {
  for (const r of PAKISTAN.regions) assert.equal(r.landmarks.length, 4, r.name);
  for (const l of landmarks) {
    assert.match(l.id, /^pk-[a-z0-9]+$/);
    assert.deepEqual(l.lines.map((x) => x.id), [1, 2, 3].map((n) => `${l.id}-${n}`));
  }
  const ids = [...PAKISTAN.regions.map((r) => r.id), ...landmarks.flatMap((l) => [l.id, ...l.lines.map((x) => x.id)])];
  assert.equal(new Set(ids).size, ids.length);
  assert.doesNotMatch(read('data/explore/pk.js'), /shandur|markhor|taxila/i);
  assert.deepEqual(COUNTRIES.map((c) => c.id), ['pk']);
});

test('every landmark has its picture, and the list of files is what is in the repository', () => {
  for (const l of landmarks) assert.ok(fs.existsSync(path.join(ROOT, tileFile(l))), l.id);
  const now = exploreFiles();
  assert.deepEqual(now.unknown, [], 'a voice file whose name is no line');
  assert.deepEqual([VOICE_FILES, TILE_FILES], [now.voice, now.tiles], 'run npm run explore-files');
  assert.equal(read('data/explore/files.js'), filesModule(now));
});

test('the list: a recording is on it by its line\'s id; one with another name is not', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'explore-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  assert.deepEqual(exploreFiles(root), { voice: [], tiles: [], unknown: [] });
  fs.mkdirSync(path.join(root, 'assets/voice/explore'), { recursive: true });
  for (const f of ['pk-k2-2.mp3', 'pk-k2-9.mp3', 'notes.txt']) fs.writeFileSync(path.join(root, 'assets/voice/explore', f), '');
  const files = exploreFiles(root);
  assert.deepEqual([files.voice, files.unknown], [['pk-k2-2'], ['pk-k2-9']]);
  assert.match(filesModule(files), /VOICE_FILES = \[\n {2}'pk-k2-2',\n\];/);
  assert.equal(voiceFile('pk-k2-2'), 'assets/voice/explore/pk-k2-2.mp3');
  assert.deepEqual([hasVoice('pk-k2-2', new Set(files.voice)), hasVoice('pk-k2-1', new Set(files.voice))], [true, false]);
});

test('from the globe: with one country straight to its regions, a region, a landmark, and back the same way', () => {
  const regions = openFromHome('world');
  assert.deepEqual(regions, { screen: 'regions', country: 'pk' });
  const region = navigate(regions, { type: 'openPlace', id: 'kpk' });
  assert.deepEqual(region, { screen: 'landmarks', country: 'pk', region: 'kpk' });
  const page = navigate(region, { type: 'openPlace', id: 'pk-tirich' });
  assert.deepEqual(page, { screen: 'landmark', country: 'pk', region: 'kpk', landmark: 'pk-tirich' });
  assert.deepEqual(navigate(page, { type: 'back' }), region);
  assert.deepEqual(navigate(region, { type: 'back' }), regions);
  assert.deepEqual(navigate(regions, { type: 'back' }), { screen: 'room', room: 'explore' });
  assert.deepEqual(navigate(page, { type: 'home' }), { screen: 'shelf' });
  assert.equal(navigate(region, { type: 'openPlace', id: 'pk-k2' }), region, 'a landmark of another region');
  assert.equal(navigate({ screen: 'shelf' }, { type: 'openPlace', id: 'kpk' }).screen, 'shelf');
  for (const s of [regions, region, page]) {
    assert.deepEqual(cornerButtons(s), { home: true, back: true, music: true, switch: false, showme: false });
    assert.equal(tuneFor(s.screen), 'board');
  }
});

test('with two countries: the country picker first, each showing one of its landmarks', () => {
  const two = visibleCountries([PAKISTAN, { ...PAKISTAN, id: 'xx', name: 'Second' }]);
  assert.deepEqual(exploreStart(two), { screen: 'world' });
  assert.deepEqual(exploreTiles({ screen: 'world' }, two).map((t) => [t.id, t.name, t.file]), [
    ['pk', 'Pakistan', 'assets/art/landmarks/pk-badshahi.webp'], ['xx', 'Second', 'assets/art/landmarks/pk-badshahi.webp']]);
  assert.deepEqual(exploreOpen({ screen: 'world' }, 'xx', two), { screen: 'regions', country: 'xx' });
  assert.deepEqual(exploreBack({ screen: 'regions', country: 'xx' }, two), { screen: 'world' });
  assert.equal(exploreBack({ screen: 'world' }, two), null);
});

test('a region shows its first landmark; a landmark without a picture is hidden, not broken', () => {
  assert.deepEqual(exploreTiles({ screen: 'regions', country: 'pk' }).map((t) => path.basename(t.file, '.webp')),
    ['pk-badshahi', 'pk-mohenjo', 'pk-khyber', 'pk-ziarat', 'pk-k2', 'pk-redfort']);
  const less = visibleCountries(COUNTRIES, TILE_FILES.filter((t) => t !== 'pk-mohenjo' && !PAKISTAN.regions[5].landmarks.some((l) => l.id === t)));
  assert.equal(exploreTiles({ screen: 'regions', country: 'pk' }, less).length, 5, 'a region with no picture');
  assert.match(exploreTiles({ screen: 'regions', country: 'pk' }, less)[1].file, /pk-mazar/);
  assert.equal(exploreTiles({ screen: 'landmarks', country: 'pk', region: 'sindh' }, less).length, 3);
  assert.equal(landmarkOf('pk', 'sindh', 'pk-mohenjo', less), null);
  assert.equal(exploreStart(visibleCountries(COUNTRIES, [])), null);
});

test('each tap gives the next line: 1, 2, 3, then 1 again', () => {
  assert.deepEqual([0, 1, 2].map((i) => nextLine(i)), [1, 2, 0]);
});

test('the tiles: 3 x 2 regions; landmarks 2 x 2, or one row on a phone; all fit, all big enough to tap', () => {
  const sizes = [[1280, 800], [1280, 626], [1180, 820], [1133, 744], [1024, 600], [1024, 530], [932, 430], [915, 412], [826, 324], [667, 330], [640, 360], [592, 280]];
  for (const [w, h] of sizes) {
    for (const names of [PAKISTAN.regions.map((r) => r.name), ...PAKISTAN.regions.map((r) => r.landmarks.map((l) => l.name))]) {
      const g = tileGrid(names, w, h);
      const tag = `${w}x${h} ${names[0]}`;
      assert.deepEqual([g.cols, g.rows], names.length === 6 ? [3, 2] : isShort(h) ? [4, 1] : [2, 2], tag);
      assert.ok(g.side >= minTarget(h), `${tag}: ${g.side}`);
      assert.ok(g.cols * g.side + (g.cols - 1) * g.gap <= w - leftRoom(h) - rightRoom(h), `${tag}: too wide`);
      assert.ok(g.rows * (g.side + g.name) + (g.rows - 1) * g.gap <= h, `${tag}: too tall`);
      assert.ok(g.font >= 14, tag);
    }
  }
});

test('Explore speaks only with recorded files: no speech synthesis', () => {
  for (const f of ['src/explore.js', 'src/explore-view.js', 'src/explore-voice.js']) assert.doesNotMatch(read(f), /speechSynthesis|SpeechSynthesisUtterance|sayText|speak\(/, f);
});
