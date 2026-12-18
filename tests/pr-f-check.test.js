// PR F (F1): guides and a real check on every writing surface. For each place
// she writes (an English letter, a number, an Urdu letter and her name), a
// scribble fails and a correct trace of the target passes, with the same
// numbers as letter practice (CHECK.share 0.7, CHECK.near 0.75). Every name here
// is made up ("Sara").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { judgePage, strokeChecked, coverageReach, CHECK } from '../src/practice.js';
import { DEFAULTS, withMinLeeway } from '../src/geometry.js';
import { scoreMark } from '../src/variants.js';
import { scoreCopy, compareIds } from '../src/copy.js';
import { charFile } from '../src/session.js';
import { nameOf, spaceLetters } from '../src/name.js';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const MANIFEST = JSON.parse(read('data/chars/index.json'));
const load = (id) => JSON.parse(read(`data/chars/${charFile(id)}.json`));
const SURFACE_IDS = { 'an English letter': 'A', 'a lowercase letter': 'a', 'a number': '4', 'an Urdu letter': 'ur-be' };
const NAME = spaceLetters(nameOf('Sara').letters.map(load));

function random(seed) {
  let x = seed;
  return () => ((x = (x * 16807) % 2147483647) / 2147483647);
}
// The letter as she traces it neatly: each line along its points, a dot tapped.
const neat = (chars) => chars.flatMap((c) => c.strokes.map((s) => (s.kind === 'line' ? s.points : [s.points[0]])));
// A scribble over the letters' box: back and forth, top to bottom.
function scribble(chars, seed = 3) {
  const pts = chars.flatMap((c) => c.strokes.flatMap((s) => s.points));
  const xs = pts.map((p) => p[0]);
  const x0 = Math.min(...xs) - 0.2;
  const x1 = Math.max(...xs) + 0.2;
  const rnd = random(seed);
  return [Array.from({ length: 60 }, () => [x0 + rnd() * (x1 - x0), -0.2 + rnd() * 1.4])];
}
// A scribble along one stroke: its way from start to end, zigzagging up to 0.45 units either side.
function strokeScribble(points, seed) {
  const rnd = random(seed);
  const a = points[0];
  const b = points[points.length - 1];
  return Array.from({ length: 31 }, (_, i) => {
    const t = i / 30;
    return [a[0] + (b[0] - a[0]) * t + (rnd() - 0.5) * 0.9, a[1] + (b[1] - a[1]) * t + (rnd() - 0.5) * 0.9];
  });
}
// A traced stroke, scored as every tracing screen now scores it (game.js,
// name-game.js, practice page 1): the shape score, then the pages' check.
const traced = (child, ref, stage, unit, leeway = true) => {
  const cfg = leeway ? withMinLeeway(DEFAULTS, unit) : DEFAULTS;
  return strokeChecked(scoreMark(child, ref, stage, cfg), child, ref, coverageReach(unit));
};

test('the check is letter practice\'s: each stroke 70%, 75% of her ink near the letter', () => {
  assert.equal(CHECK.share, 0.7);
  assert.equal(CHECK.near, 0.75);
});

for (const [what, id] of Object.entries(SURFACE_IDS)) {
  test(`practice pages 2 and 3, ${what} (${id}): a scribble fails, a correct trace passes`, () => {
    const c = load(id);
    assert.ok(judgePage(neat([c]), [c], coverageReach(200)).ok);
    for (const seed of [3, 9, 27]) assert.equal(judgePage(scribble([c], seed), [c], coverageReach(200)).ok, false, `seed ${seed}`);
  });

  test(`tracing rounds and practice page 1, ${what} (${id}): a scribbled stroke fails, a traced one counts`, () => {
    const c = load(id);
    for (const unit of [90, 200]) {
      for (const s of c.strokes) {
        const ref = s.kind === 'line' ? s.points : [s.points[0]];
        assert.ok(traced(ref, ref, 1, unit).ok, `${id} unit ${unit}`);
        if (s.kind !== 'line') continue;
        for (const seed of [5, 17, 41]) assert.equal(traced(strokeScribble(s.points, seed), s.points, 1, unit).ok, false, `${id} unit ${unit} seed ${seed}`);
      }
    }
  });
}

