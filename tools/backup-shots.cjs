// Backup and restore on the children page, in the real app: saves a file, restores it
// on a "new device" from the first run, then over a child who has other progress (asked
// twice), and refuses a wrong file. Also fails when a button on the page is cut off or
// a page error happens. Under half a minute.
//
//   node tools/backup-shots.cjs             the tablet, phones and an iPad, both ways up
//   node tools/backup-shots.cjs --shots     pictures of two sizes into docs/screenshots/backup/ too
//   node tools/backup-shots.cjs --webkit    the iPhone and iPad sizes in Safari's engine
//
// The share screen is the device's own, so a stand-in takes the file. Dev only.

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { chromium, webkit } = require('playwright');
const D = require('./device-checks.cjs');

const SHOTS = process.argv.includes('--shots') && path.join(__dirname, '..', 'docs', 'screenshots', 'backup');
const SAFARI = process.argv.includes('--webkit');
const size = (id, o) => D.DEVICES.find((d) => d.id === id && d.o === o);
const SIZES = [
  ['tablet', size('galaxy-tab', 'landscape-full')], ['phone-upright', { w: 412, h: 915, engine: 'chromium' }], ['smallest-phone', size('small-phone', 'landscape-android-browser')],
  ['iphone', { ...size('large-phone', 'portrait'), cut: 0.001 }], ['small-iphone', { ...size('small-phone', 'portrait'), cut: 0.001 }], ['ipad', { ...size('ipad-10', 'landscape'), cut: 0.001 }],
].filter(([, d]) => !SAFARI || d.engine === 'webkit'); // cut: only so that openApp says it is an iPhone

const child = (id, name, animal, color) => ({ id, name, sayAs: '', animal, color });
const TWO = JSON.stringify({ next: 3, list: [child('c1', 'Sara', 'cat', '#1565C0'), child('c2', 'Muhammadali', 'owl', '#2E7D32')] });
const drawing = JSON.stringify({ h: 700, s: [['#1565C0', 20, 100, 100, 400, 300]] });
const PROGRESS = {
  'td.children': TWO, 'td.child.c1.stars': '["A","B","C"]', 'td.child.c1.papers': '[{"id":1,"size":60}]', 'td.child.c1.paper.1': drawing,
  'td.child.c1.attempts': '[{"type":"game","time":"2026-12-30T10:00:00.000Z","child":"c1"}]', 'td.child.c2.stars': '["O"]',
};

