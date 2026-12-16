// tools/practice-checks.cjs — browser checks for the practice pages (src/practice-pages.js).
// Run: node tools/practice-checks.cjs            (all checks)
//      node tools/practice-checks.cjs --quick    (the tablet only)
// Not part of npm test (it needs Chromium; Playwright is pre-installed where it runs).
// Screenshots go to docs/screenshots/practice-pages/.
//
// It serves the app from this folder, plays a made-up child ("Mira"), and draws
// with touch pointer events, on the tablet (1280 x 800, and 1280 x 626 with
// Chrome's bars) and on a phone held sideways (667 x 375, touch). It checks:
//   1. page 3: strokes written anywhere (inside the lines, above, below, across
//      them, near the edges) all stay where she drew them; undo takes only the last;
//   2. the layout (lines, model) never moves while she writes;
//   3. nothing resets or moves on by itself: a finished page stays until next;
//   4. "show me" on page 1 draws the page's own letter from its first stroke, on
//      the layer under her ink, never over her strokes, and clears itself;
//   5. a change of screen size (1280 x 800 -> 1280 x 626 -> back) keeps every
//      stroke, in the same place relative to the lines;
//   6. her name's three pages, an Urdu letter's page 3 band, and her name's review;
//   7. (Slice A2) the clay boards: the blackboard for letters, numbers and her
//      name, the takhti for Urdu; the picture never stretched, its frame on
//      screen, the page inside its writing surface, the board's colours. And
//      screenshots of pages 1-3 of A, 3, her name and ب at 1280 x 800,
//      1280 x 626 and a phone (844 x 390) in docs/screenshots/clay-boards/
//      (--boards: only these).
// Every check fails if the stuck-screen safety net (src/rescue.js) fires.

