// Slice 5U: her name opens to write in one tap (since Slice H2 from the desk
// in the Learn room; it was her badge on the meadow); after it, her name's
// finish screen has a pencil tile that opens her name's practice page in one
// tap (once her name has its star).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { navigate } from '../src/session.js';

const LEARN = { screen: 'room', room: 'learn' };
const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('one tap on the desk: her name to write (a review when due), or her name book when it cannot be written', () => {
  const tap = (extra) => navigate(LEARN, { type: 'openObject', object: 'desk', ...extra });
  assert.deepEqual(tap({ ready: true }), { screen: 'write', char: 'name', book: 'name', from: 'room' });
  assert.deepEqual(tap({ ready: true, review: true }), { screen: 'write', char: 'name', book: 'name', review: true, from: 'room' });
  assert.deepEqual(tap({ ready: false }), { screen: 'name' }, 'a name that cannot be written: the name book (its grey line says why)');
  assert.equal(navigate({ screen: 'shelf' }, { type: 'openName', ready: true }).screen, 'shelf');
});

test('from the name book it is as before', () => {
  assert.deepEqual(navigate({ screen: 'name' }, { type: 'openName', ready: true }), { screen: 'write', char: 'name', book: 'name' });
  assert.deepEqual(navigate({ screen: 'name', practice: true }, { type: 'openName', ready: true }), { screen: 'name', practice: true });
  assert.deepEqual(navigate({ screen: 'write', char: 'name', book: 'name' }, { type: 'letterDone' }), { screen: 'name' });
});

test("after writing from the desk: her name's finish screen, and the pencil opens practice in one tap", () => {
  const done = navigate({ screen: 'write', char: 'name', book: 'name', from: 'room' }, { type: 'letterDone' });
  assert.deepEqual(done, { screen: 'name', finish: true });
  assert.deepEqual(navigate(done, { type: 'openPractice', id: 'name', stars: ['name'], ready: true }), { screen: 'practice', char: 'name', book: 'name' });
  assert.deepEqual(navigate(done, { type: 'openPractice', id: 'name', stars: [], ready: true }), done, 'no star yet: no practice page');
  assert.deepEqual(navigate(done, { type: 'back' }), LEARN);
  // Without the finish screen the pencil still only turns practice mode on.
  assert.deepEqual(navigate({ screen: 'name' }, { type: 'openPractice', id: 'name', stars: ['name'], ready: true }), { screen: 'name' });
});

test('the Learn room wires the desk to her name once it can be written', () => {
  const s = src('src/screens.js') + src('src/room-screen.js');
  assert.match(s, /\{ type: 'openObject', object: id, ready: nameReady, review: due\.includes\(NAME_ID\), place: ROOMS\[room\]\[id\] === 'surprise'/);
  assert.match(s, /nameReady = chars\.every\(Boolean\) && nameFits\(spacedNameWidth\(chars\)\);/);
  assert.match(s, /const finish = state\.finish === true && starred;/);
});
