// The clay overhaul (PR C, PR D): screenshots of every screen the overhaul
// touches, at 1280 x 800 (the installed Galaxy Tab), to compare with the
// mock-up (docs/mockups/overhaul-dec16.jpg) before and after. Dev only: not
// part of `npm test`, never loaded by the app; it needs a computer that already
// has Playwright.
//
//   node tools/clay-shots.cjs <prefix> [only,these]   writes docs/screenshots/clay-overhaul/<prefix>-<screen>.jpg
//
// Screens: door, home, board-abc, board-num, board-urdu, page1/2/3 for A, the
// takhti pages for ب, the picture words, the games shelf and every game.

const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { openFromHome, tapTarget } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(ROOT, 'docs', 'screenshots', 'clay-overhaul');
const PREFIX = process.argv[2] || 'after';
const ONLY = process.argv[3] ? process.argv[3].split(',') : null;
const SIZE = process.argv.includes('--phone') ? [667, 375] : [1280, 800];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// Made-up children. Sara has some stars, and A due today.
const KIDS = [
  { id: 'c1', name: 'Sara', sayAs: '', animal: 'cat', color: '#E53935' },
  { id: 'c2', name: 'Ali', sayAs: '', animal: 'owl', color: '#1E88E5' },
];
const STARS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', '0', '1', '2', '3', 'ur-alif', 'ur-be', 'ur-pe'];
const DUE = { enrolled: true, letters: { I: { step: 0, due: '2026-01-01' }, 4: { step: 0, due: '2026-01-01' }, 'ur-te': { step: 0, due: '2026-01-01' } }, graduated: [] };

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

