// weather-shots.cjs — plays the weather in the real app, from the Explore room's everyday shelf and
// back to it, in every level. Not part of `npm test`.
//   node tools/weather-shots.cjs              the tablet, a phone and the smallest phone, about a minute
//   node tools/weather-shots.cjs --shots      also pictures into docs/screenshots/weather/ (the sheet there is made from them)
//   node tools/weather-shots.cjs --only tablet --levels 1,4
//   --out <dir>                               pictures somewhere else
// It fails on a page error, a wrong card that is taken or gets no wiggle, a hint without the weather, a
// card under 88 px (64 on a short screen), anything off the screen or under a button, a name that does
// not fit, weather left on the field while she remembers a row, or a play that does not end on the shelf's page with its level saved.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const arg = (name, all) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1].split(',') : all; };
const SCREENS = { tablet: { w: 1280, h: 800 }, phone: { w: 826, h: 324 }, small: { w: 592, h: 280 } };
const SHOTS = process.argv.includes('--shots');
const OUT = arg('--out', [path.join(ROOT, 'docs/screenshots/weather')])[0];
const only = arg('--only', Object.keys(SCREENS));
const LEVELS = arg('--levels', ['1', '2', '3', '4']).map(Number);
const KEY = 'td.child.c1.weather';
const TAPS = { 1: 5, 2: 5, 3: 9, 4: 12 };
const fails = [];

async function tapOn(page, el) {
  const b = await el.boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
const card = (page, name) => page.locator(`.wx-card[aria-label="${name}"]:not(.wx-fly)`);
const look = (page, short) => page.evaluate((isShort) => {
  const problems = [];
  const view = document.querySelector('.wx');
  const cards = [...document.querySelectorAll('.wx-card')];
  const corners = [...document.querySelectorAll('button, .btn')].filter((b) => b.offsetWidth).map((b) => b.getBoundingClientRect());
  const shown = [...cards, ...document.querySelectorAll('.wx-place, .wx-gift, .np-dot'), ...(view.classList.contains('wx-with') ? document.querySelectorAll('.wx-jugnu') : [])];
  for (const el of shown) {
    const r = el.getBoundingClientRect(), what = el.getAttribute('aria-label') ?? el.className;
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) problems.push(`${what} is off the screen`);
    if (corners.some((c) => r.left < c.right && c.left < r.right && r.top < c.bottom && c.top < r.bottom)) problems.push(`${what} is under a button`);
    if (el.classList.contains('wx-card') && Math.min(r.width, r.height) < (isShort ? 64 : 88)) problems.push(`${what} is ${r.width} x ${r.height}`);
  }
  for (const b of document.querySelectorAll('.wx-card b')) {
    if (b.scrollWidth > b.clientWidth) problems.push(`${b.textContent} does not fit`);
    if (parseFloat(getComputedStyle(b).fontSize) < 14) problems.push(`${b.textContent} is ${getComputedStyle(b).fontSize}`);
  }
  if (cards.length > 3 || cards.length < 2) problems.push(`${cards.length} cards`);
  if (document.querySelector('.wx-place') && view.dataset.weather) problems.push('the weather is still there');
  return { key: view.dataset.ask, right: view.dataset.right, cards: cards.map((c) => c.getAttribute('aria-label')), problems };
}, short);

async function run(browser, base, name, level) {
  const at = `${name} level ${level}`;
  const size = SCREENS[name];
  const { ctx, page, errors } = await D.openApp(browser, base, { ...size, engine: 'chromium', dsf: SHOTS ? 2 : 1 }, '', undefined,
    { [KEY]: String(level), 'td.child.c1.howto': '["weather"]' });
  const shot = async (id) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `${name}-${id}.jpg`), type: 'jpeg', quality: 76 }); };
  try {
    await openFromHome(page, 'weather');
    if (level === LEVELS[0] && SHOTS) for (const id of ['cloudy', 'rainy', 'windy', 'snowy']) { await page.waitForSelector(`.wx[data-weather="${id}"]`); await page.waitForTimeout(600); await shot(id); }
    const seen = new Set();
    for (let n = 1; n <= TAPS[level]; n++) {
      await page.waitForFunction((old) => { const a = document.querySelector('.wx')?.dataset.ask; return a && !old.includes(a); }, [...seen], { timeout: 25000 });
      await page.waitForTimeout(500);
      const now = await look(page, size.h <= 520);
      seen.add(now.key);
      for (const p of now.problems) fails.push(`${at}, tap ${n}: ${p}`);
      if (!now.cards.includes(now.right)) fails.push(`${at}, tap ${n}: ${now.right} is not on a card`);
      if (n <= 3) await shot(`${level}-tap-${n}`);
      if (n === 1) { // a wrong card first: a wiggle, then the weather again
        const wrong = now.cards.find((c) => c !== now.right);
        await tapOn(page, card(page, wrong));
        if (!(await card(page, wrong).evaluate((el) => el.classList.contains('wig')))) fails.push(`${at}: a wrong card did not wiggle`);
        await page.waitForSelector(level < 3 ? '.wx-strong' : '.wx[data-weather]:not([data-weather=""])', { timeout: 4000 });
        await page.waitForTimeout(400);
        await shot(`${level}-hint`);
        await page.waitForTimeout(level < 3 ? 1900 : level * 2150 + 700);
        if (!(await card(page, wrong).count())) fails.push(`${at}: a wrong card was taken`);
      }
      if (n === 2 && level === 2) { // the "?": stronger, with Jugnu
        await tapOn(page, page.locator('#showme'));
        await page.waitForSelector('.wx-guide');
        await page.waitForSelector('.wx-guide', { state: 'detached', timeout: 15000 });
        await page.waitForTimeout(300);
      }
      await tapOn(page, card(page, now.right));
      if (n === 1 && level === 2) { await page.waitForSelector('.wx-gift'); await page.waitForTimeout(700); await shot('2-gift'); }
    }
    await page.waitForSelector('.np-done', { timeout: 15000 });
    await page.waitForTimeout(600);
    await shot(`${level}-end`);
    await page.waitForSelector('.view-everyday', { timeout: 15000 });
    const saved = await page.evaluate((k) => localStorage.getItem(k), KEY);
    const want = level === 2 ? 2 : Math.min(4, level + 1); // one slip: up; at level 2 the "?" was a second one
    if (Number(saved) !== want) fails.push(`${at}: saved level ${saved}, not ${want}`);
    if (level === LEVELS[0]) { await page.waitForTimeout(700); await shot('shelf'); }
    console.log(`ok   ${at}: played to the end`);
  } catch (e) {
    fails.push(`${at}: ${String(e.message).split('\n')[0]}`);
    await page.screenshot({ path: `/tmp/weather-fail-${name}-${level}.png` }).catch(() => {});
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
  await Promise.all(Array.from({ length: 6 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await run(browser, base, ...j); }));
  await browser.close();
  server.close();
  for (const f of new Set(fails)) console.log(`FAIL ${f}`);
  console.log(fails.length ? `${fails.length} failed` : 'all played to the end');
  process.exit(fails.length ? 1 : 0);
})();
