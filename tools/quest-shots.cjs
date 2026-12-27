// tools/quest-shots.cjs — the maze adventures ("Find the lost duck" and its sisters) played from
// the shelf to the end in the real app: her finger drags the hero along the way,
// both friends, both choices, every maze, leaving halfway and coming back. It fails if a step
// does not come, a page error shows, or a touch target is too small.
//   node tools/quest-shots.cjs            check only, on every screen
//   node tools/quest-shots.cjs --shots    also pictures into docs/screenshots/mazes/
//   node tools/quest-shots.cjs --only tablet,phone
//   node tools/quest-shots.cjs --webkit   Safari's engine (where Playwright has it)
// Not part of `npm test`; never loaded by the app.

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const playwright = require('playwright');
const { openFromHome, tapTarget } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs/screenshots/mazes');
const args = process.argv.slice(2);
const SHOTS = args.includes('--shots');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
// friend, helps the tortoise, the level: a different way through on each screen.
const RUNS = [
  { id: 'tablet', game: 'quest-duck', w: 1280, h: 800, friend: 'dragon', helps: true, level: 1 },
  { id: 'tablet-tab', game: 'quest-fish', w: 1280, h: 626, friend: 'rabbit', helps: false, level: 3 },
  { id: 'ipad', game: 'quest-elephant', w: 1180, h: 820, friend: 'rabbit', helps: true, level: 2 },
  { id: 'phone', game: 'quest-chick', w: 915, h: 412, friend: 'dragon', helps: false, level: 2 },
  { id: 'small-phone', game: 'quest-fish', w: 667, h: 375, friend: 'rabbit', helps: true, level: 3 },
  { id: 'tablet-chick', game: 'quest-chick', w: 1280, h: 800, friend: 'dragon', helps: true, level: 1 },
  { id: 'phone-duck', game: 'quest-duck', w: 915, h: 412, friend: 'rabbit', helps: false, level: 2 },
  { id: 'small-tablet', game: 'quest-elephant', w: 1024, h: 600, friend: 'dragon', helps: true, level: 3 },
];