const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(ROOT, 'docs', 'screenshots', 'practice-pages');
const NAME = 'Mira'; // made up
const TABLET = [1280, 800];
const TABLET_BARS = [1280, 626];
const PHONE = [667, 375];
const PHONE_WIDE = [844, 390]; // a phone held sideways (Slice A2's screenshots)
const BOARD_SHOTS = path.join(ROOT, 'docs', 'screenshots', 'clay-boards');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };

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

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail && !ok ? `  (${detail})` : ''}`);
}

async function openApp(browser, base, url, [w, h], seed = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: w < 1000 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.goto(`${base}viewport.html`);
  await page.evaluate(([name, seed]) => {
    localStorage.clear();
    localStorage.setItem('td.children', JSON.stringify({ next: 2, list: [{ id: 'c1', name, sayAs: '', animal: 'cat', color: '#E53935' }] }));
    localStorage.setItem('td.current', 'c1');
    localStorage.setItem('td.migration', 'done');
    localStorage.setItem('td.welcomed', 'yes');
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
  }, [NAME, seed]);
  await page.goto(`${base}index.html${url}`);
  await page.waitForTimeout(2000);
  return { page, errors };
}

// A stroke (area px) with touch pointer events; one point is a tap.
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
const line = ([x0, y0], [x1, y1], n = 24) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
const tap = (page, sel) => page.evaluate((sel) => document.querySelector(sel).click(), sel);
const visible = (page, sel) => page.evaluate((sel) => { const el = document.querySelector(sel); return !!el && !el.hidden; }, sel);
const rescues = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('td.rescues') || '[]'));
const lit = (page) => page.evaluate(() => [...document.querySelectorAll('#rounds .rl')].map((e) => (e.classList.contains('done') ? 'done' : e.classList.contains('now') ? 'now' : 'next')).join(','));
async function until(page, fn, ms = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await fn()) return true; await page.waitForTimeout(200); }
  return false;
}

// Her ink at area px [x, y]: is any pixel within r px lit?
const inkAt = (page, pts, r = 3) => page.evaluate(({ pts, r }) => {
  const c = document.getElementById('ink');
  const k = c.width / c.clientWidth;
  const g = c.getContext('2d');
  return pts.map(([x, y]) => {
    const d = g.getImageData(Math.round((x - r) * k), Math.round((y - r) * k), Math.max(1, Math.round(2 * r * k)), Math.max(1, Math.round(2 * r * k))).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 60) return true;
    return false;
  });
}, { pts, r });
// The guide layer as it is drawn: every line's ends, the model card, any other box.
const guide = (page) => page.evaluate(() => {
  const svg = document.getElementById('lines');
  const num = (el, a) => Number(Number(el.getAttribute(a)).toFixed(2));
  return {
    lines: [...svg.querySelectorAll(':scope > line')].map((l) => ({ x1: num(l, 'x1'), x2: num(l, 'x2'), y: num(l, 'y1'), at: Number(l.getAttribute('data-y')), color: l.getAttribute('stroke') })),
    card: (() => { const r = svg.querySelector('.model-card rect'); return r ? { x: num(r, 'x'), y: num(r, 'y'), w: num(r, 'width'), h: num(r, 'height') } : null; })(),
    boxes: svg.querySelectorAll(':scope > rect:not(.paper-board)').length + svg.querySelectorAll(':scope > g:not(.model-card) rect').length, // the paper board is the one rect allowed
    ghost: svg.querySelectorAll('.copy-ghost').length,
  };
});
// Area px of the page's letters, as the page has laid them out now (Slice A2:
// src/practice-pages.js keeps { layout, offset, letters } on #area for these checks).
const letterPx = (page) => page.evaluate(async () => {
  const R = await import('/src/render.js');
  const p = document.getElementById('area').practicePage;
  const px = R.letterToPx(p.layout, p.offset);
  return p.letters.map((c) => c.strokes.map((s) => ({ kind: s.kind, pts: s.points.map(px) })));
});
const tryOf = (s) => (s.kind === 'line' ? s.pts : [s.pts[Math.floor(s.pts.length / 2)]]);

// Trace page 1, letter by letter (waiting for each stroke's start dot).
async function tracePage1(page, strokes) {
  for (const letter of strokes) {
    for (const s of letter) {
      await draw(page, tryOf(s));
      await page.waitForTimeout(700);
    }
    await page.waitForTimeout(500);
  }
}

// ---- 1-5: a letter's three pages, on one screen size ----
async function letterPages(browser, base, screen, id, { shots = false } = {}) {
  const tag = `${id} ${screen.join('x')}`;
  const { page, errors } = await openApp(browser, base, `?practice=${id}`, screen);
  const shot = (n) => (shots ? page.screenshot({ path: path.join(SHOTS, `${screen.join('x')}-${id}-${n}.png`) }) : null);
  const strokes = await letterPx(page);
  await page.waitForTimeout(2500); // Jugnu's flight over the first stroke

  // Page 1: her first stroke, then "show me".
  check(`${tag} page 1: show me and undo show, done does not`, await visible(page, '#showme') && !(await visible(page, '#done')));
  await draw(page, tryOf(strokes[0][0]));
  await page.waitForTimeout(1500);
  const firstMid = strokes[0][0].pts[Math.floor(strokes[0][0].pts.length / 2)];
  const order = await page.evaluate(() => [...document.getElementById('area').children].map((e) => e.id));
  check(`${tag} show me: its layer (#demo) is under her ink`, order.indexOf('demo') >= 0 && order.indexOf('demo') < order.indexOf('ink'), order.join(' '));
  await tap(page, '#showme');
  await page.waitForTimeout(600);
  const during = await page.evaluate(() => ({
    trails: [...document.querySelectorAll('#demo polyline')].map((p) => p.getAttribute('points').split(' ').map((q) => q.split(',').map(Number))),
    over: document.querySelectorAll('#fx *').length,
  }));
  const start = strokes[0][0].pts[0];
  const first = during.trails[0]?.[0];
  check(`${tag} show me on page 1: Jugnu draws this page's letter from its first stroke`, !!first && Math.hypot(first[0] - start[0], first[1] - start[1]) < 4, `${JSON.stringify(first)} vs ${JSON.stringify(start)}`);
  check(`${tag} show me: nothing is drawn on the layer over her ink`, during.over === 0, String(during.over));
  check(`${tag} show me: her stroke is still there while he draws`, (await inkAt(page, [firstMid])).every(Boolean));
  await shot('1-show-me');
  const cleared = await until(page, () => page.evaluate(() => document.querySelectorAll('#demo polyline').length === 0), 20000);
  check(`${tag} show me: the trail clears itself when he has finished`, cleared);
  check(`${tag} show me: her stroke is still there after`, (await inkAt(page, [firstMid])).every(Boolean));
  await page.waitForTimeout(800);
  // The rest of page 1.
  await tracePage1(page, [strokes[0].slice(1)]);
  const done1 = await until(page, () => visible(page, '#nextpage'), 15000);
  check(`${tag} page 1 traced: the next tile shows`, done1);
  const inkPage1 = strokes[0].filter((s) => s.kind === 'line').map((s) => s.pts[Math.floor(s.pts.length / 2)]);
  await page.waitForTimeout(8000);
  check(`${tag} page 1 done: after 8 s it is still page 1, her strokes still there, next still waiting`,
    (await lit(page)) === 'done,next,next' && (await visible(page, '#nextpage')) && (await inkAt(page, inkPage1)).every(Boolean), await lit(page));
  await shot('2-page1-done');

  // Page 2: the faint guide; a part does not finish it, the rest does.
  await tap(page, '#nextpage');
  await page.waitForTimeout(1500);
  const g2 = await guide(page);
  check(`${tag} page 2: a faint dotted guide, no boxes`, g2.ghost > 0 && g2.boxes === 0, JSON.stringify(g2));
  await draw(page, tryOf(strokes[0][0]));
  await page.waitForTimeout(1200);
  check(`${tag} page 2: one stroke of the letter does not finish it (no popup, nothing else)`, !(await visible(page, '#nextpage')) && (await page.evaluate(() => document.getElementById('note').classList.contains('on'))) === false);
  for (const s of strokes[0].slice(1)) { await draw(page, tryOf(s)); await page.waitForTimeout(400); }
  const done2 = await until(page, () => visible(page, '#nextpage'), 5000);
  check(`${tag} page 2: her ink over the guide finishes it`, done2);
  await shot('3-page2-done');

  // Page 3: lines and the model only.
  await tap(page, '#nextpage');
  await page.waitForTimeout(1500);
  const g3 = await guide(page);
  check(`${tag} page 3: the writing lines and a model above them, no boxes or frames, no guide`,
    g3.card !== null && g3.boxes === 0 && g3.ghost === 0 && g3.lines.length >= 2 && g3.lines.every((l) => l.y > g3.card.y + g3.card.h), JSON.stringify(g3));
  check(`${tag} page 3: done shows, show me does not`, (await visible(page, '#done')) && !(await visible(page, '#showme')));
  const [w, h] = screen;
  const sky = g3.lines[0].y;
  const base3 = g3.lines.find((l) => l.at === 1).y;
  const left = g3.lines[0].x1;
  const right = g3.lines[0].x2;
  const mid = (left + right) / 2;
  const free = [
    line([mid - 80, sky + 20], [mid - 20, base3 - 10]),          // inside the lines
    line([mid + 20, sky - 60], [mid + 120, sky - 30]),            // above the top line
    line([mid - 120, base3 + 30], [mid + 60, base3 + 50]),        // below the baseline
    line([mid + 160, sky - 40], [mid + 170, base3 + 40]),         // across every line
    line([Math.max(left - 10, 150), base3 - 30], [Math.max(left - 10, 150) + 40, base3 - 60]), // near the left end
    line([right - 20, sky + 30], [Math.min(w - 20, right + 10), sky + 80]),                     // near the right end
    [[mid - 60, sky - 40]],                                       // a dot (clear of the others on every screen)
  ];
  for (const s of free) {
    await draw(page, s);
    await page.waitForTimeout(300);
    const now = await guide(page);
    if (JSON.stringify(now) !== JSON.stringify(g3)) { check(`${tag} page 3: the layout never moves while she writes`, false, JSON.stringify(now)); break; }
  }
  check(`${tag} page 3: the layout never moves while she writes`, JSON.stringify(await guide(page)) === JSON.stringify(g3));
  const probes = free.map((s) => s[Math.floor(s.length / 2)]);
  check(`${tag} page 3: every stroke stays where she drew it, inside and outside the lines`, (await inkAt(page, probes)).every(Boolean), JSON.stringify(await inkAt(page, probes)));
  await page.waitForTimeout(9000);
  check(`${tag} page 3: 9 s later nothing has reset, faded or moved on`,
    (await inkAt(page, probes)).every(Boolean) && JSON.stringify(await guide(page)) === JSON.stringify(g3) && (await lit(page)) === 'done,done,now' && (await visible(page, '#done')));
  await shot('4-page3-written');
  // Undo: the last stroke only.
  await tap(page, '#undo');
  await page.waitForTimeout(400);
  const afterUndo = await inkAt(page, probes);
  check(`${tag} page 3: undo takes away her last stroke only`, afterUndo.slice(0, -1).every(Boolean) && afterUndo.at(-1) === false, JSON.stringify(afterUndo));
  await draw(page, free.at(-1));
  await page.waitForTimeout(300);
  // Done: a star, and she stays on her page.
  await tap(page, '#done');
  await page.waitForTimeout(1200);
  const starred = await page.evaluate(() => !!document.querySelector('.page-star'));
  check(`${tag} page 3 done: a star, the next tile, her strokes all there`, starred && (await visible(page, '#nextpage')) && (await inkAt(page, probes)).every(Boolean));
  await page.waitForTimeout(8000);
  check(`${tag} page 3 done: 8 s later she is still on her finished page`, (await lit(page)) === 'done,done,done' && (await inkAt(page, probes)).every(Boolean) && (await visible(page, '#nextpage')));
  await shot('5-page3-done');
  const pages = await page.evaluate(() => JSON.parse(localStorage.getItem('td.child.c1.pages') || '{}'));
  check(`${tag} page 3 done: the page counts for her sticker`, Object.values(pages).some((n) => n >= 1), JSON.stringify(pages));
  // Next: a fresh page 1.
  await tap(page, '#nextpage');
  await page.waitForTimeout(1500);
  check(`${tag} next after page 3: a fresh page 1`, (await lit(page)) === 'now,next,next' && (await inkAt(page, probes)).every((x) => !x));
  const r = await rescues(page);
  check(`${tag}: no page errors, no rescue`, errors.length === 0 && r.length === 0, `${errors.join('; ')} ${JSON.stringify(r)}`);
  await page.close();
}

