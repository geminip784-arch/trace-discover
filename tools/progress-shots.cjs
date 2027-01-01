// The parents' progress page, in the real app: writes letters as a child would (a traced L, an A that
// does not count, then one that does, and a practice page), opens the page from the children page, and
// watches them again. Also a child with a lot of progress, and one with none. Fails on a page error,
// something cut off, a small button, a saved key that changed, or a writing that is not there.
//
//   node tools/progress-shots.cjs             the tablet, phones and an iPad, about half a minute
//   node tools/progress-shots.cjs --shots     pictures into docs/screenshots/progress-page/ too
//   node tools/progress-shots.cjs --webkit    the iPhone and iPad sizes in Safari's engine
// Dev only.

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { chromium, webkit } = require('playwright');
const D = require('./device-checks.cjs');

const SHOTS = process.argv.includes('--shots') && path.join(__dirname, '..', 'docs', 'screenshots', 'progress-page');
const SAFARI = process.argv.includes('--webkit');
const size = (id, o) => D.DEVICES.find((d) => d.id === id && d.o === o);
const SIZES = [
  ['tablet', size('galaxy-tab', 'landscape-full')], ['phone-upright', { w: 412, h: 915, engine: 'chromium' }], ['smallest-phone', size('small-phone', 'landscape-android-browser')],
  ['small-iphone', { ...size('small-phone', 'portrait'), cut: 0.001 }], ['ipad', { ...size('ipad-10', 'landscape'), cut: 0.001 }],
].filter(([, d]) => !SAFARI || d.engine === 'webkit'); // cut: only so that openApp says it is an iPhone

const DAY = 86400000;
const ago = (days) => new Date(Date.now() - days * DAY).toISOString();
const dayIn = (days) => { const d = new Date(Date.now() + days * DAY); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const child = (id, name, animal, color) => ({ id, name, sayAs: '', animal, color });
const strokesOn = (days, n, wrong) => Array.from({ length: n }, (_, i) => ({ time: ago(days), char: 'ABCDE'[i % 5], stage: 1, counted: true, ok: i >= wrong, reason: i < wrong ? 'wrong-start' : null }));
const DATA = {
  'td.children': JSON.stringify({ next: 4, list: [child('c1', 'Sara', 'cat', '#1565C0'), child('c2', 'Muhammadali', 'owl', '#2E7D32'), child('c3', 'Zoe', 'fox', '#6A1B9A')] }),
  'td.child.c2.stars': JSON.stringify([...'ABCDEFGHIJKL', ...'acos', ...'0123456', 'ur-alif', 'ur-be', 'ur-pe', 'name']),
  'td.child.c2.rounds': '{"M":{"round":1,"helped":false}}',
  'td.child.c2.reviews': JSON.stringify({ enrolled: true, letters: { B: { step: 1, due: dayIn(2) }, G: { step: 0, due: dayIn(0) } }, graduated: ['A', 'C', 'L', '1'], today: null }),
  'td.child.c2.practiceMore': JSON.stringify([{ id: 'G', reasons: ['copies', 'starts'], day: dayIn(-1) }, { id: 'ur-pe', reasons: ['help'], day: dayIn(-3) }]),
  'td.child.c2.games': '["numbers","colors","letters","path","sort-colors","sort-kinds","memory-1","num-feed","num-train","telling","shape-circle","quest-duck"]',
  'td.child.c2.drawings': '["L1:house","L1:car"]', 'td.child.c2.pages': '{"G":2}',
  'td.child.c2.tries': JSON.stringify({ G: {
    last: { at: ago(0), how: 'free', ok: true, why: null, s: [[85, 20, -15, -14, -20, -6, -20, 8, -16, 22, -6, 22, 6, 24, 18, 18, 22, 5, 22, -8, 12, -18, 0, -20, -28, 0]] },
    miss: { at: ago(1), how: 'free', ok: false, why: 'Almost! Add the missing bar.', s: [[85, 20, -15, -14, -20, -6, -20, 8, -16, 22, -6, 22, 6, 24, 18, 18, 22, 5, 22, -8]] } } }),
  'td.child.c2.attempts': JSON.stringify([...strokesOn(23, 40, 14), ...strokesOn(16, 64, 15), ...strokesOn(9, 52, 7), ...strokesOn(3, 30, 3), ...strokesOn(1, 30, 1), ...strokesOn(0, 9, 0)]),
};

// A finger along a stroke given in letter units.
const draw = (page, pts) => page.evaluate(async (units) => {
  const { letterToPx } = await import('/src/render.js');
  const el = document.getElementById('area');
  const { layout, offset } = el.tracePage;
  const px = units.map(letterToPx(layout, offset));
  const r = el.getBoundingClientRect();
  const ev = (type, [x, y]) => el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: r.left + x, clientY: r.top + y, bubbles: true, buttons: type === 'pointerup' ? 0 : 1 }));
  ev('pointerdown', px[0]);
  for (const p of px.slice(1)) { ev('pointermove', p); await new Promise((res) => setTimeout(res, 3)); }
  ev('pointerup', px.at(-1));
}, pts);
const lettersOf = (id) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'chars', `${id}.json`), 'utf8')).strokes.map((s) => s.points);
// A review opened for a check saves to the test keys (src/storage.js testStore).
const triesOf = (page) => page.evaluate(() => JSON.parse(localStorage['test.td.child.c1.tries'] ?? localStorage['td.child.c1.tries'] ?? '{}'));
const until = (page, id, ok) => page.waitForFunction(([id, ok]) => JSON.parse(localStorage['test.td.child.c1.tries'] ?? localStorage['td.child.c1.tries'] ?? '{}')[id]?.last.ok === ok, [id, ok], { timeout: 9000 });
const ready = (page) => page.waitForFunction(() => document.getElementById('area')?.tracePage && document.querySelector('#rounds .rl'), null, { timeout: 8000 });

