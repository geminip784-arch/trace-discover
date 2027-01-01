// day-shots.cjs — plays the days of the week in the real app, from the Explore room's everyday
// shelf and back to it, in every level. Not part of `npm test`.
//   node tools/day-shots.cjs                  the tablet, a phone and the smallest phone, about a minute
//   node tools/day-shots.cjs --shots          also pictures into docs/screenshots/days/ (the sheet there is made from them)
//   node tools/day-shots.cjs --only tablet --levels 1,4
//   --out <dir>                               pictures somewhere else
// It fails on a page error, a wrong card that is taken or gets no wiggle, a hint that lights the
// wrong wagons, a card under 88 px (64 on a short screen), a card or the wagon asked for off the screen
// or covered, a name that does not fit, or a play that does not end back on the shelf's page with its level saved.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const arg = (name, all) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1].split(',') : all; };
const SCREENS = { tablet: { w: 1280, h: 800 }, phone: { w: 826, h: 324 }, small: { w: 592, h: 280 } };
const SHOTS = process.argv.includes('--shots');
const OUT = arg('--out', [path.join(ROOT, 'docs/screenshots/days')])[0];
const only = arg('--only', Object.keys(SCREENS));
const LEVELS = arg('--levels', ['1', '2', '3', '4']).map(Number);
const KEY = 'td.child.c1.days';
const TAPS = { 1: 9, 2: 9, 3: 12, 4: 5 };
const fails = [];

async function tapOn(page, el) {
  const b = await el.boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
const card = (page, day) => page.locator(`.dy-card[aria-label="${day}"]:not(.dy-fly)`);
// Everything she reads or taps now: { ask, right, cards, problems }.
const look = (page, short) => page.evaluate((isShort) => {
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const problems = [];
  const view = document.querySelector('.dy');
  const ask = Number(view.dataset.ask.split(':')[1]);
  const cards = [...document.querySelectorAll('.dy-card')];
  const corners = [...document.querySelectorAll('button, .btn')].filter((b) => b.offsetWidth).map((b) => b.getBoundingClientRect());
  const inside = (r, what) => { if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) problems.push(`${what} is off the screen`); };
  const apart = (r, what) => { if (corners.some((c) => r.left < c.right && c.left < r.right && r.top < c.bottom && c.top < r.bottom)) problems.push(`${what} is under a button`); };
  for (const el of [...cards, document.querySelectorAll('.dy-tag')[ask]]) {
    const r = el.getBoundingClientRect(), what = el.getAttribute('aria-label') ?? 'the wagon asked for';
    inside(r, what); apart(r, what);
    if (el.classList.contains('dy-card') && Math.min(r.width, r.height) < (isShort ? 64 : 88)) problems.push(`${what} is ${r.width} x ${r.height}`);
  }
  for (const b of document.querySelectorAll('.dy-name')) {
    const box = b.parentElement.clientWidth;
    if (b.offsetWidth > box - 6) problems.push(`${b.textContent} is ${b.offsetWidth} wide in ${box}`);
    if (parseFloat(getComputedStyle(b).fontSize) < 14) problems.push(`${b.textContent} is ${getComputedStyle(b).fontSize}`);
  }
  if (cards.length > 3) problems.push(`${cards.length} cards`);
  return { key: view.dataset.ask, ask, right: DAYS[ask], cards: cards.map((c) => c.getAttribute('aria-label')), problems };
}, short);

async function run(browser, base, name, level) {
  const at = `${name} level ${level}`;
  const size = SCREENS[name];
  const { ctx, page, errors } = await D.openApp(browser, base, { ...size, engine: 'chromium', dsf: SHOTS ? 2 : 1 }, '', undefined,
    { [KEY]: String(level), 'td.child.c1.howto': '["days"]' });
  const shot = async (id) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `${name}-${id}.jpg`), type: 'jpeg', quality: 76 }); };
  try {
    await openFromHome(page, 'days');
    if (level === LEVELS[0]) { await page.waitForTimeout(3300); await shot('week'); }
    const seen = new Set();
    for (let n = 1; n <= TAPS[level]; n++) {
      await page.waitForFunction((old) => { const a = document.querySelector('.dy')?.dataset.ask; return a && !old.includes(a); }, [...seen], { timeout: 20000 });
      await page.waitForTimeout(850);
      const now = await look(page, size.h <= 520);
      seen.add(now.key);
      for (const p of now.problems) fails.push(`${at}, tap ${n}: ${p}`);
      if (!now.cards.includes(now.right)) fails.push(`${at}, tap ${n}: ${now.right} is not on a card`);
      if (n === 1 || n === 5) await shot(`${level}-tap-${n}`);
      if (n === 1) { // a wrong card first: a wiggle, then the days light up to the wagon asked for
        const wrong = now.cards.find((c) => c !== now.right);
        await tapOn(page, card(page, wrong));
        if (!(await card(page, wrong).evaluate((el) => el.classList.contains('wig')))) fails.push(`${at}: a wrong card did not wiggle`);
        const lit = await page.evaluate(() => new Promise((done) => {
          const got = [];
          const t0 = performance.now();
          const step = () => {
            document.querySelectorAll('.dy-tag').forEach((t, i) => { if (t.classList.contains('dy-lit') && !got.includes(i)) got.push(i); });
            if (performance.now() - t0 < 650 + 7 * 560) requestAnimationFrame(step); else done(got);
          };
          step();
        }));
        if (lit.at(-1) !== now.ask || lit.some((d, i) => level !== 4 && i && d !== lit[i - 1] + 1)) fails.push(`${at}: the hint lit ${lit.join(' ')} for ${now.ask}`);
        if (!(await card(page, wrong).count())) fails.push(`${at}: a wrong card was taken`);
      }
      if (n === 2 && level === 2) { // the "?": the whole week again
        await tapOn(page, page.locator('#showme'));
        await page.waitForSelector('.dy-jugnu');
        await page.waitForTimeout(2300);
        await shot(`${level}-hint`);
        await page.waitForSelector('.dy-jugnu', { state: 'detached', timeout: 15000 });
        await page.waitForTimeout(300);
      }
      await tapOn(page, card(page, now.right));
    }
    await page.waitForSelector('.np-done', { timeout: 15000 });
    await page.waitForTimeout(600);
    if ((await page.locator('.dy-off').count())) fails.push(`${at}: the week is not whole at the end`);
    await shot(`${level}-end`);
    await page.waitForSelector('.view-everyday', { timeout: 15000 });
    const saved = await page.evaluate((k) => localStorage.getItem(k), KEY);
    const want = level === 2 ? 2 : Math.min(4, level + 1); // one slip: up; at level 2 the "?" was a second one
    if (Number(saved) !== want) fails.push(`${at}: saved level ${saved}, not ${want}`);
    if (level === LEVELS[0]) { await page.waitForTimeout(700); await shot('shelf'); }
    console.log(`ok   ${at}: played to the end`);
  } catch (e) {
    fails.push(`${at}: ${String(e.message).split('\n')[0]}`);
    await page.screenshot({ path: `/tmp/day-fail-${name}-${level}.png` });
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
  await Promise.all(Array.from({ length: 8 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await run(browser, base, ...j); }));
  await browser.close();
  server.close();
  for (const f of new Set(fails)) console.log(`FAIL ${f}`);
  console.log(fails.length ? `${fails.length} failed` : 'all played to the end');
  process.exit(fails.length ? 1 : 0);
})();
