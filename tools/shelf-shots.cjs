// Her shelf of free drawings, in the real app: she draws, leaves, finds it on the
// shelf, draws on, clears for a new one, and closes the app. Fails when a drawing is
// lost, changed or doubled, or on a page error. About half a minute.
//
//   node tools/shelf-shots.cjs            the tablet, a phone and the smallest phone
//   node tools/shelf-shots.cjs --shots    pictures into docs/screenshots/drawing-shelf/ too
//
// Dev only: not part of `npm test`, never loaded by the app (it needs Playwright).

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome } = require('./room-path.cjs');

const SHOTS = process.argv.includes('--shots') && path.join(__dirname, '..', 'docs', 'screenshots', 'drawing-shelf');
const size = (id, o) => D.DEVICES.find((d) => d.id === id && d.o === o);
const SIZES = [['tablet', size('galaxy-tab', 'landscape-full')], ['phone', size('galaxy-s24-ultra', 'landscape-full')], ['smallest-phone', size('small-phone', 'landscape-android-browser')]];

async function run(browser, base, name, dev) {
  const { ctx, page, errors } = await D.openApp(browser, base, { ...dev, engine: 'chromium', dsf: 2 }, '', undefined, { 'td.child.c1.drawBox': 'yes' });
  const shot = async (id) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${id}-${name}.jpg`), type: 'jpeg', quality: 72 }); };
  const saved = () => page.evaluate(async () => { const s = await import('/src/storage.js'); return s.readPapers().map((p) => ({ id: p.id, strokes: s.readPaper(p.id).strokes.length })); });
  const at = async () => page.evaluate(() => document.body.dataset.screen);
  const inkAt = (x, y) => page.evaluate(([x, y]) => { const c = document.querySelector('.dw-canvas'); return c.getContext('2d').getImageData(Math.round(c.width * x), Math.round(c.height * y), 1, 1).data[3] > 0; }, [x, y]);
  // A line across the paper, from and to as shares of it.
  const draw = async (a, b) => {
    const r = await (await page.$('.dw-canvas')).boundingBox();
    const p = ([x, y]) => [r.x + r.width * x, r.y + r.height * y];
    await page.mouse.move(...p(a)); await page.mouse.down(); await page.mouse.move(...p(b), { steps: 12 }); await page.mouse.up();
    await page.waitForTimeout(80);
  };
  const back = async () => { await page.click('#back'); await page.waitForTimeout(300); };

  await openFromHome(page, 'drawing');
  await D.tapWait(page, '.dw-free', 700);
  assert.equal(await at(), 'paper', 'nothing on the shelf yet: straight to the paper');
  await back();
  assert.equal(await at(), 'drawing', 'an empty sheet makes no shelf');
  await D.tapWait(page, '.dw-free', 700);
  await draw([0.2, 0.3], [0.8, 0.3]);
  await draw([0.2, 0.6], [0.8, 0.6]);
  await back();
  assert.equal(await at(), 'drawings', 'back shows it on her shelf');
  assert.deepEqual(await saved(), [{ id: 1, strokes: 2 }]);
  await shot('first-drawing');
  await D.tapWait(page, '[aria-label="drawing 1"]', 700);
  assert.ok(await inkAt(0.5, 0.3) && !(await inkAt(0.5, 0.45)), 'it opens as she left it');
  await draw([0.5, 0.2], [0.5, 0.8]);
  assert.deepEqual(await saved(), [{ id: 1, strokes: 3 }], 'drawing on changes the same one');
  // Press and hold clear: a new sheet; the drawing stays on the shelf.
  const c = await (await page.$('.dw-clear')).boundingBox();
  await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await page.mouse.down(); await page.waitForTimeout(1800); await page.mouse.up();
  await page.waitForTimeout(700);
  assert.equal(await inkAt(0.5, 0.3), false, 'the paper is clear');
  await draw([0.3, 0.5], [0.7, 0.5]);
  assert.deepEqual(await saved(), [{ id: 1, strokes: 3 }, { id: 2, strokes: 1 }]);
  // The app closes with no goodbye: both are still there.
  await page.reload(); await page.waitForTimeout(1200);
  assert.equal((await saved()).length, 2);
  if (SHOTS) {
    await D.saveDrawings(page);
    await openFromHome(page, 'drawing');
    await D.tapWait(page, '.dw-free', 900);
    await shot('shelf');
    await D.tapWait(page, '.pp-row:first-child .pp-tile:nth-child(2)', 900);
    await shot('opened');
  }
  assert.deepEqual(errors, []);
  await ctx.close();
  console.log(`${name}: ok`);
}

async function main() {
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const server = await D.serve(path.join(__dirname, '..'));
  const browser = await chromium.launch();
  try {
    await Promise.all(SIZES.map(([name, dev]) => run(browser, `http://127.0.0.1:${server.address().port}/`, name, dev)));
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
