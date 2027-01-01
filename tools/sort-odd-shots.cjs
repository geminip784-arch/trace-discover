// sort-odd-shots.cjs — plays every set of Sort it and Odd one out in the real app,
// from the games shelf to the star. Not part of `npm test`.
//   node tools/sort-odd-shots.cjs                 the tablet, a phone and the smallest phone
//   node tools/sort-odd-shots.cjs --shots         also pictures into docs/screenshots/sort-odd/
//   node tools/sort-odd-shots.cjs --only tablet --games sort-rule,odd-count
//   node tools/sort-odd-shots.cjs --levels 2,3    at those levels (src/game-levels.js; pictures into docs/screenshots/game-levels/)
// It fails on a page error, a wrong answer that is taken or gets no hint, a hint
// that marks one basket or card, or a play that does not end back at its sets with the star.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome, tapTarget } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const arg = (name, all) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1].split(',') : all; };
const SCREENS = { tablet: { w: 1280, h: 800 }, phone: { w: 826, h: 324 }, small: { w: 592, h: 280 } };
const SHOTS = process.argv.includes('--shots');
const OUT = arg('--out', [path.join(ROOT, process.argv.includes('--levels') ? 'docs/screenshots/game-levels' : 'docs/screenshots/sort-odd')])[0];
const LEVELS = arg('--levels', ['1']);
const only = arg('--only', Object.keys(SCREENS));
const BOARDS = { 'sort-colors': 2, 'sort-kinds': 2, 'sort-three': 3, 'sort-again': 4, 'sort-rule': 3 };
const GAMES = arg('--games', [...Object.keys(BOARDS), 'odd-kinds', 'odd-colors', 'odd-count', 'odd-small']);
const fails = [];

const middle = async (loc) => { const b = await loc.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
async function drag(page, from, to) {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 3 });
  await page.mouse.move(...to, { steps: 3 });
  await page.mouse.up();
}
// What lit up since the last look: how often each basket or card took its turn.
const watch = (page, sel, cls) => page.evaluate(([s, c]) => {
  window.turns = [];
  window.turnWatch?.disconnect();
  window.turnWatch = new MutationObserver((list) => {
    for (const m of list) {
      const i = [...document.querySelectorAll(s)].indexOf(m.target);
      if (i >= 0 && m.target.classList.contains(c) && !String(m.oldValue).split(' ').includes(c)) window.turns.push(i);
    }
  });
  window.turnWatch.observe(document.querySelector('.gm-board'), { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['class'] });
}, [sel, cls]);
async function hintIsFair(page, at, n) {
  await page.waitForFunction((k) => window.turns.length >= k, n, { timeout: 15000 }).catch(() => {});
  const turns = await page.evaluate(() => window.turns);
  if (String([...new Set(turns)].sort()) !== String([...Array(n).keys()])) fails.push(`${at}: the hint showed ${turns}, not all ${n}`);
}

async function playSort(page, game, at, shot) {
  for (let no = 1; no <= BOARDS[game]; no++) {
    await page.waitForFunction(() => document.querySelectorAll('.st-thing:not(.st-in)').length === 6 && !document.querySelector('.gm-glow, .st-gone'), null, { timeout: 15000 });
    await page.waitForTimeout(250);
    await shot(`${game}-${no}`);
    const n = await page.locator('.st-basket').count();
    if (no === 1) { // two wrong baskets in a row: the hint
      await watch(page, '.st-basket', 'st-show');
      const to = Number(await page.locator('.st-thing').first().getAttribute('data-to'));
      for (let k = 0; k < 2; k++) {
        await drag(page, await middle(page.locator('.st-thing').first()), await middle(page.locator('.st-basket').nth((to + 1) % n)));
        await page.waitForTimeout(850);
      }
      if (await page.locator('.st-in').count()) fails.push(`${at}: a wrong basket took a thing`);
      await shot(`${game}-hint`);
      await hintIsFair(page, at, n);
      await page.waitForTimeout(1000);
    }
    for (let i = 0; i < 6; i++) {
      const t = page.locator('.st-thing').nth(i);
      const to = Number(await t.getAttribute('data-to'));
      await drag(page, await middle(t), await middle(page.locator('.st-basket').nth(to)));
      if (!(await t.evaluate((el) => el.classList.contains('st-in')))) fails.push(`${at} board ${no}: its own basket did not take ${await t.getAttribute('data-word')}`);
      if (i === 4) { await page.waitForTimeout(450); await shot(`${game}-${no}-five`); }
    }
  }
}

