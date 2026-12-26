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
  litContinents, surprisePlace, surpriseScreen, continentOf,
} from '../src/explore.js';
import { exploreFiles, filesModule } from '../tools/explore-files.js';
import { factsDocs } from '../tools/explore-facts.js';
import { LANDMARK_HIDDEN } from '../data/art-assets.js';
import { navigate, tuneFor } from '../src/session.js';
import { cornerButtons } from '../src/screen-parts.js';
import { leftRoom, rightRoom, isShort } from '../src/render.js';
import { minTarget } from '../src/rooms.js';
import { openFromHome } from './rooms-nav.js';
import { WORLD_ART } from '../data/rooms.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const placesOf = (c) => c.regions.flatMap((r) => r.landmarks);
const landmarks = COUNTRIES.flatMap(placesOf);
const shown = landmarks.filter((l) => !LANDMARK_HIDDEN[l.id]);

test('every country is exactly its approved facts: regions, landmarks, order and every line, word for word', () => {
  const docs = factsDocs();
  assert.deepEqual(docs.map((d) => d.id).sort(), COUNTRIES.map((c) => c.id).sort());
  // Pakistan has its regions and Australia two sets of places; every other country has one.
  assert.deepEqual(docs.filter((d) => d.regions.length > 1).map((d) => [d.id, d.regions.length]), [['au', 2], ['pk', 6]]);
  for (const { id, file, regions } of docs) {
    const country = COUNTRIES.find((c) => c.id === id);
    assert.deepEqual(country.regions.map((r) => ({ name: r.name, landmarks: r.landmarks.map(({ id: l, name, lines }) => ({ id: l, name, lines })) })), regions, file);
  }
});

test('4 landmarks a region, 3 lines a landmark, unique ids <country>-<slug>-1 to 3; nothing kept for later', () => {
  for (const c of COUNTRIES) for (const r of c.regions) assert.equal(r.landmarks.length, 4, r.name);
  for (const c of COUNTRIES) for (const l of placesOf(c)) {
    assert.match(l.id, new RegExp(`^${c.id}-[a-z0-9]+$`));
    assert.deepEqual(l.lines.map((x) => x.id), [1, 2, 3].map((n) => `${l.id}-${n}`));
  }
  const ids = [...COUNTRIES.flatMap((c) => c.regions.map((r) => r.id)), ...landmarks.flatMap((l) => [l.id, ...l.lines.map((x) => x.id)])];
  assert.equal(new Set(ids).size, ids.length);
  assert.doesNotMatch(read('data/explore/pk.js'), /shandur|markhor|taxila/i);
  assert.deepEqual(COUNTRIES.map((c) => c.id), ['pk', 'qa', 'sa', 'tr', 'au', 'br', 'cn', 'eg', 'fr', 'in', 'it', 'jo', 'mx', 'pe', 'us']);
});

