// Her name (Slice 9C): page 3's layout (the model card above the lines), the
// review schedule, a review as free writing, and her name card. Her name's
// copy was judged letter by letter (src/name-copy.js, with the boxes) until the
// practice pages replaced it: a review of her name is now free writing
// (src/practice-pages.js startFreeWriting), never judged. Every name here is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nameOf, nameWidth, nameCopyLayout, nameLayout, NAME_FIT, NAME_CARD, NAME_ID } from '../src/name.js';
import { charFile, navigate, REVIEW_ORDER, BOARD_ORDER, booksWithDue } from '../src/session.js';
import { finishRound, starEarned } from '../src/progress.js';
import { recordPractice, recordReview, pickToday, dueToday, emptyReviews, cleanPracticeMore } from '../src/review.js';
import { cleanFinds, addNameCard, isNameCard, NAME_CARD as CARD_ENTRY } from '../src/finds.js';
import { nameCardArt } from '../src/art.js';
import { saveNameCard, readFinds, saveFind, resetName } from '../src/storage.js';

const cache = new Map();
const load = (id) => {
  if (!cache.has(id)) cache.set(id, JSON.parse(readFileSync(new URL(`../data/chars/${charFile(id)}.json`, import.meta.url), 'utf8')));
  return cache.get(id);
};

test('page 3 and a review: the model card sits above the lines in her room, and the lines stay on the board', () => {
  for (const raw of ['Ali', 'Sara', 'Isabella', 'Muhammad', 'Ommmmmmm']) {
    const width = nameWidth(nameOf(raw).letters.map(load));
    for (const [w, h] of [[1280, 626], [1280, 800]]) {
      const L = nameCopyLayout(w, h, width);
      const base = nameLayout(w, h, width);
      const label = `${raw} at ${w} x ${h}`;
      assert.equal(L.unit, base.unit, `${label}: the same size as rounds 1 and 2`);
      assert.equal(L.offset, base.offset, `${label}: the same place across`);
      assert.ok(L.card.x >= NAME_FIT.left - 1e-6 && L.card.x + L.card.w <= w - NAME_FIT.right + 1e-6, label);
      assert.ok(L.card.y >= NAME_FIT.top, `${label}: below the round lights`);
      assert.ok(L.top >= L.card.y + L.card.h, `${label}: the lines under the card`);
      assert.ok(L.top + 1.5 * L.unit <= h - NAME_CARD.bottom + 1e-6, `${label}: the lines on the board`);
      assert.ok(L.card.k >= 0.3 * L.unit && L.card.k <= NAME_CARD.max * L.unit + 1e-9, `${label}: card size ${L.card.k / L.unit}`);
    }
  }
});

test('Slice 5K: practising her name is rounds 1 and 2, then the star: no help, no copy round', () => {
  let rp = { round: 0, helped: false };
  let r = finishRound(rp, { assisted: false });
  r = finishRound(r.state, { assisted: false });
  assert.equal(r.allDone, true);
  assert.equal(starEarned(r.state), true);
  rp = { round: 1, helped: true }; // Jugnu helped in round 1 or 2
  assert.equal(starEarned(finishRound(rp, { assisted: false }).state), false);
});

