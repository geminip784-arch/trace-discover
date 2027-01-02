// The play time limit in the real app: a parent sets it, the time runs out on a menu and in the
// middle of a letter, Jugnu's goodnight stays, a grown-up gives more time, another child plays,
// and a new day opens it again. About half a minute (the sizes run side by side).
//
//   node tools/limit-shots.cjs [--shots] [--only tablet]     pictures into docs/screenshots/play-limit/
//   node tools/limit-shots.cjs --webkit                      an iPad and an iPhone in Safari's engine
//
// Dev only.

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { chromium, webkit } = require('playwright');
const D = require('./device-checks.cjs');

const SHOTS = process.argv.includes('--shots') && path.join(__dirname, '..', 'docs', 'screenshots', 'play-limit');
const SAFARI = process.argv.includes('--webkit');
const only = process.argv.includes('--only') && process.argv[process.argv.indexOf('--only') + 1];
const size = (id, o) => D.DEVICES.find((d) => d.id === id && d.o === o);
const SIZES = [
  ['tablet', size('galaxy-tab', 'landscape-full')], ['phone', { w: 915, h: 412, engine: 'chromium' }], ['smallest-phone', size('small-phone', 'landscape-android-browser')],
  ['ipad', { ...size('ipad-10', 'landscape'), cut: 0.001 }], ['small-iphone', { ...size('small-phone', 'landscape'), cut: 0.001 }],
].filter(([name, d]) => (d.engine === 'webkit') === SAFARI && (!only || name === only));

const MIN = 60000;
const KIDS = JSON.stringify({ next: 3, list: [{ id: 'c1', name: 'Sara', sayAs: '', animal: 'cat', color: '#1565C0' }, { id: 'c2', name: 'Omar', sayAs: '', animal: 'owl', color: '#2E7D32' }] });

