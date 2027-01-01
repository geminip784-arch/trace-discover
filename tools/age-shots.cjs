// The child's age on the children page, in the real app: adds a child with an age, changes
// it, takes it back, then opens the games that child finds open. Fails when something is cut
// off, a game starts at the wrong level or a page error happens. Under half a minute.
//
//   node tools/age-shots.cjs             the tablet, phones and an iPad
//   node tools/age-shots.cjs --shots     pictures into docs/screenshots/starting-age/ too
//   node tools/age-shots.cjs --webkit    the iPhone and iPad sizes in Safari's engine
//
// Dev only.

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { chromium, webkit } = require('playwright');
const D = require('./device-checks.cjs');

const SHOTS = process.argv.includes('--shots') && path.join(__dirname, '..', 'docs', 'screenshots', 'starting-age');
const SAFARI = process.argv.includes('--webkit');
const size = (id, o) => D.DEVICES.find((d) => d.id === id && d.o === o);
const SIZES = [
  ['tablet', size('galaxy-tab', 'landscape-full')], ['phone-upright', { w: 412, h: 915, engine: 'chromium' }], ['smallest-phone', size('small-phone', 'landscape-android-browser')],
  ['small-iphone', { ...size('small-phone', 'portrait'), cut: 0.001 }], ['ipad', { ...size('ipad-10', 'landscape'), cut: 0.001 }],
].filter(([, d]) => !SAFARI || d.engine === 'webkit'); // cut: only so that openApp says it is an iPhone

const DATA = {
  'td.child.c1.unlockAll': 'off', // openApp turns it on
  'td.children': JSON.stringify({ next: 2, list: [{ id: 'c1', name: 'Sara', sayAs: '', animal: 'cat', color: '#1565C0' }] }),
  'td.child.c1.numbers': '{"num-feed":1}', 'td.child.c1.stars': '["A"]',
};

async function run(browser, base, name, dev) {
  const { ctx, page, errors } = await D.openApp(browser, base, { ...dev, dsf: 2 }, '?setup=1', undefined, DATA);
  page.setDefaultTimeout(8000);
  const shot = async (id, sel) => {
    const cut = await page.evaluate(() => [...document.querySelectorAll('.kids button, .kids p, .kids b, .kids label, .kids span')].filter((el) => el.offsetParent)
      .filter((el) => { const r = el.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 0.5; }).map((el) => el.textContent.slice(0, 30)));
    assert.deepEqual(cut, [], `${id}: cut off at the side`);
    if (!SHOTS || !['tablet', 'phone-upright'].includes(name)) return;
    await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), sel);
    await page.screenshot({ path: path.join(SHOTS, `${id}-${name}.jpg`), type: 'jpeg', quality: 72 });
  };
  const saved = (key) => page.evaluate((k) => localStorage[k] ?? null, key);
  const pressed = () => page.$$eval('.ages button[aria-pressed=true]', (l) => l.map((b) => b.dataset.v));

  // A new child, with an age.
  await page.click('.add');
  assert.deepEqual(await pressed(), [], 'no age is picked for the parent');
  await page.fill('#kid-name', 'Omar');
  await page.click('.ages [data-v="6"]');
  assert.deepEqual(await pressed(), ['6']);
  await shot('form', 'form');
  await page.click('form .main');
  assert.equal(await saved('td.child.c2.age'), '6');
  assert.match(await page.textContent('li[data-id=c2] .who'), /Age 6/);
  await shot('children', 'h1');
  // Sara has played: an age is added and taken back, and nothing she has changes.
  for (const [v, want] of [['7', '7'], ['7', null]]) {
    await page.click('li[data-id=c1] .edit');
    await page.click(`.ages [data-v="${v}"]`);
    await page.click('form .main');
    assert.equal(await saved('td.child.c1.age'), want);
    assert.deepEqual([await saved('td.child.c1.numbers'), await saved('td.child.c1.stars')], [DATA['td.child.c1.numbers'], DATA['td.child.c1.stars']]);
  }
  // What the app itself then draws for Omar and for Sara, from its own modules.
  const open = await page.evaluate(async () => {
    const S = await import('./src/storage.js');
    const G = await import('./src/games-view.js');
    const W = await import('./src/drawing-screens.js');
    const T = await import('./src/detective-menu.js');
    const out = {};
    for (const id of ['c1', 'c2']) {
      S.useChild(id);
      const view = document.createElement('div');
      const count = (sel) => view.querySelectorAll(`${sel}:not(.locked)`).length;
      const kind = (k) => { G.drawKindMenu(view, { kind: k, onPick() {}, onLocked() {} }); return count('.gm-tile'); };
      const games = ['missing', 'memory', 'pattern'].map(kind);
      T.drawDetective(view, { pick() {}, onLocked() {} });
      games.push(count('.gm-tile'));
      W.drawDrawing(view, { screen: 'drawing' }, { pick() {}, open() {}, lockedTap() {}, busy: () => false, here: () => true });
      games.push(count('.dw-level'));
      out[id] = [...games, S.readNumberLevel('num-feed'), S.readDaysLevel(), S.readQuest().level];
    }
    return out;
  });
  assert.deepEqual(open, { c1: [1, 1, 1, 1, 1, 1, 1, 1], c2: [3, 3, 3, 2, 3, 3, 2, 2] });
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
