// PR E: before and after screenshots of every screen PR E changes, at 1280 x 800
// (the installed Galaxy Tab). Dev only: not part of `npm test`, never loaded by
// the app; it needs a computer that already has Playwright.
//
//   node tools/pr-e-shots.cjs <prefix> [only,these]   writes docs/screenshots/pr-e/<prefix>-<screen>.jpg
//   PRE_ROOT=<a checkout of main> node tools/pr-e-shots.cjs before   (the same screens, from another checkout)
//
// Screens: the games (shapes, colors, shadows, Missing piece 1 to 4, Odd one
// out, the rooms path), every games menu, the games shelf, the Explore room,
// the tracing rounds (A, 3, ب), her name's rounds, the number scenes (3, 14),
// the practice pages (A, ب) and, after PR E, I spy (its menu and a scene).

const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { openFromHome, tapTarget, tapHome } = require('./room-path.cjs');

const ROOT = process.env.PRE_ROOT ? path.resolve(process.env.PRE_ROOT) : path.join(__dirname, '..');
const SHOTS = path.join(__dirname, '..', 'docs', 'screenshots', 'pr-e');
const PREFIX = process.argv[2] || 'after';
const ONLY = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3].split(',') : null;
const SIZE = [1280, 800];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const KIDS = [{ id: 'c1', name: 'Sara', sayAs: '', animal: 'cat', color: '#E53935' }];
const STARS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', '0', '1', '2', '3', 'ur-alif', 'ur-be', 'ur-pe', 'name'];

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
      if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function open(browser, base, url, { unlock = true, seed = 7 } = {}) {
  const page = await browser.newPage({ viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: 1, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.goto(`${base}viewport.html`);
  await page.evaluate(([kids, day, stars, unlock, seed]) => {
    localStorage.clear();
    localStorage.setItem('td.children', JSON.stringify({ next: 2, list: kids }));
    localStorage.setItem('td.current', 'c1');
    localStorage.setItem('td.migration', 'done');
    localStorage.setItem('td.welcomed', 'yes');
    localStorage.setItem('td.lastVisit', day);
    localStorage.setItem('td.child.c1.lastVisit', day);
    localStorage.setItem('td.a2hsSeen', 'yes');
    localStorage.setItem('td.child.c1.stars', JSON.stringify(stars));
    if (unlock) localStorage.setItem('td.child.c1.unlockAll', 'on');
    // A fixed Math.random, so before and after show the same sets.
    localStorage.setItem('__seed', String(seed));
  }, [KIDS, today(), STARS, unlock, seed]);
  await page.addInitScript(() => {
    let s = Number(localStorage.getItem('__seed') || 7) >>> 0;
    Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  });
  await page.goto(`${base}index.html${url}`);
  await page.waitForTimeout(1800);
  return { page, errors };
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const want = (n) => !ONLY || ONLY.some((k) => n.startsWith(k));
  const shot = (page, n) => page.screenshot({ path: path.join(SHOTS, `${PREFIX}-${n}.jpg`), type: 'jpeg', quality: 80 });
  const report = (n, ok, errors) => console.log(`${ok && !errors.length ? 'ok  ' : 'FAIL'} ${n}${errors.length ? ` ${errors}` : ''}`);

  // The tracing rounds and her name's rounds (?char=), and the number scenes (?scene=).
  for (const [url, name] of [['?char=A', 'trace-A'], ['?char=3', 'trace-3'], ['?char=ur-be', 'trace-be'], ['?char=name', 'name-rounds'],
    ['?scene=3', 'scene-3'], ['?scene=14', 'scene-14'], ['?practice=A', 'pages-A-1'], ['?practice=ur-be', 'pages-be-1'], ['?practice=3', 'pages-3-1']]) {
    if (!want(name)) continue;
    const { page, errors } = await open(browser, base, url);
    await page.waitForTimeout(name.startsWith('scene') ? 1200 : 2600);
    await shot(page, name);
    if (name.startsWith('scene')) { // pick the right group: it moves to the middle for counting
      const ok = await page.evaluate(() => {
        const g = [...document.querySelectorAll('.sc-group')];
        return g.length;
      });
      const n = Number(url.split('=')[1]);
      await page.evaluate((n) => [...document.querySelectorAll('.sc-group')].find((e) => e.getAttribute('aria-label') === String(n))?.click(), n);
      await page.waitForTimeout(1600);
      await shot(page, `${name}-count`);
      report(name, ok === 3, errors);
    } else report(name, true, errors);
    await page.close();
  }

  // The games: one board of each set PR E changes, and every games menu.
  const SETS = { match: ['shapes', 'colors', 'shadows'], missing: ['missing-1', 'missing-2', 'missing-3', 'missing-4'], odd: ['odd-kinds', 'odd-colors'], path: ['path-rooms'], ispy: ['ispy-kitchen', 'ispy-zoo'] };
  if (want('games') || want('game-') || want('menu')) {
    const { page, errors } = await open(browser, base, '');
    await openFromHome(page, 'games');
    await page.waitForTimeout(800);
    if (want('games')) await shot(page, 'games-shelf');
    const kinds = await page.evaluate(() => [...document.querySelectorAll('.pic [data-target]')].map((e) => e.dataset.target));
    report(`games-shelf (${kinds.join(' ')})`, true, errors);
    await page.close();
    for (const kind of kinds) {
      const p = await open(browser, base, '');
      await openFromHome(p.page, 'games');
      await tapTarget(p.page, kind);
      await p.page.waitForTimeout(700);
      if (want('menu')) await shot(p.page, `menu-${kind}`);
      await p.page.close();
      for (const set of SETS[kind] ?? []) {
        if (!want('game-')) continue;
        const q = await open(browser, base, '');
        await openFromHome(q.page, 'games');
        await tapTarget(q.page, kind);
        await q.page.waitForTimeout(600);
        const there = await q.page.evaluate((g) => { const e = document.querySelector(`.gm-tile[data-game="${g}"]`); e?.click(); return !!e; }, set);
        await q.page.waitForTimeout(2600);
        await shot(q.page, `game-${set}`);
        report(`game ${kind} ${set}`, there, q.errors);
        await q.page.close();
      }
    }
  }
  if (want('explore')) {
    const { page, errors } = await open(browser, base, '');
    await tapHome(page, 'explore');
    await page.waitForTimeout(800);
    await shot(page, 'explore');
    report('explore', true, errors);
    await page.close();
  }
  await browser.close();
  server.close();
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
