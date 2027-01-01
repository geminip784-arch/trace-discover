// word-shots.cjs — traces short words in the real app, from the Learn room's toy blocks to their pictures
// and stars. Not part of `npm test`.
//   node tools/word-shots.cjs                 the tablet, a phone, the smallest phone and an iPhone in Safari's tabs, side by side
//   node tools/word-shots.cjs --shots         also pictures into docs/screenshots/words/
//   --only tablet,iphone   --out <dir>   --webkit (Safari's engine)
// It fails on a page error, a letter off the screen or under a button, a trace that is not taken, a scribble
// that is, a word without its picture card, its page or its star, a word up for review, or a page of words
// with a small or covered tile.
const fs = require('fs');
const path = require('path');
const playwright = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome } = require('./room-path.cjs');

const arg = (name, all) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1].split(',') : all; };
const SCREENS = { tablet: { w: 1280, h: 800 }, phone: { w: 826, h: 324 }, small: { w: 592, h: 280 }, iphone: { w: 852, h: 278, screenH: 393, cut: 59 } };
const engine = process.argv.includes('--webkit') ? 'webkit' : 'chromium';
const SHOTS = process.argv.includes('--shots');
const OUT = arg('--out', [path.join(__dirname, '..', 'docs/screenshots/words')])[0];
const fails = [];

// Her finger along a stroke, in the page's px (a dot is a tap).
const draw = (page, pts) => page.evaluate(async (pts) => {
  const el = document.getElementById('area');
  const r = el.getBoundingClientRect();
  const ev = (type, [x, y]) => el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: r.left + x, clientY: r.top + y, bubbles: true, buttons: type === 'pointerup' ? 0 : 1 }));
  ev('pointerdown', pts[0]);
  for (const p of pts.slice(1)) { ev('pointermove', p); await new Promise((res) => setTimeout(res, 3)); }
  ev('pointerup', pts[pts.length - 1]);
}, pts);
// Each letter's strokes where they stand now, in px.
const letters = (page) => page.evaluate(async () => {
  const { letterToPx } = await import('/src/render.js');
  const { layout, offset, letters } = document.getElementById('area').tracePage;
  return letters.map((c) => c.strokes.map((s) => s.points.map(letterToPx(layout, offset))));
});

async function trace(page, name, word, size, shot, scribble) {
  await page.click(`.gm-tile[data-game="word-${word}"]`);
  await page.waitForFunction(() => document.body.dataset.screen === 'write' && document.getElementById('area').tracePage && document.querySelector('#rounds .rl'), null, { timeout: 8000 });
  await page.waitForTimeout(900);
  for (let round = 1; round <= 2; round++) {
    const list = await letters(page);
    const all = list.flat(2);
    const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const over = await page.evaluate(([x0, y0, x1, y1]) => [...document.querySelectorAll('#home, #undo, #music, #rounds')].filter((e) => !e.hidden).filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > x0 && r.left < x1 && r.bottom > y0 && r.top < y1; }).map((e) => e.id), box);
    if (over.length) fails.push(`${name} ${word}: under ${over}`);
    if (box[0] < 0 || box[1] < 0 || box[2] > size.w || box[3] > size.h) fails.push(`${name} ${word}: off the screen`);
    if (round === 1) await shot(`${word}-round-1`);
    if (round === 1 && scribble) {
      const [x, y] = list[0][0][0];
      await draw(page, Array.from({ length: 90 }, (_, k) => [x + 30 * Math.sin(k * 1.9), y + 30 * Math.cos(k * 2.3)]));
      await page.waitForTimeout(900);
    }
    for (const [i, strokes] of list.entries()) {
      for (const pts of strokes) { await draw(page, pts); await page.waitForTimeout(750); }
      if (round === 2 && i === 1) await shot(`${word}-round-2`);
      await page.waitForTimeout(500);
    }
    if (round === 1) {
      await page.waitForFunction(() => document.querySelectorAll('#rounds .rl.done').length === 1, null, { timeout: 15000 }).catch(() => fails.push(`${name} ${word}: round 1 did not end`));
      await page.waitForTimeout(1900);
    }
  }
  const card = await page.waitForSelector('.wt-card', { timeout: 15000 }).catch(() => null);
  if (!card) fails.push(`${name} ${word}: no picture card`);
  else {
    await page.waitForTimeout(900);
    const c = await page.evaluate(() => { const e = document.querySelector('.wt-card'); const r = e.getBoundingClientRect(); return { ok: r.top >= 0 && r.bottom <= innerHeight && e.querySelector('img').naturalWidth > 0, word: e.textContent }; });
    if (!c.ok || c.word !== word) fails.push(`${name} ${word}: its card is cut off or wrong (${JSON.stringify(c)})`);
    await shot(`${word}-picture`);
  }
  await page.waitForSelector(`.view-words .gm-tile[data-game="word-${word}"] .star`, { timeout: 15000 }).catch(() => fails.push(`${name} ${word}: no star on its page`));
}

