// case-shots.cjs — plays Big and small letters in the real app, from the ABC board's
// duck tile to its star, in every level. Not part of `npm test`.
//   node tools/case-shots.cjs                  the tablet, a phone and the smallest phone
//   node tools/case-shots.cjs --shots          also pictures into docs/screenshots/cases/ (the sheet there is made from them)
//   node tools/case-shots.cjs --only tablet --levels 1,4
//   --out <dir>                                pictures somewhere else
// It fails on a page error, a wrong card that is taken or gets no wiggle, a hint that does not
// turn all three cards the same way, a card under 88 px (64 on a short screen) or off the screen, a play that
// does not end back at the board with its star, or a level that does not follow the play.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const arg = (name, all) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1].split(',') : all; };
const SCREENS = { tablet: { w: 1280, h: 800 }, phone: { w: 826, h: 324 }, small: { w: 592, h: 280 } };
const SHOTS = process.argv.includes('--shots');
const OUT = arg('--out', [path.join(ROOT, 'docs/screenshots/cases')])[0];
const only = arg('--only', Object.keys(SCREENS));
const LEVELS = arg('--levels', ['1', '2', '3', '4']).map(Number);
const KEY = 'td.child.c1.cases';
const ALL_KNOWN = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz'].map((l) => [l, 1]));
const fails = [];

async function tapOn(page, sel, i = 0) {
  const b = await page.locator(sel).nth(i).boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}

async function run(browser, base, name, level) {
  const at = `${name} level ${level}`;
  const size = SCREENS[name];
  const { ctx, page, errors } = await D.openApp(browser, base, { ...size, engine: 'chromium', dsf: SHOTS ? 2 : 1 }, '', undefined,
    { [KEY]: JSON.stringify({ level, known: level > 2 ? ALL_KNOWN : {} }), 'td.child.c1.howto': '["cases"]' });
  const shot = async (id) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `${name}-${id}.jpg`), type: 'jpeg', quality: 72 }); };
  try {
    await openFromHome(page, 'abc');
    // A small phone's board has pages: the duck tile can be on the next one.
    for (let t = 0; t < 4 && !(await page.locator('.cases-tile').count()); t++) { await tapOn(page, '.next-page'); await page.waitForTimeout(900); }
    if (level === LEVELS[0]) await shot('board');
    await tapOn(page, '.cases-tile');
    for (let no = 1; no <= 5; no++) {
      await page.waitForFunction((n) => document.querySelector('.cs')?.dataset.round?.startsWith(`${n}:`), no, { timeout: 20000 });
      await page.waitForTimeout(400);
      const right = Number(await page.evaluate(() => document.querySelector('.cs').dataset.right));
      const dots = await page.locator('.np-dot.on').count();
      for (const b of await page.locator('.np-card').evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }))) {
        if (Math.min(b[2] - b[0], b[3] - b[1]) < (size.h <= 520 ? 64 : 88)) fails.push(`${at}: a card is ${b[2] - b[0]} x ${b[3] - b[1]}`);
        if (b[0] < 0 || b[1] < 0 || b[2] > size.w || b[3] > size.h) fails.push(`${at}: a card is off the screen`);
      }
      if (no === 1 || no === 3) await shot(`${level}-round-${no}`);
      if (no === 2) { // a wrong card first: a wiggle, then all three cards turn over in order
        const i = right === 0 ? 1 : 0;
        await tapOn(page, '.np-card', i);
        if (!(await page.evaluate((k) => document.querySelectorAll('.np-card')[k].classList.contains('wig'), i))) fails.push(`${at}: a wrong card did not wiggle`);
        const turned = await page.evaluate(() => new Promise((done) => {
          const seen = [];
          const t0 = performance.now();
          const look = () => {
            const now = [...document.querySelectorAll('.np-card')].map((c, k) => (c.classList.contains('cs-back') ? k : -1)).filter((k) => k >= 0);
            if (now.length && seen.at(-1) !== String(now)) seen.push(String(now));
            if (performance.now() - t0 < 6800) requestAnimationFrame(look); else done(seen);
          };
          look();
        }));
        if (turned.join(' ') !== '0 1 2') fails.push(`${at}: the hint turned the cards ${turned.join(' ')}`);
        if ((await page.locator('.np-dot.on').count()) !== dots) fails.push(`${at}: a wrong card was taken`);
      }
      if (no === 3 && level === 3) { // the "?"
        await tapOn(page, '#showme');
        await page.waitForSelector('.cs-back');
        await page.waitForTimeout(700);
        await shot(`${level}-hint`);
        await page.waitForSelector('.cs-jugnu', { state: 'detached', timeout: 15000 });
      }
      await tapOn(page, '.np-card', right);
      await page.waitForFunction((n) => document.querySelectorAll('.np-dot.on').length >= n, no, { timeout: 9000 });
      if (no === 1) await shot(`${level}-right`);
    }
    await page.waitForSelector('.np-done', { timeout: 15000 });
    await page.waitForTimeout(500);
    await shot(`${level}-end`);
    await page.waitForSelector('.cases-tile .star, .next-page', { timeout: 15000 });
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
    // One slip: up a level. At level 3 the "?" was a second one, and the letter she missed is to be matched again: it stays.
    const want = level === 3 ? 3 : Math.min(4, level + 1);
    if (saved.level !== want || saved.missed.length !== 1) fails.push(`${at}: saved ${JSON.stringify(saved)}`);
    if (level === LEVELS[0]) { await page.waitForTimeout(600); await shot('board-after'); }
    console.log(`ok   ${at}: played to the end`);
  } catch (e) {
    fails.push(`${at}: ${String(e.message).split('\n')[0]}`);
    await page.screenshot({ path: `/tmp/case-fail-${name}-${level}.png` });
  }
  if (errors.length) fails.push(`${at}: ${errors.join(' | ')}`);
  await ctx.close();
}

(async () => {
  if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
  const server = await D.serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const jobs = only.flatMap((name) => LEVELS.map((level) => [name, level]));
  await Promise.all(Array.from({ length: 4 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await run(browser, base, ...j); }));
  await browser.close();
  server.close();
  for (const f of fails) console.log(`FAIL ${f}`);
  console.log(fails.length ? `${fails.length} failed` : 'all played to the end');
  process.exit(fails.length ? 1 : 0);
})();
