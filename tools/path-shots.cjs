// path-shots.cjs — plays the path page's one-road games and Cross the river in the
// real app, from the games shelf to the star. Not part of `npm test`.
//   node tools/path-shots.cjs                 the tablet, the small tablet, a phone and the smallest phone
//   node tools/path-shots.cjs --shots         also pictures into docs/screenshots/path-games/
//   node tools/path-shots.cjs --only tablet   --games road-hops,river-colors
// It fails on a page error, a trace that is not taken, a slip that takes back what
// she traced, a wrong stone that lights, or a play that does not end with its star.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome, tapTarget } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs/screenshots/path-games');
const SCREENS = { tablet: { w: 1280, h: 800 }, 'small-tablet': { w: 1024, h: 530 }, phone: { w: 915, h: 412 }, small: { w: 592, h: 280 } };
const GAMES = ['road-food', 'road-hops', 'road-loops', 'river-numbers', 'river-letters', 'river-colors'];
const SHOTS = process.argv.includes('--shots');
const arg = (name, all) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1].split(',') : all; };
const fails = [];

// The middle line of road `i`, as points on the screen, from its start.
const roadOnScreen = (page, i) => page.evaluate((k) => {
  const el = document.querySelectorAll('.gm-road .gm-road-mid')[k];
  const m = el.getScreenCTM();
  const n = el.getTotalLength();
  return Array.from({ length: 81 }, (_, j) => { const p = el.getPointAtLength((n * j) / 80); return [p.x * m.a + m.e, p.y * m.d + m.f]; });
}, i);
const trailLength = (page) => page.evaluate(() => { const t = document.querySelector('.gm-trace'); return t?.getAttribute('d') ? t.getTotalLength() : 0; });
const drag = async (page, pts) => {
  await page.mouse.move(...pts[0]);
  await page.mouse.down();
  for (const p of pts.slice(1)) await page.mouse.move(...p);
};

async function playRoad(page, name, game, board, shot) {
  const n = await page.evaluate(() => document.querySelectorAll('.gm-road .gm-road-mid').length);
  for (let i = 0; i < n; i++) {
    const pts = await roadOnScreen(page, i);
    // Halfway, then her finger lifts, then she slips off the road: neither takes back what she traced.
    if (i === 0) {
      const half = pts.slice(0, n > 1 ? 24 : 41);
      await drag(page, half);
      if (SHOTS) await page.waitForTimeout(60);
      await shot(`${game}-${board}`);
      await page.mouse.up();
      await page.waitForTimeout(80);
      const before = await trailLength(page);
      if (!before) fails.push(`${name} ${game} ${board}: her trace was not taken`);
      const [x, y] = half[half.length - 1];
      await drag(page, [[x, y], [x + 2, y + 2], [x, y + 250]]);
      await page.mouse.up();
      await page.waitForTimeout(80);
      if ((await trailLength(page)) < before - 1) fails.push(`${name} ${game} ${board}: a slip took back her trace`);
      const now = await page.evaluate(() => { const r = document.querySelector('.gm-animal').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      const from = pts.reduce((b, p, k) => (k < 50 && Math.hypot(p[0] - now[0], p[1] - now[1]) < Math.hypot(pts[b][0] - now[0], pts[b][1] - now[1]) ? k : b), Math.max(0, half.length - 6));
      await page.waitForTimeout(650);
      await drag(page, [now, ...pts.slice(from)]);
    } else await drag(page, pts.slice(29));
    await page.mouse.up();
    await page.waitForTimeout(300);
    if (await page.evaluate(() => !!document.querySelector('.gm-road.gm-done'))) return;
    await page.waitForTimeout(1500); // a wrong food: back to the fork
  }
  fails.push(`${name} ${game} ${board}: no end was reached`);
}

async function playRiver(page, name, game, board, shot) {
  const at = () => page.evaluate(() => [...document.querySelectorAll('.rv-stone.rv-next')].map((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }));
  const lit = () => page.evaluate(() => document.querySelectorAll('.rv-stone.rv-on').length);
  for (let step = 0; step < 8; step++) {
    const stones = await at();
    if (!stones.length) return;
    const before = await lit();
    if (step === 2) await shot(`${game}-${board}`);
    for (const p of stones) {
      if (step % 2) await page.mouse.click(...p); // a tap, then a drawn line, in turn
      else { await page.mouse.move(p[0], p[1] - 3); await page.mouse.down(); await page.mouse.move(...p); await page.mouse.up(); }
      if ((await lit()) > before) break;
      if (!(await page.evaluate(() => !!document.querySelector('.rv-bob')))) fails.push(`${name} ${game} ${board}: a wrong stone did not bob`);
    }
    if ((await lit()) !== before + 1) { fails.push(`${name} ${game} ${board}: step ${step + 1} lit ${(await lit()) - before} stones`); return; }
  }
}

async function run(browser, base, name, game) {
  const { ctx, page, errors } = await D.openApp(browser, base, { ...SCREENS[name], engine: 'chromium', dsf: SHOTS ? 2 : 1 }, '', undefined, { 'td.child.c1.howto': '["road","river"]' });
  const shot = async (id) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `${name}-${id}.jpg`), type: 'jpeg', quality: 72 }); };
  await openFromHome(page, 'games');
  await tapTarget(page, 'path', 800);
  if (game === GAMES[0]) await shot('page');
  await page.click(`[data-game="${game}"]`);
  await page.waitForSelector('.rd-board');
  await page.waitForTimeout(700);
  for (let board = 1; board <= 3; board++) {
    await (game.startsWith('road') ? playRoad : playRiver)(page, name, game, board, shot);
    await page.waitForFunction((b) => document.querySelectorAll('.rd-dot.on').length >= b || !document.querySelector('.rd-board'), board, { timeout: 15000 });
    if (board < 3) await page.waitForTimeout(1500);
  }
  await page.waitForFunction(() => document.querySelectorAll('.gm-tile').length === 8, null, { timeout: 15000 });
  const stars = await page.evaluate(() => localStorage.getItem('td.child.c1.games'));
  if (!String(stars).includes(game)) fails.push(`${name}: no star for ${game}`);
  for (const e of errors) fails.push(`${name} ${game}: page error ${e}`);
  console.log(`ok   ${name} ${game}: played to its star`);
  await ctx.close();
}

(async () => {
  if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
  const server = await D.serve(ROOT);
  const browser = await chromium.launch();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const jobs = arg('--only', Object.keys(SCREENS)).flatMap((name) => arg('--games', GAMES).map((game) => [name, game]));
  await Promise.all([1, 2, 3].map(async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) await run(browser, base, ...j).catch((e) => fails.push(`${j.join(' ')}: ${String(e.message).split('\n')[0]}`));
  }));
  await browser.close();
  server.close();
  for (const f of fails) console.log(`FAIL ${f}`);
  console.log(fails.length ? `${fails.length} problems.` : 'Every game plays to its star.');
  process.exitCode = fails.length ? 1 : 0;
})();
