// gone-shots.cjs — plays What's missing? in the real app, from the games shelf and back
// to it, in every level. Not part of `npm test`.
//   node tools/gone-shots.cjs                  the tablet, a phone and the smallest phone, all side by side, about two minutes
//   node tools/gone-shots.cjs --shots          also pictures into docs/screenshots/gone/ (the sheet there is made from them)
//   node tools/gone-shots.cjs --only tablet --levels 1,4
//   --out <dir>                                pictures somewhere else
// It remembers the row as she would, and taps what went. It fails on a page error, cards on show
// while the row is whole, a thing that is not gone or a wrong one that is, a wrong card that is
// taken, gets no wiggle or brings no look again, a card that is marked by a hint, a card or a thing
// off the screen or under a button, a card under 88 px (64 on a short screen), or a play that does
// not end back on the shelf with its star and its level saved.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome, tapTarget } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const arg = (name, all) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1].split(',') : all; };
const SCREENS = { tablet: { w: 1280, h: 800 }, phone: { w: 826, h: 324 }, small: { w: 592, h: 280 } };
const SHOTS = process.argv.includes('--shots');
const OUT = arg('--out', [path.join(ROOT, 'docs/screenshots/gone')])[0];
const only = arg('--only', Object.keys(SCREENS));
const LEVELS = arg('--levels', ['1', '2', '3', '4']).map(Number);
const KEY = 'td.child.c1.gone';
const THINGS = { 1: 3, 2: 5, 3: 6, 4: 7 };
const fails = [];

