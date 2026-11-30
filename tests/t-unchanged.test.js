// Run: node --test tests/t-unchanged.test.js
// Slice 5P, bug 5: the little ṭ's new round-2 rule (a drawn mark) is Urdu
// only. English T scores exactly as it did before Slice 5P: the same character
// file, and the same result for a fixed set of her strokes (each plan's strokes
// traced well, the other way, shifted, half done, tapped and shaky) at stages 1
// and 2. tests/fixtures/T-before-5P.json was recorded before any 5P change.
// No English letter or number has a mark, so the rule can never reach them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, MANIFEST } from './screens-sim.js';
import { startPlans, advancePlans, planCandidates, pickCandidate, scoreMark } from '../src/variants.js';

const before = JSON.parse(readFileSync(new URL('./fixtures/T-before-5P.json', import.meta.url), 'utf8'));
const round = (r) => ({ ok: r.ok, reason: r.reason ?? null, reversed: r.reversed === true, error: Number.isFinite(r.error) ? Number(r.error.toFixed(4)) : null });

test('English T: the character file is unchanged', () => {
  assert.deepEqual(load('T'), before.char);
});

test('English T: every recorded stroke scores exactly as before Slice 5P', () => {
  const T = load('T');
  assert.equal(before.cases.length, 48);
  for (const c of before.cases) {
    const following = startPlans(T);
    const pick = pickCandidate(c.pts, planCandidates(T, following), c.stage, scoreMark);
    const now = {
      plan: pick.variant.plan, from: pick.variant.from, to: pick.variant.to, result: round(pick.result),
      following: pick.result.ok ? advancePlans(c.pts, T, following, c.stage, scoreMark) : null,
    };
    assert.deepEqual(now, { plan: c.plan, from: c.from, to: c.to, result: c.result, following: c.following }, `${c.input} stage ${c.stage}`);
  }
});

test('no English letter or number has a mark', () => {
  for (const id of MANIFEST.filter((x) => !x.startsWith('ur-'))) {
    const c = load(id);
    const all = [c.strokes, ...(c.plans ?? []).map((p) => p.strokes)].flat();
    assert.ok(all.every((s) => s.kind !== 'mark'), id);
  }
});
