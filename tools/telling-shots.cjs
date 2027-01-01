// telling-shots.cjs — plays Telling the time in the real app, from the 123 board's clock tile
// to its star, in every level. Not part of `npm test`.
//   node tools/telling-shots.cjs                  the tablet, a phone and the smallest phone, about two minutes
//   node tools/telling-shots.cjs --shots          also pictures into docs/screenshots/telling/ (the sheet there is made from them)
//   node tools/telling-shots.cjs --only tablet --levels 1,4
//   --out <dir>                                   pictures somewhere else
// It fails on a page error, a wrong answer that is taken or does not show its hour on the clock, a
// hint that lights the numbers out of order or not all of them, a hand that does not rest where she
// leaves it, a tick that answers before she has turned the hand, a play that does not end back at
// the board with its star, or a level that does not follow the play.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const arg = (name, all) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1].split(',') : all; };
const SCREENS = { tablet: { w: 1280, h: 800 }, phone: { w: 826, h: 324 }, small: { w: 592, h: 280 } };
const SHOTS = process.argv.includes('--shots');
const OUT = arg('--out', [path.join(ROOT, 'docs/screenshots/telling')])[0];
const only = arg('--only', Object.keys(SCREENS));
const LEVELS = arg('--levels', ['1', '2', '3', '4']).map(Number);
const KEY = 'td.child.c1.telling';
const fails = [];

async function tapOn(page, sel, i = 0) {
  const b = await page.locator(sel).nth(i).boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
// The numbers that light up, in order, until `ms` have passed (first clock).
const litOver = (page, ms) => page.evaluate((time) => new Promise((done) => {
  const seen = [];
  const t0 = performance.now();
  const look = () => {
    const now = [...document.querySelector('.tt > .tt-clock').querySelectorAll('b.lit')].map((b) => b.textContent).join('+');
    if (now && seen.at(-1) !== now) seen.push(now);
    if (performance.now() - t0 < time) requestAnimationFrame(look); else done(seen.join(' '));
  };
  look();
}), ms);

async function run(browser, base, name, level) {
  const at = `${name} level ${level}`;
  const size = SCREENS[name];
  const { ctx, page, errors } = await D.openApp(browser, base, { ...size, engine: 'chromium', dsf: SHOTS ? 2 : 1 }, '', undefined,
    { [KEY]: JSON.stringify({ level }), 'td.child.c1.howto': '["telling"]' });
  const shot = async (id) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `${name}-${id}.jpg`), type: 'jpeg', quality: 72 }); };
  // Turn the short hand to an hour with a finger that goes down where the hand is and moves round.
  const turnTo = async (hour) => {
    const b = await page.locator('.tt > .tt-clock').boundingBox();
    const spot = (h) => [b.x + b.width * (0.499 + 0.24 * Math.sin((h * Math.PI) / 6)), b.y + b.height * (0.489 - 0.24 * Math.cos((h * Math.PI) / 6))];
    await page.mouse.move(...spot(hour - 3));
    await page.mouse.down();
    for (const h of [hour - 2, hour - 1, hour + 0.3]) await page.mouse.move(...spot(h));
    await page.mouse.up();
    await page.waitForTimeout(450);
    const deg = await page.evaluate(() => parseFloat(document.querySelector('.tt-turn .tt-hour').style.getPropertyValue('--a')));
    if (((Math.round(deg / 3) / 10 % 12) + 12) % 12 !== hour % 12) fails.push(`${at}: the hand was left at ${hour} and rests at ${deg} degrees`);
  };
  try {
    await openFromHome(page, 'num');
    for (let t = 0; t < 4 && !(await page.locator('.telling-tile').count()); t++) { await tapOn(page, '.next-page'); await page.waitForTimeout(900); }
    if (level === LEVELS[0]) await shot('board');
    await tapOn(page, '.telling-tile');
    for (let no = 1; no <= 5; no++) {
      await page.waitForFunction((n) => document.querySelector('.tt')?.dataset.round?.startsWith(`${n}:`), no, { timeout: 20000 });
      await page.waitForTimeout(400);
      const { round, right } = await page.evaluate(() => ({ ...document.querySelector('.tt').dataset }));
      const [, kind, hour] = round.match(/:(\w+)-(\d+)/);
      const dots = await page.locator('.np-dot.on').count();
      // Answers: which = 0 right, 1 or 2 wrong.
      const answer = async (which) => {
        if (kind === 'set') { await turnTo(((Number(hour) - 1 + which) % 12) + 1); return tapOn(page, '.np-tick'); }
        return tapOn(page, kind === 'read' ? '.np-card' : '.tt-pick', (Number(right) + which) % 3);
      };
      if (no <= 2) await shot(`${level}-${kind}`);
      if (kind === 'set') {
        await tapOn(page, '.np-tick');
        await page.waitForTimeout(100);
        if (await page.locator('.tt .wig, .tt .od-right').count()) fails.push(`${at}: the tick answered before the hand was turned`);
      }
      if (no === 2) { // two wrong answers: each shows its hour, then the hint goes all the way round
        for (const which of [1, 2]) {
          await answer(which);
          await page.waitForTimeout(100);
          if (!(await page.locator('.tt .wig').count()) || (await page.locator('.tt b.lit').count()) !== 1) fails.push(`${at}: wrong answer ${which} to ${round} did not wiggle and show its hour`);
          if (which === 1) await page.waitForTimeout(1700);
        }
        const lit = await litOver(page, 1450 + 1400 + 1300 + 12 * 330);
        if (!lit.endsWith('1 2 3 4 5 6 7 8 9 10 11 12')) fails.push(`${at}: the hint lit ${lit}`);
        if ((await page.locator('.tt > .tt-clock').first().locator('b.on').count()) !== 12) fails.push(`${at}: not all numbers stay after the hint`);
        if ((await page.locator('.np-dot.on').count()) !== dots) fails.push(`${at}: a wrong answer was taken`);
      }
      if (no === 3 && level === 3) { // the "?"
        await tapOn(page, '#showme');
        await page.waitForSelector('.tt b.lit', { timeout: 9000 });
        await page.waitForTimeout(1000);
        await shot(`${level}-hint`);
        await page.waitForSelector('.cs-jugnu', { state: 'detached', timeout: 15000 });
      }
      await answer(0);
      await page.waitForFunction((n) => document.querySelectorAll('.np-dot.on').length >= n, no, { timeout: 9000 });
      if (no <= 2) await shot(`${level}-${kind}-right`);
    }
    await page.waitForSelector('.np-done', { timeout: 15000 });
    await page.waitForTimeout(300);
    await shot(`${level}-end`);
    await page.waitForSelector('.telling-tile .star, .next-page', { timeout: 15000 });
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
    // Two slips (three with the "?"): the level stays, and the hour comes again.
    if (saved.level !== level || saved.missed.length !== 1) fails.push(`${at}: saved ${JSON.stringify(saved)}`);
    console.log(`ok   ${at}: played to the end`);
  } catch (e) {
    fails.push(`${at}: ${String(e.message).split('\n')[0]}`);
    await page.screenshot({ path: `/tmp/telling-fail-${name}-${level}.png` });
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