async function open(browser, base, url, { kids = KIDS.slice(0, 1) } = {}) {
  const page = await browser.newPage({ viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: 1, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.goto(`${base}viewport.html`);
  await page.evaluate(([kids, day, stars, due]) => {
    localStorage.clear();
    localStorage.setItem('td.children', JSON.stringify({ next: 3, list: kids }));
    localStorage.setItem('td.current', 'c1');
    localStorage.setItem('td.migration', 'done');
    localStorage.setItem('td.welcomed', 'yes');
    localStorage.setItem('td.lastVisit', day);
    localStorage.setItem('td.child.c1.lastVisit', day);
    localStorage.setItem('td.a2hsSeen', 'yes');
    localStorage.setItem('td.child.c1.stars', JSON.stringify(stars));
    localStorage.setItem('td.child.c1.reviews', JSON.stringify(due));
  }, [kids, today(), STARS, DUE]);
  await page.goto(`${base}index.html${url}`);
  await page.waitForTimeout(1800);
  return { page, errors };
}

async function draw(page, pts, stepMs = 4) {
  await page.evaluate(async ({ pts, stepMs }) => {
    const el = document.getElementById('area');
    const r = el.getBoundingClientRect();
    const ev = (type, [x, y]) => el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: r.left + x, clientY: r.top + y, bubbles: true, buttons: type === 'pointerup' ? 0 : 1 }));
    ev('pointerdown', pts[0]);
    for (const p of pts.slice(1)) { ev('pointermove', p); await new Promise((res) => setTimeout(res, stepMs)); }
    ev('pointerup', pts[pts.length - 1]);
  }, { pts, stepMs });
}
const letterPx = (page) => page.evaluate(async () => {
  const R = await import('/src/render.js');
  const p = document.getElementById('area').practicePage;
  const px = R.letterToPx(p.layout, p.offset);
  return p.letters.map((c) => c.strokes.map((s) => ({ kind: s.kind, pts: s.points.map(px) })));
});
const tryOf = (s) => (s.kind === 'line' ? s.pts : [s.pts[Math.floor(s.pts.length / 2)]]);
const lit = (page) => page.evaluate(() => [...document.querySelectorAll('#rounds .rl')].map((e) => (e.classList.contains('done') ? 'done' : e.classList.contains('now') ? 'now' : 'next')).join(','));
async function until(page, fn, ms = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await fn()) return true; await page.waitForTimeout(200); }
  return false;
}
async function writeLetter(page) {
  for (const letter of await letterPx(page)) for (const s of letter) { await draw(page, tryOf(s)); await page.waitForTimeout(650); }
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const want = (n) => !ONLY || ONLY.some((k) => n.startsWith(k));
  const tag = SIZE[0] === 1280 ? '' : `-${SIZE.join('x')}`;
  const shot = (page, n) => page.screenshot({ path: path.join(SHOTS, `${PREFIX}-${n}${tag}.jpg`), type: 'jpeg', quality: 80 });
  const report = (n, ok, errors) => console.log(`${ok && !errors.length ? 'ok  ' : 'FAIL'} ${n}${errors.length ? ` ${errors}` : ''}`);

  if (want('door')) {
    const { page, errors } = await open(browser, base, '?door=1', { kids: KIDS });
    await shot(page, 'door');
    report('door', true, errors);
    await page.close();
  }
  if (want('home')) {
    const { page, errors } = await open(browser, base, '', { kids: KIDS });
    await page.click('.kid-tile[aria-label="Sara"]');
    await page.waitForTimeout(2600);
    await shot(page, 'home');
    report('home', true, errors);
    await page.close();
  }
  for (const book of ['abc', 'num', 'urdu', 'name']) {
    if (!want(`board-${book}`)) continue;
    const { page, errors } = await open(browser, base, '');
    const ok = await openFromHome(page, book);
    await page.waitForTimeout(900);
    await shot(page, `board-${book}`);
    report(`board-${book}`, ok, errors);
    await page.close();
  }
  for (const [id, name] of [['A', 'pages-A'], ['ur-be', 'pages-be']]) {
    if (!want(name)) continue;
    const { page, errors } = await open(browser, base, `?practice=${id}`);
    await page.waitForTimeout(2600);
    await shot(page, `${name}-1`);
    await writeLetter(page);
    await until(page, async () => (await lit(page)) === 'done,now,next', 8000);
    await page.waitForTimeout(1500);
    await shot(page, `${name}-2`);
    await writeLetter(page);
    await until(page, async () => (await lit(page)) === 'done,done,now', 8000);
    await page.waitForTimeout(1500);
    await shot(page, `${name}-3`);
    report(name, (await lit(page)) === 'done,done,now', errors);
    await page.close();
  }
  // PR C (C5): the eraser (A, the blackboard) and the cloth (ب, the takhti).
  // Page 1: one good stroke and a stray one, then a wipe: the ink goes, the
  // letter is back at its first stroke. Page 2: a stray stroke, a wipe: no
  // "try again", the stars unchanged, an 'erase' entry in the log, no miss.
  for (const [id, name] of [['A', 'wipe-A'], ['ur-be', 'wipe-be']]) {
    if (!want(name)) continue;
    const { page, errors } = await open(browser, base, `?practice=${id}`);
    await page.waitForTimeout(2600);
    const inked = () => page.evaluate(() => {
      const c = document.getElementById('ink');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 16) if (d[i] > 40) n += 1;
      return n;
    });
    const log = () => page.evaluate(() => JSON.parse(localStorage.getItem('td.child.c1.attempts') || '[]'));
    const strokes = (await letterPx(page))[0];
    await draw(page, tryOf(strokes[0]));
    await page.waitForTimeout(700);
    const p0 = strokes[0].pts;
    await draw(page, [[p0[0][0] + 160, p0[0][1] + 40], [p0[0][0] + 220, p0[0][1] + 120]]); // a stray stroke
    await page.waitForTimeout(900);
    const before = await inked();
    const enabled = await page.evaluate(() => !document.getElementById('erase').disabled && !document.getElementById('erase').hidden);
    await page.evaluate(() => document.getElementById('erase').click());
    await page.waitForTimeout(220);
    await shot(page, `${name}-1-wiping`);
    await page.waitForTimeout(900);
    const after = await inked();
    const off = await page.evaluate(() => document.getElementById('erase').disabled);
    const back = await page.evaluate(() => JSON.parse(localStorage.getItem('td.child.c1.attempts') || '[]').filter((e) => e.type === 'erase').length);
    const ok1 = enabled && before > 0 && after === 0 && off && back === 1;
    console.log(`     page 1: ink ${before} -> ${after}, erase on before ${enabled}, off after ${off}, erase entries ${back}`);
    // Page 1 again from its first stroke: the whole letter, then page 2.
    await writeLetter(page);
    await until(page, async () => (await lit(page)) === 'done,now,next', 8000);
    await page.waitForTimeout(1200);
    await draw(page, [[640, 300], [700, 380], [760, 300]]);
    await page.waitForTimeout(400);
    await page.evaluate(() => document.getElementById('erase').click());
    await page.waitForTimeout(220);
    await shot(page, `${name}-2-wiping`);
    await page.waitForTimeout(3500); // longer than CHECK.idleMs: nothing is checked
    const after2 = await inked();
    const entries = await log();
    const misses = entries.filter((e) => e.type === 'practice' && e.ok === false).length;
    const note = await page.evaluate(() => document.getElementById('note')?.classList.contains('on') && document.getElementById('note').textContent);
    const ok2 = after2 === 0 && misses === 0 && (await lit(page)) === 'done,now,next' && !note;
    console.log(`     page 2: ink -> ${after2}, misses ${misses}, stars ${await lit(page)}, note ${note || 'none'}`);
    await shot(page, `${name}-2-after`);
    report(name, ok1 && ok2, errors);
    await page.close();
  }
  if (want('words')) {
    // The find scene after a letter: ?scene=H opens H's picture words straight away.
    const { page, errors } = await open(browser, base, '?scene=H');
    await page.waitForTimeout(1500);
    await shot(page, 'words-H');
    // PR D (D1): tap every tile in turn: a right one glows and flies into its
    // shadow on the tag, a wrong one wiggles and shows its word; at the end the
    // tag comes to the middle with all three pictures.
    const n = await page.evaluate(() => document.querySelectorAll('.wt-tile').length);
    // Watch the tag as it happens: the scene may end and go back to the board before the last look.
    await page.evaluate(() => {
      window.__words = { got: 0, show: false };
      const look = () => {
        window.__words.got = Math.max(window.__words.got, document.querySelectorAll('.sc-card .sc-slot.got').length);
        if (document.querySelector('.sc-card.show')) window.__words.show = true;
      };
      new MutationObserver(look).observe(document.body, { subtree: true, attributes: true, childList: true });
    });
    let shown = false;
    for (let i = 0; i < n && !shown; i++) {
      await page.evaluate((i) => document.querySelectorAll('.wt-tile')[i]?.click(), i);
      if (i === 1) { await page.waitForTimeout(500); await shot(page, 'words-H-tapped'); }
      shown = await page.waitForFunction(() => window.__words.show, null, { timeout: 2400 }).then(() => true, () => false);
    }
    if (shown) await page.waitForTimeout(700);
    const end = await page.evaluate(() => window.__words);
    await shot(page, 'words-H-done');
    console.log(`     ${n} tiles, ${end.got} found, tag in the middle: ${end.show}`);
    report('words', n === 6 && end.got === 3 && end.show, errors);
    await page.close();
  }
  if (want('games')) {
    const { page, errors } = await open(browser, base, '');
    const ok = await openFromHome(page, 'games');
    await page.waitForTimeout(800);
    await shot(page, 'games-shelf');
    report('games-shelf', ok, errors);
    const kinds = await page.evaluate(() => [...document.querySelectorAll('.pic [data-target]')].map((e) => e.dataset.target));
    await page.close();
    for (const kind of kinds) {
      const p = await open(browser, base, '');
      await openFromHome(p.page, 'games');
      await tapTarget(p.page, kind);
      await p.page.waitForTimeout(700);
      await shot(p.page, `games-${kind}`);
      const sets = await p.page.evaluate(() => [...document.querySelectorAll('.gm-tile[data-game]:not(.locked)')].map((e) => e.dataset.game));
      report(`games ${kind} (${sets.join(' ')})`, true, p.errors);
      await p.page.close();
      // PR D: every open set of the kind, each from its menu.
      for (const set of sets) {
        const q = await open(browser, base, '');
        await openFromHome(q.page, 'games');
        await tapTarget(q.page, kind);
        await q.page.waitForTimeout(600);
        await q.page.evaluate((g) => document.querySelector(`.gm-tile[data-game="${g}"]`).click(), set);
        await q.page.waitForTimeout(2600);
        if (kind === 'memory') { // turn one card over, to show a face
          const c = await q.page.evaluate(() => { const r = document.querySelector('.mm-card').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
          await q.page.touchscreen.tap(c[0], c[1]);
          await q.page.waitForTimeout(700);
        }
        await shot(q.page, `game-${kind}-${set}`);
        report(`game ${kind} ${set}`, !q.errors.length, q.errors);
        await q.page.close();
      }
    }
  }
  await browser.close();
  server.close();
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
