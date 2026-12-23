// mark-checks.cjs — the small Urdu marks in a real browser (the family test, December 2026).
// Run: node tools/mark-checks.cjs [out-folder] [--webkit]
//   --webkit: in Safari's engine, on iPad and iPhone sizes, past the camera cutout
// On the tablet and on small phones, in the tracing rounds and on practice page 1:
// after the letter's body the page comes near (src/mark-zoom.js); a straight line for
// the ṭ keeps the letter open and asks for the loop; the ṭ in two strokes finishes
// round 1; in its own shape it finishes round 2. Screenshots go to the out-folder.
const http = require('http');
const fs = require('fs');
const path = require('path');
const playwright = require('playwright');

const ROOT = path.join(__dirname, '..');
const WEBKIT = process.argv.includes('--webkit');
const OUT = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? path.join(ROOT, 'test-results', 'marks');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const RUNS = WEBKIT ? [
  { id: 'ur-rre', size: [1180, 820] },
  { id: 'ur-rre', size: [852, 278], cut: 59 }, // an iPhone in Safari with its tab bar
  { id: 'ur-tte', size: [667, 330] },
  { id: 'ur-ddal', size: [932, 370], cut: 59 },
  { id: 'ur-alif-madd', size: [852, 278], cut: 59 },
] : [
  { id: 'ur-rre', size: [1280, 800] },
  { id: 'ur-rre', size: [852, 277] },
  { id: 'ur-tte', size: [592, 280] },
  { id: 'ur-ddal', size: [1280, 626] },
  { id: 'ur-alif-madd', size: [852, 277] },
];

const results = [];
const check = (ok, what) => { results.push(ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };

function serve() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    const file = path.join(ROOT, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
    fs.readFile(file, (e, data) => {
      if (e || !file.startsWith(ROOT)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
      return res.end(data);
    });
  });
  return new Promise((done) => server.listen(0, () => done(server)));
}

// A mark or line (letter units) in screen px, where the page is now.
const toScreen = (page, pts) => page.evaluate(({ pts }) => {
  const area = document.getElementById('area');
  const { layout: L, offset } = area.tracePage ?? area.practicePage;
  const r = area.getBoundingClientRect();
  return { unit: L.unit, pts: pts.map(([x, y]) => [r.left + L.originX + (offset + x) * L.unit, r.top + L.top + y * L.unit]) };
}, { pts });

async function draw(page, unitPts) {
  const { pts } = await toScreen(page, unitPts);
  await page.evaluate(async (pts) => {
    const el = document.getElementById('area');
    const ev = (type, [x, y]) => el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true, buttons: type === 'pointerup' ? 0 : 1 }));
    ev('pointerdown', pts[0]);
    for (const p of pts.slice(1)) { ev('pointermove', p); await new Promise((r) => setTimeout(r, 6)); }
    ev('pointerup', pts[pts.length - 1]);
  }, pts);
}
const note = (page) => page.evaluate(() => { const n = document.getElementById('note'); return n.classList.contains('on') ? n.textContent : ''; });
const lit = (page) => page.evaluate(() => document.querySelectorAll('#rounds .done').length);
async function until(page, fn, ms = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await fn()) return true; await page.waitForTimeout(100); }
  return false;
}

