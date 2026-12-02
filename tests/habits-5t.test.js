// Run: node --test tests/habits-5t.test.js
// Slice 5T, bug 2: on the lowercase "a" practice page every good copy showed
// "Well done! Here is the usual way." and a slow demonstration. The cause: "a"
// written in one stroke (the round and stick with the pen kept down) is one of
// its allowed plans, but only the two-stroke plan counted as the usual way.
// Now the default plan joined or split (src/copy.js usualPlans) is the usual
// way too; the usual way is shown at most once per page (src/practice.js
// usualWayOnce); Jugnu's demonstrations are twice as fast; and her touch
// during one ends it at once (src/demo-skip.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { scoreCopy, compareIds, copyShow, usualPlans } from '../src/copy.js';
import { copyNote } from '../src/notes.js';
import { planCount, planStrokes } from '../src/variants.js';
import { startPage, finishTrace, judgeSpace, usualWayOnce, nextPage, PRACTICE, NAME_PRACTICE, NAME_CARD_DEMO } from '../src/practice.js';
import { CONFIG } from '../src/progress.js';
import { NAME_DEMO_MS } from '../src/name.js';
import { createDemoSkip, waitOrSkip } from '../src/demo-skip.js';
import { charFile } from '../src/session.js';

const load = (id) => JSON.parse(readFileSync(new URL(`../data/chars/${charFile(id)}.json`, import.meta.url), 'utf8'));
const ALL = JSON.parse(readFileSync(new URL('../data/chars/index.json', import.meta.url), 'utf8'));
const CHARS = Object.fromEntries(ALL.map((id) => [id, load(id)]));
const judge = (id, strokes) => scoreCopy(strokes, CHARS[id], { others: compareIds(id).filter((i) => i !== id).map((i) => CHARS[i]).filter(Boolean) });

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}
const wobbly = (strokes, amp, rnd) => strokes.map((pts) => {
  const phase = rnd() * 6;
  let along = 0;
  return pts.map(([x, y], i) => {
    if (i > 0) along += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]);
    return [x + amp * Math.sin(along * 9 + phase), y + amp * Math.cos(along * 7 + phase)];
  });
});
const plan = (id, p) => planStrokes(CHARS[id], p).map((s) => s.points);

test('(a) a correct "a" written the usual way, in one stroke or two, neat or wobbly: no coaching at all', () => {
  const rnd = seeded(1);
  for (const p of [0, 1]) {
    for (const amp of [0, 0.02, 0.035]) {
      const r = judge('a', wobbly(plan('a', p), amp, rnd));
      assert.ok(r.ok, `a plan ${p + 1}, wobble ${amp}`);
      assert.equal(r.habits.usual, true, `a plan ${p + 1}, wobble ${amp}`);
      assert.equal(copyShow(r), 'none');
      assert.equal(copyNote(r), null);
    }
  }
});

test('(a) the other round letters c, d, g, o and q, in every plan, are the usual way too', () => {
  const rnd = seeded(2);
  for (const id of ['c', 'd', 'g', 'o', 'q']) {
    for (let p = 0; p < planCount(CHARS[id]); p++) {
      for (const amp of [0, 0.03]) {
        const r = judge(id, wobbly(plan(id, p), amp, rnd));
        assert.ok(r.ok, `${id} plan ${p + 1}`);
        assert.equal(copyShow(r), 'none', `${id} plan ${p + 1}`);
      }
    }
  }
});

test('joined and split versions of the default strokes are the usual way; a different order is not', () => {
  for (const id of ['a', 'b', 'd', 'g', 'h', 'n', 'p', 'q', 'r', 'u', 'y', 'L', '1', '7', '9', 'G', 'K', 'R', 'B', 'V', 'Z', '2', '3', 'e', 'z', 'ur-toe', 'ur-seen']) {
    assert.ok(usualPlans(CHARS[id]).has(1), `${id}: its second plan is the default joined or split`);
  }
  for (const id of ['T', 'X', 'x', 't', 'i', 'j', 'E', 'H', '4', 'ur-kaf']) {
    assert.deepEqual([...usualPlans(CHARS[id])], [0], `${id}: its other plans are another order or way`);
  }
  // M and N as one zigzag are another way of writing them, not the usual strokes joined.
  assert.equal(usualPlans(CHARS.M).has(2), false);
  assert.equal(usualPlans(CHARS.N).has(2), false);
});

