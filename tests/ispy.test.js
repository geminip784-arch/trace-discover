// I spy's levels 2 and 3 (src/ispy-levels.js, data/ispy-rooms.js). Made-up names only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import {
  ISPY, ispySaved, afterIspy, ISPY_LETTERS, livesIn, askLetters, roomScene, roomArea, roomLayout, seatThings, hintOrder, isAir,
} from '../src/ispy-levels.js';
import { ISPY_ROOMS, PAINTING, AIR_THINGS } from '../data/ispy-rooms.js';
import { OBJECTS } from '../data/finds.js';
import { looksAlike, hasClay, objectPicture } from '../src/finds.js';
import { ISPY_GAMES, ispyPlace } from '../src/game-list.js';
import { sameSound } from '../src/match-levels.js';
import { ispyNote, gameNote } from '../src/notes.js';
import { isShort } from '../src/render.js';
import { minTarget, setCutout } from '../src/rooms.js';
import { ISPY_KEY, readIspy, saveIspy, childStore } from '../src/storage.js';
import { AGE_KEY } from '../src/ages.js';
import { isShared } from '../src/children.js';

const { DEVICES } = createRequire(import.meta.url)('../tools/device-checks.cjs');
const PLACES = ISPY_GAMES.map(ispyPlace);
const seeded = (seed) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const memoryStore = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } }; };

test('the level: two good plays in a row go up, many slips go down, one in between starts the count again', () => {
  let s = ispySaved(null);
  assert.deepEqual(s, { level: 1, good: 0 });
  s = afterIspy(s, 0);
  assert.deepEqual(s, { level: 1, good: 1 });
  assert.deepEqual(afterIspy(s, 2), { level: 1, good: 0 });
  s = afterIspy(s, 1);
  assert.deepEqual(s, { level: 2, good: 0 });
  assert.deepEqual(afterIspy({ level: 2, good: 1 }, ISPY.downAt), { level: 1, good: 0 });
  assert.deepEqual(afterIspy({ level: 1, good: 0 }, 9), { level: 1, good: 0 });
  for (let i = 0, t = { level: 3, good: 0 }; i < 4; i++) { t = afterIspy(t, 0); assert.equal(t.level, 3); }
});

test('the level is saved per child, starts at the age, and a broken value is a fresh start', () => {
  assert.equal(isShared(ISPY_KEY), false);
  const real = memoryStore();
  const [a, b] = [childStore(real, 'c1'), childStore(real, 'c2')];
  saveIspy({ level: 3, good: 1 }, a);
  assert.deepEqual(readIspy(a), { level: 3, good: 1 });
  assert.deepEqual(readIspy(b), { level: 1, good: 0 });
  b.setItem(AGE_KEY, '7');
  assert.deepEqual(readIspy(b), { level: 3, good: 0 });
  for (const bad of ['x', '[]', '5', '{"level":9,"good":1}', '{"level":"2"}']) { b.setItem(ISPY_KEY, bad); assert.deepEqual(readIspy(b), { level: 3, good: 0 }, bad); }
});

test('every room is fair: only the asked things start with an asked letter, and nothing looks or sounds like one', () => {
  for (const place of PLACES) for (const level of [2, 3]) for (const count of [ISPY.things, ISPY.thingsShort]) for (let seed = 1; seed <= 60; seed++) {
    const at = `${place} ${level} ${seed}`;
    const s = roomScene(place, level, { count, rand: seeded(seed * 977) });
    const letters = s.asks.map((a) => a.letter);
    assert.equal(letters.length, ISPY.ask[level].letters, at);
    assert.equal(s.items.length, count, at);
    assert.equal(new Set(s.items.map((o) => o.id)).size, count, at);
    for (const a of s.asks) {
      assert.ok(a.targets.length >= 2 && a.targets.length <= ISPY.ask[level].finds, at);
      assert.ok(livesIn(a.letter, place), at);
    }
    const right = s.items.filter((o) => o.right).map((o) => o.id).sort();
    assert.deepEqual(right, s.asks.flatMap((a) => a.targets.map((o) => o.id)).sort(), at);
    for (const o of s.items) {
      // The word on its label is enough to know: no sound needed.
      assert.equal(o.right, letters.includes(o.word[0].toUpperCase()), `${at} ${o.word}`);
      if (!o.right) assert.ok(!letters.some((l) => sameSound(l.toLowerCase(), o.word[0])), `${at} ${o.word}`);
      assert.ok(!s.items.some((p) => looksAlike(p.id, o.id)), `${at} ${o.word}`);
      assert.ok(hasClay(o.id) && existsSync(new URL(`../${objectPicture(o.id)}`, import.meta.url)), o.id);
    }
  }
});

