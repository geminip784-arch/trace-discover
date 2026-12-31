// shape-shots.cjs — traces the circle, the square and the triangle in the real app, from the Learn room's
// shape sorter to their stars, then looks at the takhti page's letter card. Not part of `npm test`.
//   node tools/shape-shots.cjs                 the tablet, a phone, the smallest phone and an iPhone in Safari's tabs, side by side
//   node tools/shape-shots.cjs --shots         also pictures into docs/screenshots/shapes/
//   --only tablet,iphone   --out <dir>   --webkit (Safari's engine)
// It fails on a page error, a shape off the screen or under a button, a trace that is not taken, a scribble that
// is, a shape that does not end back at the page with its star, one that is put up for review, or a letter card cut off.
const fs = require('fs');
const path = require('path');
const playwright = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const arg = (name, all) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1].split(',') : all; };
const SCREENS = { tablet: { w: 1280, h: 800 }, phone: { w: 826, h: 324 }, small: { w: 592, h: 280 }, iphone: { w: 852, h: 278, screenH: 393, cut: 59 } };
const engine = process.argv.includes('--webkit') ? 'webkit' : 'chromium';
const SHOTS = process.argv.includes('--shots');
const OUT = arg('--out', [path.join(ROOT, 'docs/screenshots/shapes')])[0];
const fails = [];

// Her finger along a stroke, in the page's px.
const draw = (page, pts) => page.evaluate(async (pts) => {
  const el = document.getElementById('area');
  const r = el.getBoundingClientRect();
  const ev = (type, [x, y]) => el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: r.left + x, clientY: r.top + y, bubbles: true, buttons: type === 'pointerup' ? 0 : 1 }));
  ev('pointerdown', pts[0]);
  for (const p of pts.slice(1)) { ev('pointermove', p); await new Promise((res) => setTimeout(res, 3)); }
  ev('pointerup', pts[pts.length - 1]);
}, pts);
// The strokes to draw: the default ones in the order given, some the other way round; 'whole': in one go.
const strokes = (page, id, how) => page.evaluate(async ([id, how]) => {
  const [{ letterToPx }, { shapeChar }] = await Promise.all([import('/src/render.js'), import('/src/shapes.js')]);
  const { layout, offset } = document.getElementById('area').tracePage;
  const px = letterToPx(layout, offset);
  const c = shapeChar(id);
  const list = how === 'whole' ? c.plans[0].strokes.map((s) => s.points)
    : how.map((k) => (k < 0 ? [...c.strokes[-k - 1].points].reverse() : c.strokes[k].points));
  return list.map((pts) => pts.map(px));
}, [id, how]);
const lights = (page) => page.locator('#rounds .rl.done').count();
const HOW = { 'shape-circle': [[0], [-1]], 'shape-square': [[0, 1, 2, 3], 'whole'], 'shape-triangle': [[2, 0, -2], 'whole'] };

async function run(browser, base, name) {
  const size = SCREENS[name];
  const { ctx, page, errors } = await D.openApp(browser, base, { ...size, engine, dsf: SHOTS ? 2 : 1 }, '');
  const shot = async (id) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `${name}-${id}.jpg`), type: 'jpeg', quality: 76 }); };
  try {
    await openFromHome(page, 'shapes');
    await page.waitForSelector('.view-shapes .gm-tile');
    await shot('page');
    for (const id of Object.keys(HOW)) {
      await page.click(`.gm-tile[data-game="${id}"]`);
      await page.waitForFunction(() => document.body.dataset.screen === 'write' && document.getElementById('area').tracePage && document.querySelector('#rounds .rl'), null, { timeout: 8000 });
      await page.waitForTimeout(900);
      for (const [round, how] of HOW[id].entries()) {
        const list = await strokes(page, id, how);
        const all = list.flat();
        const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
        const over = await page.evaluate(([x0, y0, x1, y1]) => [...document.querySelectorAll('#home, #undo, #music, #rounds')].filter((e) => !e.hidden).filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > x0 && r.left < x1 && r.bottom > y0 && r.top < y1; }).map((e) => e.id), [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
        if (over.length) fails.push(`${name} ${id}: under ${over}`);
        if (Math.min(...xs) < 0 || Math.min(...ys) < 0 || Math.max(...xs) > size.w || Math.max(...ys) > size.h) fails.push(`${name} ${id}: off the screen`);
        if (round === 0) {
          await shot(id);
          const [x, y] = list[0][0]; // a scribble at the start dot
          await draw(page, Array.from({ length: 90 }, (_, k) => [x + 30 * Math.sin(k * 1.9), y + 30 * Math.cos(k * 2.3)]));
          await page.waitForTimeout(500);
        } else await shot(`${id}-round-2`);
        for (const pts of list) { await draw(page, pts); await page.waitForTimeout(450); }
        if (round === 0) await page.waitForFunction(() => document.querySelectorAll('#rounds .rl.done').length === 1, null, { timeout: 15000 }).catch(() => fails.push(`${name} ${id}: round 1 did not end`));
        await page.waitForTimeout(1900);
      }
      await page.waitForSelector(`.gm-tile[data-game="${id}"] .star`, { timeout: 20000 }).catch(async () => fails.push(`${name} ${id}: no star (${await lights(page)} rounds done)`));
      if (!(await page.$('.view-shapes'))) return;
    }
    await page.waitForTimeout(700);
    await shot('stars');
    const saved = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k, v]) => /reviews|stars$|practiceMore/i.test(k) && !/game/i.test(k) && /shape-/.test(v))));
    if (saved !== '[]') fails.push(`${name}: a shape among the letters' stars or reviews: ${saved}`);
    await page.click('.gm-tile[data-game="shapes"]');
    await page.waitForSelector('.view-play-shapes');
    await page.click('#back');
    await page.waitForSelector('.view-shapes');
    await page.click('#back');
    await page.waitForSelector('.view-room-learn');
    // The takhti page's letter card, whole on the screen.
    await page.goto(`${base}index.html?practice=ur-be`);
    await page.waitForTimeout(2500);
    const card = await page.evaluate(() => { const c = document.getElementById('letter-card'); if (!c || c.hidden) return null; const r = c.getBoundingClientRect(); return [r.top, r.bottom, innerHeight]; });
    if (card && (card[0] < 0 || card[1] > card[2])) fails.push(`${name}: the letter card is cut off: ${card.map(Math.round)}`);
    console.log(`${name}: letter card ${card ? card.map(Math.round) : 'not shown'}`);
    await shot('takhti-card');
  } catch (e) { fails.push(`${name}: ${e.message.split('\n')[0]}`); await shot('failed'); }
  for (const e of errors) fails.push(`${name}: ${e}`);
  await ctx.close();
}

(async () => {
  if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
  const server = await D.serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await playwright[engine].launch();
  await Promise.all(arg('--only', Object.keys(SCREENS)).map((n) => run(browser, base, n)));
  await browser.close();
  server.close();
  console.log(fails.length ? `FAIL\n${fails.join('\n')}` : 'All shapes traced to their stars.');
  process.exit(fails.length ? 1 : 0);
})();