// ---- 5: a change of screen size keeps every stroke in place on the lines ----
async function resizeCheck(browser, base, id) {
  const { page, errors } = await openApp(browser, base, `?practice=${id}`, TABLET);
  // Straight to page 3: trace page 1, cover page 2.
  const strokes = await letterPx(page);
  await page.waitForTimeout(2500);
  await tracePage1(page, strokes);
  await until(page, () => visible(page, '#nextpage'), 15000);
  await tap(page, '#nextpage');
  await page.waitForTimeout(1200);
  for (const s of strokes[0]) { await draw(page, tryOf(s)); await page.waitForTimeout(300); }
  await until(page, () => visible(page, '#nextpage'), 5000);
  await tap(page, '#nextpage');
  await page.waitForTimeout(1200);
  const g0 = await guide(page);
  const sky = g0.lines[0].y;
  const grass = g0.lines.find((l) => l.at === 1).y;
  const x0 = g0.lines[0].x1;
  const free = [
    line([500, sky + 30], [560, grass - 20]),
    line([700, sky - 50], [820, sky - 20]),
    line([400, grass + 40], [600, grass + 60]),
    line([900, sky - 30], [910, grass + 30]),
  ];
  for (const s of free) { await draw(page, s); await page.waitForTimeout(250); }
  const probes = free.map((s) => s[Math.floor(s.length / 2)]);
  // Where a point is, relative to the lines: across, in units from the lines' left end; down, from the sky line.
  const rel = (g, [x, y]) => {
    const s0 = g.lines[0].y; const s1 = g.lines.find((l) => l.at === 1).y; const u = s1 - s0;
    return [(x - g.lines[0].x1) / u, (y - s0) / u];
  };
  const abs = (g, [rx, ry]) => {
    const s0 = g.lines[0].y; const s1 = g.lines.find((l) => l.at === 1).y; const u = s1 - s0;
    return [g.lines[0].x1 + rx * u, s0 + ry * u];
  };
  const relProbes = probes.map((p) => rel(g0, p));
  await page.setViewportSize({ width: TABLET_BARS[0], height: TABLET_BARS[1] });
  await page.waitForTimeout(800);
  const g1 = await guide(page);
  const moved = relProbes.map((p) => abs(g1, p));
  const small = await inkAt(page, moved, 3);
  check(`page 3 ${id}: 1280x800 -> 1280x626: every stroke is still there, in the same place on the lines`, small.every(Boolean) && g1.card !== null, JSON.stringify({ small, moved, g1: g1.lines.slice(0, 1) }));
  await page.screenshot({ path: path.join(SHOTS, `resize-${id}-1280x626.png`) });
  await page.setViewportSize({ width: TABLET[0], height: TABLET[1] });
  await page.waitForTimeout(800);
  const g2 = await guide(page);
  check(`page 3 ${id}: back to 1280x800: the page and every stroke exactly as before`, JSON.stringify(g2) === JSON.stringify(g0) && (await inkAt(page, probes)).every(Boolean), JSON.stringify(g2.lines.slice(0, 1)));
  // Rotated upright and back (the turn picture covers it meanwhile).
  await page.setViewportSize({ width: 800, height: 1280 });
  await page.waitForTimeout(600);
  await page.setViewportSize({ width: TABLET[0], height: TABLET[1] });
  await page.waitForTimeout(800);
  check(`page 3 ${id}: turned upright and back: every stroke still there`, JSON.stringify(await guide(page)) === JSON.stringify(g0) && (await inkAt(page, probes)).every(Boolean));
  void x0;
  check(`page 3 ${id} resize: no page errors`, errors.length === 0, errors.join('; '));
  await page.close();
}

