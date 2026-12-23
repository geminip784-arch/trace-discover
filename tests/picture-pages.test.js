// Run: node --test tests/picture-pages.test.js
// The family test (December 2026): writing و opened no picture page and nothing said
// so. Every letter opens one after it is written, or is on the short list below. A
// letter leaves the list when a word for it is approved (data/finds.js); none may join
// it without a decision.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { afterWriting, letterScene, hasClay, objectPicture, alsoAnswers, TILE_FINDS } from '../src/finds.js';
import { URDU } from '../src/session.js';

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', ...URDU.map((t) => t.id)];
// ث ح ذ ژ ض ظ wait for a word to be approved; ء starts no word.
const NO_PICTURE_PAGE = ['ur-se', 'ur-bari-he', 'ur-zal', 'ur-zhe', 'ur-zuad', 'ur-zoe', 'ur-hamza'];

test('every English and Urdu letter opens its picture page after it is written, except the listed ones', () => {
  const none = LETTERS.filter((id) => afterWriting(id) !== 'openScene');
  assert.deepEqual(none.sort(), [...NO_PICTURE_PAGE].sort());
  const board = JSON.parse(readFileSync(new URL('../data/chars/index.json', import.meta.url), 'utf8')).filter((id) => !/^\d+$/.test(id));
  for (const id of board) assert.ok(LETTERS.includes(id.replace(/^lower-/, '')) || LETTERS.includes(id), `${id} is a letter this test knows`);
});

test('each page can be won: six pictures, one to three of them hers, each with its picture file, no other that also fits', () => {
  for (const id of LETTERS.filter((x) => !NO_PICTURE_PAGE.includes(x))) {
    for (let k = 0; k < 20; k++) {
      const s = letterScene(id, Math.random, undefined, null, TILE_FINDS);
      assert.equal(s.items.length, TILE_FINDS, id);
      const right = s.items.filter((o) => o.right);
      assert.ok(right.length >= 1 && right.length <= 3 && right.length === s.targets, id);
      for (const o of s.items) {
        assert.ok(!hasClay(o.id) || existsSync(new URL(`../${objectPicture(o.id)}`, import.meta.url)), `${id}: ${o.id}`);
        if (!o.right) assert.ok(!alsoAnswers(id, o), `${id}: ${o.word} would also be right`);
      }
    }
  }
});
