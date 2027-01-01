// memory-shots.cjs — plays Memory's levels 4 and 5 in the real app, from the games shelf to
// the star. Not part of `npm test`.
//   node tools/memory-shots.cjs                 the tablet, a phone and the smallest phone, under a minute
//   node tools/memory-shots.cjs --shots         also pictures into docs/screenshots/memory-levels/
//   --only tablet,phone,small  --levels 4,5  --out <dir>
// It fails on a page error, a card under 88 px (64 on a short screen), a wrong number of cards, a
// word that gives a letter away, a "?" that finds a pair or turns the wrong cards, two that do not
// match and stay up, or a board that does not end at the menu with its star and its count.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome, tapTarget } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const arg = (name, all) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1].split(',') : all; };
const SCREENS = { tablet: { w: 1280, h: 800 }, phone: { w: 826, h: 324 }, small: { w: 592, h: 280 } };
const SHOTS = process.argv.includes('--shots');
const OUT = arg('--out', [path.join(ROOT, 'docs/screenshots/memory-levels')])[0];
const LEVELS = arg('--levels', ['4', '5']).map(Number);
const KEY = 'td.child.c1.memory';
const fails = [];

async function run(browser, base, name, level) {
  const at = `${name} ${level}`;
  const size = SCREENS[name];
  const { ctx, page, errors } = await D.openApp(browser, base, { ...size, engine: 'chromium', dsf: SHOTS ? 2 : 1 }, '', undefined,
    { [KEY]: JSON.stringify({ 1: 2, 2: 2, 3: 2, 4: 2 }), 'td.child.c1.howto': '["memory","memory-letters"]' });
  const need = (ok, what) => { if (!ok) fails.push(`${at}: ${what}`); };
  const shot = async (id) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `${name}-${level}-${id}.jpg`), type: 'jpeg', quality: 75 }); };
  const cards = () => page.evaluate(() => [...document.querySelectorAll('.mm-card')].map((el) => {
    const r = el.getBoundingClientRect();
    const word = el.querySelector('.mm-word');
    return {
      // What the card is: its picture's file, or none for a letter.
      pic: el.querySelector('image')?.getAttribute('href').match(/([\w-]+)\.webp/)[1] ?? null,
      letter: el.classList.contains('mm-letter') ? JSON.stringify([...el.querySelectorAll('.mm-face svg > *')].map((n) => n.getAttribute('points') ?? n.getAttribute('cx'))) : null,
      word: !!word && getComputedStyle(word).visibility !== 'hidden',
      up: el.classList.contains('up'), found: el.classList.contains('matched'), x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height,
    };
  }));
  const tap = async (c) => { await page.mouse.click(c.x, c.y); await page.waitForTimeout(60); };
  const count = async (k) => (await cards()).filter((c) => c[k]).length;
  const settle = (n) => page.waitForFunction((k) => document.querySelectorAll('.mm-card.up').length === k && !document.querySelector('.howto-jugnu'), n, { timeout: 9000 });
  try {
    await openFromHome(page, 'games');
    await tapTarget(page, 'memory');
    await page.waitForSelector(`[data-game="memory-${level}"]`);
    await page.waitForTimeout(500);
    if (level === LEVELS[0]) await shot('menu');
    await page.click(`[data-game="memory-${level}"]`);
    await page.waitForSelector('.mm-card', { timeout: 15000 });
    await page.waitForTimeout(700);
    const all = await cards();
    need(all.length === (level === 5 ? 12 : name === 'tablet' ? 20 : 16), `${all.length} cards`);
    const least = size.h < 500 ? 64 : 88;
    for (const c of all) need(Math.min(c.w, c.h) >= least - 0.5, `a card is ${Math.round(c.w)} x ${Math.round(c.h)}`);
    // The letters in reading order of their shapes: matched to a picture by trying it, as she does.
    const chars = {};
    for (const c of all.filter((k) => k.pic)) chars[c.pic] ??= JSON.parse(fs.readFileSync(path.join(ROOT, 'data/chars', `${c.pic[0].toUpperCase()}.json`), 'utf8'));
    const shape = (ch) => JSON.stringify(ch.strokes.map((s) => (s.kind === 'dot' || s.points.length === 1 ? String(s.points[0][0]) : s.points.map((q) => q.join(',')).join(' '))));
    const partner = (c) => all.find((d) => d !== c && (level === 5 ? d.letter === shape(chars[c.pic]) : d.pic === c.pic));
    const pics = all.filter((c, i) => c.pic && all.findIndex((d) => d.pic === c.pic) === i);
    need(pics.every(partner), 'a picture has no partner');

    // Two that do not match turn back.
    await tap(pics[0]);
    await tap(partner(pics[1]));
    await page.waitForTimeout(450);
    need(await count('up') === 2, 'two cards are not up');
    if (level === 5) need(await count('word') === 0, 'a word shows before its pair is found');
    await shot('miss');
    await settle(0);
    // "?" before a pair is found: two cards that go together, then they turn back.
    await page.click('#showme');
    await page.waitForFunction(() => document.querySelectorAll('.mm-card.peek').length === 2, null, { timeout: 5000 });
    await page.waitForTimeout(450);
    await shot('help-first');
    await settle(0);
    // A pair, then "?" again.
    await page.waitForTimeout(400);
    await tap(pics[0]);
    await tap(partner(pics[0]));
    await page.waitForTimeout(600);
    need(await count('found') === 2, 'a right pair was not found');
    if (level === 5) need(await count('word') === 1, 'the found picture has no word');
    await page.click('#showme');
    await page.waitForTimeout(700);
    await shot('help');
    need(await count('up') === (level === 5 ? 2 : all.length), `"?" shows ${await count('up')} cards`);
    await settle(2);
    need(await count('found') === 2, '"?" found a pair for her');
    await page.waitForTimeout(400);
    for (const c of pics.slice(1, -1)) { await tap(c); await tap(partner(c)); }
    await page.waitForTimeout(600);
    await shot('nearly');
    await tap(pics.at(-1));
    await tap(partner(pics.at(-1)));
    await page.waitForSelector(`[data-game="memory-${level}"] .star`, { timeout: 20000 });
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
    need(saved[level] === (level === 4 ? 3 : 1), `saved ${JSON.stringify(saved)}`);
    console.log(`ok   ${at}: played to the star`);
  } catch (e) {
    fails.push(`${at}: ${String(e.message).split('\n')[0]}`);
    await page.screenshot({ path: `/tmp/memory-fail-${name}-${level}.png` });
  }
  need(!errors.length, errors.join(' | '));
  await ctx.close();
}

(async () => {
  if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
  const server = await D.serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const jobs = arg('--only', Object.keys(SCREENS)).flatMap((name) => LEVELS.map((level) => [name, level]));
  await Promise.all(Array.from({ length: 3 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await run(browser, base, ...j); }));
  await browser.close();
  server.close();
  for (const f of fails) console.log(`FAIL ${f}`);
  console.log(fails.length ? `${fails.length} failed` : 'all played to the star');
  process.exit(fails.length ? 1 : 0);
})();