async function write(page, base) {
  await page.goto(`${base}index.html?char=L`);
  await ready(page);
  await page.waitForTimeout(900);
  for (const pts of lettersOf('L')) { await draw(page, pts); await page.waitForTimeout(600); }
  await until(page, 'L', true);
  assert.equal((await triesOf(page)).L.last.how, 'traced');
  assert.equal((await triesOf(page)).L.last.s.length, lettersOf('L').length, 'every traced stroke is kept');

  await page.goto(`${base}index.html?debug=1&char=A&review=1`);
  await ready(page);
  await page.waitForTimeout(900);
  const A = lettersOf('A');
  for (const pts of A.map((l) => l.map(([x, y]) => [0.3 + x * 0.3, 0.6 + y * 0.3]))) { await draw(page, pts); await page.waitForTimeout(150); }
  await until(page, 'A', false); // far too small
  await page.waitForTimeout(6000); // the app shows why, and the ink fades
  for (const pts of A) { await draw(page, pts); await page.waitForTimeout(150); }
  await until(page, 'A', true);
  const { last, miss } = (await triesOf(page)).A;
  assert.deepEqual([last.how, last.s.length, miss.ok, miss.why], ['free', 3, false, 'Make it bigger.']);
  await page.evaluate(() => { localStorage['td.child.c1.tries'] = localStorage['test.td.child.c1.tries']; });
}

async function run(browser, base, name, dev) {
  const { ctx, page, errors } = await D.openApp(browser, base, { ...dev, dsf: 2 }, '?setup=1', undefined, DATA);
  page.setDefaultTimeout(8000);
  const real = name === 'tablet' || name === 'ipad';
  if (real) { await write(page, base); await page.goto(`${base}index.html?setup=1`); }
  const stored = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
  await page.waitForSelector('li[data-id=c2] .see');
  const before = await stored();
  const check = async (id) => {
    const bad = await page.evaluate(() => [...document.querySelectorAll('.kids button, .kids p, .kids b, .kids td, .kids h1, .kids h3')].filter((el) => el.offsetParent)
      .filter((el) => { const r = el.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 0.5 || (el.tagName === 'BUTTON' && Math.min(r.width, r.height) < 44); }).map((el) => `${el.className} ${el.textContent.slice(0, 30)}`));
    assert.deepEqual(bad, [], `${id}: cut off or too small: ${bad.slice(0, 4).join(" | ")}`);
    assert.ok(await page.evaluate(() => { const k = document.querySelector('.kids'); return k.scrollWidth <= k.clientWidth; }), `${id}: the page slides sideways`);
  };
  const shot = async (id, sel) => {
    await check(id);
    if (!SHOTS || !['tablet', 'phone-upright'].includes(name)) return;
    await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), sel);
    await page.screenshot({ path: path.join(SHOTS, `${id}-${name}.jpg`), type: 'jpeg', quality: 74 });
  };
  const back = () => page.click('.report .top .back');

  await shot('children', 'h1');
  await page.click('li[data-id=c2] .see');
  assert.match(await page.textContent('.report h1'), /^Muhammadali's progress$/);
  assert.match(await page.textContent('[data-section=upper] h3'), /12 of 26/);
  await shot('top', '.report');
  await page.click('.report .again [data-open=G]');
  assert.equal(await page.locator('.report .letter polyline').count(), 1);
  assert.match(await page.textContent('.report .which'), /^Written today\. It counted\.$/);
  await page.waitForTimeout(3500);
  await page.click('.report [data-try=miss]');
  assert.match(await page.textContent('.report .which'), /^Written yesterday\. It did not count yet\. The app said: “Almost! Add the missing bar\.”$/);
  await page.waitForTimeout(3500);
  await shot('letter', '[data-section=upper]');
  await page.click('.report [data-letter=G]');
  assert.equal(await page.locator('.report .letter').count(), 0, 'a second tap closes it');
  await page.click('.report [data-letter="ur-be"]');
  await check('urdu');
  await shot('games', '.report .starts');
  await back();
  assert.ok(await page.isVisible('li[data-id=c2] .see'));

  await page.click('li[data-id=c3] .see');
  assert.match(await page.textContent('.report'), /Nothing played yet/);
  await shot('new-child', '.report');
  await back();

  if (real) {
    await page.click('li[data-id=c1] .see');
    await page.click('.report [data-letter=A]');
    assert.equal(await page.locator('.report .letter polyline').count(), 3);
    await page.click('.report [data-try=miss]');
    assert.match(await page.textContent('.report .which'), /The app said: “Make it bigger\.”/);
    await page.waitForTimeout(2500);
    await shot('real', '[data-section=upper]');
    await page.click('.report [data-letter=L]');
    assert.match(await page.textContent('.report .which'), /^Traced today\. It counted\.$/);
    await back();
  }
  assert.equal(await stored(), before, 'looking changes nothing');
  assert.deepEqual(errors, []);
  await ctx.close();
  console.log(`ok  ${name}`);
}

(async () => {
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await (SAFARI ? webkit : chromium).launch();
  const server = await D.serve();
  try {
    await Promise.all(SIZES.map(([name, dev]) => run(browser, `http://127.0.0.1:${server.address().port}/`, name, dev).catch((e) => { throw new Error(`${name}: ${e.stack}`); })));
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
