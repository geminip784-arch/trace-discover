// Run: node --test tests/clear-progress.test.js
// Clearing one child's progress from the children page (src/storage.js
// clearChildProgress, src/child-settings.js). Made-up names only.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  useStore, useChild, openProfiles, testStore, clearChildProgress, readChildren, readCurrent, readChildUnlockAll,
  readChildQuestStart, readQuest, childStore, readBackupData, restoreBackup, CHILD_SETTINGS,
} from '../src/storage.js';
import { packBackup, unpackBackup, planRestore } from '../src/backup.js';

function memoryStore(init) {
  const data = new Map(Object.entries(init));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
    key: (i) => [...data.keys()][i] ?? null,
    get length() { return data.size; },
  };
}
const kid = (id, name) => ({ id, name, sayAs: '', animal: 'cat', color: '#1565C0' });
const SHARED = { 'td.children': JSON.stringify({ next: 13, list: [kid('c1', 'Sara'), kid('c12', 'Omar')] }), 'td.current': 'c1', 'td.migration': 'done', 'td.music': 'off', 'td.stars': '["old"]' };
const OMAR = { 'td.child.c12.stars': '["O"]', 'td.child.c12.quest': '{"level":2}', 'td.child.c12.papers': '[]' };
const SETTINGS = { 'td.child.c1.unlockAll': 'on', 'td.child.c1.questStart': '2', 'td.child.c1.age': '6' };
const DRAWINGS = { 'td.child.c1.papers': '[{"id":1,"size":9}]', 'td.child.c1.paper.1': '{"h":700,"s":[]}' };
const PROGRESS = {
  'td.child.c1.stars': '["A","B"]', 'td.child.c1.drawings': '["house"]', 'td.child.c1.attempts': '[]', 'td.child.c1.howto': '["sort"]',
  'td.child.c1.quest': '{"level":3}', 'td.child.c1.someNewGame': '{"level":2}', 'test.td.child.c1.stars': '["Z"]',
};
const make = () => memoryStore({ ...SHARED, ...OMAR, ...SETTINGS, ...DRAWINGS, ...PROGRESS });
const sorted = (o) => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1));

beforeEach(() => { useStore(null); useChild(null); });

test('only her progress goes, new games too: she, her settings, her drawings and the others stay', () => {
  const store = make();
  useStore(store);
  assert.equal(clearChildProgress('c1'), true);
  const left = Object.fromEntries(store.data);
  delete left['td.child.c1.quest'];
  assert.deepEqual(sorted(left), sorted({ ...SHARED, ...OMAR, ...SETTINGS, ...DRAWINGS }));
  assert.equal(readChildUnlockAll('c1'), true);
  assert.equal(readChildQuestStart('c1'), 2);
  assert.equal(readQuest(childStore(store, 'c1')).level, 2, 'the mazes start again from the level her parent chose');
});

test('the saved drawings go too when the parent says so', () => {
  const store = make();
  assert.equal(clearChildProgress('c1', { keepDrawings: false, store }), true);
  assert.deepEqual([...store.data.keys()].filter((k) => k.includes('.c1.')).sort(), ['td.child.c1.age', 'td.child.c1.quest', 'td.child.c1.questStart', 'td.child.c1.unlockAll']);
});

test('no maze level chosen: nothing is written for her', () => {
  const store = memoryStore({ ...SHARED, 'td.child.c1.stars': '["A"]' });
  assert.equal(clearChildProgress('c1', { store }), true);
  assert.deepEqual(sorted(Object.fromEntries(store.data)), sorted(SHARED));
});

test('the next open does not bring the old progress back, and the same child plays', () => {
  const store = make();
  useStore(store);
  clearChildProgress('c1');
  openProfiles();
  assert.equal(store.getItem('td.child.c1.stars'), null);
  assert.equal(readCurrent(), 'c1');
  assert.deepEqual(readChildren().list.map((c) => c.name), ['Sara', 'Omar']);
});

test('test mode, a child who is not there, and a blocked store: nothing changes, and it says so', () => {
  const store = make();
  const before = sorted(Object.fromEntries(store.data));
  assert.equal(clearChildProgress('c1', { store: testStore(store) }), false);
  assert.equal(clearChildProgress('c7', { store }), false);
  assert.deepEqual(sorted(Object.fromEntries(store.data)), before);
  assert.equal(clearChildProgress('c1', { store: { getItem() { throw new Error('blocked'); } } }), false);
});

test('a backup saved first brings everything back', () => {
  const store = make();
  const file = unpackBackup(packBackup(readBackupData(store), new Date()));
  const before = readBackupData(store);
  clearChildProgress('c1', { keepDrawings: false, store });
  const sara = planRestore(file.kids, readBackupData(store))[0];
  assert.equal(sara.kind, 'clash');
  assert.deepEqual(restoreBackup([{ kid: sara.kid, into: 'c1' }], store), { ok: true });
  assert.deepEqual(readBackupData(store), before);
  assert.ok(CHILD_SETTINGS.every((k) => k.startsWith('td.')));
});