async function run(browser, base, name) {
  const size = SCREENS[name];
  const { ctx, page, errors } = await D.openApp(browser, base, { ...size, engine, dsf: SHOTS ? 2 : 1 }, '');
  const shot = async (id) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `${name}-${id}.jpg`), type: 'jpeg', quality: 76 }); };
  // Every tile on the screen, big enough, clear of the buttons and of each other.
  const tiles = async (what) => {
    const bad = await page.evaluate(() => {
      const box = (e) => e.getBoundingClientRect();
      const hit = (a, b) => a.right > b.left + 1 && a.left < b.right - 1 && a.bottom > b.top + 1 && a.top < b.bottom - 1;
      const all = [...document.querySelectorAll('.gm-tile')];
      const buttons = [...document.querySelectorAll('#home, #back, #music')].filter((e) => !e.hidden);
      const least = innerHeight < 520 ? 64 : 88;
      return all.filter((e, i) => { const r = box(e); return r.width < least || r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight || [...buttons, ...all.slice(i + 1)].some((b) => hit(r, box(b))); }).map((e) => e.dataset.game);
    });
    if (bad.length) fails.push(`${name} ${what}: small, cut off or covered: ${bad}`);
  };
  try {
    await openFromHome(page, 'flip');
    await page.waitForSelector('.view-flip .gm-tile[data-game="words"]');
    await page.waitForTimeout(500);
    await tiles('flip books');
    await shot('flip-books');
    await page.click('.gm-tile[data-game="words"]');
    await page.waitForSelector('.view-words .gm-tile');
    for (let part = 1; part <= 8; part++) {
      await page.waitForTimeout(450);
      await tiles(`page ${part}`);
      await shot(`page-${part}`);
      await page.click('.gm-tile[data-game="more"]');
      await page.waitForTimeout(400);
    }
    await trace(page, name, 'cat', size, shot, true);
    await page.waitForTimeout(600);
    await shot('star');
    if (name === 'tablet' || name === 'small') {
      await page.click('.gm-tile[data-game="more"]');
      await page.waitForSelector('.gm-tile[data-game="word-pig"]');
      await page.waitForTimeout(400);
      await trace(page, name, 'pig', size, shot, false); // a dot to tap, and two tails
    }
    const saved = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k, v]) => /reviews|stars$|practiceMore/i.test(k) && /word-/.test(v))));
    if (saved !== '[]') fails.push(`${name}: a word among the letters' stars or reviews: ${saved}`);
    await page.click('#back');
    await page.waitForSelector('.view-flip');
    await page.click('#back');
    await page.waitForSelector('.view-room-learn');
  } catch (e) { fails.push(`${name}: ${e.message.split('\n')[0]}`); await shot('failed'); }
  for (const e of errors) fails.push(`${name}: ${e}`);
  await ctx.close();
}

(async () => {
  if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
  const server = await D.serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await playwright[engine].launch();
  await Promise.all(arg('--only', Object.keys(SCREENS)).map((n) => run(browser, base, n)));
  await browser.close();
  server.close();
  console.log(fails.length ? `FAIL\n${fails.join('\n')}` : 'All words traced to their pictures and stars.');
  process.exit(fails.length ? 1 : 0);
})();