test('every landmark has its picture, or is named as hidden, and the list of files is what is in the repository', () => {
  for (const l of landmarks) assert.equal(fs.existsSync(path.join(ROOT, tileFile(l))), !LANDMARK_HIDDEN[l.id], l.id);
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

const back = (state) => navigate(state, { type: 'back' });
const ROOM = { screen: 'room', room: 'explore' };

test('from the board: the map, Asia\'s countries, Pakistan\'s regions, a region, a landmark, and back the same way, to the map', () => {
  const map = openFromHome('world');
  assert.deepEqual(map, { screen: 'world' });
  assert.deepEqual(litContinents().sort(), ['af', 'as', 'eu', 'na', 'oc', 'sa']);
  assert.equal(navigate(map, { type: 'openPlace', id: 'an' }), map, 'a quiet continent');
  const countries = navigate(map, { type: 'openPlace', id: 'as' });
  assert.deepEqual(countries, { screen: 'countries', continent: 'as' });
  const regions = navigate(countries, { type: 'openPlace', id: 'pk' });
  assert.deepEqual(regions, { screen: 'regions', country: 'pk' });
  const region = navigate(regions, { type: 'openPlace', id: 'kpk' });
  assert.deepEqual(region, { screen: 'landmarks', country: 'pk', region: 'kpk' });
  const page = navigate(region, { type: 'openPlace', id: 'pk-tirich' });
  assert.deepEqual(page, { screen: 'landmark', country: 'pk', region: 'kpk', landmark: 'pk-tirich' });
  assert.deepEqual(back(page), region);
  assert.deepEqual(back(region), regions);
  assert.deepEqual(back(regions), countries);
  assert.deepEqual(back(countries), map);
  assert.deepEqual(back(map), ROOM);
  assert.deepEqual(navigate(page, { type: 'home' }), { screen: 'shelf' });
  assert.equal(navigate(region, { type: 'openPlace', id: 'pk-k2' }), region, 'a landmark of another region');
  assert.equal(navigate({ screen: 'shelf' }, { type: 'openPlace', id: 'kpk' }).screen, 'shelf');
  for (const s of [map, countries, regions, region, page]) {
    assert.deepEqual(cornerButtons(s), { home: true, back: true, music: true, switch: false, showme: false });
    assert.equal(tuneFor(s.screen), 'board');
  }
});

test('one country alone on the map: no country picker', () => {
  const one = visibleCountries([PAKISTAN]);
  assert.deepEqual(exploreOpen({ screen: 'world' }, 'as', one), { screen: 'regions', country: 'pk' });
  assert.equal(exploreBack({ screen: 'regions', country: 'pk' }, one), null);
});

test('Qatar, Saudi Arabia and Türkiye: one set of places each, straight from the countries', () => {
  const countries = { screen: 'countries', continent: 'as' };
  assert.deepEqual(exploreTiles(countries).map((t) => t.name), ['Pakistan', 'Qatar', 'Saudi Arabia', 'Türkiye', 'China', 'India', 'Jordan']);
  const places = { qa: ['qa-mia', 'qa-nmoq', 'qa-souq', 'qa-aspire'], sa: ['sa-elephant', 'sa-edge', 'sa-masmak', 'sa-balad'], tr: ['tr-bluemosque', 'tr-cappadocia', 'tr-pamukkale', 'tr-galata'] };
  for (const [id, ids] of Object.entries(places)) {
    const list = navigate(countries, { type: 'openPlace', id });
    assert.equal(list.screen, 'landmarks', id);
    assert.deepEqual(exploreTiles(list).map((t) => t.id), ids);
    assert.deepEqual(back(list), countries);
    assert.deepEqual(back(navigate(list, { type: 'openPlace', id: ids[0] })), list);
  }
});

test('each continent shows its own countries; one with a single country opens it at once, and back is the map', () => {
  const map = { screen: 'world' };
  const into = (id) => navigate(map, { type: 'openPlace', id });
  for (const [id, names] of Object.entries({ eu: ['France', 'Italy'], na: ['Mexico', 'USA'], sa: ['Brazil', 'Peru'] })) {
    assert.deepEqual(into(id), { screen: 'countries', continent: id });
    assert.deepEqual(exploreTiles(into(id)).map((t) => t.name), names);
    assert.deepEqual(back(into(id)), map);
  }
  // Egypt has one set of places; Australia has two, so she picks one.
  assert.deepEqual(into('af'), { screen: 'landmarks', country: 'eg', region: 'egypt' });
  assert.deepEqual(back(into('af')), map);
  assert.deepEqual(into('oc'), { screen: 'regions', country: 'au' });
  assert.deepEqual(exploreTiles(into('oc')).map((t) => t.name), ['Famous places', 'Wild places']);
  assert.deepEqual(back(into('oc')), map);
  const wild = navigate(into('oc'), { type: 'openPlace', id: 'australia-wild' });
  assert.deepEqual(exploreTiles(wild).map((t) => t.id), ['au-apostles', 'au-daintree', 'au-sisters', 'au-outback']);
  assert.deepEqual(back(wild), into('oc'));
});

test('from the globe: a surprise landmark, another one from its small globe, and back to the room', () => {
  const place = { country: 'pk', region: 'sindh', landmark: 'pk-mohenjo' };
  const page = openFromHome('surprise', { place });
  assert.deepEqual(page, { screen: 'landmark', ...place, surprise: true });
  const next = navigate(page, { type: 'openSurprise', place: { country: 'pk', region: 'kpk', landmark: 'pk-khyber' } });
  assert.equal(next.landmark, 'pk-khyber');
  assert.equal(next.surprise, true);
  assert.deepEqual(back(next), ROOM);
  assert.deepEqual(openFromHome('surprise', { place: { ...place, landmark: 'pk-k2' } }), ROOM, 'no such landmark in Sindh');
  assert.deepEqual(openFromHome('surprise'), ROOM);
  const plain = { screen: 'landmark', ...place };
  assert.equal(navigate(plain, { type: 'openSurprise', place }), plain, 'only from a surprise');
  assert.equal(surpriseScreen(null), null);
});

test('the globe shows every landmark once before any comes again, and never the one she is on', () => {
  const seen = new Set();
  for (let i = 0; i < shown.length; i++) {
    const p = surprisePlace(seen, null, () => 0.999999);
    assert.ok(landmarkOf(p.country, p.region, p.landmark));
    assert.ok(!seen.has(p.landmark), p.landmark);
    seen.add(p.landmark);
  }
  assert.deepEqual([...seen].sort(), shown.map((l) => l.id).sort());
  for (let r = 0; r <= 1; r += 0.01) assert.notEqual(surprisePlace(seen, 'pk-khyber', () => r).landmark, 'pk-khyber');
  assert.equal(surprisePlace(seen, null, Math.random, []), null);
});

// Made-up countries, each with Pakistan's pictures: `n` regions.
const madeUp = (id, continent, n = 6) => ({ ...PAKISTAN, id, continent, name: `Country ${id}`, regions: PAKISTAN.regions.slice(0, n) });

test('two countries on a continent: the country picker; a country with one region goes straight to its landmarks', () => {
  const two = visibleCountries([PAKISTAN, madeUp('xx', 'as', 1)]);
  const countries = exploreOpen({ screen: 'world' }, 'as', two);
  assert.deepEqual(countries, { screen: 'countries', continent: 'as' });
  assert.deepEqual(exploreTiles(countries, two).map((t) => [t.id, t.name, t.file]), [
    ['pk', 'Pakistan', 'assets/flags/pk.webp'], ['xx', 'Country xx', 'assets/flags/xx.webp']]);
  assert.deepEqual(exploreOpen(countries, 'pk', two), { screen: 'regions', country: 'pk' });
  const small = exploreOpen(countries, 'xx', two);
  assert.deepEqual(small, { screen: 'landmarks', country: 'xx', region: 'punjab' });
  assert.deepEqual(exploreBack(small, two), countries);
  assert.deepEqual(exploreBack({ screen: 'regions', country: 'pk' }, two), countries);
  assert.equal(exploreBack(countries, two), null, 'one lit continent: past the map');
});

test('fifteen countries on five continents: every one is reached from the map, and back leads out by the same steps', () => {
  const ids = ['as', 'eu', 'af', 'sa', 'oc'];
  const many = visibleCountries(Array.from({ length: 15 }, (_, i) => madeUp(`c${i}`, i < 9 ? 'as' : ids[1 + (i % 4)], 1 + (i % 3))));
  assert.deepEqual(litContinents(many).sort(), [...ids].sort());
  assert.equal(exploreOpen({ screen: 'world' }, 'na', many), null);
  for (const c of many) {
    const trail = [{ screen: 'world' }];
    const step = (id) => { const s = exploreOpen(trail.at(-1), id, many); assert.ok(s, `${c.id}: ${id}`); trail.push(s); };
    step(c.continent);
    if (trail.at(-1).screen === 'countries') { assert.ok(exploreTiles(trail.at(-1), many).length > 1); step(c.id); }
    if (trail.at(-1).screen === 'regions') step(c.regions[0].id);
    step(c.regions[0].landmarks[0].id);
    assert.deepEqual([trail.at(-1).screen, trail.at(-1).country], ['landmark', c.id]);
    for (let i = trail.length - 1; i > 0; i--) assert.deepEqual(exploreBack(trail[i], many), trail[i - 1], c.id);
    assert.equal(exploreBack(trail[0], many), null);
    for (const s of trail.slice(1)) assert.equal(continentOf(s, many), c.continent);
  }
});

test('every country has its flag in clay, made from its exact design, and no flag is without a country', () => {
  const ids = COUNTRIES.map((c) => c.id).sort();
  const names = (dir, ext) => fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith(ext)).map((f) => f.slice(0, -ext.length)).sort();
  assert.deepEqual(names('assets/flags', '.webp'), ids);
  assert.deepEqual(names('assets/flags/design', '.svg'), ids);
  for (const id of ids) assert.ok(fs.statSync(path.join(ROOT, `assets/flags/${id}.webp`)).size < 50 * 1024, id);
  assert.match(read('tools/clay-flags.js'), /EXACT = new Set\(\['sa'/, 'the kalima is never made uneven');
});

test('the flags: up to the seven countries of Asia, each flag 3 wide to 2 high, on every screen, with room for its name', () => {
  const names = COUNTRIES.filter((c) => c.continent === 'as').map((c) => c.name);
  assert.equal(names.length, 7);
  for (const id of litContinents()) assert.ok(COUNTRIES.filter((c) => c.continent === id).length <= names.length, id);
  for (const [w, h] of SIZES) for (let n = 2; n <= names.length; n++) {
    const g = tileGrid(names.slice(0, n), w, h, { flags: true });
    const tag = `${w}x${h}, ${n}`;
    assert.ok(g.card >= minTarget(h) && g.tall + g.name >= minTarget(h), `${tag}: ${g.card} x ${g.tall + g.name}`);
    assert.ok(Math.abs(g.tall * 1.5 - g.side) <= 1.5, tag);
    assert.ok(g.cols * g.card + (g.cols - 1) * g.gap <= w - leftRoom(h) - rightRoom(h), `${tag}: too wide`);
    assert.ok(g.rows * (g.tall + g.name) + (g.rows - 1) * g.gap <= h, `${tag}: too tall`);
  }
});

test('every country stands on a continent of the map', () => {
  for (const c of COUNTRIES) assert.ok(WORLD_ART.objects.some((o) => o.id === c.continent), c.id);
  assert.equal(continentOf({ screen: 'landmark', country: 'pk', surprise: true }), null, 'a surprise has the room behind it');
});

test('a region shows its first landmark; a landmark without a picture is hidden, not broken', () => {
  assert.deepEqual(exploreTiles({ screen: 'regions', country: 'pk' }).map((t) => path.basename(t.file, '.webp')),
    ['pk-badshahi', 'pk-mohenjo', 'pk-khyber', 'pk-ziarat', 'pk-k2', 'pk-redfort']);
  const less = visibleCountries([PAKISTAN], TILE_FILES.filter((t) => t !== 'pk-mohenjo' && !PAKISTAN.regions[5].landmarks.some((l) => l.id === t)));
  assert.equal(exploreTiles({ screen: 'regions', country: 'pk' }, less).length, 5, 'a region with no picture');
  assert.match(exploreTiles({ screen: 'regions', country: 'pk' }, less)[1].file, /pk-mazar/);
  assert.equal(exploreTiles({ screen: 'landmarks', country: 'pk', region: 'sindh' }, less).length, 3);
  assert.equal(landmarkOf('pk', 'sindh', 'pk-mohenjo', less), null);
  assert.equal(exploreStart(visibleCountries(COUNTRIES, [])), null);
});

test('each tap gives the next line: 1, 2, 3, then 1 again', () => {
  assert.deepEqual([0, 1, 2].map((i) => nextLine(i)), [1, 2, 0]);
});

const SIZES = [[1280, 800], [1280, 626], [1180, 820], [1133, 744], [1024, 600], [1024, 530], [932, 430], [915, 412], [826, 324], [667, 330], [640, 360], [592, 280]];

test('the tiles: 3 x 2 regions; 2 or 3 in a row; landmarks 2 x 2, or one row on a phone; all fit, all big enough to tap', () => {
  for (const [w, h] of SIZES) {
    for (const names of [...COUNTRIES.filter((c) => c.regions.length > 1).map((c) => c.regions.map((r) => r.name)), ...COUNTRIES.flatMap((c) => c.regions.map((r) => r.landmarks.map((l) => l.name))), ['One', 'Two', 'Three']]) {
      const g = tileGrid(names, w, h);
      const tag = `${w}x${h} ${names[0]}`;
      assert.deepEqual([g.cols, g.rows], names.length === 6 ? [3, 2] : names.length < 4 ? [names.length, 1] : isShort(h) ? [4, 1] : [2, 2], tag);
      assert.ok(g.side >= minTarget(h), `${tag}: ${g.side}`);
      assert.ok(g.cols * g.side + (g.cols - 1) * g.gap <= w - leftRoom(h) - rightRoom(h), `${tag}: too wide`);
      assert.ok(g.rows * (g.side + g.name) + (g.rows - 1) * g.gap <= h, `${tag}: too tall`);
      assert.ok(g.font >= 14, tag);
    }
  }
});

test('fifteen countries on one continent: every card is still big enough to tap, on every screen', () => {
  const names = ['Pakistan', 'Saudi Arabia', 'Türkiye', 'Qatar', 'Japan', 'China', 'Indonesia', 'United Arab Emirates', 'Malaysia', 'Uzbekistan', 'India', 'Iran', 'Jordan', 'Nepal', 'Sri Lanka'];
  for (const [w, h] of SIZES) for (let n = 1; n <= names.length; n++) {
    const g = tileGrid(names.slice(0, n), w, h);
    const tag = `${w}x${h}, ${n}`;
    assert.ok(g.cols * g.rows >= n, tag);
    assert.ok(g.card >= minTarget(h) && g.side + g.name >= minTarget(h), `${tag}: ${g.card} x ${g.side + g.name}`);
    assert.ok(g.side <= g.card, tag);
    assert.ok(g.cols * g.card + (g.cols - 1) * g.gap <= w - leftRoom(h) - rightRoom(h), `${tag}: too wide`);
    assert.ok(g.rows * (g.side + g.name) + (g.rows - 1) * g.gap <= h, `${tag}: too tall`);
  }
});

test('Explore speaks only with recorded files: no speech synthesis', () => {
  for (const f of ['src/explore.js', 'src/explore-view.js', 'src/explore-screens.js', 'src/world-view.js', 'src/explore-voice.js']) assert.doesNotMatch(read(f), /speechSynthesis|SpeechSynthesisUtterance|sayText|speak\(/, f);
});
