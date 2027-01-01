// The sideways takhti under the Urdu letters: pictures and sizes of the Urdu
// writing screens. Dev only: not part of `npm test`, never loaded by the app; it
// needs a computer that already has Playwright.
//
//   node tools/takhti-shots.cjs [out folder] [--root <dir>] [--only tablet,phone] [--letters ur-be,ur-seen]
//
// For each letter on the tablet, an iPad, the small tablet and two phones: practice
// page 1 and the tracing round, and the Urdu board. Prints the letter's size in px,
// and fails when a letter, its card or a writing line leaves the writing surface,
// the card touches the letter, or the page throws. `--root` serves another checkout (the before pictures).

const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { openFromHome } = require('./room-path.cjs');

const arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; };
const ROOT = path.resolve(arg('--root') || path.join(__dirname, '..'));
const OUT = process.argv[2] && !process.argv[2].startsWith('--') ? path.resolve(process.argv[2]) : null;
const LETTERS = (arg('--letters') || 'ur-be,ur-seen,ur-alif,ur-jeem').split(',');
const SIZES = { tablet: [1280, 800], 'tablet-bars': [1280, 626], ipad: [1133, 744], small: [1024, 600], 'small-bars': [1024, 530], iphone: [852, 278], phone: [915, 412], 'small-phone': [667, 375] };
const ONLY = arg('--only')?.split(',') ?? Object.keys(SIZES);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };

const serve = () => new Promise((resolve) => {
  const server = http.createServer((req, res) => {
    const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  server.listen(0, '127.0.0.1', () => resolve(server));
});

let failed = 0;
const check = (name, ok, more = '') => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `  ${more}` : ''}`); };

async function main() {
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const day = new Date(); const pad = (v) => String(v).padStart(2, '0');
  const today = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
  await Promise.all(ONLY.map(async (size) => {
    const [width, height] = SIZES[size];
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message || e)));
    await page.goto(`${base}viewport.html`);
    await page.evaluate((d) => {
      localStorage.clear();
      const set = (k, v) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
      set('td.children', { next: 2, list: [{ id: 'c1', name: 'Sara', sayAs: '', animal: 'cat', color: '#E53935' }] });
      set('td.current', 'c1'); set('td.migration', 'done'); set('td.welcomed', 'yes'); set('td.a2hsSeen', 'yes');
      set('td.lastVisit', d); set('td.child.c1.lastVisit', d);
      set('td.child.c1.stars', ['ur-alif', 'ur-be', 'ur-pe']);
    }, today);
    const shot = async (n) => OUT && page.screenshot({ path: path.join(OUT, `${size}-${n}.jpg`), type: 'jpeg', quality: 82 });
    await page.goto(`${base}index.html`);
    await page.waitForTimeout(1500);
    check(`${size}: the Urdu board opens`, await openFromHome(page, 'urdu'));
    await page.waitForTimeout(900);
    await shot('board');
    for (const id of LETTERS) {
      await page.goto(`${base}index.html?practice=${id}`);
      await page.waitForFunction(() => document.getElementById('area').practicePage);
      await page.waitForTimeout(1500);
      const r = await page.evaluate(async () => {
        const R = await import('/src/render.js');
        const { BOARD_ART } = await import('/data/boards.js');
        const p = document.getElementById('area').practicePage;
        const pts = p.letters.flatMap((c) => c.strokes.flatMap((s) => s.points)).map(R.letterToPx(p.layout, p.offset));
        const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
        const i = document.getElementById('board-art').getBoundingClientRect();
        const [x, y, w, h] = BOARD_ART.takhti.surface;
        const c = document.getElementById('letter-card');
        const cb = c && !c.hidden ? c.getBoundingClientRect() : null;
        return {
          unit: p.layout.unit, line: [p.layout.originX, p.layout.lineEnd], letter: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
          surface: [i.x + x * i.width, i.y + y * i.height, i.x + (x + w) * i.width, i.y + (y + h) * i.height],
          card: cb && [cb.left, cb.top, cb.right, cb.bottom], buttons: document.getElementById('back')?.getBoundingClientRect().right ?? 0,
        };
      });
      const [a, b] = [r.letter, r.surface];
      const inside = a[0] >= b[0] && a[1] >= b[1] && a[2] <= b[2] && a[3] <= b[3] && r.line[0] >= b[0] - 1 && r.line[1] <= b[2] + 1;
      check(`${size} ${id}: letter and lines on the takhti`, inside, `letter ${Math.round(a[2] - a[0])} x ${Math.round(a[3] - a[1])} px, unit ${r.unit.toFixed(0)}, surface ${Math.round(b[2] - b[0])} x ${Math.round(b[3] - b[1])}`);
      if (r.card) check(`${size} ${id}: the card clear of the letter and the buttons`, r.card[2] <= a[0] - 10 && r.card[0] >= r.buttons, `card ${r.card.map(Math.round)}, letter from ${Math.round(a[0])}`);
      else console.log(`     ${size} ${id}: no card`);
      await shot(`practice-${id}`);
      await page.goto(`${base}index.html?char=${id}`);
      const round = await page.waitForFunction(() => document.getElementById('area').tracePage && document.getElementById('board-art')?.complete, null, { timeout: 15000 }).then(() => true, () => false);
      check(`${size} ${id}: the tracing round opens`, round);
      await page.waitForTimeout(1500);
      await shot(`round-${id}`);
    }
    check(`${size}: no page errors`, errors.length === 0, errors.join('; '));
    await ctx.close();
  }));
  await browser.close();
  server.close();
  console.log(failed ? `${failed} failed` : 'all passed');
  process.exitCode = failed ? 1 : 0;
}
main();
