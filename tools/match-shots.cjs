// match-shots.cjs — plays Match's levels in the real app, from the games shelf to the
// star, in all five sets. Not part of `npm test`.
//   node tools/match-shots.cjs                  the tablet, a phone and the smallest phone, about a minute
//   node tools/match-shots.cjs --shots          also pictures into docs/screenshots/match-levels/
//   --only tablet,phone,small  --games numbers,letters  --levels 2,3  --out <dir>
// It fails on a page error, a card under 88 px (64 on a short screen), a wrong line that stays, a
// hint that draws the line of the pair she is trying or joins one for her, a play that does not
// end at the sets' menu, or a level that does not follow the play.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome, tapTarget } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const arg = (name, all) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1].split(',') : all; };
const SCREENS = { tablet: { w: 1280, h: 800 }, phone: { w: 826, h: 324 }, small: { w: 592, h: 280 } };
const SHOTS = process.argv.includes('--shots');
const OUT = arg('--out', [path.join(ROOT, 'docs/screenshots/match-levels')])[0];
const only = arg('--only', Object.keys(SCREENS));
const GAMES = arg('--games', ['numbers', 'colors', 'letters', 'shadows', 'shapes']);
const LEVELS = arg('--levels', ['2', '3']).map(Number);
const KEY = 'td.child.c1.match';
const fails = [];

async function run(browser, base, name, game, level) {
  const at = `${name} ${game} ${level}`;
  const size = SCREENS[name];
  const { ctx, page, errors } = await D.openApp(browser, base, { ...size, engine: 'chromium', dsf: SHOTS ? 2 : 1 }, '', undefined,
    { [KEY]: JSON.stringify({ [game]: level }), 'td.child.c1.howto': '["match"]' });
  const shot = async (id) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `${name}-${game}-${level}${id}.jpg`), type: 'jpeg', quality: 72 }); };
  const cards = () => page.evaluate(() => [...document.querySelectorAll('.gm-card')].map((el) => {
    const r = el.getBoundingClientRect();
    return { side: el.classList.contains('gm-left') ? 'left' : 'right', pair: el.dataset.pair, done: el.classList.contains('gm-matched'), x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height };
  }));
  const line = async (a, b) => {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 3 });
    await page.mouse.move(b.x, b.y, { steps: 3 });
    await page.mouse.up();
  };
  try {
    await openFromHome(page, 'games');
    await tapTarget(page, 'match');
    await page.waitForSelector(`[data-game="${game}"]`);
    await page.waitForTimeout(500);
    await page.click(`[data-game="${game}"]`);
    // Half the runs are played without a slip, so the level goes up; the others slip too often for that.
    const slips = level > 1 && (GAMES.indexOf(game) + level) % 2 ? 3 : 0;
    for (let no = 1; no <= 3; no++) {
      await page.waitForFunction(() => document.querySelector('.gm-card') && !document.querySelector('.gm-matched'), null, { timeout: 15000 });
      await page.waitForTimeout(no === 1 ? 700 : 150);
      const all = await cards();
      const least = size.h < 500 ? 64 : 88;
      for (const c of all) if (Math.min(c.w, c.h) < least - 0.5) fails.push(`${at}: a card is ${Math.round(c.w)} x ${Math.round(c.h)}`);
      if (no === 1) await shot('');
      const left = all.filter((c) => c.side === 'left');
      const of = (c) => all.find((d) => d.side === 'right' && d.pair === c.pair);
      const play = async (c) => { await line(c, of(c)); await page.waitForTimeout(60); };
      if (no === 1 && slips) {
        await play(left[0]);
        for (let i = 0; i < slips; i++) { await line(left[1], of(left[2])); await page.waitForTimeout(500); }
        // The hint: a line from the joined pair, not from the card she is on.
        await page.waitForSelector('img.gm-jugnu', { timeout: 3000 });
        const from = await page.evaluate(() => document.querySelector('.gm-card.gm-lift')?.dataset.pair);
        if (from !== left[0].pair) fails.push(`${at}: the hint started at ${from}, not at the joined ${left[0].pair}`);
        await page.waitForTimeout(900);
        await shot('-hint');
        await page.waitForSelector('img.gm-jugnu', { state: 'detached', timeout: 9000 });
        await page.waitForTimeout(600);
        if ((await cards()).filter((c) => c.done).length !== 2) fails.push(`${at}: a wrong line or a hint joined a pair`);
        for (const c of left.slice(1)) await play(c);
      } else for (const c of left) await play(c);
      if (no === 1) await shot('-done');
      if ((await cards()).filter((c) => !c.done).length) fails.push(`${at}: set ${no} is not done`);
      await page.waitForFunction(() => !document.querySelector('.gm-matched'), null, { timeout: 9000 });
    }
    await page.waitForSelector(`[data-game="${game}"] .star`, { timeout: 20000 });
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
    const want = slips ? level : Math.min(3, level + 1);
    if (saved[game] !== want) fails.push(`${at}: saved ${JSON.stringify(saved)}, not ${want}`);
    console.log(`ok   ${at}: played to the end`);
  } catch (e) {
    fails.push(`${at}: ${String(e.message).split('\n')[0]}`);
    await page.screenshot({ path: `/tmp/match-fail-${name}-${game}-${level}.png` });
  }
  if (errors.length) fails.push(`${at}: ${errors.join(' | ')}`);
  await ctx.close();
}

(async () => {
  if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
  const server = await D.serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const jobs = only.flatMap((name) => GAMES.flatMap((game) => LEVELS.map((level) => [name, game, level])));
  await Promise.all(Array.from({ length: 4 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await run(browser, base, ...j); }));
  await browser.close();
  server.close();
  for (const f of fails) console.log(`FAIL ${f}`);
  console.log(fails.length ? `${fails.length} failed` : 'all played to the end');
  process.exit(fails.length ? 1 : 0);
})();
