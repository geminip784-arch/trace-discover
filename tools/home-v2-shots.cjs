// PR B: screenshots of the new clay home on every size the device check uses
// (tools/device-checks.cjs DEVICES), the front door before and after a tile
// tap, and the Learn room with her name and its labels. Dev only: not part of
// `npm test`, never loaded by the app; it needs a computer that already has
// Playwright. Screenshots (JPEG, to keep the repository small):
// docs/screenshots/home-v2/.
//
//   node tools/home-v2-shots.cjs

const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(ROOT, 'docs', 'screenshots', 'home-v2');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
// The device check's sizes (tools/device-checks.cjs DEVICES).
const DEVICES = [
  ['galaxy-tab-landscape', 1280, 626], ['galaxy-tab-landscape-full', 1280, 800],
  ['ipad-10-landscape', 1180, 820], ['ipad-10-portrait', 820, 1180],
  ['ipad-mini-landscape', 1133, 744], ['ipad-mini-portrait', 744, 1133],
  ['large-phone-landscape', 932, 430], ['large-phone-landscape-safari', 932, 370],
  ['large-phone-landscape-android', 915, 412], ['large-phone-portrait', 430, 932],
  ['small-phone-landscape', 667, 375], ['small-phone-landscape-safari', 667, 330],
  ['small-phone-landscape-android', 640, 360], ['small-phone-portrait', 375, 667],
];
// Made-up children; Sara has ب due today, so the lantern shows it.
const KIDS = [
  { id: 'c1', name: 'Sara', sayAs: '', animal: 'cat', color: '#E53935' },
  { id: 'c2', name: 'Ali', sayAs: '', animal: 'owl', color: '#1E88E5' },
];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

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

async function open(browser, base, w, h, url) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.goto(`${base}viewport.html`);
  await page.evaluate(([kids, day]) => {
    localStorage.clear();
    localStorage.setItem('td.children', JSON.stringify({ next: 3, list: kids }));
    localStorage.setItem('td.current', 'c1');
    localStorage.setItem('td.migration', 'done');
    localStorage.setItem('td.welcomed', 'yes');
    localStorage.setItem('td.lastVisit', day);
    localStorage.setItem('td.child.c1.lastVisit', day);
    localStorage.setItem('td.a2hsSeen', 'yes');
    localStorage.setItem('td.child.c1.stars', JSON.stringify(['ur-be']));
    localStorage.setItem('td.child.c1.reviews', JSON.stringify({ enrolled: true, letters: { 'ur-be': { step: 0, due: '2026-01-01' } }, graduated: [] }));
  }, [KIDS, today()]);
  await page.goto(`${base}index.html${url}`);
  await page.waitForTimeout(1500);
  return { page, errors };
}
// With two children the app opens at the door: Sara's tile leads home.
async function home(page) {
  const upright = await page.evaluate(() => { const t = document.getElementById('turn'); return !!t && !t.hidden; });
  if (upright) return;
  await page.click('.kid-tile[aria-label="Sara"]');
  await page.waitForTimeout(2400);
}
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.jpg`), type: 'jpeg', quality: 78 });

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const { tapHome } = require('./room-path.cjs');
  let bad = 0;
  for (const [id, w, h] of DEVICES) {
    const { page, errors } = await open(browser, base, w, h, '');
    await home(page);
    await shot(page, `home-${id}`);
    console.log(`${errors.length ? 'FAIL' : 'ok  '} home ${id} ${w}x${h}${errors.length ? ` ${errors}` : ''}`);
    bad += errors.length ? 1 : 0;
    await page.close();
  }
  // The front door, before and after a tile tap (the crossfade, then the zoom), at 1280 x 800.
  {
    const { page, errors } = await open(browser, base, 1280, 800, '?door=1');
    await shot(page, 'door-1-before');
    await page.click('.kid-tile[aria-label="Sara"]');
    await page.waitForTimeout(450 + 350);
    await shot(page, 'door-2-open');
    await page.waitForTimeout(350);
    await shot(page, 'door-3-zoom');
    await page.waitForTimeout(1200);
    await shot(page, 'door-4-home');
    const screen = await page.evaluate(() => document.body.dataset.screen);
    console.log(`${screen === 'shelf' && !errors.length ? 'ok  ' : 'FAIL'} door: a tile tap opens the door and goes home (${screen})`);
    bad += screen === 'shelf' && !errors.length ? 0 : 1;
    await page.close();
  }
  // The Learn room with her name and the labels, at 1280 x 800.
  {
    const { page, errors } = await open(browser, base, 1280, 800, '');
    await home(page);
    await tapHome(page, 'learn', 1500);
    await shot(page, 'room-learn-labels');
    const room = await page.evaluate(() => document.body.dataset.screen);
    console.log(`${room === 'room' && !errors.length ? 'ok  ' : 'FAIL'} the Learn room with her name and labels (${room} ${errors})`);
    bad += room === 'room' && !errors.length ? 0 : 1;
    await page.close();
  }
  await browser.close();
  server.close();
  process.exitCode = bad ? 1 : 0;
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
