// Run: node --test tests/backup.test.js
// Backup and restore (src/backup.js, src/storage.js readBackupData and restoreBackup).
// Made-up names only.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { packBackup, unpackBackup, backupName, planRestore, replaced, fits, progressLine, progressOf } from '../src/backup.js';
import { useStore, useChild, openProfiles, readBackupData, restoreBackup, readChildren, readCurrent, testStore } from '../src/storage.js';

const NOW = new Date(2026, 11, 31, 9, 5);
function memoryStore(init = {}, room = Infinity) {
  const data = new Map(Object.entries(init));
  const size = () => [...data].reduce((n, [k, v]) => n + k.length + v.length, 0);
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem(k, v) {
      const old = data.get(k);
      data.set(k, String(v));
      if (size() > room) { if (old === undefined) data.delete(k); else data.set(k, old); throw new Error('QuotaExceededError'); }
    },
    removeItem: (k) => void data.delete(k),
    key: (i) => [...data.keys()][i] ?? null,
    get length() { return data.size; },
  };
}
const kid = (id, name, animal = 'cat') => ({ id, name, sayAs: '', animal, color: '#1565C0' });
const device = (kids, more = {}) => ({ 'td.children': JSON.stringify({ next: 9, list: kids }), 'td.current': kids[0].id, 'td.migration': 'done', 'td.music': 'off', ...more });
const old = () => memoryStore(device([kid('c1', 'Sara'), kid('c3', 'Omar', 'owl')], {
  'td.child.c1.stars': '["A","B"]', 'td.child.c1.papers': '[{"id":1,"size":9}]', 'td.child.c1.paper.1': '{"h":700,"s":[]}',
  'td.child.c1.attempts': '[{"time":"2026-12-30T10:00:00.000Z","child":"c1"}]',
  'td.child.c1.someNewGame': '{"level":2}', 'test.td.child.c1.stars': '["Z"]', 'td.child.c3.stars': '["O"]', 'td.child.c33.stars': '["no"]',
}));
const fileOf = (store) => unpackBackup(packBackup(readBackupData(store), NOW));
const all = (plan) => plan.map((p) => ({ kid: p.kid, into: p.here?.child.id ?? null }));

beforeEach(() => { useStore(null); useChild(null); });

test('the file holds every child\'s own keys, drawings and new games too, and no device setting', () => {
  const out = fileOf(old());
  assert.ok(out.ok);
  assert.deepEqual(out.kids.map((k) => k.child.name), ['Sara', 'Omar']);
  assert.deepEqual(Object.keys(out.kids[0].data).sort(), ['attempts', 'paper.1', 'papers', 'someNewGame', 'stars']);
  assert.deepEqual(out.kids[1].data, { stars: '["O"]' });
  assert.equal(backupName(NOW), 'little-lanterns-backup-2026-12-31.txt');
});

test('a brand-new device: every child comes back, and the empty first child makes room', () => {
  const store = memoryStore();
  useStore(store);
  openProfiles(); // makes the child with no name yet
  assert.equal(readChildren().list[0].name, '');
  const plan = planRestore(fileOf(old()).kids, readBackupData());
  assert.deepEqual(plan.map((p) => [p.kind, p.use]), [['new', true], ['new', true]]);
  assert.deepEqual(restoreBackup(all(plan)), { ok: true });
  const { list } = readChildren();
  assert.deepEqual(list.map((c) => [c.name, c.animal]), [['Sara', 'cat'], ['Omar', 'owl']]);
  const [sara] = list;
  assert.equal(readCurrent(), sara.id, 'the playing child is one who is there');
  assert.equal(store.getItem(`td.child.${sara.id}.paper.1`), '{"h":700,"s":[]}');
  assert.equal(JSON.parse(store.getItem(`td.child.${sara.id}.attempts`))[0].child, sara.id, 'the log carries the new id');
  assert.ok(planRestore(fileOf(old()).kids, readBackupData()).every((p) => p.kind === 'same' && !p.use), 'a second time: nothing to do');
});

