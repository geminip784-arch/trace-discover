// Slice 5P: checks in a real browser (Chrome, through Playwright), for a grown-up
// or Claude to run by hand. Not part of `npm test`, never loaded by the app, and
// it adds no package: it needs a computer that already has Playwright.
//
//   node tools/browser-checks.cjs            the checks, screenshots in tools/shots/
//   node tools/browser-checks.cjs --fuzz-all random strokes on every character (slow)
//   node tools/browser-checks.cjs --home     only Slice H1's checks (the home meadow:
//                                            routes, locked wiggles, the due glow, Today,
//                                            her badge, the toy box); screenshots in
//                                            docs/screenshots/slice-h1/
//   node tools/browser-checks.cjs --unlocks  only Slice 5R's checks (level pips, the
//                                            unlock switch); its screenshots go to
//                                            docs/screenshots/slice-5r/
//   node tools/browser-checks.cjs --slice-5t   only Slice 5T's checks (a Λ refused on
//                                            the A practice page, 4 boxes, no repeated
//                                            demonstration, the Urdu scale, the find
//                                            scene card); screenshots in docs/screenshots/slice-5t/
//   node tools/browser-checks.cjs --slice-5t-ruled  only the ruled-paper sheet (Urdu letters side by side)
//   node tools/browser-checks.cjs --slice-5t-urdu  only its Urdu letter screenshots
//                                            (BC_ROOT=<another copy of the app> BC_TAG=before
//                                            takes them from that copy, for before and after)
//   node tools/browser-checks.cjs --urdu-band  only Slice 10G's checks (the Urdu
//                                            writing band, Jugnu clear of آ's madd); its
//                                            screenshots go to docs/screenshots/slice-10g/
//
// It serves the app from this folder on a local port, plays a made-up child
// ("Mina"), and draws with touch pointer events. Every check fails if the
// stuck-screen safety net (src/rescue.js) ever fires: td.rescues must stay empty.

const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = process.env.BC_ROOT ? path.resolve(process.env.BC_ROOT) : path.join(__dirname, '..');
const SHOTS = path.join(__dirname, 'shots');
const SCREENS = [[1280, 626], [1280, 800]];
const NAME = 'Mina'; // made up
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
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
}

