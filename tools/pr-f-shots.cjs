// PR F: screenshots of the screens PR F changes, at the laptop (1280 x 800),
// tablet portrait (800 x 1280) and phone (412 x 915) sizes, and the phone held
// sideways (915 x 412: the app is landscape only, so upright sizes show the
// "turn me" picture). Dev only: not part of `npm test`, never loaded by the app.
//
//   node tools/pr-f-shots.cjs [only,these]   writes docs/screenshots/pr-f/<screen>-<size>.jpg
//
// Screens: her name's round (round 1: guides on every letter), her name's
// review (page 3: ghost, a start dot per letter, checked), an Urdu practice page
// (ب, page 1), two games with the "?" button (Sort it: the first-open demo, and
// Match: the words under the pictures), and the crayon box.

const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { openFromHome, tapTarget } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(ROOT, 'docs', 'screenshots', 'pr-f');
const ONLY = process.argv[2] ? process.argv[2].split(',') : null;
const SIZES = { laptop: [1280, 800], 'tablet-portrait': [800, 1280], phone: [412, 915], 'phone-sideways': [915, 412] };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const KIDS = [{ id: 'c1', name: 'Sara', sayAs: '', animal: 'cat', color: '#E53935' }];
const STARS = ['A', 'B', 'C', 'S', 'a', 'r', '1', '2', '3', 'ur-alif', 'ur-be', 'name'];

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

async function open(browser, base, [w, h], url = '') {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.goto(`${base}viewport.html`);
  await page.evaluate(([kids, day, stars]) => {
    localStorage.clear();
    localStorage.setItem('td.children', JSON.stringify({ next: 2, list: kids }));
    localStorage.setItem('td.current', 'c1');
    localStorage.setItem('td.migration', 'done');
    localStorage.setItem('td.welcomed', 'yes');
    localStorage.setItem('td.lastVisit', day);
    localStorage.setItem('td.child.c1.lastVisit', day);
    localStorage.setItem('td.a2hsSeen', 'yes');
    localStorage.setItem('td.child.c1.stars', JSON.stringify(stars));
    localStorage.setItem('td.child.c1.unlockAll', 'on');
    localStorage.setItem('__seed', '7');
  }, [KIDS, today(), STARS]);
  await page.addInitScript(() => {
    let s = Number(localStorage.getItem('__seed') || 7) >>> 0;
    Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  });
  await page.goto(`${base}index.html${url}`);
  await page.waitForTimeout(1800);
  return { page, errors };
}

// Opens a game from the games shelf; true when its tile was there.
async function openGame(page, kind, game) {
  await openFromHome(page, 'games');
  await tapTarget(page, kind);
  await page.waitForTimeout(700);
  return page.evaluate((g) => { const e = document.querySelector(`.gm-tile[data-game="${g}"]`); e?.click(); return !!e; }, game);
}

const SCREENS = {
  'name-round': async (page) => { await page.waitForTimeout(2600); },
  'name-review': async (page) => { await page.waitForTimeout(2200); },
  'urdu-practice': async (page) => { await page.waitForTimeout(2600); },
  'game-sort-demo': async (page) => { await openGame(page, 'sort', 'sort-kinds'); await page.waitForTimeout(2300); },
  'game-match': async (page) => { await openGame(page, 'match', 'colors'); await page.waitForTimeout(1200); },
  crayons: async (page) => {
    await openFromHome(page, 'drawing');
    await page.waitForTimeout(900);
    await page.evaluate(() => document.querySelector('.dw-free')?.click());
    await page.waitForTimeout(1500);
  },
};
const URLS = { 'name-round': '?char=name', 'name-review': '?debug=1&char=name&review=1', 'urdu-practice': '?practice=ur-be' };

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  for (const [name, go] of Object.entries(SCREENS)) {
    if (ONLY && !ONLY.some((k) => name.startsWith(k))) continue;
    for (const [size, wh] of Object.entries(SIZES)) {
      const { page, errors } = await open(browser, base, wh, URLS[name] ?? '');
      // Match: the demo has been seen, so the screen shows the "?" button and the words, still.
      if (name === 'game-match') await page.evaluate(() => localStorage.setItem('td.child.c1.howto', JSON.stringify(['match'])));
      const upright = wh[1] > wh[0];
      if (!upright || URLS[name]) await go(page).catch((e) => errors.push(String(e.message || e)));
      await page.screenshot({ path: path.join(SHOTS, `${name}-${size}.jpg`), type: 'jpeg', quality: 80 });
      console.log(`${errors.length ? 'FAIL' : 'ok  '} ${name} ${size}${errors.length ? ` ${errors}` : ''}`);
      await page.close();
    }
  }
  await browser.close();
  server.close();
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