test('(b) an "a" in a different order is shown the usual way once per page only', () => {
  const twoStrokes = plan('a', 0);
  const stickFirst = [twoStrokes[1], twoStrokes[0]];
  const r = judge('a', stickFirst);
  assert.ok(r.ok);
  assert.equal(r.habits.usual, false);
  assert.equal(copyShow(r), 'usual-way');
  // A page of 4 spaces: space 1 traced, then three copies, each in a different order.
  let page = finishTrace(startPage()).state;
  const shown = [];
  const lines = [];
  for (let k = 1; k < PRACTICE.spaces; k++) {
    const coach = usualWayOnce(page, r);
    page = judgeSpace(coach.page, { ok: true }).state;
    shown.push(coach.show);
    lines.push(coach.quiet ? null : copyNote(r));
  }
  assert.deepEqual(shown, [true, false, false]);
  assert.deepEqual(lines, ['Well done! Here is the usual way.', null, null]);
  // A fresh page may show it once again.
  const fresh = nextPage(page);
  assert.equal(fresh.usualShown, false);
  assert.equal(usualWayOnce(fresh, r).show, true);
});

test('(b) a usual copy never marks the page; a letter turned round is not the usual-way demonstration', () => {
  const page = startPage();
  const usual = judge('a', plan('a', 1));
  assert.deepEqual(usualWayOnce(page, usual), { page, show: false, quiet: false });
  assert.equal(usualWayOnce(page, { ok: true, mirrored: true, habits: { usual: false } }).show, false);
  assert.equal(usualWayOnce(page, { ok: false, habits: { usual: false } }).show, false);
});

test('(b) her name\'s practice page keeps 3 screens; a letter\'s page has 4 spaces', () => {
  assert.equal(PRACTICE.spaces, 4);
  assert.equal(NAME_PRACTICE.spaces, 3);
  assert.equal(startPage(NAME_PRACTICE).spaces.length, 3);
  assert.equal(startPage().spaces.length, 4);
});

test('(c) Jugnu\'s demonstrations are twice as fast; his assists keep their pace', () => {
  assert.equal(CONFIG.demoMs, 750);
  assert.equal(CONFIG.copyDemoMs, 550);
  assert.equal(CONFIG.copySlowMs, 1100);
  assert.equal(NAME_DEMO_MS, 350);
  assert.deepEqual(NAME_CARD_DEMO, { ms: 200, hopMs: 100 });
  assert.equal(CONFIG.assistMs, 2000);
});

test('(d) her touch during a demonstration stops it at once', async () => {
  let stopped = 0;
  const demos = createDemoSkip(() => { stopped += 1; });
  assert.equal(demos.skip(), false, 'no demonstration: nothing to stop (her touch pauses as before)');
  const show = demos.begin();
  assert.ok(demos.active());
  const never = () => new Promise(() => {});
  const waited = waitOrSkip(never, 5000, show);
  assert.equal(demos.skip(), true);
  await waited; // resolves at once, not after 5 seconds
  assert.equal(show.skipped, true);
  assert.equal(stopped, 1);
  assert.equal(demos.active(), false);
  assert.equal(demos.skip(), false, 'only once');
  // A demonstration that ends by itself is no longer skippable.
  const other = demos.begin();
  demos.end(other);
  assert.equal(demos.skip(), false);
});

test('(d) every writing screen lets her touch end a demonstration and start writing', () => {
  for (const file of ['game', 'practice-game', 'name-game', 'name-practice-game']) {
    const src = readFileSync(new URL(`../src/${file}.js`, import.meta.url), 'utf8');
    assert.match(src, /if \(phase === 'held' && demos\.skip\(\)\) \{ waiting = p; return; \}/, `${file}: a touch ends it`);
    assert.match(src, /function toTrace\(\)/, `${file}: her waiting finger starts its stroke when she may write`);
    assert.match(src, /\n  let phase = 'trace';/, `${file}: still declares its phase`);
    assert.doesNotMatch(src, /(?<!let )phase = 'trace';(?!\n\s*if \(!waiting\))/, `${file}: every way back to writing goes through toTrace`);
    assert.match(src, /demos\.begin\(\)/, `${file}: its demonstrations are skippable`);
  }
});

test('every file in src/ parses (the screens are not loaded by the other tests)', () => {
  for (const f of readdirSync(new URL('../src/', import.meta.url)).filter((x) => x.endsWith('.js'))) {
    execFileSync(process.execPath, ['--check', new URL(`../src/${f}`, import.meta.url).pathname]);
  }
});