async function run(browser, base, { id, size: [w, h], cut = 0 }, practice) {
  const { teeParts, markSize, boxCentre } = await import('../src/mark-shape.js');
  const char = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'chars', `${id}.json`), 'utf8'));
  const body = char.strokes.filter((s) => s.kind !== 'mark').map((s) => s.points);
  const mark = char.strokes.find((s) => s.kind === 'mark').points;
  const name = `${id} ${w}x${h} ${practice ? 'practice' : 'rounds'}`;
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, ...(cut ? { userAgent: IPHONE } : {}) });
  // Playwright reports no camera cutout: the page is served with the phone's own width for it.
  if (cut) {
    await page.route((url) => url.pathname === '/', async (route) => {
      const res = await route.fetch();
      await route.fulfill({ response: res, body: (await res.text()).replace(/env\(safe-area-inset-(?:left|right)[^)]*\)/g, `${cut}px`) });
    });
  }
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = (k) => page.screenshot({ path: path.join(OUT, `${name.replaceAll(' ', '-')}-${k}.png`) });
  await page.goto(`${base}viewport.html`);
  await page.evaluate(() => {
    localStorage.setItem('td.children', JSON.stringify({ next: 2, list: [{ id: 'c1', name: 'Sara', sayAs: '', animal: 'cat', color: '#E53935' }] }));
    localStorage.setItem('td.current', 'c1'); localStorage.setItem('td.migration', 'done'); localStorage.setItem('td.welcomed', 'yes');
  });
  await page.goto(`${base}?${practice ? 'practice' : 'char'}=${id}`);
  await page.waitForTimeout(1500);

  const near = async () => {
    const big = await until(page, async () => { const m = await toScreen(page, mark); return markSize(m.pts) >= 105; }, 4000);
    await page.waitForTimeout(150);
    const m = await toScreen(page, mark);
    check(big, `${name}: the page comes near, the mark is ${Math.round(markSize(m.pts))} px`);
    const hit = await page.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); return !!el?.closest('#area'); }, boxCentre(m.pts));
    check(hit && m.pts.every(([x, y]) => x > cut && x < w - cut && y > 0 && y < h), `${name}: the whole mark is on the screen, under no button`);
  };
  const far = () => until(page, async () => markSize((await toScreen(page, mark)).pts) < markStart * 1.05);
  const markStart = markSize((await toScreen(page, mark)).pts);

  await shot('1-letter');
  for (const b of body) { await draw(page, b); await page.waitForTimeout(100); }
  await near();
  await page.waitForTimeout(1500);
  await shot('2-near');
  const [cx, cy] = boxCentre(mark);
  const half = markSize(mark) / 2;
  await draw(page, Array.from({ length: 12 }, (_, i) => [cx - 0.03 + i * 0.002, cy - half + (i / 11) * 2 * half]));
  await page.waitForTimeout(250);
  check((await lit(page)) === 0, `${name}: a straight line does not finish the letter`);
  const said = await note(page);
  if (id === 'ur-alif-madd') check(said.startsWith('Almost!'), `${name}: "${said}"`);
  else check(said === 'Good! Now the little loop.', `${name}: "${said}"`);
  await page.waitForTimeout(500);
  await shot('3-line');
  await page.waitForTimeout(900);
  // The rest of it: the loop alone (the line was its stick), or the madd.
  await draw(page, id === 'ur-alif-madd' ? mark : teeParts(mark).loop);
  await page.waitForTimeout(150);
  await shot('4-mark');
  check(await until(page, async () => (await lit(page)) === 1), `${name}: then the ${id === 'ur-alif-madd' ? 'madd' : 'loop'} finishes it`);
  if (!practice) {
    check(await far(), `${name}: the page goes back`);
    await page.waitForTimeout(1800);
    await shot('5-next');
    for (const b of body) { await draw(page, b); await page.waitForTimeout(100); }
    await near();
    await draw(page, mark);
    check(await until(page, () => page.evaluate(() => document.querySelectorAll('#rounds .done').length === 2 || document.getElementById('area').hidden)), `${name}: round 2, in one stroke`);
  }
  const rescues = await page.evaluate(() => JSON.parse(localStorage.getItem('td.rescues') ?? '[]').length);
  check(errors.length === 0 && rescues === 0, `${name}: no errors, no rescues ${errors.join(' ')}`);
  await page.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await playwright[WEBKIT ? 'webkit' : 'chromium'].launch();
  const jobs = RUNS.flatMap((r) => [[r, false], [r, true]]);
  while (jobs.length) await Promise.all(jobs.splice(0, 3).map(([r, practice]) => run(browser, base, r, practice).catch((e) => check(false, `${r.id} ${r.size} ${practice}: ${e.message}`))));
  await browser.close();
  server.close();
  console.log(`${results.filter(Boolean).length} of ${results.length} passed`);
  process.exit(results.every(Boolean) ? 0 : 1);
})();
