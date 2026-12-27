// Run: node --test tests/screen-parts.test.js
// PR K: which corner buttons each screen shows, and its view's class names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cornerButtons, viewClass } from '../src/screen-parts.js';

const shown = (state) => Object.entries(cornerButtons(state)).filter(([, on]) => on).map(([k]) => k).join(' ');

test('the corner buttons of each screen', () => {
  assert.equal(shown({ screen: 'door' }), '');
  assert.equal(shown({ screen: 'children' }), '');
  assert.equal(shown({ screen: 'shelf' }), 'music switch');
  assert.equal(shown({ screen: 'room', room: 'learn' }), 'home music');
  assert.equal(shown({ screen: 'write', char: 'A' }), 'home music');
  assert.equal(shown({ screen: 'play', game: 'numbers' }), 'home back music showme');
  for (const screen of ['board', 'games', 'drawing', 'dots', 'paper', 'name', 'practice', 'detective', 'toys', 'lessons', 'world', 'countries', 'landmark']) assert.equal(shown({ screen }), 'home back music', screen);
  assert.equal(shown({ screen: 'lesson', lesson: 'snake', page: 3 }), 'home back', 'no tune while a grown-up reads aloud');
  assert.equal(shown({ screen: 'find', char: 'A' }), 'home music');
});

test('the view\'s class names', () => {
  assert.equal(viewClass({ screen: 'board', book: 'abc' }), 'view view-board');
  assert.equal(viewClass({ screen: 'play', game: 'path-rooms' }), 'view view-play view-play-path-rooms');
  assert.equal(viewClass({ screen: 'room', room: 'deen' }), 'view view-room view-room-deen');
});