async function openApp(browser, base, url, [w, h] = SCREENS[0], seed = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true });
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
    const out = (c, toPx, plan, dx = 0, dy = 0) => V.planStrokes(c, plan).map((s) => ({ kind: s.kind, part: s.part ?? null, pts: s.points.map(([x, y]) => toPx([x + dx, y + dy])), centre: toPx([centre(s.points)[0] + dx, centre(s.points)[1] + dy]) }));
    if (spec.kind === 'trace' || spec.kind === 'copy') {
      const c = await load(spec.id);
      const { layout, offset } = R.writingLayout(w, h, c, spec.kind === 'copy');
      return out(c, R.letterToPx(layout, offset), spec.plan ?? 0);
    }
    if (spec.kind === 'practice') {
      const c = await load(spec.id);
      const L = P.practiceLayout(w, h, c, undefined, { rtl: c.direction === 'rtl' });
      // Slice 5T: a space may be on the second row (L.shifts); older copies have only L.step.
      const [dx, dy] = L.shifts ? L.shifts[spec.space ?? 0] : [(spec.space ?? 0) * L.step, 0];
      return out(c, R.letterToPx(L, L.offset), spec.plan ?? 0, dx, dy);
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

  if (process.argv.includes('--urdu-band')) {
    await urduBandChecks(browser, base);
    await browser.close();
    server.close();
    return report();
  }
  if (process.argv.includes('--slice-5t-ruled')) {
    await ruledSheet(browser, base);
    await browser.close();
    server.close();
    return report();
  }
  if (process.argv.includes('--slice-5t-urdu')) {
    await urduScaleShots(browser, base);
    await browser.close();
    server.close();
    return report();
  }
  if (process.argv.includes('--slice-5t')) {
    await slice5tChecks(browser, base);
    await browser.close();
    server.close();
    return report();
  }
  if (process.argv.includes('--slice-5u')) {
    await slice5uChecks(browser, base);
    await browser.close();
    server.close();
    return report();
  }
  if (process.argv.includes('--home')) {
    await homeChecks(browser, base);
    await browser.close();
    server.close();
    return report();
  }
  await homeChecks(browser, base);
  await unlockChecks(browser, base);
  if (process.argv.includes('--unlocks')) {
    await browser.close();
    server.close();
    return report();
  }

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
    for (const k of [1, 2, 3]) { // Slice 5T: three blank boxes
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
    check(`آ practice page ${tag}: guided box, then boxes 2, 3 and 4, page done, no rescue`, done && r.length === 0 && !/glowing dot|other way/.test(note) && errors.length === 0, `note "${note}" ${JSON.stringify(r)}`);
    await page.close();
  }

  // 4. Practice pages with equal boxes: M (one stroke in space 1 and in the copies), ا, l.
  for (const id of ['M', 'ur-alif', 'l', 'ur-tte']) {
    const { page, errors } = await openApp(browser, base, `?practice=${id}`, SCREENS[0]);
    await page.waitForTimeout(2500);
    const boxes = await page.evaluate(() => [...document.querySelectorAll('.practice-spaces rect')].map((r) => Number(r.getAttribute('width')).toFixed(1)));
    check(`practice page ${id}: four equal boxes`, boxes.length === 4 && new Set(boxes).size === 1, boxes.join(', ')); // Slice 5T
    await shot(page, `6-practice-boxes-${id}`);
    if (id === 'M') {
      for (const k of [0, 1, 2, 3]) {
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
  report();
}

function report() {
  const failed = results.filter((x) => !x.ok);
  console.log(`\n${results.length - failed.length} of ${results.length} checks passed. Screenshots: ${SHOTS}`);
  process.exitCode = failed.length ? 1 : 0;
}

// Slice 5R: the level pips and the parent's "Unlock all levels" switch, in the real app.
const SHOTS_5R = path.join(ROOT, 'docs', 'screenshots', 'slice-5r');
const tap = (page, sel) => page.evaluate((sel) => document.querySelector(sel).click(), sel);
async function toMenu(page, book, kind) {
  await tap(page, '.kid-tile');
  await page.waitForTimeout(2200);
  await tap(page, `.hp[aria-label="${book}"]`);
  await page.waitForTimeout(2200);
  if (kind) { await tap(page, `[data-kind="${kind}"]`); await page.waitForTimeout(1200); }
}
// Each tile's pips: filled count / pips, or '-' for a tile without pips.
const pipsOf = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((t) => {
  const p = t.querySelectorAll('.pip');
  return p.length ? `${t.querySelectorAll('.pip.on').length}/${p.length}` : '-';
}), sel);

async function unlockChecks(browser, base) {
  fs.mkdirSync(SHOTS_5R, { recursive: true });
  const c = (key) => `td.child.c1.${key}`;
  // 1. Memory's tiles at 0, 1 and 2 finished boards of level 1.
  for (const n of [0, 1, 2]) {
    const { page, errors } = await openApp(browser, base, '', SCREENS[0], n ? { [c('memory')]: JSON.stringify({ 1: n }) } : {});
    await toMenu(page, 'games', 'memory');
    const got = await pipsOf(page, '.gm-tile');
    const want = [['-', '0/2', '0/2'], ['-', '1/2', '0/2'], ['-', '-', '0/2']][n];
    check(`Memory tiles after ${n} board(s): pips ${got.join(' ')}`, JSON.stringify(got) === JSON.stringify(want) && errors.length === 0, errors.join('; '));
    // A locked tap: its pips hop and the open level before it glows.
    await tap(page, '[data-game="memory-3"]');
    await page.waitForTimeout(350);
    const felt = await page.evaluate(() => ({
      hop: document.querySelector('[data-game="memory-3"] .pips').classList.contains('hop'),
      glow: [...document.querySelectorAll('.hint-glow')].map((e) => e.dataset.game),
    }));
    const glowWant = n === 2 ? 'memory-2' : 'memory-1';
    check(`Memory after ${n}: tapping locked level 3 hops its pips and glows ${glowWant}`, felt.hop && felt.glow.join() === glowWant, JSON.stringify(felt));
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(SHOTS_5R, `memory-${n}-boards.png`) });
    await page.close();
  }
  // 2. Count's level 2: locked with pips; kept open for a child who had played it before.
  {
    const { page } = await openApp(browser, base, '', SCREENS[0], { [c('games')]: JSON.stringify(['count-1']) });
    await toMenu(page, 'games', 'match');
    const got = await pipsOf(page, '[data-game^="count-"]');
    check(`Count tiles with level 1 finished once: ${got.join(' ')}`, got.join() === '-,1/2');
    await page.screenshot({ path: path.join(SHOTS_5R, 'match-count-1-play.png') });
    await page.close();
  }
  {
    const { page } = await openApp(browser, base, '', SCREENS[0], { [c('lastPlay')]: JSON.stringify({ 'count-2': ['ball-14', 'cat-17', 'duck-12'] }) });
    await toMenu(page, 'games', 'match');
    const got = await pipsOf(page, '[data-game^="count-"]');
    check(`Count level 2 played before the update stays open: ${got.join(' ')}`, got.join() === '-,-');
    await page.close();
  }
  // 3. The Drawing book and Missing piece wear pips too.
  {
    const { page } = await openApp(browser, base, '', SCREENS[0], { [c('drawings')]: JSON.stringify(['L1:house']) });
    await toMenu(page, 'drawing');
    const got = await pipsOf(page, '.dw-level[data-level="2"] .dw-tile');
    check(`Drawing level 2 tiles after 1 picture: ${got.join(' ')}`, got.length > 0 && got.every((x) => x === '1/3'));
    await page.screenshot({ path: path.join(SHOTS_5R, 'drawing-1-picture.png') });
    await page.close();
  }
  // 4. The children page with the switch; turning it on opens every level for that child only.
  {
    const kids = JSON.stringify({ next: 3, list: [{ id: 'c1', name: NAME, sayAs: '', animal: 'cat', color: '#E53935' }, { id: 'c2', name: 'Sara', sayAs: '', animal: 'owl', color: '#1E88E5' }] });
    const { page, errors } = await openApp(browser, base, '?setup=1', SCREENS[0], { 'td.children': kids });
    await page.waitForTimeout(500);
    const before = await page.evaluate(() => [...document.querySelectorAll('[role=switch]')].map((s) => s.getAttribute('aria-checked')));
    await tap(page, '#unlock-c2');
    await page.waitForTimeout(300);
    const saved = await page.evaluate(() => [localStorage.getItem('td.child.c1.unlockAll'), localStorage.getItem('td.child.c2.unlockAll')]);
    check(`children page: a switch per child, off by default (${before}); on for Sara saves only hers (${saved})`,
      before.join() === 'false,false' && saved[0] === null && saved[1] === 'on' && errors.length === 0, errors.join('; '));
    await page.screenshot({ path: path.join(SHOTS_5R, 'children-page-switch.png') });
    await page.close();
  }
  for (const [who, want] of [['c2', '-,-,-'], ['c1', '-,0/2,0/2']]) {
    const kids = JSON.stringify({ next: 3, list: [{ id: 'c1', name: NAME, sayAs: '', animal: 'cat', color: '#E53935' }, { id: 'c2', name: 'Sara', sayAs: '', animal: 'owl', color: '#1E88E5' }] });
    const { page } = await openApp(browser, base, '', SCREENS[0], { 'td.children': kids, 'td.child.c2.unlockAll': 'on' });
    await tap(page, `.kid-tile[aria-label="${who === 'c1' ? NAME : 'Sara'}"]`);
    await page.waitForTimeout(2200);
    await tap(page, '.hp[aria-label="games"]');
    await page.waitForTimeout(2200);
    await tap(page, '[data-kind="memory"]');
    await page.waitForTimeout(1200);
    const got = await pipsOf(page, '.gm-tile');
    check(`switch on for Sara only: ${who}'s Memory tiles ${got.join(' ')}`, got.join() === want);
    await page.close();
  }
}