async function run(browser, base, name, dev) {
  const { ctx, page, errors } = await D.openApp(browser, base, { ...dev, dsf: name === 'tablet' ? 1.5 : 2 }, '?setup=1', undefined, { 'td.children': KIDS });
  page.setDefaultTimeout(9000);
  const screen = () => page.evaluate(() => document.body.dataset.screen);
  const until = (s) => page.waitForFunction((x) => document.body.dataset.screen === x, s);
  const saved = (key) => page.evaluate((k) => localStorage[k] ?? null, key);
  const shot = async (id) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${id}-${name}.jpg`), type: 'jpeg', quality: 72 }); };
  // Sara's day so far, then the app opens at `url`.
  const open = async (played, url = '', limit = '30') => {
    await page.evaluate(([ms, lim]) => {
      const d = new Date();
      const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (lim) localStorage['td.child.c1.playLimit'] = lim; else delete localStorage['td.child.c1.playLimit'];
      if (ms === null) delete localStorage['td.child.c1.played']; else localStorage['td.child.c1.played'] = JSON.stringify({ day, ms });
    }, [played, limit]);
    await page.goto(`${base}index.html${url}`);
    await page.waitForFunction(() => document.body.dataset.screen);
  };
  const enter = async (n) => { await page.click(`.kid-tile >> nth=${n}`); };
  const hold = async (ms) => {
    const b = await page.locator('.gear').boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(ms);
    await page.mouse.up();
  };
  // Everything on the goodnight is whole on the screen, and nothing lies on anything else.
  const fits = async (sels) => {
    const boxes = await page.evaluate((list) => list.flatMap((s) => [...document.querySelectorAll(s)].filter((el) => el.offsetParent || getComputedStyle(el).position === 'fixed')
      .map((el) => { const r = el.getBoundingClientRect(); return { s, x: r.left, y: r.top, r: r.right, b: r.bottom }; })), sels);
    assert.ok(boxes.length >= sels.length, `${name}: something is missing (${sels})`);
    const { w, h } = dev;
    for (const [i, a] of boxes.entries()) {
      assert.ok(a.x >= 0 && a.y >= 0 && a.r <= w && a.b <= h, `${name}: ${a.s} is cut off`);
      for (const b of boxes.slice(i + 1)) assert.ok(a.r <= b.x || b.r <= a.x || a.b <= b.y || b.b <= a.y, `${name}: ${a.s} lies on ${b.s}`);
    }
  };

  // A parent sets it; with no limit nothing is counted.
  await page.click('li[data-id=c1] .more');
  assert.equal(await page.getAttribute('li[data-id=c1] [data-limit=off]', 'aria-pressed'), 'true', 'off until a parent sets it');
  await page.click('li[data-id=c1] [data-limit="30"]');
  assert.equal(await saved('td.child.c1.playLimit'), '30');
  assert.equal(await page.textContent('.played'), 'Played today: 0 minutes.');
  assert.ok(await page.evaluate(() => { const k = document.querySelector('.kids'); return k.scrollWidth <= k.clientWidth; }), 'the page slides sideways');
  await page.evaluate(() => document.querySelector('[data-limit]').closest('.settings').scrollIntoView());
  await shot('setting');

  // The time runs out on a menu (home): the goodnight, and it stays after closing the app.
  await open(30 * MIN - 1000);
  await enter(0);
  await until('shelf');
  await until('goodnight');
  await page.waitForTimeout(500);
  await fits(['#note', '#switch', '.gear', '.gn-jugnu img']);
  await fits(['#note', '#switch', '.gear', '.gn-moon']);
  await shot('goodnight');
  await open(31 * MIN);
  await enter(0);
  await until('goodnight');

  // The gear: a short press opens nothing; a wrong sum closes the card; the right one offers more.
  await hold(600);
  assert.ok(await page.isHidden('.gn-sheet'));
  const sum = async (right) => {
    await hold(3300);
    await page.waitForSelector('.gn-sheet [data-n]');
    const [a, b] = (await page.textContent('.gn-sheet p')).match(/\d+/g).map(Number);
    if (right) { await fits(['.gn-sheet [data-n]']); await shot('sum'); }
    await page.click(`.gn-sheet [data-n]:text-is("${right ? a + b : await page.evaluate((n) => [...document.querySelectorAll('.gn-sheet [data-n]')].map((x) => Number(x.dataset.n)).find((x) => x !== n), a + b)}")`);
  };
  await sum(false);
  assert.ok(await page.isHidden('.gn-sheet'));
  await sum(true);
  await fits(['.gn-sheet .more', '.gn-sheet .free', '.gn-sheet .no']);
  await shot('more-time');
  await page.click('.gn-sheet .more');
  await until('shelf');
  assert.equal(JSON.parse(await saved('td.child.c1.played')).extra, 16 * MIN, '15 minutes from now');

  // In the middle of a letter nothing closes; leaving it does. Then another child's turn.
  await open(30 * MIN - 1000, '?char=A');
  await page.mouse.click(dev.w / 2, dev.h / 2);
  await page.waitForTimeout(7000);
  assert.ok(JSON.parse(await saved('td.child.c1.played')).ms > 30 * MIN, 'the time is up');
  assert.equal(await screen(), 'write');
  await page.click('#home');
  await until('goodnight');
  await page.click('#switch');
  await until('door');
  await enter(1);
  await until('shelf');
  await page.waitForTimeout(5500);
  assert.equal(await screen(), 'shelf', 'Omar has no limit');
  assert.equal(await saved('td.child.c2.played'), null, 'with no limit nothing is counted');

  // The longest she may go on, then a new day.
  await page.evaluate(() => { localStorage['td.current'] = 'c1'; });
  await open(30 * MIN - 1000, '?char=A');
  await page.evaluate((ms) => { const p = JSON.parse(localStorage['td.child.c1.played']); localStorage['td.child.c1.played'] = JSON.stringify({ ...p, ms }); }, 35 * MIN);
  await until('goodnight');
  await page.evaluate(() => { const p = JSON.parse(localStorage['td.child.c1.played']); localStorage['td.child.c1.played'] = JSON.stringify({ ...p, day: '2020-01-01' }); });
  await until('shelf');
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
