// Run: node --test tests/keep-storage.test.js
// Asking the browser to keep the saved progress (src/keep-storage.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { askToKeep, keepOnFirstTap, KEEP_LINES } from '../src/keep-storage.js';

const browser = (already, answer) => {
  const s = { asked: 0, persisted: async () => already, persist: async () => { s.asked++; return answer; } };
  return s;
};

test('asks, and reports the browser\'s answer', async () => {
  const yes = browser(false, true);
  assert.equal(await askToKeep(yes), 'kept');
  assert.equal(yes.asked, 1);
  assert.equal(await askToKeep(browser(false, false)), 'not-kept');
});

test('already granted: does not ask again', async () => {
  const s = browser(true, false);
  assert.equal(await askToKeep(s), 'kept');
  assert.equal(s.asked, 0);
});

test('an old or failing browser never stops the app', async () => {
  assert.equal(await askToKeep(null), 'unknown');
  assert.equal(await askToKeep({}), 'unknown');
  assert.equal(await askToKeep({ persist: async () => { throw new Error('blocked'); } }), 'unknown');
  assert.equal(await askToKeep({ persist: async () => true }), 'kept', 'no persisted(): still asks');
});

test('one ask per start, on the first tap and not before', () => {
  const target = new EventTarget();
  let asks = 0;
  keepOnFirstTap(target, () => { asks++; });
  assert.equal(asks, 0);
  target.dispatchEvent(new Event('pointerup'));
  target.dispatchEvent(new Event('pointerup'));
  assert.equal(asks, 1);
});

test('index.html turns it on, and every answer has its line', () => {
  assert.match(fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /keepOnFirstTap\(\);/);
  assert.deepEqual(Object.keys(KEEP_LINES).sort(), ['kept', 'not-kept', 'unknown']);
  assert.match(KEEP_LINES.kept, /can still delete/, 'a yes does not promise a backup');
});
