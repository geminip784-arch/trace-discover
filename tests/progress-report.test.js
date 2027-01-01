// The parents' progress page: what it says, and the child's last writing (made-up names only).
import test from 'node:test';
import assert from 'node:assert/strict';
import { packTry, unpackTry, cleanTries, addTry, TRY } from '../src/last-tries.js';
import {
  stateOf, letterSections, letterLines, practiceAgain, weekDays, lastDay, startWeeks, gameRows, tryLine, writtenId, KIND_NAMES,
} from '../src/progress-report.js';
import { readReport, saveTry, readTries, childStore, saveStar, resetName, clearChildProgress, logAttempt } from '../src/storage.js';
import { GAME_KINDS } from '../src/game-list.js';
import { NAME_ID } from '../src/name.js';

function memoryStore(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k),
    key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; },
  };
}
const family = () => memoryStore({ 'td.children': JSON.stringify({ next: 3, list: [{ id: 'c1', name: 'Sara' }, { id: 'c2', name: 'Omar' }] }) });
const empty = (more = {}) => ({ ...readReport('c1', family()), ...more });
const TODAY = '2027-01-10';
const at = (day, hour = 12) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`).toISOString(); // this device's own time
const find = (data, id) => letterSections(data).flatMap((s) => s.letters).find((l) => l.id === id);

test('a writing is saved small and comes back the same shape', () => {
  const line = Array.from({ length: 60 }, (_, i) => [0.1 + i / 100, 0.2 + i / 50]);
  const s = packTry([line, [[0.5, 0.25]]]);
  assert.ok(JSON.stringify(s).length < 60);
  const [a, dot] = unpackTry(s);
  assert.deepEqual([a[0], a.at(-1), dot], [[0.1, 0.2], [0.69, 1.38], [[0.5, 0.25]]]);
  assert.equal(packTry([]), null);
  const scribble = Array.from({ length: 9000 }, (_, i) => [(i * 7919) % 13, (i * 104729) % 11]);
  assert.equal(packTry([scribble]), null, 'too long: not kept');
});

test('tracing never takes the place of free writing; the last miss stays beside a good one', () => {
  const now = new Date(at(TODAY));
  const w = (how, ok, why) => ({ strokes: [[[0, 0], [0, 1]]], how, ok, why });
  let t = addTry({}, 'A', w('traced', true), now);
  assert.equal(t.A.last.how, 'traced');
  t = addTry(t, 'A', w('free', false, 'Make it bigger.'), now);
  assert.deepEqual([t.A.last.ok, t.A.last.why, t.A.miss], [false, 'Make it bigger.', null]);
  assert.equal(addTry(t, 'A', w('traced', true), now), t);
  t = addTry(t, 'A', w('free', true), now);
  assert.deepEqual([t.A.last.ok, t.A.miss.why], [true, 'Make it bigger.']);
  assert.equal(addTry(t, 'A', w('free', true), now).A.miss.why, 'Make it bigger.');
  assert.deepEqual(cleanTries(JSON.parse(JSON.stringify(t))), t);
  for (const bad of [null, [], 'x', { A: 1 }, { A: { last: { at: 'x', how: 'free', s: [[1, 2]] } } }, { A: { last: { at: at(TODAY), how: 'free', s: [[1]] } } }]) assert.deepEqual(cleanTries(bad), {});
});

test('the writing is the child\'s own; a new name or cleared progress forgets it; a full storage is harmless', () => {
  const real = family();
  const mine = childStore(real, 'c1');
  const w = { strokes: [[[0, 0], [0, 1]]], how: 'free', ok: true };
  assert.ok(saveTry(NAME_ID, w, mine));
  assert.ok(saveTry('A', w, mine));
  assert.deepEqual(readTries(childStore(real, 'c2')), {});
  resetName(NAME_ID, mine);
  assert.deepEqual(Object.keys(readTries(mine)), ['A']);
  clearChildProgress('c1', { store: real });
  assert.deepEqual(readTries(mine), {});
  assert.equal(saveTry('A', w, { getItem: () => null, setItem() { throw new Error('full'); } }), false);
});

test('a letter\'s state: started, star, every check passed, worth practicing again', () => {
  const data = empty({
    stars: ['B', 'C'], games: ['shape-circle'], rounds: { D: { round: 1 } },
    attempts: [{ char: 'E', stage: 1, time: at(TODAY) }, { char: 'a', in: NAME_ID, stage: 1 }, { type: 'find', char: 'F' }],
    practiceMore: [{ id: 'B', reasons: ['help', 'starts'], day: TODAY }, { id: '<b>', reasons: ['help'], day: TODAY }],
  });
  data.reviews = { ...data.reviews, graduated: ['C'], letters: { B: { step: 0, due: '2027-01-11' } } };
  assert.deepEqual(['A', 'B', 'C', 'D', 'E', 'F', 'a', NAME_ID, 'shape-circle'].map((id) => find(data, id).state),
    ['none', 'star', 'kept', 'started', 'started', 'none', 'none', 'started', 'star']);
  assert.equal(stateOf('E', data), 'started');
  assert.ok(find(data, 'B').again);
  assert.deepEqual(practiceAgain(data), [{ id: 'B', sign: 'B', why: 'Jugnu helped with it, and several strokes began in another place.' }]);
  assert.deepEqual(letterLines('B', data, TODAY).slice(1), ['Worth practicing again: Jugnu helped with it, and several strokes began in another place.', 'The app asks for it again on Jan 11, as a check.']);
  assert.match(letterLines('C', data, TODAY)[0], /after 1, 3, 7 and 21 days/);
  assert.equal(letterLines('E', data, TODAY).at(-1), 'Last written today.');
  const order = letterSections(data).map((s) => s.id);
  assert.deepEqual(order, ['upper', 'shapes', 'lower', 'num', 'urdu'], 'the begun ones come first');
  assert.equal(writtenId({ char: 'a', in: 'practice', of: NAME_ID }), NAME_ID);
});

test('the days and the weeks follow the device\'s calendar; a week the log lost is not shown', () => {
  const stroke = (day, reason, hour) => ({ time: at(day, hour), char: 'A', stage: 1, counted: true, ok: !reason, reason: reason ?? null });
  const attempts = [
    stroke('2026-12-20'), stroke('2027-01-03', 'wrong-start'), stroke('2027-01-04', 'wrong-start', 0), stroke(TODAY, undefined, 23),
    { time: at(TODAY), char: 'A', stage: 1, counted: false, reason: 'too-short' },
    { type: 'copy', time: at(TODAY), char: 'A', strokes: [{ startOk: true }, { startOk: false }, { startOk: false, reason: 'extra-stroke' }] },
    { type: 'game', time: 'broken' },
  ];
  const data = empty({ attempts });
  assert.deepEqual(weekDays(data, TODAY).map((d) => d.played), [true, false, false, false, false, false, true]);
  assert.equal(lastDay(data), TODAY);
  const weeks = startWeeks(data, TODAY, 2000);
  assert.deepEqual(weeks.map((w) => [w.from, w.strokes, w.wrong, w.known]), [
    ['2027-01-04', 4, 2, true], ['2026-12-28', 1, 1, true], ['2026-12-21', 0, 0, true], ['2026-12-14', 1, 0, true]]);
  assert.deepEqual(startWeeks(data, TODAY, attempts.length).map((w) => w.known), [true, true, true, false]);
  assert.deepEqual([lastDay(empty()), weekDays(empty(), TODAY).some((d) => d.played)], [null, false]);
});

test('every kind of game has a name; the begun ones come first, with a level only once played', () => {
  assert.deepEqual(GAME_KINDS.filter((k) => !KIND_NAMES[k]), []);
  assert.ok(gameRows(empty()).every((r) => r.done === 0 && r.level === null && r.total > 0));
  const rows = gameRows(empty({ games: ['telling', 'match', 'colors', 'word-cat'], drawings: ['L1:house'] }));
  assert.deepEqual(rows.filter((r) => r.done).map((r) => [r.name, r.done, r.total, r.level]), [
    ['Match', 1, 5, null], ['Telling the time', 1, 1, 'Level 1 of 4'], ['Dot to dot', 1, rows.find((r) => r.id === 'drawing').total, null], ['Words traced', 1, null, null]]);
});

test('what a parent reads about a writing', () => {
  const t = { at: at('2027-01-09'), ok: false, how: 'free' };
  assert.equal(tryLine(t, TODAY), 'Written yesterday. It did not count yet.');
  assert.equal(tryLine({ at: at('2026-12-30'), ok: true, how: 'traced' }, TODAY), 'Traced on Dec 30. It counted.');
});

test('the report only reads, and only that child', () => {
  const real = family();
  saveStar('A', childStore(real, 'c2'));
  logAttempt({ char: 'A', stage: 1, time: at(TODAY) }, childStore(real, 'c2'));
  const size = real.length;
  assert.deepEqual([readReport('c1', real).stars, readReport('c2', real).stars, readReport('c2', real).attempts.length], [[], ['A'], 1]);
  assert.equal(real.length, size);
});