test('her name comes back for review on the usual schedule, first in the order', () => {
  const s = { reviews: emptyReviews(), list: [] };
  const p = recordPractice(s, NAME_ID, { helped: false, failedCopies: 0, wrongStarts: 0 }, '2026-11-17');
  assert.deepEqual(p.reviews.letters[NAME_ID], { step: 0, due: '2026-11-18' });
  let reviews = { ...p.reviews, letters: { ...p.reviews.letters, A: { step: 0, due: '2026-11-18' }, B: { step: 0, due: '2026-11-18' } } };
  reviews = pickToday(reviews, '2026-11-18', REVIEW_ORDER);
  assert.deepEqual(dueToday(reviews, '2026-11-18'), [NAME_ID, 'A'], 'at most 2, her name first on a tie');
  assert.deepEqual(REVIEW_ORDER, ['name', ...BOARD_ORDER]);
  assert.deepEqual(booksWithDue([NAME_ID]), ['name'], 'the name book glows');
  // A clean review moves it on to 3 days; a failed one sends it back to 1 day.
  const ok = recordReview({ reviews, list: [] }, NAME_ID, { ok: true }, '2026-11-18');
  assert.deepEqual(ok.reviews.letters[NAME_ID], { step: 1, due: '2026-11-21' });
  assert.equal(ok.entry.result, 'pass');
  const bad = recordReview({ reviews, list: [] }, NAME_ID, { ok: false, failedCopies: 3 }, '2026-11-18');
  assert.deepEqual(bad.reviews.letters[NAME_ID], { step: 0, due: '2026-11-19' });
  assert.deepEqual(cleanPracticeMore(bad.list).map((e) => e.id), [NAME_ID]);
});

test('a due name opens as a review: free writing alone (the lines, her name above, done), never judged', () => {
  const book = { screen: 'name' };
  assert.deepEqual(navigate(book, { type: 'openName', ready: true, review: true }), { screen: 'write', char: 'name', book: 'name', review: true });
  assert.deepEqual(navigate(book, { type: 'openName', ready: true }), { screen: 'write', char: 'name', book: 'name' });
  const shell = readFileSync(new URL('../src/screens.js', import.meta.url), 'utf8');
  assert.match(shell, /\? await startFreeWriting\(els, \{ id: NAME_ID, letters: n\.ok \? n\.letters : \[\], manifest, onDone \}\)/);
  const page = readFileSync(new URL('../src/practice-pages.js', import.meta.url), 'utf8');
  // One page (page 3), and "next" ends the review: no copy is judged, so it never fails.
  assert.match(page, /onDone\(\{ id, star: false, helped: false, failedCopies: 0, wrongStarts: 0, mirrored: 0, review: true \}\)/);
  assert.doesNotMatch(page, /scoreName|scoreCopy|judgeCopy|judgeName/);
  // PR A checks practice pages 2 and 3; her name's review is never checked.
  assert.match(page.slice(page.indexOf('function endStroke')), /if \(review\) return; \/\/ her name's review: free writing, never checked/);
  assert.match(page.slice(page.indexOf('function checkNow')), /state\.page < 2 \|\| review\) return;/);
  // Her name's rounds keep their saved progress.
  assert.match(readFileSync(new URL('../src/name-game.js', import.meta.url), 'utf8'), /saveRounds\(/);
});

function memoryStore() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
}

test('her name card: kept once, at the newest place, and her name is never stored in it', () => {
  assert.deepEqual(CARD_ENTRY, { nm: 1 });
  assert.deepEqual(cleanFinds([{ nm: 1 }, { nm: 2 }, { nm: 'Sara' }]), [{ nm: 1 }]);
  const list = addNameCard([{ nm: 1 }, { o: 'ball' }]);
  assert.deepEqual(list, [{ o: 'ball' }, { nm: 1 }]);
  const store = memoryStore();
  saveFind({ o: 'ball' }, store);
  saveNameCard(store);
  saveFind({ o: 'apple' }, store);
  saveNameCard(store);
  assert.deepEqual(readFinds(store), [{ o: 'ball' }, { o: 'apple' }, { nm: 1 }]);
  assert.ok(readFinds(store).filter(isNameCard).length === 1);
  // A changed name takes its card off the shelf.
  resetName(NAME_ID, store);
  assert.deepEqual(readFinds(store), [{ o: 'ball' }, { o: 'apple' }]);
});

test('the name card shows her name, and the gold star only when she earned it', () => {
  const plain = nameCardArt('Sara');
  assert.match(plain, />Sara</);
  assert.doesNotMatch(plain, /#FFC21A/);
  assert.match(nameCardArt('Sara', true), /#FFC21A/);
  assert.doesNotMatch(nameCardArt('<b>'), /<b>/);
});