// ---- 6: her name's pages ----
async function namePages(browser, base, screen) {
  const tag = `name ${screen.join('x')}`;
  const { page, errors } = await openApp(browser, base, '?practice=name', screen);
  const letters = [...NAME];
  const strokes = await letterPx(page);
  await page.waitForTimeout(2500);
  // Show me on page 1: the whole name, from its first stroke.
  await tap(page, '#showme');
  await page.waitForTimeout(500);
  const first = await page.evaluate(() => document.querySelector('#demo polyline')?.getAttribute('points').split(' ')[0].split(',').map(Number));
  const start = strokes[0][0].pts[0];
  check(`${tag} show me on page 1: from her name's first stroke`, !!first && Math.hypot(first[0] - start[0], first[1] - start[1]) < 4, `${first} vs ${start}`);
  await until(page, () => page.evaluate(() => document.querySelectorAll('#demo polyline').length === 0), 30000);
  await page.waitForTimeout(600);
  await tracePage1(page, strokes);
  check(`${tag} page 1 traced`, await until(page, () => visible(page, '#nextpage'), 15000));
  await tap(page, '#nextpage');
  await page.waitForTimeout(1200);
  for (const l of strokes) for (const s of l) { await draw(page, tryOf(s)); await page.waitForTimeout(150); }
  check(`${tag} page 2 covered`, await until(page, () => visible(page, '#nextpage'), 5000));
  await tap(page, '#nextpage');
  await page.waitForTimeout(1200);
  const g = await guide(page);
  check(`${tag} page 3: lines and the name's model, no boxes`, g.card !== null && g.boxes === 0 && g.ghost === 0, JSON.stringify(g));
  const sky = g.lines[0].y;
  const grass = g.lines.find((l) => l.at === 1).y;
  const mid = (g.lines[0].x1 + g.lines[0].x2) / 2;
  const free = [line([mid - 150, sky + 10], [mid - 140, grass]), line([mid - 100, grass - 20], [mid + 100, grass - 40]), line([mid, grass + 20], [mid + 200, sky - 20])];
  for (const s of free) { await draw(page, s); await page.waitForTimeout(250); }
  const probes = free.map((s) => s[Math.floor(s.length / 2)]);
  check(`${tag} page 3: the layout never moves and her strokes stay`, JSON.stringify(await guide(page)) === JSON.stringify(g) && (await inkAt(page, probes)).every(Boolean));
  await tap(page, '#done');
  await page.waitForTimeout(6000);
  check(`${tag} page 3 done: she stays on her page`, (await visible(page, '#nextpage')) && (await inkAt(page, probes)).every(Boolean));
  await page.screenshot({ path: path.join(SHOTS, `${screen.join('x')}-name-page3-done.png`) });
  const r = await rescues(page);
  check(`${tag}: no page errors, no rescue`, errors.length === 0 && r.length === 0, `${errors.join('; ')} ${JSON.stringify(r)}`);
  await page.close();
}

