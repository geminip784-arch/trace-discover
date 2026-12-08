// tools/art-review-shots.cjs — screenshots of art-review.html (Slice A1).
// Run: node tools/art-review-shots.cjs   (after npm run art)
// Serves the project on a local port, opens the review page in Chromium
// (Playwright, as tools/browser-checks.cjs does), fails on page errors, and
// writes the review screenshots to docs/screenshots/slice-a1/. Not part of npm test.

const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs/screenshots/slice-a1');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
      if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); res.end(); return; }
        const ext = path.extname(file);
        res.writeHead(200, { 'content-type': TYPES[ext] || (file.endsWith('.png.jpg') ? 'image/jpeg' : 'application/octet-stream') });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

// [file, query, what to capture]
const HARD = 'cup,cup-red,kettle,key,net,scissors,jug,egg,milk,igloo,furniture-bathtub,envelope,lamp,fridge';
const B22 = 'sock-red,sock-blue,sock-yellow,sock-green,tshirt-red,tshirt-blue,tshirt-yellow,tshirt-green,cap-red';
const SHEETS = ['grid-b06', 'grid-b07', 'grid-b08', 'grid-b09', 'grid-b10', 'grid-b11', 'grid-b12', 'grid-b13', 'grid-b14', 'grid-b15', 'grid-b16', 'grid-b17', 'grid-b18', 'grid-b19', 'grid-b20', 'grid-b21', 'grid-b22', 'grid-b23', 'grid-b24', 'grid-b25', 'B02', 'jugnu-parts', 'jugnu-master'];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/art-review.html`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('requestfailed', (r) => errors.push(`failed: ${r.url()}`));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()}: ${r.url()}`); });

  const open = async (query) => {
    await page.goto(`${base}?${query}`);
    await page.waitForSelector('main h2');
    await page.addStyleTag({ content: 'header { position: static !important; }' });
    await page.evaluate(() => Promise.all([...document.images].map((i) => { i.loading = 'eager'; return i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }); })));
    await page.waitForTimeout(300);
  };
  const shotMain = async (name) => {
    await page.locator('main').screenshot({ path: path.join(OUT, name), type: 'jpeg', quality: 66 });
    console.log(`wrote ${name}`);
  };

  await open(`view=hard&only=${HARD}&scene=kitchen`); await shotMain('hard-cases.jpg');
  await open(`view=hard&only=${B22}&scene=bedroom`); await shotMain('b22-colours.jpg');
  await open('view=placement'); await shotMain('on-scenes-outline-on.jpg');
  await open('view=placement&filter=0'); await shotMain('on-scenes-outline-off.jpg');
  // The sheets are photos of the raw art with boxes drawn on: normal resolution is enough.
  await page.setViewportSize({ width: 1280, height: 900 });
  const sheetPage = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  sheetPage.on('pageerror', (e) => errors.push(e.message));
  for (const s of SHEETS) {
    await sheetPage.goto(`${base}?view=sheets&sheet=${s}`);
    await sheetPage.waitForSelector('.sheet img');
    await sheetPage.evaluate(() => Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })))));
    await sheetPage.locator('.sheet').first().screenshot({ path: path.join(OUT, `sheet-${s}.jpg`), type: 'jpeg', quality: 72 });
  }
  console.log(`wrote ${SHEETS.length} sheet screenshots`);
  await open('view=scenes'); await shotMain('scenes.jpg');
  await open('view=jugnu'); await page.waitForTimeout(200); await shotMain('jugnu.jpg');
  // The whole page once, to check it all renders without errors.
  await open('view=all');

  await browser.close();
  server.close();
  if (errors.length) { console.error(`Page errors:\n- ${[...new Set(errors)].join('\n- ')}`); process.exitCode = 1; }
  else console.log('No page errors.');
})();