async function playOdd(page, game, at, shot) {
  for (let no = 1; no <= 5; no++) {
    await page.waitForFunction((n) => document.querySelectorAll('.od-dot.on').length === n && document.querySelectorAll('.od-card').length === 4 && !document.querySelector('.od-right'), no - 1, { timeout: 15000 });
    await page.waitForTimeout(250);
    await shot(`${game}-${no}`);
    const odd = Number(await page.locator('.od-board').getAttribute('data-odd'));
    if (no === 2) {
      await watch(page, '.od-card', 'od-look');
      await page.mouse.click(...await middle(page.locator('.od-card').nth((odd + 1) % 4)));
      if (await page.locator('.od-right').count()) fails.push(`${at}: a wrong card was taken`);
      await page.waitForTimeout(1200);
      await shot(`${game}-hint`);
      await hintIsFair(page, at, 4);
      await page.waitForFunction(() => !document.querySelector('.od-look'), null, { timeout: 9000 });
      await page.waitForTimeout(100);
    }
    await page.mouse.click(...await middle(page.locator('.od-card').nth(odd)));
    if (!(await page.locator('.od-right').count())) fails.push(`${at} row ${no}: the odd one was not taken`);
    if (no === 2) { await page.waitForTimeout(700); await shot(`${game}-found`); }
  }
}

async function run(browser, base, name, game, level) {
  const at = `${name} ${game} level ${level}`;
  const kind = game.split('-')[0];
  const { ctx, page } = await D.openApp(browser, base, { ...SCREENS[name], engine: 'chromium', dsf: SHOTS ? 2 : 1 }, '', undefined, { 'td.child.c1.howto': '["sort","odd"]', 'td.child.c1.levels': JSON.stringify({ [game]: Number(level) }) });
  page.on('pageerror', (e) => fails.push(`${at}: page error ${e.message}`));
  const shot = async (id) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `${name}-${id}${LEVELS.length > 1 || level > 1 ? `-level-${level}` : ''}.jpg`), type: 'jpeg', quality: 72 }); };
  await openFromHome(page, 'games');
  await page.waitForTimeout(500);
  await tapTarget(page, kind, 700);
  if (game === `${kind}-colors`) await shot(`${kind}-sets`);
  await page.click(`[data-game="${game}"]`);
  await page.waitForSelector('.gm-board', { timeout: 9000 });
  await page.waitForTimeout(500);
  await page.click('#showme'); // Jugnu shows how: every basket or card alike
  const cls = kind === 'sort' ? ['.st-basket', 'st-show', BOARDS[game] && await page.locator('.st-basket').count()] : ['.od-card', 'od-look', 4];
  await watch(page, cls[0], cls[1]);
  await page.waitForTimeout(1300);
  await shot(`${game}-jugnu`);
  await page.waitForFunction(() => !document.querySelector('.gm-board .gm-jugnu'), null, { timeout: 20000 });
  await hintIsFair(page, `${at} "?"`, cls[2]);
  await page.waitForTimeout(500);
  await (kind === 'sort' ? playSort : playOdd)(page, game, at, shot);
  await page.waitForSelector('.gm-menu .gm-tile', { timeout: 15000 });
  if (!String(await page.evaluate(() => localStorage.getItem('td.child.c1.games'))).includes(game)) fails.push(`${at}: no star`);
  // Two wrong baskets (or one wrong card) and the "?": her level stays, or for a longer play goes up.
  const now = await page.evaluate((g) => JSON.parse(localStorage.getItem('td.child.c1.levels'))[g], game);
  if (now !== Number(level) && now !== Math.min(3, Number(level) + 1)) fails.push(`${at}: the level became ${now}`);
  await ctx.close();
  console.log(`done ${at}`);
}

(async () => {
  if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
  const server = await D.serve(ROOT);
  const browser = await chromium.launch();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const jobs = only.flatMap((name) => GAMES.flatMap((game) => LEVELS.map((level) => [name, game, level])));
  await Promise.all([1, 2, 3, 4, 5].map(async () => { // five windows at a time
    for (let j = jobs.shift(); j; j = jobs.shift()) await run(browser, base, ...j).catch((e) => fails.push(`${j.join(' ')}: ${String(e.message).split('\n')[0]}`));
  }));
  await browser.close();
  server.close();
  for (const f of fails) console.log(`FAIL ${f}`);
  console.log(fails.length ? `${fails.length} problems.` : 'Every set plays to the end.');
  process.exitCode = fails.length ? 1 : 0;
})();