// Her name's review: free writing, never judged; done, a star, then next.
async function nameReview(browser, base) {
  const { page, errors } = await openApp(browser, base, '?debug=1&char=name&review=1', TABLET, { 'td.child.c1.stars': JSON.stringify(['name']) });
  await page.waitForTimeout(800);
  const g = await guide(page);
  check('name review: the writing lines and her name\'s model, no boxes', g.card !== null && g.boxes === 0 && (await visible(page, '#done')), JSON.stringify(g));
  const sky = g.lines[0].y;
  const grass = g.lines.find((l) => l.at === 1).y;
  const free = [line([400, sky + 10], [420, grass]), line([600, grass + 40], [700, sky - 30])];
  for (const s of free) { await draw(page, s); await page.waitForTimeout(250); }
  await page.waitForTimeout(5000);
  const probes = free.map((s) => s[Math.floor(s.length / 2)]);
  check('name review: nothing is judged; 5 s later her strokes are all there', (await inkAt(page, probes)).every(Boolean) && (await page.evaluate(() => document.getElementById('note').classList.contains('on'))) === false);
  await page.screenshot({ path: path.join(SHOTS, 'name-review.png') });
  await tap(page, '#done');
  await page.waitForTimeout(4000);
  check('name review done: a star, and she stays until next', (await page.evaluate(() => !!document.querySelector('.page-star'))) && (await visible(page, '#nextpage')) && (await inkAt(page, probes)).every(Boolean));
  await tap(page, '#nextpage');
  const left = await until(page, () => page.evaluate(() => document.getElementById('area').hidden), 5000);
  check('name review: next ends it', left && errors.length === 0, errors.join('; '));
  await page.close();
}