test('her name\'s rounds: a scribble along any stroke never counts, even with the 45 px leeway; her neat trace counts', () => {
  for (const unit of [60, 90, 140]) {
    let scribbles = 0;
    let passed = 0;
    for (const c of NAME) {
      for (const s of c.strokes) {
        if (s.kind !== 'line') continue;
        for (const stage of [1, 2]) {
          assert.ok(traced(s.points, s.points, stage, unit).ok, `${c.id} unit ${unit} stage ${stage}`);
          for (const seed of [5, 17, 41, 77]) {
            scribbles += 1;
            if (traced(strokeScribble(s.points, seed), s.points, stage, unit).ok) passed += 1;
          }
        }
      }
    }
    assert.equal(passed, 0, `unit ${unit}: ${passed} of ${scribbles} scribbles passed`);
  }
});

test('before PR F the 45 px leeway let scribbles through her name: the shape score alone passes most of them', () => {
  const unit = 60;
  const cfg = withMinLeeway(DEFAULTS, unit);
  let alone = 0;
  for (const c of NAME) for (const s of c.strokes) if (s.kind === 'line' && scoreMark(strokeScribble(s.points, 5), s.points, 1, cfg).ok) alone += 1;
  assert.ok(alone > 0, 'the shape score alone would pass some scribble');
});

test('her name\'s practice pages and her name\'s review: a scribble fails, her whole name written neatly passes', () => {
  const reach = coverageReach(90);
  assert.ok(judgePage(neat(NAME), NAME, reach).ok);
  for (const seed of [3, 9, 27]) assert.equal(judgePage(scribble(NAME, seed), NAME, reach).ok, false, `seed ${seed}`);
  // A letter left out of her name fails.
  assert.equal(judgePage(neat(NAME.slice(0, 3)), NAME, reach).ok, false);
});

test('every character: a neat trace of each stroke still counts with the new check (nothing she could trace before fails now)', () => {
  for (const id of MANIFEST) {
    const c = load(id);
    for (const s of c.strokes) {
      if (s.kind !== 'line') continue;
      for (const unit of [90, 200]) assert.ok(traced(s.points, s.points, 1, unit).ok, `${id} unit ${unit}`);
    }
  }
});

test('the copy-it round (reviews): a scribble fails, the letter itself passes', () => {
  for (const id of Object.values(SURFACE_IDS)) {
    const c = load(id);
    const judge = (strokes) => scoreCopy(strokes, c, { others: compareIds(id).filter((i) => i !== id && MANIFEST.includes(i)).map(load) });
    assert.ok(judge(neat([c])).ok, id);
    assert.equal(judge(scribble([c])).ok, false, id);
  }
});

test('every screen wires the check: the tracing screens use strokeChecked; her name\'s review is checked', () => {
  for (const f of ['src/game.js', 'src/name-game.js', 'src/practice-pages.js']) assert.match(read(f), /strokeChecked\(scoreMark\(/, f);
  const page = read('src/practice-pages.js');
  assert.doesNotMatch(page, /if \(review\) return; \/\/ her name's review/);
  assert.match(page.slice(page.indexOf('function finishFree')), /if \(!canCheck\(state\)\) return;/);
  // Her name's page 3 and review: a green start dot on every letter.
  assert.match(page, /\(isName \? placed : placed\.slice\(0, 1\)\)\.map/);
  // Her name's rounds and page 1: the letters still to come show their guides (softer).
  assert.match(read('src/name-game.js'), /markerFade: AHEAD_FADE/);
  assert.match(page, /markerFade: AHEAD_FADE/);
});