// What she sees now: the pictures in the row, those on the cards, and what is wrong with the screen.
const look = (page) => page.evaluate(() => {
  const name = (el) => el.querySelector('image').getAttribute('href').split('/').pop().replace('.webp', '');
  const shown = (el) => Number(getComputedStyle(el).opacity) > 0.5;
  const row = [...document.querySelectorAll('.gn-thing')].filter(shown);
  const cards = [...document.querySelectorAll('.pt-card')].filter(shown);
  const problems = [];
  const corners = [...document.querySelectorAll('button, .btn')].filter((b) => b.offsetWidth).map((b) => b.getBoundingClientRect());
  for (const el of [...row, ...cards, document.querySelector('.pt-plank')]) {
    const r = el.getBoundingClientRect(), what = el.querySelector('image') ? name(el) : 'the plank';
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) problems.push(`${what} is off the screen`);
    if (corners.some((c) => r.left < c.right && c.left < r.right && r.top < c.bottom && c.top < r.bottom)) problems.push(`${what} is under a button`);
    if (cards.includes(el) && Math.min(r.width, r.height) < (innerHeight <= 520 ? 64 : 88)) problems.push(`the card ${what} is ${Math.round(r.width)} wide`);
  }
  return { row: row.map(name), cards: cards.map(name), spots: document.querySelectorAll('.pt-spot').length, marked: document.querySelectorAll('.od-look, .od-right').length, problems };
});
const ready = (page) => page.waitForSelector('.gn-board:not(.gn-busy)', { timeout: 40000 });
async function tapCard(page, id) {
  const b = await page.locator(`.pt-card:has(image[href$="/${id}.webp"])`).boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
// The whole row is there: every thing on the plank, the cloth up and no card on show.
const whole = (page, n) => page.waitForFunction((k) => !document.querySelector('.gn-down') && [...document.querySelectorAll('.gn-thing')].filter((e) => Number(getComputedStyle(e).opacity) > 0.9).length === k
  && Number(getComputedStyle(document.querySelector('.gn-cloth')).opacity) === 0, n, { timeout: 20000 });

async function run(browser, base, name, level) {
  const at = `${name} level ${level}`;
  const size = SCREENS[name];
  const first = level === LEVELS[0]; // the first time: Jugnu joins the look
  const { ctx, page, errors } = await D.openApp(browser, base, { ...size, engine: 'chromium', dsf: SHOTS ? 2 : 1 }, '', undefined,
    { [KEY]: String(level), ...(first ? {} : { 'td.child.c1.howto': '["gone"]' }) });
  const shot = async (id) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `${name}-${id}.jpg`), type: 'jpeg', quality: 76 }); };
  const say = (s) => fails.push(`${at}: ${s}`);
  try {
    await openFromHome(page, 'games');
    await tapTarget(page, 'gone', 300);
    for (let no = 1; no <= 5; no++) {
      await page.waitForFunction((k) => document.querySelectorAll('.od-dot.on').length === k, no - 1, { timeout: 20000 });
      await page.waitForFunction(() => document.querySelector('.gn-board.gn-busy') && !document.querySelector('.od-right'), null, { timeout: 20000 });
      await whole(page, THINGS[level]);
      if (no === 1) await page.waitForTimeout(first ? 900 : 300);
      const before = await look(page);
      if (before.cards.length) say(`round ${no}: cards on show while the row is whole`);
      if (no === 1) {
        if (first && !(await page.$('.gn-board .gm-jugnu'))) say('Jugnu does not join the first look');
        await shot(`${level}-look`);
        await page.waitForSelector('.gn-stir');
        await page.waitForTimeout(150);
        if (first) await shot('cloth');
      }
      await ready(page);
      await page.waitForTimeout(300);
      const now = await look(page);
      for (const p of [...before.problems, ...now.problems]) say(`round ${no}: ${p}`);
      const gone = before.row.filter((id) => !now.row.includes(id));
      const right = now.cards.filter((id) => before.row.includes(id));
      if (now.cards.length !== 3 || [...gone].sort().join() !== [...right].sort().join()) say(`round ${no}: ${gone} went, and the cards are ${now.cards}`);
      if (now.spots !== (level <= 2 ? 1 : 0)) say(`round ${no}: ${now.spots} empty places`);
      if (no === 1) await shot(`${level}-ask`);
      if (no === 1 || (no === 2 && level === 2)) { // a wrong card, and on level 2 the "?" too: she looks again
        if (no === 1) {
          const wrong = now.cards.find((id) => !right.includes(id));
          await tapCard(page, wrong);
          if (!(await page.$('.pt-card.wig'))) say('a wrong card did not wiggle');
        } else await page.click('#showme');
        await page.waitForSelector('.gn-down', { timeout: 5000 });
        await whole(page, THINGS[level]);
        const again = await look(page);
        if (again.cards.length || again.marked) say('a hint shows or marks a card');
        if (again.row.length !== THINGS[level]) say('the look again is not the whole row');
        if (no === 2) { await page.waitForTimeout(500); await shot('hint'); }
        await ready(page);
        await page.waitForTimeout(300);
        const after = await look(page);
        if (after.row.join() !== now.row.join() || after.cards.join() !== now.cards.join() || after.marked) say('after the look again it is not as before');
      }
      for (const [k, id] of right.entries()) {
        await ready(page);
        await page.waitForTimeout(200);
        await tapCard(page, id);
        if (no === 1 && k === 0 && level === 4) { await page.waitForSelector('.gn-board:not(.gn-busy)', { timeout: 20000 }); await page.waitForTimeout(400); await shot('4-one-found'); }
      }
      await page.waitForFunction((k) => document.querySelectorAll('.od-dot.on').length === k, no, { timeout: 20000 });
      const full = await look(page);
      if (full.row.join() !== before.row.join()) say(`round ${no}: the row is not whole at the end`);
      if (no === 1) await shot(`${level}-found`);
    }
    await page.waitForSelector('.gn-board', { state: 'detached', timeout: 15000 });
    await page.waitForTimeout(700);
    const saved = await page.evaluate((k) => [localStorage.getItem(k), localStorage.getItem('td.child.c1.games')], KEY);
    const want = level === 2 ? 2 : Math.min(4, level + 1); // one slip: up; on level 2 the "?" was a second one
    if (Number(saved[0]) !== want) say(`saved level ${saved[0]}, not ${want}`);
    if (!String(saved[1]).includes('"gone"')) say('no star');
    if (first) await shot('shelf');
    console.log(`ok   ${at}: played to the end`);
  } catch (e) {
    say(String(e.message).split('\n')[0]);
    await page.screenshot({ path: `/tmp/gone-fail-${name}-${level}.png` });
  }
  if (errors.length) say(errors.join(' | '));
  await ctx.close();
}

(async () => {
  if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
  const server = await D.serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const jobs = only.flatMap((name) => LEVELS.map((level) => [name, level]));
  await Promise.all(Array.from({ length: 12 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await run(browser, base, ...j); }));
  await browser.close();
  server.close();
  for (const f of new Set(fails)) console.log(`FAIL ${f}`);
  console.log(fails.length ? `${fails.length} failed` : 'all played to the end');
  process.exit(fails.length ? 1 : 0);
})();
