// pattern-shots.cjs — plays Finish the pattern in the real app, all four levels,
// from the games shelf to the star. Not part of `npm test`.
//   node tools/pattern-shots.cjs              the tablet, a phone and the smallest phone
//   node tools/pattern-shots.cjs --shots      also pictures into docs/screenshots/pattern/
//   node tools/pattern-shots.cjs --only tablet
// It fails on a page error, a tap that does nothing, a wrong card that is taken
// or brings no hint, a hint that marks a card,
// a play that does not end back at the levels with its star, or a next
// level that does not open.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome, tapTarget } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs/screenshots/pattern');
const SCREENS = { tablet: { w: 1280, h: 800 }, phone: { w: 915, h: 412 }, small: { w: 592, h: 280 } };
const SHOTS = process.argv.includes('--shots');
const argOnly = process.argv.indexOf('--only');
const only = argOnly > 0 ? process.argv[argOnly + 1].split(',') : Object.keys(SCREENS);
const KEEP = /^(shelf|levels|jugnu-shows|level-\d-(row-[13]|hint|found))$/; // the pictures worth keeping
const fails = [];

async function playLevel(page, name, level, shot) {
  let wrong = 0;
  for (let row = 1; row <= 5; row++) {
    await page.waitForFunction((n) => document.querySelectorAll('.od-dot.on').length === n && document.querySelectorAll('.pt-card').length === 3 && !document.querySelector('.pt-fly'), row - 1, { timeout: 15000 });
    await page.waitForTimeout(150);
    await shot(`level-${level}-row-${row}`);
    // Tap card after card: a wrong one wiggles and the row shows its rule, the right one flies up.
    const idle = () => page.waitForFunction(() => !document.querySelector('.pt-board.pt-busy'), null, { timeout: 15000 });
    const spots = await page.locator('.pt-spot').count();
    for (let k = 0; k < spots; k++) {
      let found = false;
      for (let i = 0; i < 3 && !found; i++) {
        await idle();
        const b = await page.locator('.pt-card').nth(i).boundingBox();
        await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
        found = await page.evaluate(() => !!document.querySelector('.od-right'));
        if (found) continue;
        wrong++;
        if (!(await page.evaluate((n) => document.querySelectorAll('.pt-card')[n].classList.contains('wig'), i))) fails.push(`${name} level ${level}: a wrong card did not wiggle`);
        await idle();
        const hint = await page.evaluate(() => ({ lit: document.querySelectorAll('.pt-band, .pt-grown').length, card: document.querySelectorAll('.pt-card.od-look, .pt-card.od-right').length }));
        if (!hint.lit) fails.push(`${name} level ${level} row ${row}: no hint after a wrong card`);
        if (hint.card) fails.push(`${name} level ${level} row ${row}: the hint marks a card`);
        await shot(`level-${level}-hint`);
      }
      if (!found) { fails.push(`${name} level ${level} row ${row}: no card was right`); return; }
    }
    if (row === 1) { await page.waitForTimeout(1100); await shot(`level-${level}-found`); }
  }
  await page.waitForFunction(() => document.querySelectorAll('.gm-tile').length === 4, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  console.log(`ok   ${name} level ${level}: played to the end (${wrong} wrong taps)`);
}

// One level on one screen, in its own window: one finished play of it (and two of
// each level before it) are already saved, so this play opens the next level.
async function run(browser, base, name, level) {
  const plays = Object.fromEntries(Array.from({ length: level }, (_, i) => [i + 1, i + 1 < level ? 2 : 1]));
  const first = level === 1;
  const { ctx, page, errors } = await D.openApp(browser, base, { ...SCREENS[name], engine: 'chromium', dsf: SHOTS ? 2 : 1 }, '', undefined,
    { 'td.child.c1.unlockAll': 'off', 'td.child.c1.pattern': JSON.stringify(plays), ...(first ? {} : { 'td.child.c1.howto': '["pattern"]' }) });
  const shot = async (id) => { if (SHOTS && KEEP.test(id)) await page.screenshot({ path: path.join(OUT, `${name}-${id}.jpg`), type: 'jpeg', quality: 72 }); };
  await openFromHome(page, 'games');
  await page.waitForTimeout(600);
  if (first) await shot('shelf');
  await tapTarget(page, 'pattern', 800);
  if (first) await shot('levels');
  await page.click(`[data-game="pattern-${level}"]`);
  if (first) { // the first time, Jugnu shows how: taps wait until he is done
    await page.waitForSelector('.pt-board .gm-jugnu', { timeout: 10000 });
    await page.waitForTimeout(2400);
    await shot('jugnu-shows');
    await page.waitForFunction(() => !document.querySelector('.pt-board .gm-jugnu'), null, { timeout: 20000 });
  } else await page.waitForTimeout(700);
  await playLevel(page, name, level, shot);
  const s = await page.evaluate(() => ({ locked: document.querySelectorAll('.gm-tile.locked').length, stars: localStorage.getItem('td.child.c1.games'), plays: JSON.parse(localStorage.getItem('td.child.c1.pattern')) }));
  if (s.locked !== Math.max(0, 3 - level)) fails.push(`${name}: after level ${level}, ${s.locked} levels are locked`);
  if (!String(s.stars).includes(`pattern-${level}`)) fails.push(`${name}: no star for level ${level}`);
  if (s.plays[level] !== 2) fails.push(`${name}: level ${level} counted ${s.plays[level]} plays`);
  for (const e of errors) fails.push(`${name}: page error ${e}`);
  await ctx.close();
}

(async () => {
  if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
  const server = await D.serve(ROOT);
  const browser = await chromium.launch();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const jobs = only.flatMap((name) => [1, 2, 3, 4].map((level) => [name, level]));
  await Promise.all([1, 2, 3, 4].map(async () => { // four windows at a time
    for (let j = jobs.shift(); j; j = jobs.shift()) await run(browser, base, ...j).catch((e) => fails.push(`${j.join(' level ')}: ${String(e.message).split('\n')[0]}`));
  }));
  await browser.close();
  server.close();
  for (const f of fails) console.log(`FAIL ${f}`);
  console.log(fails.length ? `${fails.length} problems.` : 'All levels play to the end.');
  process.exitCode = fails.length ? 1 : 0;
})();