// An Urdu letter's page 3: her workbook's two-line band.
async function urduPage3(browser, base) {
  const id = 'ur-alif-madd';
  const { page, errors } = await openApp(browser, base, `?practice=${id}`, TABLET);
  const strokes = await letterPx(page);
  await page.waitForTimeout(2500);
  await tracePage1(page, strokes);
  const one = await until(page, () => visible(page, '#nextpage'), 15000);
  await tap(page, '#nextpage');
  await page.waitForTimeout(1200);
  for (const s of strokes[0]) { await draw(page, tryOf(s)); await page.waitForTimeout(300); }
  const two = await until(page, () => visible(page, '#nextpage'), 5000);
  await tap(page, '#nextpage');
  await page.waitForTimeout(1200);
  const g = await guide(page);
  check('آ: pages 1 and 2 finish (the madd tapped on page 1)', one && two);
  check('آ page 3: the band\'s two lines (top and baseline, soft brown on the takhti) and the model', JSON.stringify(g.lines.map((l) => l.at)) === JSON.stringify([0, 1]) && g.card !== null && g.boxes === 0, JSON.stringify(g));
  await page.screenshot({ path: path.join(SHOTS, 'urdu-alif-madd-page3.png') });
  check('آ: no page errors', errors.length === 0, errors.join('; '));
  await page.close();
}