const serve = () => new Promise((resolve) => {
  const server = http.createServer((req, res) => {
    const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    fs.readFile(file, (err, data) => {
      if (err || !file.startsWith(ROOT)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  server.listen(0, '127.0.0.1', () => resolve(server));
});

const problems = [];
const fail = (run, what) => { problems.push(`${run.id}: ${what}`); console.log(`FAIL ${run.id}: ${what}`); };

async function play(browser, base, run) {
  const ctx = await browser.newContext({ viewport: { width: run.w, height: run.h }, deviceScaleFactor: SHOTS ? 1.5 : 1, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => fail(run, `page error: ${e.message}`));
  await page.goto(`${base}viewport.html`);
  await page.evaluate(([level]) => {
    localStorage.clear();
    const set = (k, v) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
    const d = new Date();
    set('td.children', { next: 2, list: [{ id: 'c1', name: 'Sara', sayAs: '', animal: 'fox', color: '#1E88E5' }] });
    set('td.current', 'c1'); set('td.migration', 'done'); set('td.welcomed', 'yes'); set('td.a2hsSeen', 'yes');
    set('td.lastVisit', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    set('td.child.c1.quest', { step: 'friend', level });
  }, [run.level]);
  await page.goto(`${base}index.html`);
  await page.waitForTimeout(1200);
  const step = () => page.evaluate(() => JSON.parse(localStorage.getItem('td.child.c1.quest')).step);
  const until = async (want, ms = 12000) => {
    for (let t = 0; t < ms; t += 150) { if (await step() === want) return true; await page.waitForTimeout(150); }
    fail(run, `waited for "${want}", still at "${await step()}"`);
    return false;
  };
  // The grown-up's line is never cut off.
  const noteFits = async (at) => { if (await page.evaluate(() => { const e = document.getElementById('note'); return e.scrollWidth > e.clientWidth + 1; })) fail(run, `the line is cut off at ${at}`); };
  let n = 0;
  const shot = async (name) => {
    n += 1;
    await noteFits(name);
    if (SHOTS) { fs.mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: path.join(OUT, `${run.id}-${String(n).padStart(2, '0')}-${name}.jpg`), type: 'jpeg', quality: 80 }); }
  };
  // Every target she taps: big enough, on the screen, and not under a corner button.
  const targets = async (sel) => {
    const min = run.h <= 520 ? 64 : 88;
    const bad = await page.evaluate(([sel, min]) => {
      const corner = [...document.querySelectorAll('.btn')].filter((b) => !b.hidden && b.offsetWidth).map((b) => b.getBoundingClientRect());
      return [...document.querySelectorAll(sel)].flatMap((el) => {
        const r = el.getBoundingClientRect();
        const out = [];
        if (Math.min(r.width, r.height) < min - 0.5) out.push(`${el.className} is ${Math.round(r.width)} x ${Math.round(r.height)}`);
        if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${el.className} leaves the screen`);
        if (corner.some((c) => c.left < r.right - 2 && c.right > r.left + 2 && c.top < r.bottom - 2 && c.bottom > r.top + 2)) out.push(`${el.className} is under a button`);
        return out;
      });
    }, [sel, min]);
    for (const b of bad) fail(run, b);
  };
  const tap = async (sel, wait = 700) => { await page.locator(sel).first().click({ force: true }); await page.waitForTimeout(wait); };
  const probe = () => page.evaluate(() => {
    const b = document.querySelector('.qs-board');
    if (!b?.questProbe) return null;
    const p = b.questProbe();
    const r = b.getBoundingClientRect();
    const pad = b.classList.contains('gm-phone') ? 4 : 0;
    const px = ([x, y]) => [r.left + (x + pad) * p.scale, r.top + (y + pad) * p.scale];
    return { ...p, way: p.way.map(px), hops: p.hops.map(px), over: !!document.querySelector('.qs-over') };
  });
  // Her finger down on the hero, then along the way, square by square.
  const walk = async (done, squares = 200) => {
    for (let guard = 0; guard < 40; guard++) {
      const p = await probe();
      if (!p || p.over || await done()) break;
      await page.mouse.move(...p.way[0]);
      await page.mouse.down();
      for (const q of p.way.slice(1, squares + 1)) { await page.mouse.move(...q, { steps: 3 }); await page.waitForTimeout(25); }
      await page.waitForTimeout(140 * Math.min(squares, p.way.length));
      await page.mouse.up();
      if (squares < 200) break;
    }
  };

  if (!(await openFromHome(page, 'games'))) return fail(run, 'no way to the games shelf');
  await shot('shelf');
  await tapTarget(page, 'quest');
  await targets('.gm-tile');
  await shot('menu');
  await tap(`.gm-tile[data-game="${run.game}"]`);
  await page.waitForTimeout(3200); // Jugnu points at the two friends
  await targets('.qs-tile');
  await shot('friend');
  await tap(`.qs-tile[data-id="${run.friend}"]`);
  if (!await until('lost')) return ctx.close();
  await page.waitForTimeout(300);
  await targets('.qs-go');
  await shot('lost');
  await tap('.qs-go');
  if (!await until('search')) return ctx.close();
  await page.waitForTimeout(3400); // the first maze: Jugnu flies the first squares
  await targets('.qm-friend');
  await shot('maze');

  if (run.friend === 'rabbit') { // a hop over one hedge; first on to a square that has one beside it
    for (let i = 0; i < 4 && !(await probe()).hops.length; i++) await walk(async () => false, 1);
    await tap('.qm-friend', 250);
    const p = await probe();
    await shot('hop');
    await page.mouse.click(...p.hops[0]);
    await page.waitForTimeout(900);
    const q = await probe();
    if (q.now === p.now) fail(run, 'Rabbit did not hop');
  }
  // Leave halfway, and come back to the same step.
  await walk(async () => false, 2);
  await page.evaluate(() => document.getElementById('back').click());
  await page.waitForTimeout(900);
  if (await page.evaluate(() => document.body.dataset.screen) !== 'games') fail(run, 'back does not lead to the menu');
  await tap(`.gm-tile[data-game="${run.game}"]`);
  await page.waitForTimeout(1200);
  if (await step() !== 'search') fail(run, 'she did not come back to where she was');

  await walk(async () => await step() !== 'search');
  await page.waitForTimeout(400);
  if (await page.$('.qs-over')) {
    await targets('.qs-tile');
    await shot('tortoise');
    await tap(`.qs-tile[data-id="quest-${run.helps ? 'help' : 'walk'}"]`);
    if (run.helps) {
      await targets('.qs-tortoise');
      await tap('.qs-tortoise', 500); await shot('rock'); await tap('.qs-tortoise', 500); await tap('.qs-tortoise', 2200);
    }
    await walk(async () => await step() !== 'search', 5);
    await shot('maze-later');
    await walk(async () => await step() !== 'search');
  } else fail(run, 'the tortoise was not met on the way');
  if (!await until('found')) return ctx.close();
  await page.waitForTimeout(500);
  await shot('found');
  await tap('.qs-go');
  if (run.game === 'quest-duck') { // the one that packs
    if (!await until('pack')) return ctx.close();
    await page.waitForTimeout(500);
    await shot('pack');
    await sortAll(page);
  }
  if (!await until('home')) return ctx.close();
  await page.waitForTimeout(1000);
  await shot('way-home');
  await walk(async () => await step() !== 'home', 7);
  await shot('way-home-later');
  await walk(async () => await step() !== 'home');
  if (!run.helps) {
    if (!await until('back')) return ctx.close();
    await page.waitForTimeout(400);
    await shot('back-to-help');
    for (let i = 0; i < 3; i++) await tap('.qs-tortoise', 550);
  }
  if (!await until('cheer')) return ctx.close();
  await page.waitForTimeout(600);
  await targets('.qs-go');
  await shot('cheer');
  await tap('.qs-go', 1200);
  const end = await page.evaluate(() => ({ screen: document.body.dataset.screen, quest: JSON.parse(localStorage.getItem('td.child.c1.quest')), stars: localStorage.getItem('td.child.c1.games') }));
  if (end.screen !== 'games' || end.quest.step !== 'friend' || !String(end.stars).includes(run.game)) fail(run, `the end: ${JSON.stringify(end)}`);
  console.log(`done ${run.id} (${run.game}, ${run.friend}, ${run.helps ? 'helps' : 'walks past'}, level ${run.level}): ${JSON.stringify(end.quest)}`);
  await ctx.close();
}

// Drag each thing into the basket that takes its kind.
async function sortAll(page) {
  const plan = await page.evaluate(async () => {
    const { PACK_KINDS } = await import('/data/games.js');
    const { itemWord } = await import('/src/howto.js');
    const mid = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const baskets = [...document.querySelectorAll('.st-basket')].map((el) => ({ word: el.dataset.word, at: mid(el) }));
    return [...document.querySelectorAll('.st-thing')].map((el) => {
      const kind = PACK_KINDS.find((k) => k.things.some((t) => itemWord(t) === el.dataset.word));
      return { from: mid(el), to: baskets.find((b) => b.word === itemWord(kind.id)).at };
    });
  });
  for (const { from, to } of plan) {
    await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(...to, { steps: 5 }); await page.mouse.up();
    await page.waitForTimeout(450);
  }
}

(async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await playwright[args.includes('--webkit') ? 'webkit' : 'chromium'].launch();
  const runs = RUNS.filter((r) => !only || only.includes(r.id));
  await Promise.all(runs.map((run) => play(browser, base, run).catch((e) => fail(run, e.message.split('\n')[0]))));
  await browser.close();
  server.close();
  console.log(problems.length ? `\n${problems.length} problem(s)` : '\nEvery maze plays to the end on every screen.');
  process.exitCode = problems.length ? 1 : 0;
})();
