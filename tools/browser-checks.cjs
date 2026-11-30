// Slice 5P: checks in a real browser (Chrome, through Playwright), for a grown-up
// or Claude to run by hand. Not part of `npm test`, never loaded by the app, and
// it adds no package: it needs a computer that already has Playwright.
//
//   node tools/browser-checks.cjs            the checks, screenshots in tools/shots/
//   node tools/browser-checks.cjs --fuzz-all random strokes on every character (slow)
//
// It serves the app from this folder on a local port, plays a made-up child
// ("Mina"), and draws with touch pointer events. Every check fails if the
// stuck-screen safety net (src/rescue.js) ever fires: td.rescues must stay empty.

const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(__dirname, 'shots');
const SCREENS = [[1280, 626], [1280, 800]];
const NAME = 'Mina'; // made up
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };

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
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
}

async function openApp(browser, base, url, [w, h] = SCREENS[0]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.goto(`${base}viewport.html`);
  await page.evaluate((name) => {
    localStorage.clear();
    localStorage.setItem('td.children', JSON.stringify({ next: 2, list: [{ id: 'c1', name, sayAs: '', animal: 'cat', color: '#E53935' }] }));
    localStorage.setItem('td.current', 'c1');
    localStorage.setItem('td.migration', 'done');
    localStorage.setItem('td.welcomed', 'yes');
  }, NAME);
  await page.goto(`${base}index.html${url}`);
  await page.waitForTimeout(1500);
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

const rescues = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('td.rescues') || '[]'));
const areaHidden = (page) => page.evaluate(() => document.getElementById('area').hidden);
const lit = (page) => page.evaluate(() => document.querySelectorAll('#rounds .rl.done').length);
// A box is finished when its firefly lights; then Jugnu shows the letter on the guided box before she writes.
async function waitForBox(page, n) {
  const ok = await until(page, async () => (await lit(page)) >= n, 15000);
  await page.waitForTimeout(5500);
  return ok;
}
const nextShown = (page) => page.evaluate(() => !document.getElementById('nextpage')?.hidden);
async function until(page, fn, ms = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await fn()) return true; await page.waitForTimeout(250); }
  return false;
}

// The strokes of character `id` in plan `plan`, in area px, for a screen kind.
// kind: 'trace' (single letter), 'practice' (space k), 'name' (her name, letter i).
function geometry(page, spec) {
  return page.evaluate(async (spec) => {
    const R = await import('/src/render.js');
    const V = await import('/src/variants.js');
    const S = await import('/src/session.js');
    const P = await import('/src/practice.js');
    const N = await import('/src/name.js');
    const area = document.getElementById('area');
    const w = area.clientWidth; const h = area.clientHeight;
    const load = async (id) => (await fetch(`/data/chars/${S.charFile(id)}.json`)).json();
    const centre = (pts) => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
    const out = (c, toPx, plan, dx = 0) => V.planStrokes(c, plan).map((s) => ({ kind: s.kind, part: s.part ?? null, pts: s.points.map(([x, y]) => toPx([x + dx, y])), centre: toPx([centre(s.points)[0] + dx, centre(s.points)[1]]) }));
    if (spec.kind === 'trace') {
      const c = await load(spec.id);
      const { layout, offset } = R.writingLayout(w, h, c, false);
      return out(c, R.letterToPx(layout, offset), spec.plan ?? 0);
    }
    if (spec.kind === 'practice') {
      const c = await load(spec.id);
      const L = P.practiceLayout(w, h, c, undefined, { rtl: c.direction === 'rtl' });
      return out(c, R.letterToPx(L, L.offset), spec.plan ?? 0, (spec.space ?? 0) * L.step);
    }
    // her name: every letter, placed in slots
    const chars = await Promise.all(spec.letters.map(load));
    const placed = N.placeInSlots(chars);
    const L = N.nameLayout(w, h, N.nameWidth(placed));
    const toPx = R.letterToPx(L, L.offset);
    return placed.map((c, i) => out(c, toPx, Math.min(spec.plans?.[i] ?? 0, V.planCount(c) - 1)));
  }, spec);
}

// Her try on one stroke: a line along it, a dot or mark as a tap (round 2: the ṭ drawn).
const tryOf = (s, round = 1) => (s.kind === 'dot' || (s.kind === 'mark' && !(round >= 2 && s.part === 'small ṭ')) ? [s.centre] : s.pts);