// The buttons on each screen size: never on top of each other, each at least 88 px.
async function buttons(browser, base, screen) {
  const { page } = await openApp(browser, base, '?practice=A', screen);
  const boxes = await page.evaluate(() => ['home', 'back', 'undo', 'showme', 'done', 'music'].map((id) => {
    const el = document.getElementById(id);
    if (!el || el.hidden) return null;
    const r = el.getBoundingClientRect();
    return { id, x0: r.left, x1: r.right, y0: r.top, y1: r.bottom };
  }).filter(Boolean));
  const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  const pairs = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => overlap(a, b)).map((b) => `${a.id}/${b.id}`));
  check(`buttons ${screen.join('x')} page 1: none on top of another, all at least 88 px`, pairs.length === 0 && boxes.every((b) => b.x1 - b.x0 >= 88 && b.y1 - b.y0 >= 88), pairs.join(' ') + JSON.stringify(boxes));
  await page.close();
}

// ---- 7: the clay boards (Slice A2) ----
// What the board looks like now: its picture's box and natural shape, the
// surface (from src/board.js), the wall colour and the guide lines.
const boardState = (page) => page.evaluate(async () => {
  const B = await import('/src/board.js');
  const area = document.getElementById('area');
  const img = document.getElementById('board-art');
  const p = area.practicePage;
  if (!img || !p) return null;
  const kind = area.dataset.board;
  const place = B.placeBoard(kind, area.clientWidth, area.clientHeight);
  const r = img.getBoundingClientRect();
  return {
    kind,
    natural: img.naturalWidth / img.naturalHeight,
    shown: r.width / r.height,
    frame: place.frame,
    surface: place.surface,
    screen: [area.clientWidth, area.clientHeight],
    background: getComputedStyle(area).backgroundColor,
  };
});

