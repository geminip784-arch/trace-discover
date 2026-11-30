// Slice 5P: checks in a real browser (Chrome, through Playwright), for a grown-up
// or Claude to run by hand. Not part of `npm test`, never loaded by the app, and
// it adds no package: it needs a computer that already has Playwright.
//
//   node tools/browser-checks.cjs            the checks, screenshots in tools/shots/
//   node tools/browser-checks.cjs --fuzz-all random strokes on every character (slow)
//   node tools/browser-checks.cjs --unlocks  only Slice 5R's checks (level pips, the
//                                            unlock switch); its screenshots go to
//                                            docs/screenshots/slice-5r/
//   node tools/browser-checks.cjs --picture-words  only Slice 10E part 2's checks (an
//                                            Urdu letter's picture beside it); its
//                                            screenshots go to docs/screenshots/slice-10e/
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
    const out = (c, toPx, plan, dx = 0) => V.planStrokes(c, plan).map((s) => ({ kind: s.kind, part: s.part ?? null, pts: s.points.map(([x, y]) => toPx([x + dx, y])), centre: toPx([centre(s.points)[0] + dx, centre(s.points)[1]]) }));
    if (spec.kind === 'trace' || spec.kind === 'copy') {
      const c = await load(spec.id);
      const { layout, offset } = R.writingLayout(w, h, c, spec.kind === 'copy');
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

  if (process.argv.includes('--urdu-band')) {
    await urduBandChecks(browser, base);
    await browser.close();
    server.close();
    return report();
  }
  if (process.argv.includes('--picture-words')) {
    await pictureWordChecks(browser, base);
    await browser.close();
    server.close();
    return report();
  }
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
  await tap(page, `.book[aria-label="${book}"]`);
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
    await tap(page, '.book[aria-label="games"]');
    await page.waitForTimeout(2200);
    await tap(page, '[data-kind="memory"]');
    await page.waitForTimeout(1200);
    const got = await pipsOf(page, '.gm-tile');
    check(`switch on for Sara only: ${who}'s Memory tiles ${got.join(' ')}`, got.join() === want);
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
const pictureBox = (page) => page.evaluate(() => {
  const el = document.getElementById('wordpic');
  if (el.hidden || !el.querySelector('svg')) return null;
  const r = el.getBoundingClientRect();
  return { x0: r.left, x1: r.right, y0: r.top, y1: r.bottom, side: el.dataset.side };
});
const inkBox = (strokes) => {
  const pts = strokes.flatMap((s) => s.pts);
  return { x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])) };
};
const apart = (a, b) => a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0;

async function pictureWordChecks(browser, base) {
  fs.mkdirSync(SHOTS_10E, { recursive: true });
  const cases = [['ur-alif-madd', 'left', 'alif-madd'], ['ur-be', 'left', 'be'], ['ur-tte', 'left', 'tte'], ['ur-jeem', 'right', 'jeem']];
  for (const screen of SCREENS) {
    for (const [id, side, name] of cases) {
      const { page, errors } = await openApp(browser, base, `?char=${id}`, screen);
      await page.waitForTimeout(2500);
      const strokes = await geometry(page, { kind: 'trace', id });
      const before = await pictureBox(page);
      await traceAll(page, strokes, 1);
      await page.waitForTimeout(1500);
      const after = await pictureBox(page);
      const ink = inkBox(strokes);
      const ok = !before && after && after.side === side && apart(after, ink) && after.x0 >= 136 && after.x1 <= screen[0] && after.y0 >= 0 && after.y1 <= screen[1];
      check(`${id} ${screen.join('x')}: no picture in round 1; once finished, its picture on the ${side}, clear of the letter and the buttons`, ok && errors.length === 0, `${JSON.stringify({ before, after, ink })} ${errors.join('; ')}`);
      // Round 2: the picture stays.
      await until(page, async () => (await page.evaluate(() => document.querySelectorAll('#lines circle').length)) > 0, 8000);
      await page.waitForTimeout(3500);
      const kept = await pictureBox(page);
      check(`${id} ${screen.join('x')}: the picture stays for round 2`, !!kept && Math.abs(kept.x0 - after.x0) < 1, JSON.stringify(kept));
      if (screen[1] === 800 && id !== 'ur-jeem') await page.screenshot({ path: path.join(SHOTS_10E, `picture-${name}.png`) });
      if (screen[1] === 800 && id === 'ur-jeem') await page.screenshot({ path: path.join(SHOTS_10E, `picture-${name}-right.png`) });
      // Finishing round 2 still moves her on, with no rescue.
      const r2 = await geometry(page, { kind: 'trace', id });
      await traceAll(page, r2, 2);
      const moved = await until(page, () => areaHidden(page), 15000);
      const resc = await rescues(page);
      check(`${id} ${screen.join('x')}: round 2 finishes and moves on, no rescue`, moved && resc.length === 0, JSON.stringify(resc));
      await page.close();
    }
    // A review: the picture comes after a copy that counts, under the model card's letter.
    {
      const { page, errors } = await openApp(browser, base, '?debug=1&char=ur-be&review=1', screen);
      // Her real saved data (every key but the test copies), to compare after the review.
      const realKeys = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => !k.startsWith('test.')).sort().map((k) => [k, localStorage.getItem(k)])));
      const realBefore = await realKeys();
      await page.waitForTimeout(10000); // Jugnu first draws it on the model card; touches wait
      const before = await pictureBox(page);
      const strokes = await geometry(page, { kind: 'copy', id: 'ur-be' });
      await traceAll(page, strokes, 3, 300);
      const got = await until(page, async () => !!(await pictureBox(page)), 15000);
      await page.waitForTimeout(700); // its pop-in
      const after = await pictureBox(page);
      if (screen[1] === 800) await page.screenshot({ path: path.join(SHOTS_10E, 'picture-be-review.png') });
      check(`ur-be review ${screen.join('x')}: no picture before; after a copy that counts, under the model card`, !before && got && after?.side === 'below' && apart(after, inkBox(strokes)) && errors.length === 0, `${JSON.stringify(after)} ${errors.join('; ')}`);
      // ?review=1 is test-only: once the review has finished and moved on, her real data is unchanged.
      await until(page, () => areaHidden(page), 15000);
      await page.waitForTimeout(500);
      const realAfter = await realKeys();
      const testKeys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('test.')));
      check(`ur-be review ${screen.join('x')}: ?debug=1&review=1 saves only to test keys; her real data is unchanged`, JSON.stringify(realAfter) === JSON.stringify(realBefore) && testKeys.length > 0, `test keys: ${testKeys.join(', ')}`);
      await page.close();
    }
    // Without ?debug=1, ?review=1 does nothing: a normal practice (two round lights, no model card).
    {
      const { page, errors } = await openApp(browser, base, '?char=ur-be&review=1', screen);
      await page.waitForTimeout(2500);
      const lights = await page.evaluate(() => document.querySelectorAll('#rounds .rl').length);
      check(`ur-be ${screen.join('x')}: ?review=1 without ?debug=1 opens a normal practice`, lights === 2 && errors.length === 0, `round lights ${lights}`);
      await page.close();
    }
  }
}
