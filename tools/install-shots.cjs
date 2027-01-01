// The parents' install guide, in the real app: opens it from the children page and from the first
// run, in a browser tab and as an installed app, and looks at both devices' steps. Fails on a page
// error, something cut off, a small button, the wrong device's steps, or a saved key that changed.
//
//   node tools/install-shots.cjs             the tablet, phones and an iPad, about ten seconds
//   node tools/install-shots.cjs --shots     pictures of two sizes into docs/screenshots/install-guide/ too
//   node tools/install-shots.cjs --webkit    the iPhone and iPad sizes in Safari's engine
// Dev only.

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { chromium, webkit } = require('playwright');
const D = require('./device-checks.cjs');

const SHOTS = process.argv.includes('--shots') && path.join(__dirname, '..', 'docs', 'screenshots', 'install-guide');
const SAFARI = process.argv.includes('--webkit');
const size = (id, o) => D.DEVICES.find((d) => d.id === id && d.o === o);
const SIZES = [
  ['tablet', size('galaxy-tab', 'landscape-full')], ['phone-upright', { w: 412, h: 915, engine: 'chromium' }], ['smallest-phone', size('small-phone', 'landscape-android-browser')],
  ['small-iphone', { ...size('small-phone', 'portrait'), cut: 0.001 }], ['ipad', { ...size('ipad-10', 'landscape'), cut: 0.001 }],
].filter(([, d]) => !SAFARI || d.engine === 'webkit'); // cut: only so that openApp says it is an iPhone

async function run(browser, base, name, dev) {
  const { ctx, page, errors } = await D.openApp(browser, base, { ...dev, dsf: 2 }, '?setup=1');
  page.setDefaultTimeout(8000);
  const apple = Boolean(dev.cut);
  const check = async (id) => {
    const bad = await page.evaluate(() => [...document.querySelectorAll('.kids button, .kids p, .kids li, .kids b, .kids h1, .kids h2')].filter((el) => el.offsetParent)
      .filter((el) => { const r = el.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 0.5 || (el.tagName === 'BUTTON' && Math.min(r.width, r.height) < 44); }).map((el) => el.textContent.slice(0, 30)));
    assert.deepEqual(bad, [], `${id}: cut off or too small`);
    assert.ok(await page.evaluate(() => { const k = document.querySelector('.kids'); return k.scrollWidth <= k.clientWidth; }), `${id}: the page slides sideways`);
  };
  const shot = async (id, sel) => {
    await check(id);
    if (!SHOTS || !['phone-upright', 'ipad'].includes(name)) return;
    if (sel) await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), sel);
    await page.screenshot({ path: path.join(SHOTS, `${id}-${name}.jpg`), type: 'jpeg', quality: 74 });
  };
  const stored = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
  const picked = () => page.getAttribute('.guide [aria-pressed=true]', 'data-device');

  // From the children page.
  const before = await stored();
  await shot('children', '.install');
  await page.click('.open-guide');
  assert.equal(await picked(), apple ? 'apple' : 'android');
  assert.equal(await page.locator('.guide .installed').count(), 0);
  await shot('guide', '.guide');
  await shot('inside', '.guide .steps > h2:nth-of-type(2)');
  await page.click(`.guide [data-device=${apple ? 'android' : 'apple'}]`);
  assert.equal(await picked(), apple ? 'android' : 'apple');
  await check('the other device');
  await page.click('.guide .done .back');
  assert.ok(await page.isVisible('li[data-id=c1]'));
  assert.equal(await page.evaluate(() => document.activeElement.className), 'open-guide');
  assert.equal(await stored(), before, 'looking changes nothing');

  // The first run, in a tab: what is typed stays while the guide is open.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('#kid-name');
  assert.equal(await page.evaluate(() => document.querySelector('.kids').scrollTop), 0);
  await shot('first-run');
  await page.fill('#kid-name', 'Sara');
  await page.click('.open-guide');
  await page.click('.guide .top .back');
  assert.equal(await page.inputValue('#kid-name'), 'Sara');

  // Opened from its icon: nothing to install on the first run, and the guide says so.
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  await page.reload();
  await page.waitForSelector('#kid-name');
  assert.equal(await page.locator('.open-guide').count(), 0);
  await page.fill('#kid-name', 'Sara');
  await page.click('form [type=submit]');
  await page.goto(`${base}index.html?setup=1`);
  await page.click('.open-guide');
  assert.match(await page.textContent('.guide .installed'), /This device is done/);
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