test('a child with progress here is never replaced unless the parent chooses it', () => {
  const store = memoryStore(device([kid('c1', 'Zoya'), kid('c2', 'sara', 'fox')], { 'td.child.c1.stars': '["Z"]', 'td.child.c2.stars': '["A","B","C"]', 'td.child.c2.quest': '{}' }));
  const plan = planRestore(fileOf(old()).kids, readBackupData(store));
  assert.deepEqual(plan.map((p) => [p.kind, p.use, p.here?.child.id]), [['clash', false, 'c2'], ['new', true, undefined]]);
  assert.deepEqual(replaced(plan), []);
  plan[0].use = true;
  assert.equal(replaced(plan).length, 1);
  assert.ok(restoreBackup(all(plan), store).ok);
  assert.equal(store.getItem('td.child.c2.stars'), '["A","B"]');
  assert.equal(store.getItem('td.child.c2.quest'), null, 'the old progress is gone, not mixed in');
  assert.equal(store.getItem('td.child.c1.stars'), '["Z"]', 'nobody else is touched');
  assert.equal(store.getItem('td.music'), 'off');
  assert.deepEqual(readChildren(store).list.map((c) => c.id), ['c1', 'c2', 'c9']);
});

test('a child just typed in, with no progress, takes the backup by default', () => {
  const store = memoryStore(device([kid('c1', 'Sara')]));
  const [p] = planRestore(fileOf(old()).kids, readBackupData(store));
  assert.deepEqual([p.kind, p.use, replaced([p])], ['clash', true, []]);
});

test('storage full part way: everything is as it was', () => {
  const init = device([kid('c1', 'Sara')], { 'td.child.c1.stars': '["Q"]' });
  const big = old();
  big.setItem('td.child.c1.paper.1', 'x'.repeat(5000));
  const store = memoryStore(init, 3000);
  const plan = planRestore(fileOf(big).kids, readBackupData(store));
  assert.deepEqual(restoreBackup(all(plan), store), { ok: false, reason: 'storage' });
  assert.deepEqual(Object.fromEntries(store.data), init);
});

test('at most six children, and a child removed meanwhile changes nothing', () => {
  const store = memoryStore(device(['Ali', 'Bina', 'Cyra', 'Dana', 'Zoya'].map((n, i) => kid(`c${i + 1}`, n))));
  const before = new Map(store.data);
  const here = readBackupData(store);
  const plan = planRestore(fileOf(old()).kids, here);
  assert.equal(fits(plan, here), false);
  assert.deepEqual(restoreBackup(all(plan), store), { ok: false, reason: 'full' });
  assert.deepEqual(restoreBackup([{ kid: plan[0].kid, into: 'c8' }], store), { ok: false, reason: 'missing' });
  assert.deepEqual(store.data, before);
  plan[0].use = false;
  assert.ok(fits(plan, here));
});

test('a wrong, damaged or newer file is refused', () => {
  const good = packBackup(readBackupData(old()), NOW);
  for (const text of ['', 'hello', '[]', 'null', '{"app":"other","children":[]}', good.slice(0, -40)]) assert.equal(unpackBackup(text).reason, 'not-backup');
  assert.equal(unpackBackup(good.replace('"version":1', '"version":2')).reason, 'newer');
  assert.equal(unpackBackup('{"app":"little-lanterns","version":1,"children":[]}').reason, 'empty');
  assert.ok(unpackBackup(`\uFEFF${good}`).ok, 'a mail program may add a mark in front');
  const odd = unpackBackup('{"app":"little-lanterns","version":1,"children":[{"child":{"name":"Sara","animal":"<b>","color":"url(x)"},"data":{"stars":5,"a b":"x","flip":"{}"}}]}');
  assert.deepEqual(odd.kids[0].data, { flip: '{}' });
  assert.deepEqual([odd.kids[0].child.animal, odd.kids[0].child.color], ['cat', '#1565C0']);
});

test('the line a parent compares, and broken progress never stops it', () => {
  const [{ data }] = readBackupData(old());
  assert.match(progressLine(data), /^2 stars, 1 saved drawing, last played Dec 3\d, 2026$/);
  assert.equal(progressLine({}), 'no progress yet');
  assert.deepEqual(progressOf({ stars: '{', attempts: '[{"time":"x"},null]' }), { stars: 0, drawings: 0, last: null });
});

test('test mode has no backup: it must not touch the real progress', () => {
  const store = testStore(old());
  assert.equal(readBackupData(store), null);
  assert.equal(restoreBackup([], store).ok, false);
});
