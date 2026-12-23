// Run: node --test tests/quest.test.js
// "Find the lost duck": its steps, its level, its packing round, what is saved, and where it opens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { STEPS, FRIENDS, QUEST_ID, QUEST_NOTES, cleanQuest, nextStep, pickFriend, finishPlay, setLevel, packBoard } from '../src/quest.js';
import { PACK_KINDS, clayArt } from '../data/games.js';
import { POSES, storyArt } from '../src/quest-art.js';
import { navigate } from '../src/session.js';
import { readQuest, saveQuest, readChildQuestStart, saveChildQuestStart } from '../src/storage.js';

function memoryStore(data = {}) {
  const m = new Map(Object.entries(data));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
const play = (q, helped) => {
  const seen = [q.step];
  q = pickFriend(q, 'rabbit');
  while (q.step !== 'friend') { seen.push(q.step); if (q.step === 'search') q = { ...q, helped }; q = nextStep(q); }
  return { seen, q };
};

test('the ending always comes: helped goes straight home, walked past goes back to help first', () => {
  const start = cleanQuest(null);
  assert.deepEqual(play(start, true).seen, STEPS.filter((s) => s !== 'back'));
  assert.deepEqual(play(start, false).seen, STEPS);
  assert.deepEqual(play(start, null).seen, STEPS, 'never met her (Rabbit hopped past): the same');
});

test('the level: harder after two plays with no hint, easier after one that needed a hint', () => {
  let q = cleanQuest({ level: 2 });
  q = finishPlay(q); assert.deepEqual([q.level, q.easy], [2, 1]);
  q = finishPlay(q); assert.deepEqual([q.level, q.easy], [3, 0]);
  q = finishPlay(finishPlay(q)); assert.equal(q.level, 3, 'never over 3');
  q = finishPlay({ ...q, hints: 1 }); assert.deepEqual([q.level, q.easy], [2, 0]);
  q = finishPlay({ ...q, level: 1, hints: 3 }); assert.equal(q.level, 1, 'never under 1');
  assert.equal(setLevel(q, 3).level, 3);
  assert.equal(setLevel(q, 9), q);
});

test('a broken or old save starts from the top, never stuck', () => {
  for (const bad of [null, 5, 'x', [], { step: 'nowhere' }, { step: 'home' }, { step: 'home', friend: 'shark' }]) assert.equal(cleanQuest(bad).step, 'friend');
  assert.deepEqual(cleanQuest({ step: 'home', friend: 'dragon', helped: true, level: 2, easy: 1, hints: 2 }), { step: 'home', friend: 'dragon', helped: true, level: 2, easy: 1, hints: 2 });
});

test('packing: 3 + 3 things of two kinds, every pair of kinds turns up, each thing has its clay picture', () => {
  const pairs = new Set();
  for (let i = 0; i < 400; i++) {
    const b = packBoard();
    assert.equal(b.things.length, 6);
    assert.equal(new Set(b.things.map((t) => t.id)).size, 6);
    for (const t of b.things) assert.ok(PACK_KINDS.find((k) => k.id === b.baskets[t.basket].id).things.includes(t.id));
    pairs.add(b.baskets.map((x) => x.id).sort().join());
  }
  assert.equal(pairs.size, 6);
  for (const k of PACK_KINDS) for (const id of [k.sample, ...k.things]) assert.ok(clayArt(id), id);
});

test('saved for each child; a grown-up sets where each starts', () => {
  const store = memoryStore();
  assert.equal(readChildQuestStart('c1', store), 1, 'the easiest unless changed');
  assert.ok(saveChildQuestStart('c2', 3, store));
  assert.equal(readChildQuestStart('c2', store), 3);
  assert.equal(readChildQuestStart('c1', store), 1);
  assert.deepEqual([...['c1', 'c2']].map((id) => JSON.parse(store.getItem(`td.child.${id}.quest`) ?? '{}').level), [undefined, 3]);
  const one = memoryStore();
  saveQuest({ ...cleanQuest(null), step: 'pack', friend: 'dragon' }, one);
  assert.equal(readQuest(one).step, 'pack', 'she carries on where she stopped');
});

test('the shelf opens the adventure itself (it has one set), and back leads to the shelf', () => {
  const shelf = { screen: 'games' };
  const open = navigate(shelf, { type: 'openKind', kind: 'quest' });
  assert.deepEqual(open, { screen: 'play', game: QUEST_ID });
  assert.deepEqual(navigate(open, { type: 'back' }), shelf);
  assert.deepEqual(navigate(open, { type: 'gameDone' }), shelf);
});

test('the lines are short, kind and say "you"', () => {
  assert.equal(FRIENDS.length, 2);
  for (const [k, parts] of Object.entries(QUEST_NOTES)) {
    const line = [parts].flat().join(' ');
    for (const p of [parts].flat()) assert.ok(p.length <= 45, `${k}: ${p.length}`); // a small phone fits about this
    assert.doesNotMatch(line, /\b(wrong|bad|naughty|he|she|his)\b/i, k);
  }
});

test('every pose the adventure draws is in the art, and is one the site ships (tools/build-site.js)', () => {
  const src = ['quest-game', 'maze-view'].map((f) => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')).join('\n');
  const drawn = [...src.matchAll(/storyArt\('(\w+)', (?:\w+ \? )?(\d)(?: : (\d))?\)/g)].flatMap(([, who, a, b]) => [[who, +a], ...(b ? [[who, +b]] : [])]);
  assert.ok(drawn.length >= 10);
  for (const [who, pose] of [...drawn, ...FRIENDS.flatMap((f) => [[f, 1], [f, 5]])]) assert.ok(POSES[who].includes(pose), `${who} ${pose}`);
  for (const [who, poses] of Object.entries(POSES)) for (const p of poses) assert.ok(existsSync(new URL(`../${storyArt(who, p)}`, import.meta.url)), `${who} ${p}`);
});