async function traceAll(page, strokes, round = 1, gap = 900) {
  for (const s of strokes) { await draw(page, tryOf(s, round)); await page.waitForTimeout(gap); }
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });

  // 1. Her name: M in one stroke, then the rest of the name, both rounds.
  for (const screen of SCREENS) {
    const { page, errors } = await openApp(browser, base, '?char=name', screen);
    const letters = [...NAME];
    await page.waitForTimeout(2500);
    let name = await geometry(page, { kind: 'name', letters, plans: [2] });
    await traceAll(page, name[0]);
    await page.waitForTimeout(1200);
    if (screen === SCREENS[0]) await shot(page, '1-name-round-past-M');
    const iStart = await page.evaluate(() => document.querySelectorAll('#lines circle').length);
    check(`name round ${screen.join('x')}: after a one-stroke M the rest of the name and the i's start dot show`, iStart > 0 && errors.length === 0, errors.join('; '));
    for (const l of name.slice(1)) await traceAll(page, l);
    await page.waitForTimeout(2500);
    name = await geometry(page, { kind: 'name', letters });
    for (const l of name) await traceAll(page, l, 2);
    const moved = await until(page, () => areaHidden(page), 20000);
    const r = await rescues(page);
    check(`name rounds ${screen.join('x')}: both rounds finish and move on, no rescue`, moved && r.length === 0 && errors.length === 0, `${JSON.stringify(r)} ${errors.join('; ')}`);
    await page.close();
  }

  // 2. Single-letter M in one stroke from the bottom left, both rounds.
  for (const screen of SCREENS) {
    const { page, errors } = await openApp(browser, base, '?char=M', screen);
    await page.waitForTimeout(2500);
    const m = await geometry(page, { kind: 'trace', id: 'M', plan: 2 });
    await draw(page, m[0].pts);
    await page.waitForTimeout(400);
    if (screen === SCREENS[0]) await shot(page, '2-one-stroke-M');
    await page.waitForTimeout(3500);
    await draw(page, m[0].pts);
    const moved = await until(page, () => areaHidden(page), 15000);
    const r = await rescues(page);
    check(`one-stroke M ${screen.join('x')}: rounds 1 and 2 finish and move on, no rescue`, moved && r.length === 0 && errors.length === 0, JSON.stringify(r));
    await page.close();
  }

  // 3. آ: the tracing round with a tap on the madd, and its practice page.
  for (const screen of SCREENS) {
    const { page, errors } = await openApp(browser, base, '?char=ur-alif-madd', screen);
    await page.waitForTimeout(2500);
    const a = await geometry(page, { kind: 'trace', id: 'ur-alif-madd' });
    await traceAll(page, a.slice(0, 1));
    if (screen === SCREENS[0]) await shot(page, '3-alif-madd-tracing');
    await draw(page, [a[1].centre]);
    await page.waitForTimeout(400);
    const note1 = await page.evaluate(() => document.getElementById('note').textContent);
    await page.waitForTimeout(3500);
    await traceAll(page, a, 2);
    const moved = await until(page, () => areaHidden(page), 15000);
    const r = await rescues(page);
    check(`آ rounds ${screen.join('x')}: a tap on the madd counts (no "Start at the glowing dot"), both rounds finish`, moved && r.length === 0 && !/glowing dot|other way/.test(note1) && errors.length === 0, `note "${note1}" ${JSON.stringify(r)}`);
    await page.close();
  }
  for (const screen of SCREENS) {
    const { page, errors } = await openApp(browser, base, '?practice=ur-alif-madd', screen);
    await page.waitForTimeout(3000);
    const s1 = await geometry(page, { kind: 'practice', id: 'ur-alif-madd', space: 0 });
    await draw(page, s1[0].pts);
    await page.waitForTimeout(1000);
    await draw(page, [s1[1].centre]);
    await page.waitForTimeout(300);
    const note = await page.evaluate(() => document.getElementById('note').textContent);
    const tag = screen.join('x');
    if (screen === SCREENS[0]) await shot(page, '4-alif-madd-practice-space-1');
    for (const k of [1, 2]) {
      await waitForBox(page, k); // box k is done; Jugnu writes it on the guided box first
      const sk = await geometry(page, { kind: 'practice', id: 'ur-alif-madd', space: k });
      await draw(page, sk[0].pts);
      await page.waitForTimeout(400);
      await draw(page, [sk[1].centre]);
      await page.waitForTimeout(500);
    }
    const done = await until(page, () => nextShown(page), 20000);
    if (screen === SCREENS[0]) await shot(page, '5-alif-madd-practice-done');
    const r = await rescues(page);
    check(`آ practice page ${tag}: guided box, then box 2, then box 3, page done, no rescue`, done && r.length === 0 && !/glowing dot|other way/.test(note) && errors.length === 0, `note "${note}" ${JSON.stringify(r)}`);
    await page.close();
  }

  // 4. Practice pages with equal boxes: M (one stroke in space 1 and in the copies), ا, l.
  for (const id of ['M', 'ur-alif', 'l', 'ur-tte']) {
    const { page, errors } = await openApp(browser, base, `?practice=${id}`, SCREENS[0]);
    await page.waitForTimeout(2500);
    const boxes = await page.evaluate(() => [...document.querySelectorAll('.practice-spaces rect')].map((r) => Number(r.getAttribute('width')).toFixed(1)));
    check(`practice page ${id}: three equal boxes`, boxes.length === 3 && new Set(boxes).size === 1, boxes.join(', '));
    await shot(page, `6-practice-boxes-${id}`);
    if (id === 'M') {
      for (const k of [0, 1, 2]) {
        if (k > 0) await waitForBox(page, k);
        const s = await geometry(page, { kind: 'practice', id, space: k, plan: 2 });
        await draw(page, s[0].pts);
        await page.waitForTimeout(800);
      }
      const done = await until(page, () => nextShown(page), 20000);
      const r = await rescues(page);
      check('practice page M: a one-stroke M in every box finishes the page, no rescue', done && r.length === 0 && errors.length === 0, JSON.stringify(r));
    }
    await page.close();
  }

  // 5. Her name practice page: a one-stroke M on screen 1, then the rest of the name.
  {
    const { page, errors } = await openApp(browser, base, '?practice=name', SCREENS[0]);
    await page.waitForTimeout(2500);
    const name = await geometry(page, { kind: 'name', letters: [...NAME], plans: [2] });
    for (const l of name) await traceAll(page, l);
    await page.waitForTimeout(2500);
    const onScreen2 = await page.evaluate(() => !!document.querySelector('#lines rect'));
    const r = await rescues(page);
    check('name practice page: a one-stroke M, then i n a, moves on to screen 2, no rescue', onScreen2 && r.length === 0 && errors.length === 0, `${JSON.stringify(r)} ${errors.join('; ')}`);
    await page.close();
  }

  // 6. Touches over the marks reach the writing area, even with the grey line showing.
  for (const screen of SCREENS) {
    for (const [url, kind] of [['?char=', 'trace'], ['?practice=', 'practice']]) {
      for (const id of ['ur-alif-madd', 'ur-tte', 'ur-ddal', 'ur-rre', 'ur-kaf', 'ur-gaf']) {
        const { page } = await openApp(browser, base, url + id, screen);
        const strokes = await geometry(page, { kind, id, space: 0 });
        await page.evaluate(() => { const n = document.getElementById('note'); n.textContent = 'Start at the glowing dot.'; n.hidden = false; n.classList.add('on', 'game'); });
        const small = strokes.filter((s) => s.kind === 'mark' || s.part === 'top slant' || s.part === 'slant');
        const pts = small.length ? small.flatMap((s) => [s.centre, s.pts[0]]) : [strokes[0].pts[0]];
        const hits = await page.evaluate((pts) => pts.map(([x, y]) => {
          const r = document.getElementById('area').getBoundingClientRect();
          const el = document.elementFromPoint(r.left + x, r.top + y);
          return el?.closest('#area') ? 'area' : el?.id || el?.className || el?.tagName;
        }), pts);
        check(`touches reach the page over ${id}'s marks (${kind}, ${screen.join('x')})`, hits.every((x) => x === 'area'), hits.join(','));
        await page.close();
      }
    }
  }

  // 7. Random strokes (a fuzz): never rescued, never stuck.
  const fuzzIds = process.argv.includes('--fuzz-all')
    ? JSON.parse(fs.readFileSync(path.join(ROOT, 'data/chars/index.json'), 'utf8'))
    : ['M', 'A', 'E', 'k', 'g', 'i', '4', '12', 'ur-alif-madd', 'ur-tte', 'ur-pe', 'ur-gaf'];
  for (const id of fuzzIds) {
    for (const url of ['?char=', '?practice=']) {
      const { page, errors } = await openApp(browser, base, url + id, SCREENS[fuzzIds.indexOf(id) % 2]);
      const kind = url === '?char=' ? 'trace' : 'practice';
      await page.waitForTimeout(2000);
      let tries = 0;
      const t0 = Date.now();
      while (Date.now() - t0 < 45000 && !(await areaHidden(page)) && !(await nextShown(page))) {
        const g = await geometry(page, { kind, id, plan: Math.floor(Math.random() * 3) });
        const s = g[Math.floor(Math.random() * g.length)];
        const r = Math.random();
        const pts = r < 0.5 ? tryOf(s) : r < 0.7 ? [...s.pts].reverse() : r < 0.85 ? [s.centre] : s.pts.map(([x, y]) => [x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 40]);
        await draw(page, pts);
        tries += 1;
        await page.waitForTimeout(700);
      }
      const r = await rescues(page);
      check(`fuzz ${kind} ${id}: ${tries} random strokes, no rescue, no error`, r.length === 0 && errors.length === 0, `${JSON.stringify(r)} ${errors.join('; ')}`);
      await page.close();
    }
  }

  await browser.close();
  server.close();
  const failed = results.filter((x) => !x.ok);
  console.log(`\n${results.length - failed.length} of ${results.length} checks passed. Screenshots: ${SHOTS}`);
  process.exitCode = failed.length ? 1 : 0;
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
