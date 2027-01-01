// A child's settings on the children page, in the real app: opens them, changes them,
// clears the progress (a backup first, asked twice), then removes a child. Also fails when
// something is cut off or a page error happens. Under half a minute.
//
//   node tools/settings-shots.cjs             the tablet, phones and an iPad
//   node tools/settings-shots.cjs --shots     pictures of two sizes into docs/screenshots/child-settings/ too
//   node tools/settings-shots.cjs --webkit    the iPhone and iPad sizes in Safari's engine
//
// The share screen is the device's own, so a stand-in takes the file. Dev only.

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { chromium, webkit } = require('playwright');
const D = require('./device-checks.cjs');

const SHOTS = process.argv.includes('--shots') && path.join(__dirname, '..', 'docs', 'screenshots', 'child-settings');
const SAFARI = process.argv.includes('--webkit');
const size = (id, o) => D.DEVICES.find((d) => d.id === id && d.o === o);
const SIZES = [
  ['tablet', size('galaxy-tab', 'landscape-full')], ['phone-upright', { w: 412, h: 915, engine: 'chromium' }], ['smallest-phone', size('small-phone', 'landscape-android-browser')],
  ['small-iphone', { ...size('small-phone', 'portrait'), cut: 0.001 }], ['ipad', { ...size('ipad-10', 'landscape'), cut: 0.001 }],
].filter(([, d]) => !SAFARI || d.engine === 'webkit'); // cut: only so that openApp says it is an iPhone

const child = (id, name, animal, color) => ({ id, name, sayAs: '', animal, color });
const DATA = {
  'td.child.c1.unlockAll': 'off', // openApp turns it on
  'td.children': JSON.stringify({ next: 3, list: [child('c1', 'Sara', 'cat', '#1565C0'), child('c2', 'Muhammadali', 'owl', '#2E7D32')] }),
  'td.child.c1.stars': '["A","B","C"]', 'td.child.c1.papers': '[{"id":1,"size":60}]', 'td.child.c1.paper.1': '{"h":700,"s":[["#1565C0",20,100,100,400,300]]}',
  'td.child.c1.attempts': '[{"type":"game","time":"2026-12-30T10:00:00.000Z","child":"c1"}]', 'td.child.c2.stars': '["O"]',
};

async function run(browser, base, name, dev) {
  const { ctx, page, errors } = await D.openApp(browser, base, { ...dev, dsf: 2 }, '?setup=1', undefined, DATA);
  page.setDefaultTimeout(8000);
  await ctx.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = async ({ files }) => { window.shared = files[0].name; };
  });
  await page.reload();
  const sara = (sel) => `li[data-id=c1] ${sel}`;
  await page.waitForSelector(sara('.more'));
  const shot = async (id, sel) => {
    const cut = await page.evaluate(() => [...document.querySelectorAll('.kids button, .kids p, .kids b, .kids label, .kids small')].filter((el) => el.offsetParent)
      .filter((el) => { const r = el.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 0.5; }).map((el) => el.textContent.slice(0, 30)));
    assert.deepEqual(cut, [], `${id}: cut off at the side`);
    assert.ok(await page.evaluate(() => { const k = document.querySelector('.kids'); return k.scrollWidth <= k.clientWidth; }), `${id}: the page slides sideways`);
    if (!SHOTS || !['tablet', 'phone-upright'].includes(name)) return;
    await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), sel);
    await page.screenshot({ path: path.join(SHOTS, `${id}-${name}.jpg`), type: 'jpeg', quality: 72 });
  };
  const saved = (key) => page.evaluate((k) => localStorage[k] ?? null, key);
  const stored = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));

  await shot('closed', 'h1');
  await page.click(sara('.more'));
  assert.equal(await page.getAttribute(sara('.more'), 'aria-expanded'), 'true');
  assert.match(await page.textContent('.so-far'), /3 stars, 1 saved drawing, last played Dec 30, 2026/);
  await page.click('#unlock-c1');
  await page.click(sara('[data-level="2"]'));
  assert.deepEqual([await saved('td.child.c1.unlockAll'), await saved('td.child.c1.questStart'), await saved('td.child.c2.unlockAll')], ['on', '2', null]);
  await shot('open', 'h1');

  // Clearing: nothing goes before the second yes, and a backup is offered.
  let before = await stored();
  await page.click(sara('.clear'));
  await page.click('.confirm .no');
  assert.ok(await page.isHidden('.confirm'));
  await page.click(sara('.clear'));
  await shot('clear', '.confirm');
  const got = dev.engine === 'webkit' ? null : page.waitForEvent('download');
  await page.click('.confirm .first');
  await got;
  await page.waitForFunction(() => document.querySelector('.backed').textContent);
  assert.match(await page.textContent('.backed'), /^little-lanterns-backup-\d{4}-\d\d-\d\d\.txt (goes to|was handed over)/);
  await page.click('.confirm .yes');
  assert.match(await page.textContent('.confirm p'), /except by restoring the backup/);
  await shot('sure', '.confirm');
  assert.equal(await stored(), before, 'nothing goes before the last yes');
  await page.click('.confirm .yes');
  assert.match(await page.textContent('.status'), /^Sara's progress was cleared\.$/);
  assert.match(await page.textContent('.so-far'), /no stars, 1 saved drawing/);
  assert.deepEqual([await saved('td.child.c1.stars'), await saved('td.child.c1.unlockAll'), await saved('td.child.c2.stars')], [null, 'on', '["O"]']);
  await shot('cleared', 'h1');
  // Once more, with no backup and without the drawings.
  await page.click(sara('.clear'));
  await page.click('#keep-c1');
  await page.click('.confirm .yes');
  assert.match(await page.textContent('.confirm p'), /no backup was saved just now\. The saved drawings are deleted too\./);
  await page.click('.confirm .yes');
  assert.equal(await saved('td.child.c1.paper.1'), null);

  // Removing, from the same place; the last child cannot be removed.
  await page.click('li[data-id=c2] .more');
  assert.equal(await page.$(sara('.remove')), null, 'one child\'s settings at a time');
  await page.click('li[data-id=c2] .remove');
  await page.click('.confirm .yes');
  before = await stored();
  await page.click('.confirm .yes');
  assert.notEqual(await stored(), before);
  assert.equal(await saved('td.child.c2.stars'), null);
  await page.click(sara('.more'));
  assert.ok(await page.isDisabled(sara('.remove')));
  await page.click(sara('.edit'));
  assert.ok(await page.isDisabled(sara('.more')), 'the form is open: the settings wait');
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