// Slice H1: the home meadow. Every piece routes where it should, the locked
// ones wiggle (and stay home), a due letter makes its section and Today glow,
// Today with and without due letters, her badge and the toy box, the sun and
// Jugnu. Screenshots in docs/screenshots/slice-h1/.
const SHOTS_H1 = path.join(ROOT, 'docs', 'screenshots', 'slice-h1');
const todayIs = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
async function openHome(browser, base, size, seed = {}) {
  const day = todayIs();
  const opened = await openApp(browser, base, '', size, { 'td.lastVisit': day, 'td.child.c1.lastVisit': day, 'td.a2hsSeen': 'yes', ...seed });
  await opened.page.waitForTimeout(800); // the meadow's art
  return opened;
}
const screenOf = (page) => page.evaluate(() => document.body.dataset.screen);
async function homeChecks(browser, base) {
  fs.mkdirSync(SHOTS_H1, { recursive: true });
  const [W, H] = [1280, 800];
  // 1. The meadow at 1280 x 800, on a phone, and in Chrome on the tablet: every picture loaded, no error.
  for (const [size, name] of [[[W, H], 'home-1280x800'], [[667, 375], 'home-phone-667x375'], [[1280, 626], 'home-1280x626-chrome']]) {
    const { page, errors } = await openHome(browser, base, size);
    const art = await page.evaluate(() => [...document.querySelectorAll('.view-shelf img')].filter((i) => !i.closest('[hidden]')).map((i) => [i.getAttribute('src'), i.complete && i.naturalWidth > 0]));
    const missing = art.filter(([, ok]) => !ok).map(([src]) => src);
    const pieces = await page.evaluate(() => [...document.querySelectorAll('.hp')].filter((e) => !e.hidden).map((e) => e.dataset.piece));
    check(`home ${size.join('x')}: ${pieces.length} pieces, every picture loaded, no error`, (await screenOf(page)) === 'shelf' && missing.length === 0 && pieces.length >= 12 && errors.length === 0, `${missing.join(', ')} ${errors.join('; ')}`);
    await page.screenshot({ path: path.join(SHOTS_H1, `${name}.png`) });
    await page.close();
  }
  // 2. Every open piece routes where it should (after the zoom). Slice 5U: her badge opens her name to write in one tap.
  const routes = [
    ['abc', 'board', '.tile[aria-label="A"]'], ['urdu', 'board', '.tile[aria-label="ur-be"]'], ['num', 'board', '.tile[aria-label="7"]'],
    ['games', 'games', '[data-kind="match"]'], ['drawing', 'drawing', '.view-drawing'], ['name', 'write', '#area:not([hidden]) #lines *'], ['toys', 'toys', '.finds'],
  ];
  for (const [label, screen, sel] of routes) {
    const { page, errors } = await openHome(browser, base, [W, H]);
    await tap(page, `.hp[aria-label="${label}"]`);
    await page.waitForTimeout(200);
    const zooming = await page.evaluate(() => !!document.querySelector('.view-shelf.zooming .zoom-target'));
    await page.waitForTimeout(1000);
    const got = await screenOf(page);
    const there = await page.evaluate((sel) => !!document.querySelector(sel), sel);
    check(`home: ${label} zooms in, then opens ${screen}`, zooming && got === screen && there && errors.length === 0, `${got} ${errors.join('; ')}`);
    if (label === 'abc') {
      await tap(page, '#home');
      await page.waitForTimeout(800);
      check('home: the home button on a board comes back to the meadow', (await screenOf(page)) === 'shelf');
    }
    await page.close();
  }
  // 3. Locked: Stories, World and My Deen wiggle, carry the lock and stay home.
  for (const label of ['stories', 'world', 'deen']) {
    const { page, errors } = await openHome(browser, base, [W, H]);
    await tap(page, `.hp[aria-label="${label}"]`);
    await page.waitForTimeout(220);
    const felt = await page.evaluate((l) => { const e = document.querySelector(`.hp[aria-label="${l}"]`); return { wig: e.classList.contains('wiggle'), lock: !!e.querySelector('.lock svg'), locked: e.classList.contains('locked') }; }, label);
    if (label === 'stories') await page.screenshot({ path: path.join(SHOTS_H1, 'home-locked-tap-stories.png') });
    await page.waitForTimeout(900);
    check(`home: locked ${label} wiggles, shows its lock, stays home`, felt.wig && felt.lock && felt.locked && (await screenOf(page)) === 'shelf' && errors.length === 0, JSON.stringify(felt));
    await page.close();
  }
  // 4. Nothing due: no glow; Today makes Jugnu cheer and nothing else. A tap on Jugnu: the same. The sun twinkles.
  {
    const { page, errors } = await openHome(browser, base, [W, H]);
    const glows = await page.evaluate(() => [...document.querySelectorAll('.hp.due')].map((e) => e.dataset.piece));
    await tap(page, '.hp[aria-label="today"]');
    await page.waitForTimeout(300);
    const cheer = await page.evaluate(() => ({ src: document.querySelector('.hp-jugnu img').getAttribute('src'), on: document.querySelector('.hp-jugnu').classList.contains('cheering') }));
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOTS_H1, 'home-today-nothing-due-cheer.png') });
    await page.waitForTimeout(1400);
    const after = await page.evaluate(() => document.querySelector('.hp-jugnu img').getAttribute('src'));
    check('home, nothing due: no glow; Today makes Jugnu cheer, then wave again; still home', glows.length === 0 && cheer.on && /jugnu-cheer/.test(cheer.src) && /jugnu-wave/.test(after) && (await screenOf(page)) === 'shelf' && errors.length === 0, `${glows} ${JSON.stringify(cheer)} ${after}`);
    await tap(page, '.hp[aria-label="jugnu"]');
    await page.waitForTimeout(200);
    const j = await page.evaluate(() => document.querySelector('.hp-jugnu img').getAttribute('src'));
    await tap(page, '.hp[aria-label="sun"]');
    await page.waitForTimeout(200);
    const sun = await page.evaluate(() => document.querySelector('.hp-sun').classList.contains('twinkle'));
    check('home: a tap on Jugnu makes him cheer; a tap on the sun twinkles it; neither goes anywhere', /jugnu-cheer/.test(j) && sun && (await screenOf(page)) === 'shelf');
    // Jugnu and the sun never cover a section: the middle of every section reaches the section itself.
    const hits = await page.evaluate(() => [...document.querySelectorAll('.hp-section')].map((e) => {
      const r = e.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.hp') === e;
    }));
    check('home: every section takes its own taps', hits.every(Boolean), hits.join());
    await page.close();
  }
  // 5. A due letter (ب, from an old review): the Urdu section and Today glow with the firefly light; Today opens its review.
  {
    const due = { 'td.child.c1.stars': JSON.stringify(['ur-be']), 'td.child.c1.reviews': JSON.stringify({ enrolled: true, letters: { 'ur-be': { step: 0, due: '2026-01-01' } }, graduated: [] }) };
    const { page, errors } = await openHome(browser, base, [W, H], due);
    const glows = await page.evaluate(() => [...document.querySelectorAll('.hp.due')].map((e) => `${e.dataset.piece}${e.querySelector('.due-mark svg') ? '+light' : ''}`));
    await page.screenshot({ path: path.join(SHOTS_H1, 'home-due-letter-glowing.png') });
    check(`home, ب due: Urdu and Today glow with the firefly light (${glows.join(', ')})`, glows.join() === 'urdu+light,today+light' && errors.length === 0, errors.join('; '));
    await tap(page, '.hp[aria-label="today"]');
    await page.waitForTimeout(1200);
    const st = await page.evaluate(() => ({ screen: document.body.dataset.screen, area: !document.getElementById('area').hidden }));
    await page.waitForTimeout(2000);
    await page.screenshot({ path: path.join(SHOTS_H1, 'today-opens-review.png') });
    check('home, ب due: Today zooms in and opens ب\'s review (the copy round)', st.screen === 'write' && st.area && errors.length === 0, JSON.stringify(st));
    await tap(page, '#home');
    await page.waitForTimeout(900);
    check('home: from the review, home comes back to the meadow', (await screenOf(page)) === 'shelf');
    await page.close();
  }
  // 6. Her name due: her badge glows too (her name first).
  {
    const due = { 'td.child.c1.stars': JSON.stringify(['name']), 'td.child.c1.reviews': JSON.stringify({ enrolled: true, letters: { name: { step: 0, due: '2026-01-01' } }, graduated: [] }) };
    const { page, errors } = await openHome(browser, base, [W, H], due);
    const glows = await page.evaluate(() => [...document.querySelectorAll('.hp.due')].map((e) => e.dataset.piece));
    await tap(page, '.hp[aria-label="today"]');
    await page.waitForTimeout(1200);
    const st = await page.evaluate(() => document.body.dataset.screen);
    check(`home, her name due: her badge and Today glow (${glows.join(', ')}); Today opens her name`, glows.join() === 'avatar,today' && st === 'write' && errors.length === 0, `${st} ${errors.join('; ')}`);
    await page.close();
  }
  // 7. One child: her badge carries her name under it (Mina, drawn in code); the
  // switch-child button shows a small front door and goes to the door (and its gear).
  {
    const { page, errors } = await openHome(browser, base, [W, H]);
    const nm = await page.evaluate(() => document.querySelector('.hp-avatar .badge-name text')?.textContent ?? null);
    const sw = await page.evaluate(() => { const b = document.getElementById('switch'); const r = b.getBoundingClientRect(); return { hidden: b.hidden, one: b.classList.contains('one'), door: !!b.querySelector('svg'), imgs: b.querySelectorAll('img').length, x: r.left, y: r.top, w: r.width }; });
    await page.screenshot({ path: path.join(SHOTS_H1, 'home-1280x800.png') });
    await page.screenshot({ path: path.join(SHOTS_H1, 'home-one-child-door-button.png'), clip: { x: 0, y: 0, width: 520, height: 260 } });
    await tap(page, '#switch');
    await page.waitForTimeout(600);
    const door = await screenOf(page);
    const gear = await page.evaluate(() => !!document.querySelector('.gear'));
    check(`home, one child: her badge reads "${nm}"; switch child shows the door (96 px, top left) and goes to the door with its gear`,
      nm === NAME && !sw.hidden && sw.one && sw.door && sw.imgs === 0 && sw.w === 96 && sw.x === 16 && sw.y === 16 && door === 'door' && gear && errors.length === 0, `${JSON.stringify(sw)} ${door} ${errors.join('; ')}`);
    await page.close();
  }
  // 8. Two or three children: switch child shows their clay animals, overlapping ("us"), top left; it goes back to the door.
  for (const n of [2, 3]) {
    const list = [{ id: 'c1', name: NAME, sayAs: '', animal: 'cat', color: '#E53935' }, { id: 'c2', name: 'Sara', sayAs: '', animal: 'owl', color: '#1E88E5' }, { id: 'c3', name: 'Zoya', sayAs: '', animal: 'fox', color: '#43A047' }].slice(0, n);
    const { page, errors } = await openHome(browser, base, [W, H], { 'td.children': JSON.stringify({ next: n + 1, list }) });
    // With two or more children the door shows at every open: Mina's tile, then the meadow.
    if ((await screenOf(page)) === 'door') { await tap(page, `.kid-tile[aria-label="${NAME}"]`); await page.waitForTimeout(2400); }
    const sw = await page.evaluate(() => { const b = document.getElementById('switch'); const r = b.getBoundingClientRect(); return { hidden: b.hidden, one: b.classList.contains('one'), x: r.left, y: r.top, w: r.width, imgs: [...b.querySelectorAll('.us img')].map((i) => i.getAttribute('src').split('/').pop()), loaded: [...b.querySelectorAll('.us img')].every((i) => i.complete && i.naturalWidth > 0), svg: !!b.querySelector('svg') }; });
    if (n === 2) await page.screenshot({ path: path.join(SHOTS_H1, 'home-two-children-switch.png') });
    if (n === 3) await page.screenshot({ path: path.join(SHOTS_H1, 'home-three-children-switch.png'), clip: { x: 0, y: 0, width: 520, height: 260 } });
    const want = ['avatar-cat.webp', 'avatar-owl.webp', 'avatar-fox.webp'].slice(0, n);
    await tap(page, '#switch');
    await page.waitForTimeout(600);
    check(`home, ${n} children: switch child shows ${sw.imgs.join(' + ')} (clay, overlapping, no flat drawing), 96 px top left; it goes to the door`,
      !sw.hidden && !sw.one && sw.imgs.join() === want.join() && sw.loaded && !sw.svg && sw.w === 96 && sw.x === 16 && sw.y === 16 && (await screenOf(page)) === 'door' && errors.length === 0, `${JSON.stringify(sw)} ${errors.join('; ')}`);
    await page.close();
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });

// Slice 10E part 2: an Urdu letter's picture word beside it on the tracing page.
// Not there while she traces round 1; there once she finishes it, clear of the
// letter's ink box and of the button column, on the side away from the start
// dot; still there in round 2. A review: it comes after a copy that counts.
const SHOTS_10E = path.join(ROOT, 'docs', 'screenshots', 'slice-10e');
const SHOTS_10G = path.join(ROOT, 'docs', 'screenshots', 'slice-10g');

// Slice 10G: the Urdu writing band. Each letter in tracing at 1280 x 800 (two
// lines only, no sky or tail line), a practice page, Jugnu clear of آ's madd
// ring, and the before/after sheet of ا ب ل ط آ (before-*.png were taken on the
// band with the letters as they were, before they were reshaped).
async function urduBandChecks(browser, base) {
  fs.mkdirSync(SHOTS_10G, { recursive: true });
  const screen = [1280, 800];
  const lineYs = (page) => page.evaluate(() => [...document.querySelectorAll('#lines > line')].map((l) => l.getAttribute('stroke')));
  const letters = [['ur-be', 'be'], ['ur-alif-madd', 'alif-madd'], ['ur-jeem', 'jeem'], ['ur-seen', 'seen'], ['ur-toe', 'toe'], ['ur-gaf', 'gaf'], ['ur-lam', 'lam'], ['ur-noon', 'noon'], ['ur-alif', 'alif']];
  for (const [id, name] of letters) {
    const { page, errors } = await openApp(browser, base, `?char=${id}`, screen);
    await page.waitForTimeout(2500);
    const lines = await lineYs(page);
    check(`${id}: two guide lines, blue on top and green below`, JSON.stringify(lines) === JSON.stringify(['#5bb8ff', '#4cc25a']) && errors.length === 0, `${JSON.stringify(lines)} ${errors.join('; ')}`);
    await page.screenshot({ path: path.join(SHOTS_10G, `tracing-${name}.png`) });
    if (id === 'ur-alif-madd') {
      // Jugnu's picture is clear of the madd's dashed ring.
      const clear = await page.evaluate(() => {
        const j = document.getElementById('jugnu').getBoundingClientRect();
        const ring = [...document.querySelectorAll('#lines circle')].find((c) => c.getAttribute('stroke-dasharray'));
        if (!ring) return { ok: false, why: 'no ring' };
        const r = ring.getBoundingClientRect();
        const cx = r.left + r.width / 2; const cy = r.top + r.height / 2; const rad = r.width / 2;
        const nx = Math.min(Math.max(cx, j.left), j.right); const ny = Math.min(Math.max(cy, j.top), j.bottom);
        return { ok: Math.hypot(cx - nx, cy - ny) >= rad, j: [j.left, j.top, j.right, j.bottom].map(Math.round), ring: [cx, cy, rad].map(Math.round) };
      });
      check('آ: Jugnu sits clear of the madd ring', clear.ok, JSON.stringify(clear));
    }
    await page.close();
  }
  {
    const { page, errors } = await openApp(browser, base, '?practice=ur-be', screen);
    await page.waitForTimeout(6000);
    const lines = await lineYs(page);
    check('ur-be practice page: the band\'s two lines', JSON.stringify(lines) === JSON.stringify(['#5bb8ff', '#4cc25a']) && errors.length === 0, JSON.stringify(lines));
    await page.screenshot({ path: path.join(SHOTS_10G, 'practice-be.png') });
    await page.close();
  }
  {
    // English is unchanged: four lines.
    const { page } = await openApp(browser, base, '?char=L', screen);
    await page.waitForTimeout(2500);
    const lines = await lineYs(page);
    check('L (English): still the four lines', lines.length === 4, JSON.stringify(lines));
    await page.close();
  }
  // The before/after sheet.
  const pairs = [['ا', 'alif'], ['ب', 'be'], ['ل', 'lam'], ['ط', 'toe'], ['آ', 'alif-madd']];
  if (pairs.every(([, n]) => fs.existsSync(path.join(SHOTS_10G, `before-ur-${n}.png`)))) {
    const img = (f) => `data:image/png;base64,${fs.readFileSync(path.join(SHOTS_10G, f)).toString('base64')}`;
    const rows = pairs.map(([l, n]) => `<tr><td>${l}</td><td><img src="${img(`before-ur-${n}.png`)}"></td><td><img src="${img(`tracing-${n}.png`)}"></td></tr>`).join('');
    const page = await browser.newPage({ viewport: { width: 1360, height: 800 }, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;font:600 26px sans-serif;background:#fff}table{border-collapse:collapse}td{padding:8px;text-align:center}img{width:620px;border:1px solid #ccc}th{font-size:28px;padding:10px}</style><table><tr><th></th><th>Before (tall letters)</th><th>After (Slice 10G, as in the workbook)</th></tr>${rows}</table>`);
    await page.screenshot({ path: path.join(SHOTS_10G, 'before-after-tall-letters.png'), fullPage: true });
    await page.close();
  }
}
// ---- Slice 5T ----
// Screenshots go to this copy's docs/screenshots/slice-5t/ (also when BC_ROOT
// serves another copy of the app, for the "before" pictures).
const SHOTS_5T = path.join(__dirname, '..', 'docs', 'screenshots', 'slice-5t');
const URDU_SHOTS = [['ur-alif', 'alif'], ['ur-alif-madd', 'alif-madd'], ['ur-be', 'be'], ['ur-lam', 'lam'], ['ur-toe', 'toe'], ['ur-meem', 'meem'], ['ur-jeem', 'jeem'], ['ur-bari-ye', 'bari-ye'], ['ur-seen', 'seen']];
// The band's two lines (blue on top, green below) in CSS px: [top, bottom].
const bandOf = (page) => page.evaluate(() => {
  const ys = [...document.querySelectorAll('#lines > line')].map((l) => Number(l.getAttribute('y1')));
  return ys.length >= 2 ? [ys[0], ys[1]] : null;
});
const noteText = (page) => page.evaluate(() => { const n = document.getElementById('note'); return n && !n.hidden && n.classList.contains('on') ? n.textContent : ''; });

async function urduScaleShots(browser, base) {
  fs.mkdirSync(SHOTS_5T, { recursive: true });
  const tag = process.env.BC_TAG || 'after';
  const bands = {};
  for (const screen of [[1280, 800], [1280, 626]]) {
    const k = screen.join('x');
    for (const [id, name] of URDU_SHOTS) {
      const { page, errors } = await openApp(browser, base, `?char=${id}`, screen);
      await page.waitForTimeout(2500);
      const band = await bandOf(page);
      // The letter's own height: its track's path, top to bottom (marks and dots included).
      const tall = await page.evaluate(() => {
        const bs = [...document.querySelectorAll('#lines polyline, #lines path')].map((e) => e.getBBox()).filter((b) => b.width + b.height > 0);
        return bs.length ? Math.round(Math.max(...bs.map((b) => b.y + b.height)) - Math.min(...bs.map((b) => b.y))) : null;
      });
      bands[`${k} ${name}`] = band ? Math.round(band[1] - band[0]) : null;
      bands[`${k} ${name} letter`] = tall;
      bands[`${k} ${name} top`] = await page.evaluate(() => { const bs = [...document.querySelectorAll('#lines polyline')].map((e) => e.getBBox()); return bs.length ? Math.round(Math.min(...bs.map((b) => b.y))) : null; });
      // The whole letter (its track and marks) on the screen.
      const inside = await page.evaluate(() => {
        const els = [...document.querySelectorAll('#lines path, #lines polyline, #lines circle')];
        const r = els.map((e) => e.getBoundingClientRect()).filter((b) => b.width + b.height > 0);
        return r.every((b) => b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth);
      });
      check(`${tag} ${k} ${id}: the letter fits on the screen`, inside && errors.length === 0, errors.join('; '));
      await page.screenshot({ path: path.join(SHOTS_5T, `urdu-${tag}-${k}-${name}.png`) });
      await page.close();
    }
  }
  for (const screen of [[1280, 800]]) {
    const { page } = await openApp(browser, base, '?practice=ur-be', screen);
    await page.waitForTimeout(5000);
    await page.screenshot({ path: path.join(SHOTS_5T, `urdu-${tag}-practice-be.png`) });
    await page.close();
  }
  console.log(`band height (${tag}):`, JSON.stringify(bands));
  fs.writeFileSync(path.join(SHOTS_5T, `urdu-band-${tag}.json`), `${JSON.stringify(bands, null, 2)}\n`);
  // Before and after side by side, when both are there.
  for (const k of ['1280x800', '1280x626']) {
    const have = URDU_SHOTS.every(([, n]) => ['before', 'after'].every((t) => fs.existsSync(path.join(SHOTS_5T, `urdu-${t}-${k}-${n}.png`))));
    if (!have) continue;
    const img = (f) => `data:image/png;base64,${fs.readFileSync(path.join(SHOTS_5T, f)).toString('base64')}`;
    const before = JSON.parse(fs.readFileSync(path.join(SHOTS_5T, 'urdu-band-before.json'), 'utf8'));
    const after = JSON.parse(fs.readFileSync(path.join(SHOTS_5T, 'urdu-band-after.json'), 'utf8'));
    const rows = URDU_SHOTS.map(([id, n]) => `<tr><td>${n}<br><small>row ${before[`${k} ${n}`]} → ${after[`${k} ${n}`]} px<br>letter ${before[`${k} ${n} letter`]} → ${after[`${k} ${n} letter`]} px</small></td><td><img src="${img(`urdu-before-${k}-${n}.png`)}"></td><td><img src="${img(`urdu-after-${k}-${n}.png`)}"></td></tr>`).join('');
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;font:600 22px sans-serif;background:#fff}table{border-collapse:collapse}td{padding:6px;text-align:center;vertical-align:middle}img{width:600px;border:1px solid #ccc}th{font-size:24px;padding:8px}small{font-weight:400;color:#555}</style><table><tr><th>${k}</th><th>Before (Slice 5T as first built)</th><th>After (tall letters, placed high)</th></tr>${rows}</table>`);
    await page.screenshot({ path: path.join(SHOTS_5T, `urdu-before-after-${k}.png`), fullPage: true });
    await page.close();
  }
}

// The find scene's card: her letter beside the shadows; found pictures fly in; at the end, the letter with all of them.
async function sceneCardShots(browser, base) {
  for (const [id, name] of [['B', 'B'], ['ur-be', 'be']]) {
    const { page, errors } = await openApp(browser, base, `?scene=${id}`, [1280, 800]);
    await page.waitForTimeout(1500);
    const start = await page.evaluate(() => ({
      letter: document.querySelector('.sc-card .sc-letter')?.textContent ?? '',
      shadows: document.querySelectorAll('.sc-card .sc-shadow').length,
    }));
    check(`${id} find scene: the card shows the letter and the shadows to find`, start.letter.length > 0 && start.shadows >= (id.startsWith('ur-') ? 1 : 2) && errors.length === 0, JSON.stringify(start)); // Urdu: one picture per letter (Slice 10E)
    await page.screenshot({ path: path.join(SHOTS_5T, `scene-card-${name}-start.png`) });
    // The pictures to find are the ones whose picture is a shadow on the card.
    const targets = await page.evaluate(() => {
      const shadows = [...document.querySelectorAll('.sc-card .sc-shadow')].map((s) => s.innerHTML);
      return [...document.querySelectorAll('.sc-obj')].map((el, i) => ({ i, art: el.querySelector('svg, img')?.outerHTML ?? '' }))
        .filter((o) => shadows.some((sh) => sh.includes(o.art) && o.art)).map((o) => o.i);
    });
    for (const [n, i] of targets.entries()) {
      await page.evaluate((i) => document.querySelectorAll('.sc-obj')[i].click(), i);
      await page.waitForTimeout(n === targets.length - 1 ? 2600 : 2400);
      if (n === targets.length - 2) await page.screenshot({ path: path.join(SHOTS_5T, `scene-card-${name}-finding.png`) });
    }
    const end = await page.evaluate(() => ({ got: document.querySelectorAll('.sc-card .sc-slot.got').length, show: document.querySelector('.sc-card')?.classList.contains('show') }));
    await page.screenshot({ path: path.join(SHOTS_5T, `scene-card-${name}-all-found.png`) });
    check(`${id} find scene: every found picture is on the card, which comes to the middle`, end.got === targets.length && targets.length === start.shadows && end.show === true && errors.length === 0, JSON.stringify({ ...end, targets: targets.length }));
    await page.close();
  }
}

// Slice 5T (ruled paper): ا آ ب ت ل ط ک ج س ن ے side by side, each cropped from
// its own screen at 1280 x 800 (one scale, one baseline: the crops line up),
// right to left as Urdu is read; and single shots of ا, ب and ے.
const RULED = [['ur-alif', 'ا'], ['ur-alif-madd', 'آ'], ['ur-be', 'ب'], ['ur-te', 'ت'], ['ur-lam', 'ل'], ['ur-toe', 'ط'], ['ur-kaf', 'ک'], ['ur-jeem', 'ج'], ['ur-seen', 'س'], ['ur-noon', 'ن'], ['ur-bari-ye', 'ے']];
async function ruledSheet(browser, base) {
  fs.mkdirSync(SHOTS_5T, { recursive: true });
  const crops = [];
  const sizes = {};
  for (const [id, glyph] of RULED) {
    const { page, errors } = await openApp(browser, base, `?char=${id}`, [1280, 800]);
    await page.waitForTimeout(2500);
    const box = await page.evaluate(() => {
      const bs = [...document.querySelectorAll('#lines polyline, #lines circle')].map((e) => e.getBoundingClientRect()).filter((b) => b.width + b.height > 0);
      const lines = [...document.querySelectorAll('#lines > line')].map((l) => Number(l.getAttribute('y1')));
      return { x0: Math.min(...bs.map((b) => b.left)), x1: Math.max(...bs.map((b) => b.right)), lines };
    });
    const dot = await page.evaluate(() => { const bs = [...document.querySelectorAll('#lines polyline')].map((e) => e.getBBox()); return { top: Math.min(...bs.map((b) => b.y)), bottom: Math.max(...bs.map((b) => b.y + b.height)) }; });
    sizes[glyph] = { row: Math.round(box.lines[1] - box.lines[0]), aboveBaseline: Math.round(box.lines[1] - dot.top), belowBaseline: Math.max(0, Math.round(dot.bottom - box.lines[1])) };
    check(`${id}: blue and green lines, no error`, box.lines.length === 2 && errors.length === 0, errors.join('; '));
    const x = Math.max(0, Math.floor(box.x0) - 20);
    const file = path.join(SHOTS_5T, `ruled-crop-${id}.png`);
    await page.screenshot({ path: file, clip: { x, y: 0, width: Math.min(1280 - x, Math.ceil(box.x1 - box.x0) + 40), height: 800 } });
    crops.push({ file, glyph });
    if (['ur-alif', 'ur-be', 'ur-bari-ye'].includes(id)) await page.screenshot({ path: path.join(SHOTS_5T, `ruled-${id.slice(3)}.png`) });
    await page.close();
  }
  console.log('sizes (px at 1280x800):', JSON.stringify(sizes));
  fs.writeFileSync(path.join(SHOTS_5T, 'ruled-sizes.json'), `${JSON.stringify(sizes, null, 2)}\n`);
  const img = (f) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`;
  const cells = crops.map(({ file, glyph }) => `<figure><img src="${img(file)}"><figcaption>${glyph}<br><small>${sizes[glyph].aboveBaseline} px up${sizes[glyph].belowBaseline ? `, ${sizes[glyph].belowBaseline} down` : ''}</small></figcaption></figure>`).join('');
  const page = await browser.newPage({ viewport: { width: 2400, height: 560 }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#fff;font:600 30px 'Noto Naskh Arabic',serif}main{display:inline-flex;flex-direction:row-reverse;align-items:flex-start;gap:0}figure{margin:0;text-align:center}img{height:480px;display:block}figcaption{padding:6px 0;font-size:34px}small{font:400 16px sans-serif;color:#555}</style><main>${cells}</main>`);
  const width = await page.evaluate(() => document.querySelector('main').getBoundingClientRect().width);
  await page.setViewportSize({ width: Math.ceil(width), height: 560 });
  await page.screenshot({ path: path.join(SHOTS_5T, 'ruled-sheet-1280x800.png'), fullPage: true });
  await page.close();
  for (const { file } of crops) fs.unlinkSync(file);
}

// Slice 5U: fair judging and the help ladder, on the practice page (screenshots in docs/screenshots/slice-5u/).
const SHOTS_5U = path.join(__dirname, '..', 'docs', 'screenshots', 'slice-5u');
// Points in letter units -> area px, in practice space k of character id.
function practicePx(page, id, k, strokes) {
  return page.evaluate(async ({ id, k, strokes }) => {
    const R = await import('/src/render.js');
    const S = await import('/src/session.js');
    const P = await import('/src/practice.js');
    const area = document.getElementById('area');
    const c = await (await fetch(`/data/chars/${S.charFile(id)}.json`)).json();
    const L = P.practiceLayout(area.clientWidth, area.clientHeight, c, undefined, { rtl: c.direction === 'rtl' });
    const [dx, dy] = L.shifts[k];
    const toPx = R.letterToPx(L, L.offset);
    return strokes.map((pts) => pts.map(([x, y]) => toPx([x + dx, y + dy])));
  }, { id, k, strokes });
}
const arcPts = (cx, cy, rx, ry, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => {
  const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
  return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
});
// Her ink's pixels inside an area-px box (the ink canvas).
function inkIn(page, box) {
  return page.evaluate((b) => {
    const cv = document.getElementById('ink');
    const r = cv.getBoundingClientRect();
    const sx = cv.width / r.width;
    const d = cv.getContext('2d').getImageData(Math.round(b.x0 * sx), Math.round(b.y0 * sx), Math.round((b.x1 - b.x0) * sx), Math.round((b.y1 - b.y0) * sx)).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n += 1;
    return n;
  }, box);
}
const helperMarks = (page) => page.evaluate(() => ({ dots: document.querySelectorAll('#lines .copy-dot').length, ghost: document.querySelectorAll('#lines .copy-ghost').length }));

async function slice5uChecks(browser, base) {
  fs.mkdirSync(SHOTS_5U, { recursive: true });
  const screen = [1280, 800];
  // 1. The ladder on the L practice page: an O written three times in box 2.
  {
    const { page, errors } = await openApp(browser, base, '?practice=L', screen);
    await page.waitForTimeout(3000);
    await traceAll(page, await geometry(page, { kind: 'practice', id: 'L', space: 0 }));
    await waitForBox(page, 1);
    const [ring] = await practicePx(page, 'L', 1, [arcPts(0.3, 0.5, 0.25, 0.42, -90, 270, 40)]);
    const box = { x0: Math.min(...ring.map((p) => p[0])) - 10, x1: Math.max(...ring.map((p) => p[0])) + 10, y0: Math.min(...ring.map((p) => p[1])) - 10, y1: Math.max(...ring.map((p) => p[1])) + 10 };
    const seen = [];
    for (let miss = 1; miss <= 3; miss++) {
      await draw(page, ring);
      await until(page, async () => (await noteText(page)).length > 0, 9000);
      if (miss < 3) await page.waitForTimeout(4500);
      else { await until(page, async () => (await lit(page)) >= 2, 20000); await page.waitForTimeout(300); }
      const m = await helperMarks(page);
      seen.push({ miss, ...m, lit: await lit(page), lights: await page.evaluate(() => [...document.querySelectorAll('#rounds .rl')].map((e) => e.className).join('/')), ink: await inkIn(page, box) });
      await page.screenshot({ path: path.join(SHOTS_5U, `ladder-L-miss-${miss}.png`) });
    }
    const [a, b, c] = seen;
    check('5U ladder: after 1 miss the start dot, no dotted letter', a.dots >= 1 && a.ghost === 0 && a.lit === 1, JSON.stringify(a));
    check('5U ladder: after 2 misses the dotted letter', b.ghost >= 1 && b.lit === 1, JSON.stringify(b));
    check('5U ladder: the 3rd miss counts with help, her letter stays', c.lit === 2 && c.ink > 200, JSON.stringify(c));
    check('5U ladder: no rescue, no error', (await rescues(page)).length === 0 && errors.length === 0, errors.join('; '));
    await page.close();
  }
  // 2. The r practice page: a short-arch r in two strokes (stem, a pause, then the arch) lights box 2.
  {
    const { page, errors } = await openApp(browser, base, '?practice=r', screen);
    await page.waitForTimeout(3000);
    await traceAll(page, await geometry(page, { kind: 'practice', id: 'r', space: 0 }));
    await waitForBox(page, 1);
    const [stem, arch] = await practicePx(page, 'r', 1, [[[0.08, 0.5], [0.08, 0.75], [0.08, 1]], arcPts(0.21, 0.72, 0.13, 0.19, 180, 305)]);
    const fine = (pts) => pts.flatMap((p, i) => (i === 0 ? [p] : Array.from({ length: 6 }, (_, j) => [pts[i - 1][0] + ((p[0] - pts[i - 1][0]) * (j + 1)) / 6, pts[i - 1][1] + ((p[1] - pts[i - 1][1]) * (j + 1)) / 6])));
    await draw(page, fine(stem));
    await page.waitForTimeout(1500); // she pauses before the arch
    await draw(page, arch);
    const ok = await until(page, async () => (await lit(page)) >= 2, 12000);
    await page.screenshot({ path: path.join(SHOTS_5U, 'practice-r-short-arch.png') });
    check('5U: a short-arch r (stem, pause, arch) counts on its practice page', ok && errors.length === 0, `${await lit(page)} lit ${errors.join('; ')}`);
    await page.close();
  }
}

async function slice5tChecks(browser, base) {
  fs.mkdirSync(SHOTS_5T, { recursive: true });
  await urduScaleShots(browser, base);
  await ruledSheet(browser, base);
  const screen = [1280, 800];
  // 1. The A practice page refuses a Λ: the grown-up's line, Jugnu draws the bar, the guide on her letter.
  {
    const { page, errors } = await openApp(browser, base, '?practice=A', screen);
    await page.waitForTimeout(3000);
    await traceAll(page, await geometry(page, { kind: 'practice', id: 'A', space: 0 }));
    await waitForBox(page, 1);
    const legs = (await geometry(page, { kind: 'practice', id: 'A', space: 1 })).filter((s) => !/bar/.test(s.part ?? ''));
    const wobble = (pts) => pts.map(([x, y], i) => [x + 4 * Math.sin(i / 3), y + 3 * Math.cos(i / 4)]);
    for (const s of legs) { await draw(page, wobble(s.pts)); await page.waitForTimeout(500); }
    let line = '';
    await until(page, async () => { line = await noteText(page); return line.length > 0; }, 9000);
    await page.waitForTimeout(400);
    const lit1 = await lit(page);
    await page.waitForTimeout(500); // the guide at its brightest
    await page.screenshot({ path: path.join(SHOTS_5T, 'practice-A-refuses-lambda.png') });
    check('A practice page: a Λ does not light a firefly', lit1 === 1, `${lit1} lit`);
    check('A practice page: "Almost! Add the missing bar."', line === 'Almost! Add the missing bar.' && errors.length === 0, `${line} ${errors.join('; ')}`);
    // The dashed gold guide lies between her two legs (space 2), at the bar's height.
    const legsBox = { x0: Math.min(...legs.flatMap((l) => l.pts.map((q) => q[0]))), x1: Math.max(...legs.flatMap((l) => l.pts.map((q) => q[0]))) };
    const guide = await page.evaluate(() => { const g = [...document.querySelectorAll('#fx polyline')].find((p) => p.getAttribute('stroke-dasharray')); if (!g) return null; const r = g.getBoundingClientRect(); return { x0: r.left, x1: r.right }; });
    check('A practice page: the dashed gold guide shows where the bar goes, on her letter', !!guide && guide.x0 > legsBox.x0 && guide.x1 < legsBox.x1, JSON.stringify({ guide, legsBox }));
    check('A practice page: no rescue', (await rescues(page)).length === 0);
    await page.close();
  }
  // 2. The "a" practice page: 4 boxes; one-stroke a's are not coached; a different order is shown once only.
  {
    const { page, errors } = await openApp(browser, base, '?practice=a', screen);
    await page.waitForTimeout(3000);
    const boxes = await page.evaluate(() => document.querySelectorAll('.practice-spaces rect').length);
    check('a practice page: 4 boxes', boxes === 4, `${boxes}`);
    await traceAll(page, await geometry(page, { kind: 'practice', id: 'a', space: 0 }));
    await waitForBox(page, 1);
    const lines = [];
    for (const [k, how] of [[1, 'one stroke'], [2, 'stick first'], [3, 'stick first']]) {
      const plan = how === 'one stroke' ? 1 : 0;
      let s = await geometry(page, { kind: 'practice', id: 'a', space: k, plan });
      if (how === 'stick first') s = [s[1], s[0]];
      for (const st of s) { await draw(page, st.pts); await page.waitForTimeout(300); }
      await page.waitForTimeout(700);
      lines.push(await noteText(page));
      await waitForBox(page, k + 1);
    }
    check('a practice page: a one-stroke a gets no coaching', lines[0] === '', JSON.stringify(lines));
    check('a practice page: the usual way is shown once on the page, not again', lines[1] === 'Well done! Here is the usual way.' && lines[2] === '', JSON.stringify(lines));
    check('a practice page: all 4 fireflies', (await lit(page)) === 4 && errors.length === 0, errors.join('; '));
    await page.screenshot({ path: path.join(SHOTS_5T, 'practice-a-four-boxes.png') });
    await page.close();
  }
  // 3. A touch during a demonstration stops it and she writes at once.
  {
    const { page, errors } = await openApp(browser, base, '?practice=E', screen);
    await page.waitForTimeout(3000);
    await traceAll(page, await geometry(page, { kind: 'practice', id: 'E', space: 0 }));
    await waitForBox(page, 1);
    const e = await geometry(page, { kind: 'practice', id: 'E', space: 1 });
    await draw(page, e[0].pts);
    // The hint: after copyHintMs Jugnu starts drawing the next stroke on space 1.
    const trails = () => page.evaluate(() => document.querySelectorAll('#fx polyline').length);
    await until(page, async () => (await trails()) > 0, 9000);
    await page.waitForTimeout(150);
    const t0 = await trails();
    await draw(page, e[1].pts);
    await page.waitForTimeout(150);
    const inked = await page.evaluate(() => document.querySelectorAll('#fx polyline').length);
    check('a touch during Jugnu\'s hint ends it at once', t0 > 0 && inked === 0 && errors.length === 0, `trails ${t0} -> ${inked}`);
    await page.close();
  }
  // 4. Urdu practice pages: 4 boxes, right to left (two rows on the tablet).
  for (const [id, name] of [['ur-be', 'be'], ['ur-alif', 'alif'], ['ur-seen', 'seen']]) {
    const { page, errors } = await openApp(browser, base, `?practice=${id}`, screen);
    await page.waitForTimeout(5000);
    const boxes = await page.evaluate(() => document.querySelectorAll('.practice-spaces rect').length);
    check(`${id} practice page: 4 boxes`, boxes === 4 && errors.length === 0, `${boxes} ${errors.join('; ')}`);
    await page.screenshot({ path: path.join(SHOTS_5T, `practice-urdu-${name}.png`) });
    await page.close();
  }
  await sceneCardShots(browser, base);
}