async function run(browser, base, name, dev) {
  const { ctx, page, errors } = await D.openApp(browser, base, { ...dev, dsf: 2 }, '?setup=1', undefined, PROGRESS);
  page.setDefaultTimeout(8000);
  const apple = dev.engine === 'webkit';
  await ctx.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = async ({ files }) => { window.shared = { name: files[0].name, text: await files[0].text() }; };
  });
  await page.reload();
  await page.waitForSelector('.backup .restore');
  const shot = async (id, sel) => {
    if (!SHOTS || !['tablet', 'phone-upright'].includes(name)) return;
    await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), sel);
    await page.screenshot({ path: path.join(SHOTS, `${id}-${name}.jpg`), type: 'jpeg', quality: 72 });
  };
  const whole = async (what) => {
    const cut = await page.evaluate(() => [...document.querySelectorAll('.kids button, .kids p, .kids b, .kids label')].filter((el) => el.offsetParent)
      .filter((el) => { const r = el.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 0.5; }).map((el) => el.textContent.slice(0, 30)));
    assert.deepEqual(cut, [], `${what}: cut off at the side`);
    assert.ok(await page.evaluate(() => { const k = document.querySelector('.kids'); return k.scrollWidth <= k.clientWidth; }), `${what}: the page slides sideways`);
  };
  const said = () => page.textContent('.said');
  const stored = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
  const byName = (n, key) => page.evaluate(([n, key]) => { const c = JSON.parse(localStorage['td.children']).list.find((x) => x.name === n); return c && localStorage[`td.child.${c.id}.${key}`]; }, [n, key]);
  const choose = async (f) => { await page.setInputFiles('.backup input', f); await page.waitForTimeout(200); };

  await whole('the children page');
  await shot('children', 'h1');
  // Save.
  await page.click('.send');
  await page.waitForFunction(() => window.shared);
  const shared = await page.evaluate(() => window.shared);
  assert.match(shared.name, /^little-lanterns-backup-\d{4}-\d\d-\d\d\.txt$/);
  assert.match(await said(), /was handed over/);
  assert.equal(await page.$('.save') !== null, !apple, 'an iPhone or iPad shares, and never downloads');
  await shot('saved', '.backup');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'backup-')), shared.name);
  fs.writeFileSync(file, shared.text);
  if (!apple) {
    const [got] = await Promise.all([page.waitForEvent('download'), page.click('.save')]);
    assert.equal(got.suggestedFilename(), shared.name);
    assert.deepEqual(JSON.parse(fs.readFileSync(await got.path(), 'utf8')).children, JSON.parse(shared.text).children);
  }
  // The same device: nothing to do. A wrong file: refused.
  await choose(file);
  assert.ok(await page.isDisabled('.review .yes'));
  const wrong = path.join(path.dirname(file), 'photo.txt');
  fs.writeFileSync(wrong, 'not a backup');
  let before = await stored();
  await choose(wrong);
  assert.match(await said(), /not a Little Lanterns backup/);
  assert.equal(await stored(), before);

  // She played on here since: the default keeps this device's; replacing asks once more.
  await page.evaluate(() => { localStorage['td.child.c1.stars'] = '["Z"]'; });
  before = await stored();
  await choose(file);
  await whole('the choices');
  await shot('choices', '.review');
  assert.ok(await page.isDisabled('.review .yes'), 'nothing is chosen for her');
  await page.click('.review li:first-child .choice button:last-child');
  await page.click('.review .yes');
  await whole('the last question');
  await shot('sure', '.review');
  assert.equal(await stored(), before, 'nothing changes before the last yes');
  await page.click('.review .no');
  assert.equal(await stored(), before);
  await page.click('.review .yes');
  await page.click('.review .yes');
  assert.match(await said(), /^Restored Sara\.$/);
  assert.equal(await byName('Sara', 'stars'), '["A","B","C"]');

  // A new device: the first run offers it, and the app opens with everything there.
  await page.evaluate(() => localStorage.clear());
  // Held upright the app itself only shows the picture that asks to turn the phone.
  await page.goto(`${base}index.html${dev.h > dev.w ? '?setup=1' : ''}`);
  await page.waitForSelector('.backup .restore');
  await page.waitForTimeout(900); // the page fades in
  await whole('the first run');
  await shot('first-run', 'h1');
  await choose(file);
  await page.click('.review .yes');
  assert.match(await said(), /^Restored Sara, Muhammadali\.$/);
  assert.equal(await byName('Sara', 'paper.1'), drawing);
  assert.equal(await byName('Muhammadali', 'stars'), '["O"]');
  await page.click('.finish');
  if (dev.h > dev.w) await page.setViewportSize({ width: dev.h, height: dev.w });
  await page.waitForSelector('.kid-tile[aria-label="Sara"]');
  await page.click('.kid-tile[aria-label="Sara"]', { force: true });
  await page.waitForTimeout(2200);
  assert.deepEqual(await page.evaluate(async () => (await import('/src/storage.js')).readStars()), ['A', 'B', 'C'], 'she plays on with her stars');
  assert.deepEqual(errors, []);
  await ctx.close();
  console.log(`ok  ${name}`);
}

(async () => {
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const server = await D.serve();
  const browser = await (SAFARI ? webkit : chromium).launch();
  try {
    await Promise.all(SIZES.map(([name, dev]) => run(browser, `http://127.0.0.1:${server.address().port}/`, name, dev).catch((e) => { throw new Error(`${name}: ${e.stack}`); })));
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
