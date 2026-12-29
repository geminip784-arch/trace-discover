// number-shots.cjs — plays the school's six number activities in the real app, from the
// 123 board to the star, in every level. Not part of `npm test`.
//   node tools/number-shots.cjs                       the tablet, a phone and the smallest phone
//   node tools/number-shots.cjs --shots               also pictures into docs/screenshots/numbers/
//   node tools/number-shots.cjs --only tablet --games num-feed,num-ten --levels 1
// It fails on a page error, a wrong answer that is taken or gets no wiggle, a play
// that does not end back at the Numbers page with its star, or a level that does not go up.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const arg = (name, all) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1].split(',') : all; };
const SCREENS = { tablet: { w: 1280, h: 800 }, phone: { w: 826, h: 324 }, small: { w: 592, h: 280 } };
const SHOTS = process.argv.includes('--shots');
const OUT = arg('--out', [path.join(ROOT, 'docs/screenshots/numbers')])[0];
const only = arg('--only', Object.keys(SCREENS));
const GAMES = arg('--games', ['num-feed', 'num-train', 'num-more', 'num-ducks', 'num-look', 'num-ten']);
const LEVELS = arg('--levels', ['1', '2', '3']).map(Number);
const fails = [];

const round = (page) => page.evaluate(() => { const v = document.querySelector('.np'); return v ? { key: v.dataset.round, right: Number(v.dataset.right) } : null; });
async function tapOn(page, sel, i = 0) {
  const b = await page.locator(sel).nth(i).boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
const dots = (page) => page.locator('.np-dot.on').count();

// One round: a wrong answer first when `wrong`, then the right one.
async function playRound(page, game, no, wrong, at) {
  await page.waitForFunction((n) => document.querySelector('.np')?.dataset.round?.startsWith(`${n}:`), no, { timeout: 20000 });
  const { right } = await round(page);
  if (game === 'num-feed') {
    const give = async (n) => { for (let i = 0; i < n; i++) await tapOn(page, '.np-heap'); await tapOn(page, '.np-tick'); };
    if (wrong) {
      await give(right + 1);
      await page.waitForSelector('.np-plate.wig', { timeout: 9000 });
      if ((await dots(page)) !== no - 1) fails.push(`${at}: one too many was taken`);
      await page.waitForTimeout(1400);
      await tapOn(page, '.np-plate'); // one back
      await tapOn(page, '.np-tick');
    } else await give(right);
  } else {
    const sel = game === 'num-more' ? '.np-plate' : '.np-card';
    const ready = () => page.waitForFunction((s) => [...document.querySelectorAll(s)].every((el) => !el.classList.contains('np-wait')), sel, { timeout: 15000 });
    await ready();
    await page.waitForTimeout(500);
    if (wrong) {
      const i = right === 0 ? 1 : 0;
      await tapOn(page, sel, i);
      if (!(await page.evaluate(([s, k]) => document.querySelectorAll(s)[k].classList.contains('wig'), [sel, i]))) fails.push(`${at}: a wrong answer did not wiggle`);
      if ((await dots(page)) !== no - 1) fails.push(`${at}: a wrong answer was taken`);
      await page.waitForTimeout(900);
      await page.waitForFunction(() => document.querySelectorAll('.np-thing').length >= 0);
    }
    // The scene may still be answering the wrong one: tap until the right one is taken.
    for (let t = 0; t < 30 && !(await page.locator('.od-right').count()); t++) { await tapOn(page, sel, right); await page.waitForTimeout(250); }
  }
  await page.waitForFunction((n) => document.querySelectorAll('.np-dot.on').length >= n || !document.querySelector('.np'), no, { timeout: 20000 });
}

async function run(browser, base, name, game, level) {
  const at = `${name} ${game} level ${level}`;
  const { ctx, page, errors } = await D.openApp(browser, base, { ...SCREENS[name], engine: 'chromium', dsf: SHOTS ? 2 : 1 }, '', undefined,
    { 'td.child.c1.numbers': JSON.stringify({ [game]: level }), 'td.child.c1.howto': JSON.stringify(GAMES) });
  const shot = async (id) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `${name}-${id}.jpg`), type: 'jpeg', quality: 72 }); };
  try {
    await openFromHome(page, 'num');
    if (game === GAMES[0] && level === LEVELS[0]) await shot('board');
    // A small phone's board has pages: the rabbit tile can be on the next one.
    for (let t = 0; t < 4 && !(await page.locator('.numbers-tile').count()); t++) { await tapOn(page, '.next-page'); await page.waitForTimeout(900); }
    await tapOn(page, '.numbers-tile');
    await page.waitForSelector('.nm-tile');
    await page.waitForTimeout(500);
    if (game === GAMES[0] && level === LEVELS[0]) await shot('page');
    await tapOn(page, `.nm-tile[data-game="${game}"]`);
    await page.waitForSelector('.np');
    if (game === 'num-look') await page.waitForTimeout(1500);
    else if (game === 'num-ducks') await page.waitForTimeout(3200);
    else await page.waitForTimeout(700);
    await shot(`${game}-${level}`);
    for (let no = 1; no <= 5; no++) {
      await playRound(page, game, no, no === 2, at);
      if (no === 1) await shot(`${game}-${level}-right`);
    }
    await page.waitForSelector(`.nm-tile[data-game="${game}"] .star.new`, { timeout: 15000 });
    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('td.child.c1.numbers')))[game];
    if (saved !== Math.min(3, level + 1)) fails.push(`${at}: the level after it is ${saved}`);
    console.log(`ok   ${at}: played to the end`);
  } catch (e) {
    fails.push(`${at}: ${String(e.message).split('\n')[0]}`);
    await page.screenshot({ path: `/tmp/number-fail-${name}-${game}-${level}.png` });
  }
  if (errors.length) fails.push(`${at}: ${errors.join(' | ')}`);
  await ctx.close();
}

(async () => {
  if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
  const server = await D.serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const jobs = only.flatMap((name) => LEVELS.flatMap((level) => GAMES.map((game) => [name, game, level])));
  await Promise.all(Array.from({ length: 9 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await run(browser, base, ...j); }));
  await browser.close();
  server.close();
  for (const f of fails) console.log(`FAIL ${f}`);
  console.log(fails.length ? `${fails.length} failed` : 'all played to the end');
  process.exit(fails.length ? 1 : 0);
})();
