// Slice 5U: her badge on the home meadow opens her name to write in one tap;
// after it, her name's finish screen has a pencil tile that opens her name's
// practice page in one tap (once her name has its star).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { navigate } from '../src/session.js';

const SHELF = { screen: 'shelf' };
import { homeLayout } from '../src/home-layout.js';

const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('one tap on her badge: her name to write (a review when due)', () => {
  assert.deepEqual(navigate(SHELF, { type: 'openName', ready: true }), { screen: 'write', char: 'name', book: 'name', from: 'home' });
  assert.deepEqual(navigate(SHELF, { type: 'openName', ready: true, review: true }), { screen: 'write', char: 'name', book: 'name', review: true, from: 'home' });
  assert.deepEqual(navigate(SHELF, { type: 'openName', ready: false }), SHELF, 'a name that cannot be written: no change');
});

test('from the name book it is as before', () => {
  assert.deepEqual(navigate({ screen: 'name' }, { type: 'openName', ready: true }), { screen: 'write', char: 'name', book: 'name' });
  assert.deepEqual(navigate({ screen: 'name', practice: true }, { type: 'openName', ready: true }), { screen: 'name', practice: true });
  assert.deepEqual(navigate({ screen: 'write', char: 'name', book: 'name' }, { type: 'letterDone' }), { screen: 'name' });
});

test("after writing from her badge: her name's finish screen, and the pencil opens practice in one tap", () => {
  const done = navigate({ screen: 'write', char: 'name', book: 'name', from: 'home' }, { type: 'letterDone' });
  assert.deepEqual(done, { screen: 'name', finish: true });
  assert.deepEqual(navigate(done, { type: 'openPractice', id: 'name', stars: ['name'], ready: true }), { screen: 'practice', char: 'name', book: 'name' });
  assert.deepEqual(navigate(done, { type: 'openPractice', id: 'name', stars: [], ready: true }), done, 'no star yet: no practice page');
  assert.deepEqual(navigate(done, { type: 'back' }), SHELF);
  // Without the finish screen the pencil still only turns practice mode on.
  assert.deepEqual(navigate({ screen: 'name' }, { type: 'openPractice', id: 'name', stars: ['name'], ready: true }), { screen: 'name' });
});

test('the home screen wires the badge to openName once her name can be written', () => {
  const s = src('src/screens.js');
  assert.match(s, /p\.kind === 'avatar' && nameReady \? \{ type: 'openName', ready: true, review: due\.includes\(NAME_ID\) \}/);
  assert.match(s, /nameReady = chars\.every\(Boolean\) && nameFits\(spacedNameWidth\(chars\)\);/);
  assert.match(s, /const finish = state\.finish === true && starred;/);
});

// Why not a pencil chip on the badge (the first choice): on her tablet's
// Chrome screen (1280 x 626) an 88 px chip at the badge's corner always
// covers another piece of the meadow, and on a phone held sideways too.
test('no room for an 88 px chip on the badge corner on her tablet', () => {
  const T = 88;
  const hit = (p, q) => p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;
  for (const [w, h] of [[1280, 626], [844, 390]]) {
    const { boxes } = homeLayout(w, h);
    const a = boxes.avatar;
    const others = Object.entries(boxes).filter(([id]) => id !== 'avatar').map(([, b]) => b);
    const spots = [0, 0.25, 0.5].flatMap((o) => [
      { x: a.x + a.w - T * o, y: a.y - T * (1 - o), w: T, h: T },
      { x: a.x - T * (1 - o), y: a.y - T * (1 - o), w: T, h: T },
    ]);
    const free = spots.filter((c) => c.x >= 0 && c.y >= 0 && c.x + T <= w && c.y + T <= h && !others.some((b) => hit(c, b)));
    assert.equal(free.length, 0, `${w} x ${h}`);
  }
});