async function boardChecks(browser, base, screen, id, kind) {
  const tag = `board ${id} ${screen.join('x')}`;
  const { page, errors } = await openApp(browser, base, `?practice=${id}`, screen);
  const shoot = (n) => page.screenshot({ path: path.join(BOARD_SHOTS, `${screen.join('x')}-${id}-page${n}.jpg`), type: 'jpeg', quality: 82 });
  await page.waitForTimeout(1500);
  const b = await boardState(page);
  check(`${tag}: written on the ${kind}`, b?.kind === kind, JSON.stringify(b));
  check(`${tag}: the picture is never stretched`, b && Math.abs(b.natural - b.shown) < 0.01, JSON.stringify(b));
  check(`${tag}: the whole frame is on screen`, b && b.frame.x >= 0 && b.frame.y >= 0 && b.frame.x + b.frame.w <= b.screen[0] + 0.5 && b.frame.y + b.frame.h <= b.screen[1] + 0.5, JSON.stringify(b?.frame));
  const g = await guide(page);
  const s = b.surface;
  const inside = g.lines.every((l) => l.x1 >= s.x - 0.5 && l.x2 <= s.x + s.w + 0.5 && l.y >= s.y - 0.5 && l.y <= s.y + s.h + 0.5);
  check(`${tag}: every writing line is on the writing surface`, inside, JSON.stringify({ s, lines: g.lines }));
  const strokes = await letterPx(page);
  const pts = strokes.flat().flatMap((st) => st.pts);
  const onSurface = pts.every(([x, y]) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h);
  check(`${tag}: the letters are on the writing surface`, onSurface);
  const wantLines = kind === 'chalk' ? ['#F4FAFF', 'rgba(255, 255, 255, 0.6)', '#F7EE9C', '#EBCB97'] : ['#C4A27A', '#A88158'];
  check(`${tag}: the board's own line colours`, g.lines.every((l) => wantLines.includes(l.color)), JSON.stringify(g.lines.map((l) => l.color)));
  await page.waitForTimeout(1500);
  await shoot(1);
  // Page 1 traced, then "show me" on page 2 (its trail is a colour her ink never is).
  await tracePage1(page, strokes);
  check(`${tag}: page 1 traced`, await until(page, () => visible(page, '#nextpage'), 15000));
  await tap(page, '#nextpage');
  await page.waitForTimeout(1500);
  await tap(page, '#showme');
  await page.waitForTimeout(700);
  const trail = await page.evaluate(() => [...document.querySelectorAll('#demo polyline')].map((p) => p.getAttribute('stroke')));
  const inkCore = kind === 'chalk' ? '#FFFCE8' : '#161B36';
  check(`${tag}: page 2 "show me": Jugnu's trail is not her ink's colour`, trail.length > 0 && trail.every((c) => c.toLowerCase() !== inkCore.toLowerCase()), trail.join(' '));
  await page.waitForTimeout(1200);
  await shoot('2-show-me');
  await until(page, () => page.evaluate(() => document.querySelectorAll('#demo polyline').length === 0), 30000);
  for (const st of strokes.flat()) { await draw(page, tryOf(st)); await page.waitForTimeout(200); }
  check(`${tag}: page 2 covered`, await until(page, () => visible(page, '#nextpage'), 5000));
  await shoot(2);
  await tap(page, '#nextpage');
  await page.waitForTimeout(1500);
  const g3 = await guide(page);
  const b3 = await boardState(page);
  check(`${tag}: page 3 lines and model on the writing surface`, g3.card && g3.lines.every((l) => l.x1 >= b3.surface.x - 0.5 && l.x2 <= b3.surface.x + b3.surface.w + 0.5)
    && g3.card.x >= b3.surface.x - 0.5 && g3.card.y >= b3.surface.y - 0.5 && g3.card.x + g3.card.w <= b3.surface.x + b3.surface.w + 0.5, JSON.stringify({ card: g3.card, s: b3.surface }));
  // A few strokes of her own on page 3.
  // Her own copy: page 1's letters, scaled to page 3's lines and centred on them.
  const at = (gg, y) => gg.lines.find((l) => l.at === y).y;
  const k = (at(g3, 1) - at(g3, 0)) / (at(g, 1) - at(g, 0));
  const xs = strokes.flat().flatMap((st) => st.pts.map((q) => q[0]));
  const cx1 = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cx3 = (g3.lines[0].x1 + g3.lines[0].x2) / 2;
  const own = strokes.flat().map((st) => tryOf(st).map(([x, y]) => [cx3 + (x - cx1) * k, at(g3, 0) + (y - at(g, 0)) * k]));
  for (const st of own) { await draw(page, st); await page.waitForTimeout(150); }
  await page.waitForTimeout(600);
  await shoot(3);
  const r = await rescues(page);
  check(`${tag}: no page errors, no rescue`, errors.length === 0 && r.length === 0, `${errors.join('; ')} ${JSON.stringify(r)}`);
  await page.close();
}

async function boards(browser, base) {
  fs.mkdirSync(BOARD_SHOTS, { recursive: true });
  for (const screen of [TABLET, TABLET_BARS, PHONE_WIDE]) {
    await boardChecks(browser, base, screen, 'A', 'chalk');
    await boardChecks(browser, base, screen, '3', 'chalk');
    await boardChecks(browser, base, screen, 'name', 'chalk');
    await boardChecks(browser, base, screen, 'ur-be', 'takhti');
  }
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  try {
    const onlyBoards = process.argv.includes('--boards');
    if (onlyBoards) await boards(browser, base);
    if (!onlyBoards) await letterPages(browser, base, TABLET, 'A', { shots: true });
    if (!onlyBoards) await resizeCheck(browser, base, 'A');
    if (!onlyBoards && !process.argv.includes('--quick')) {
      await letterPages(browser, base, TABLET_BARS, 'M');
      await letterPages(browser, base, PHONE, 'A', { shots: true });
      await namePages(browser, base, TABLET);
      await namePages(browser, base, PHONE);
      await nameReview(browser, base);
      await urduPage3(browser, base);
      for (const s of [TABLET, TABLET_BARS, PHONE, [640, 360]]) await buttons(browser, base, s);
      await boards(browser, base);
    }
  } finally {
    await browser.close();
    server.close();
  }
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
