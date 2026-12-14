// Run: node --test tests/flow.test.js
// Slice 5P: the tracing screens (the practice pages' page 1 since the boxes went) really use the shared steps that
// tests/screens-sim.js drives (so the every-plan and fuzz tests cover them),
// and each has the stuck-screen safety net wired to every finished letter,
// round, space and page. Plus the safety net itself (src/rescue.js) and its log.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read } from './screens-sim.js';
import {
  RESCUE_MS, MAX_RESCUES, createRescue, rescueEntry, cleanRescues, addRescue, rescueCountLine, rescueLine,
} from '../src/rescue.js';
import { readRescues, logRescue, RESCUES_KEY } from '../src/storage.js';
import { SHARED_KEYS } from '../src/children.js';

const SCREEN_FILES = ['src/game.js', 'src/name-game.js', 'src/practice-pages.js'];

test('every tracing screen traces through the shared step, with dots and marks judged at their place', () => {
  for (const file of SCREEN_FILES) {
    const src = read(file);
    assert.match(src, /traceLift\(/, file);
    assert.match(src, /startsOk\(q, candidates/, file);
    assert.match(src, /createLiveTracker\(trackRef\(v\)/, file);
    // No screen applies stroke results itself any more (that is where the copies drifted apart).
    assert.doesNotMatch(src, /advancePlans\(|applyPlanPass\(|applyLift\(/, file);
    // The demonstration's line says what happened, never "Go the other way" for another reason.
    assert.doesNotMatch(src, /traceNote\(demo \? 'wrong-direction'/, file);
  }
});

test('the name screens never draw a letter with another letter\'s plan', () => {
  for (const file of ['src/name-game.js', 'src/practice-pages.js']) {
    const src = read(file);
    assert.match(src, /shownTraceChar\(traceNow\(\), c\)/, file);
    assert.doesNotMatch(src, /planChar\(c, shown\(\)\.plan\)/, file);
    // endLetter: the next letter's trace is set before the name is redrawn.
    const end = src.slice(src.indexOf('async function endLetter'), src.indexOf('function nextLetter'));
    const reset = end.indexOf('if (!f.roundDone) {');
    assert.ok(reset > 0 && reset < end.lastIndexOf('redraw();'), file);
  }
});

test('every screen arms the safety net when something finishes and disarms it at the next start dot', () => {
  assert.match(read('src/practice-pages.js'), /function pageDone\(\) \{[^}]*rescue\.disarm\(\);/, 'a finished page is never rescued on');
  const steps = {
    'src/game.js': ['round-end', 'letter-glow', 'copy-passed', 'assist'],
    'src/name-game.js': ['letter-end', 'round-end', 'name-glow', 'assist'],
    // A finished practice page is never moved on: it stays until she taps the next tile.
    'src/practice-pages.js': ['letter-end', 'trace-end'],
  };
  for (const [file, names] of Object.entries(steps)) {
    const src = read(file);
    assert.match(src, /createRescue\(\{/, file);
    assert.match(src, /record: logRescue/, file);
    for (const n of names) assert.match(src, new RegExp(`rescue\\.arm\\('${n}'`), `${file}: ${n}`);
    assert.match(src, /function beginStroke\(\) \{\n {4}rescue\.disarm\(\);/, file);
    if (file === 'src/game.js') assert.match(src, /async function beginCopy\(\) \{\n {4}rescue\.disarm\(\);/, file);
    // Her finger down or the tablet upright: no rescue meanwhile.
    assert.ok((src.match(/rescue\.pause\(\)/g) ?? []).length >= 2, file);
    assert.match(src, /rescue\.stop\(\)/, file);
  }
});

// ---- the safety net ----

function fakeClock() {
  let now = 0;
  let next = 1;
  const due = new Map();
  globalThis.performance ??= {};
  const timers = {
    setTimeout(fn, ms) { const id = next++; due.set(id, { fn, at: now + ms }); return id; },
    clearTimeout(id) { due.delete(id); },
  };
  const advance = (ms) => {
    now += ms;
    for (const [id, t] of [...due]) if (t.at <= now) { due.delete(id); t.fn(); }
  };
  return { timers, advance, get now() { return now; } };
}

test('the rescue fires 8 seconds after a step finishes unless the next start dot comes first', () => {
  assert.equal(RESCUE_MS, 8000);
  const clock = fakeClock();
  const saved = [];
  let moved = 0;
  const realNow = performance.now;
  performance.now = () => clock.now;
  try {
    const r = createRescue({ about: () => ({ screen: 'name', char: 'name i', plan: 2 }), record: (e) => saved.push(e), timers: clock.timers });
    r.arm('letter-end', () => { moved += 1; });
    clock.advance(7999);
    assert.equal(moved, 0);
    clock.advance(1);
    assert.equal(moved, 1);
    assert.equal(saved.length, 1);
    assert.deepEqual({ ...saved[0], time: 'x' }, { time: 'x', screen: 'name', char: 'name i', plan: 2, step: 'letter-end', error: null });
    // Disarmed in time: nothing.
    r.arm('round-end', () => { moved += 1; });
    clock.advance(3000);
    r.disarm();
    clock.advance(10000);
    assert.equal(moved, 1);
    // Paused while her finger is down: the wait stops, then carries on.
    r.arm('space-done', () => { moved += 1; });
    clock.advance(5000);
    r.pause();
    clock.advance(60000);
    assert.equal(moved, 1);
    r.resume();
    clock.advance(2999);
    assert.equal(moved, 1);
    clock.advance(1);
    assert.equal(moved, 2);
    // kick: a long healthy step starts the wait again.
    r.arm('round-end', () => { moved += 1; });
    clock.advance(7000);
    r.kick();
    clock.advance(7000);
    assert.equal(moved, 2);
    // A step that throws is rescued at once, with its error.
    r.fail('letter-end', new Error('boom'), () => { moved += 1; });
    assert.equal(moved, 3);
    assert.equal(saved.at(-1).error, 'boom');
    // Stopped (she left): never again.
    r.arm('round-end', () => { moved += 1; });
    r.stop();
    clock.advance(20000);
    assert.equal(moved, 3);
  } finally {
    performance.now = realNow;
  }
});

test('the rescue log: entries, the cap, and the children page line', () => {
  const e = rescueEntry({ screen: 'practice', char: 'M', plan: 2, step: 'trace-end', now: new Date('2026-11-30T14:05:00Z') });
  assert.deepEqual(e, { time: '2026-11-30T14:05:00.000Z', screen: 'practice', char: 'M', plan: 2, step: 'trace-end', error: null });
  assert.equal(rescueLine(e, 0), 'Practice page · M · plan 3 · 2026-11-30 14:05');
  assert.equal(rescueLine(e, -300), 'Practice page · M · plan 3 · 2026-11-30 19:05'); // the tablet's own clock (UTC+5)
  assert.equal(rescueCountLine(0), '');
  assert.equal(rescueCountLine(1), 'Rescued 1 time');
  assert.equal(rescueCountLine(2), 'Rescued 2 times');
  assert.deepEqual(cleanRescues('junk'), []);
  let list = [];
  for (let i = 0; i < MAX_RESCUES + 5; i++) list = addRescue(list, { ...e, plan: i });
  assert.equal(list.length, MAX_RESCUES);
  assert.equal(list.at(-1).plan, MAX_RESCUES + 4);
});

test('rescues are saved on the device (one count for the tablet) and shown on the children page', () => {
  assert.ok(SHARED_KEYS.includes(RESCUES_KEY));
  const data = new Map();
  const store = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  assert.deepEqual(readRescues(store), []);
  logRescue(rescueEntry({ screen: 'name', char: 'name i', plan: 2 }), store);
  logRescue(rescueEntry({ screen: 'trace', char: 'M' }), store);
  assert.equal(readRescues(store).length, 2);
  const setup = read('src/setup.js');
  assert.match(setup, /readRescues\(\)/);
  assert.match(setup, /rescueCountLine\(rescues\.length\)/);
  assert.match(setup, /\.kids \.rescued \{[^}]*color: #8a90ab/); // small and grey
});
