// ispy-shots.cjs — plays I spy's levels 2 and 3 in the real app, from the games shelf to the star.
// Not part of `npm test`.
//   node tools/ispy-shots.cjs                  the tablet, a phone and the smallest phone, about three minutes
//   node tools/ispy-shots.cjs --shots          also pictures into docs/screenshots/ispy-levels/
//   --only tablet,phone,small  --places kitchen,sea  --levels 2,3  --out <dir>
// It fails on a page error, a thing that is small, covered or off the screen, a hint that lights some
// words and not others, a wrong tap that counts, a play that does not end at the places' menu, or a
// level that does not follow the play. It knows the right things as she does: by their word's first letter.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome, tapTarget } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const arg = (name, all) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1].split(',') : all; };
const SCREENS = { tablet: { w: 1280, h: 800 }, phone: { w: 826, h: 324 }, small: { w: 592, h: 280 } };
const SHOTS = process.argv.includes('--shots');
const OUT = arg('--out', [path.join(ROOT, 'docs/screenshots/ispy-levels')])[0];
const PLACES = arg('--places', ['kitchen', 'living', 'bedroom', 'study', 'garden', 'zoo', 'sea']);
const KEY = 'td.child.c1.ispy';
const fails = [];

async function run(browser, base, name, place, level) {
  const at = `${name} ${place} ${level}`;
  const size = SCREENS[name];
  const game = `ispy-${place}`;
  // Every other play slips twice: that is not a good play, so its count of good plays starts again.
  const slip = (PLACES.indexOf(place) + level) % 2 === 0;
  const { ctx, page, errors } = await D.openApp(browser, base, { ...size, engine: 'chromium', dsf: SHOTS ? 2 : 1 }, '', undefined,
    { [KEY]: JSON.stringify({ level, good: 1 }), 'td.child.c1.howto': '["ispy"]' });
  const shot = async (id) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `${name}-${place}-${level}${id}.jpg`), type: 'jpeg', quality: 72 }); };
  const things = () => page.evaluate(() => [...document.querySelectorAll('.ir-thing')].map((el) => {
    const r = el.getBoundingClientRect();
    const c = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    return { word: el.getAttribute('aria-label'), found: el.classList.contains('found'), lit: !!el.querySelector('.sc-word b'), ...c, w: r.width, h: r.height, top: document.elementFromPoint(c.x, c.y)?.closest('.ir-thing') === el };
  }));
  try {
    await openFromHome(page, 'games');
    await tapTarget(page, 'ispy');
    await page.waitForSelector(`[data-game="${game}"]`);
    await page.waitForTimeout(500);
    await page.click(`[data-game="${game}"]`);
    await page.waitForFunction(() => { const s = document.querySelector('.ir-things'); return s && s.style.visibility !== 'hidden'; }, null, { timeout: 8000 });
    await page.waitForTimeout(900);
    const asked = await page.$$eval('.ir-ask .sc-letter', (l) => l.map((e) => e.textContent.toLowerCase()));
    const all = await things();
    const least = size.h < 500 ? 64 : 88;
    for (const t of all) {
      if (Math.min(t.w, t.h) < least - 0.5) fails.push(`${at}: ${t.word} is ${Math.round(t.w)} x ${Math.round(t.h)}`);
      if (!t.top) fails.push(`${at}: ${t.word} is covered`);
      if (t.x - t.w / 2 < 0 || t.y - t.h / 2 < 0 || t.x + t.w / 2 > size.w || t.y + t.h / 2 > size.h) fails.push(`${at}: ${t.word} is off the screen`);
    }
    if (asked.length !== level - 1) fails.push(`${at}: ${asked.length} letters asked`);
    await shot('');
    const right = all.filter((t) => asked.includes(t.word[0]));
    const wrong = all.filter((t) => !asked.includes(t.word[0]));
    if (slip) {
      for (const t of wrong.slice(0, 2)) { await page.mouse.click(t.x, t.y); await page.waitForTimeout(150); }
      await page.waitForTimeout(500 + 130 * all.length + 500);
      const lit = await things();
      if (!lit.every((t) => t.lit)) fails.push(`${at}: the hint lit ${lit.filter((t) => t.lit).length} of ${lit.length} words`);
      if (lit.some((t) => t.found)) fails.push(`${at}: a wrong tap or a hint found a thing`);
      await shot('-hint');
      await page.waitForTimeout(2200);
      if ((await things()).some((t) => t.lit)) fails.push(`${at}: the hint stays lit`);
    }
    for (const t of right) { await page.mouse.click(t.x, t.y); await page.waitForTimeout(250); }
    await page.waitForSelector('.sc-card.words', { timeout: 6000 });
    await page.waitForTimeout(900);
    await shot('-done');
    await page.waitForSelector(`[data-game="${game}"] .star`, { timeout: 15000 });
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
    const want = slip ? { level, good: 0 } : level === 3 ? { level: 3, good: 1 } : { level: 3, good: 0 };
    if (JSON.stringify(saved) !== JSON.stringify(want)) fails.push(`${at}: saved ${JSON.stringify(saved)}, not ${JSON.stringify(want)}`);
  } catch (e) {
    fails.push(`${at}: ${String(e.message).split('\n')[0]}`);
  }
  for (const e of errors) fails.push(`${at}: page error ${e}`);
  await ctx.close();
}

(async () => {
  if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
  const server = await D.serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const jobs = arg('--only', Object.keys(SCREENS)).flatMap((n) => arg('--levels', ['2', '3']).map(Number).flatMap((l) => PLACES.map((p) => [n, p, l])));
  const total = jobs.length;
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await run(browser, base, ...jobs.shift()); }));
  await browser.close();
  server.close();
  console.log(fails.length ? `FAILED\n${fails.join('\n')}` : `OK: ${total} plays`);
  process.exit(fails.length ? 1 : 0);
})();