test('the letters: her starred ones once three live in a place, never those of the last play, never two that sound alike', () => {
  assert.ok(!ISPY_LETTERS.includes('X') && ISPY_LETTERS.length === 25);
  for (const place of PLACES) {
    const fits = ISPY_LETTERS.filter((l) => livesIn(l, place));
    for (let seed = 1; seed <= 40; seed++) {
      const two = askLetters(place, 2, [], [], seeded(seed * 31));
      assert.equal(two.length, 2);
      assert.ok(!sameSound(two[0].toLowerCase(), two[1].toLowerCase()));
      const next = askLetters(place, 2, [], two, seeded(seed * 37));
      assert.ok(!next.some((l) => two.includes(l)), `${place} ${two} ${next}`);
      const stars = [...fits.slice(0, 2), fits[2].toLowerCase(), 'ur-be', '4'];
      assert.ok(fits.slice(0, 3).includes(askLetters(place, 1, stars, [], seeded(seed))[0]));
    }
    // One starred letter alone would always be the same question: the others come too.
    const seen = new Set(Array.from({ length: 40 }, (_, i) => askLetters(place, 1, [fits[0]], [], seeded(i * 91 + 1))[0]));
    assert.ok(seen.size > 2, place);
  }
});

test('on every screen, in every place, each thing is big enough to tap, free of the others and of the edges', () => {
  for (const d of DEVICES.filter((x) => x.w > x.h)) {
    setCutout(d.cut ?? 0);
    const n = isShort(d.h) ? ISPY.thingsShort : ISPY.things;
    const area = roomArea(d.w, d.h);
    for (const place of PLACES) for (const airs of [0, 1, 3, 5]) {
      const at = `${d.id} ${d.w}x${d.h} ${place} ${airs}`;
      const L = roomLayout(place, d.w, d.h, n, airs);
      assert.ok(L, at);
      assert.equal(L.slots.length, n, at);
      assert.ok(L.slots.filter((s) => s.kind === 'air').length <= airs, at);
      assert.ok(L.size >= (isShort(d.h) ? 54 : 88), `${at}: pictures of ${L.size}`);
      // The painting covers the screen.
      assert.ok(L.fit.x <= 0.5 && L.fit.y <= 0.5 && L.fit.x + PAINTING.w * L.fit.s >= d.w - 0.5 && L.fit.y + PAINTING.h * L.fit.s >= d.h - 0.5, at);
      const room = ISPY_ROOMS[place];
      L.slots.forEach((s, i) => {
        assert.ok(s.w >= minTarget(d.h) && s.h >= minTarget(d.h), `${at}: ${s.w}x${s.h}`);
        assert.ok(s.x >= area.x0 - 0.5 && s.x + s.w <= area.x1 + 0.5 && s.y >= area.y0 - 0.5 && s.y + s.h <= area.y1 + 0.5, `${at}: slot ${i}`);
        for (const t of L.slots.slice(i + 1)) assert.ok(s.x + s.w <= t.x || t.x + t.w <= s.x || s.y + s.h <= t.y || t.y + t.h <= s.y, `${at}: overlap`);
        // It stands on something: a ledge's top, or the ground.
        const base = (s.y + L.size - L.fit.y) / L.fit.s;
        if (s.kind === 'ledge') assert.ok(room.ledges.some((l) => Math.abs(l.y - base) < 1), at);
        else if (s.kind === 'air') assert.ok(base <= room.air.y1 + 1, at);
        else assert.ok(base >= room.floor.y0 - 1 && base <= room.floor.y1 + 1, at);
      });
    }
  }
  setCutout(0);
});

test('each thing has one seat; only what belongs there hangs in the sky', () => {
  for (const id of AIR_THINGS) assert.ok(OBJECTS.some((o) => o.id === id), id);
  for (const place of PLACES) for (let seed = 1; seed <= 30; seed++) {
    const { items } = roomScene(place, 2, { rand: seeded(seed * 13) });
    const { slots } = roomLayout(place, 1280, 800, items.length, items.filter(isAir).length);
    const seats = seatThings(items, slots);
    assert.equal(new Set(seats).size, items.length);
    seats.forEach((s, i) => { assert.ok(s); if (s.kind === 'air') assert.ok(isAir(items[i])); });
    // The hint goes over every thing once, asked or not.
    assert.deepEqual(hintOrder(seats, items.map((_, i) => i)).sort((a, b) => a - b), items.map((_, i) => i));
  }
});

test('the hint on screen lights every word\'s own first letter, and the hollows hold no shadow', () => {
  const src = readFileSync(new URL('../src/ispy-room.js', import.meta.url), 'utf8');
  const hint = src.slice(src.indexOf('function hint()'), src.indexOf('// The "?"'));
  assert.match(hint, /setWord\(it, it\.letter, HINT_INK\)/);
  assert.doesNotMatch(hint, /\.right/);
  assert.match(src, /targets\.map\(\(\) => '<div class="sc-slot ir-hollow"><\/div>'\)/);
});

test('the grown-up\'s line names the letters', () => {
  assert.equal(ispyNote(1, ['B']), gameNote('ispy'));
  assert.equal(ispyNote(2, ['B']), 'Look all around: what starts with B?');
  assert.match(ispyNote(3, ['B', 'S']), /B.*S/);
});
