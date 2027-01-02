// The offline check (PR J): the published site with no internet, in Chromium
// through Playwright. Not part of `npm test` (tests/offline.test.js is).
//
//   node tools/offline-checks.cjs            both sizes, then the update
//   node tools/offline-checks.cjs --quick    the tablet only, then the update
//   node tools/offline-checks.cjs --webkit   in Safari's engine (iPad and iPhone)
//   node tools/offline-checks.cjs --part update   one part alone (update, broken or folder)
//
// It builds the site (tools/build-site.js) into a temporary folder, serves it,
// and on 1280 x 800 and 915 x 412:
//   1. opens the app online until the service worker is active;
//   2. goes offline: Playwright's setOffline, and the server also refuses every
//      connection and counts the tries, so nothing can slip through;
//   3. reloads and opens every screen: each must come whole from the service
//      worker, with no failed request, no broken picture, no missing font and no
//      page error; then every file on the list is read back and checked by hash.
// Then: a first install that breaks partway, the app in a folder (as on GitHub
// Pages), and an update (the old version stays while a page is open, the new one
// runs after every page is closed; a star earned before it and a voice clip stay).
// Screenshots: tools/shots/offline/ (not committed).

const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { AsyncLocalStorage } = require('async_hooks');
const playwright = require('playwright');
// --webkit: Safari's engine (iPad and iPhone) instead of Chrome's.
const ENGINE = process.argv.includes('--webkit') ? 'webkit' : 'chromium';
// Playwright's setOffline stops WebKit before its service worker can answer; there
// the server alone goes away (`net.down`): it counts every try, and answers 503
// where Chrome's is cut off. A cut connection crashed the Linux WebKit's network
// process now and then (libsoup, soup_session_preconnect_async, which an iPad or
// iPhone does not use); any try fails the check, whatever its answer.
const goOffline = (ctx) => (ENGINE === 'webkit' ? null : ctx.setOffline(true));
const { SCREENS, openGame } = require('./device-checks.cjs');
const { openFromHome, tapHome, tapTarget } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(__dirname, 'shots', 'offline');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'offline-checks-'));
const NAME = 'Mina'; // made up
const SIZES = [{ id: 'tablet', w: 1280, h: 800 }, { id: 's24', w: 915, h: 412 }];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
const FOLDER = '/trace-discover/'; // the app's folder on GitHub Pages

// The parts run side by side (PARTS at a time), each with its own server and its
// own browser profile; a part's lines are printed together when it ends.
const PARTS = 8;
const lines = new AsyncLocalStorage();
const results = [];
function check(name, ok, detail = '') {
  results.push(ok);
  lines.getStore().push(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
}

// Serves net.dir. net.down: every try is refused and counted. net.broken:
// a file that is cut off. Files may be kept 10 minutes, as GitHub Pages says.
function serve(net) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let file = decodeURIComponent(req.url.split('?')[0]);
      if (net.down) {
        // The browser itself looks for a newer sw.js at every start: expected, and harmless offline.
        if (!file.endsWith('/sw.js')) net.tries.push(file);
        if (ENGINE === 'webkit') { res.writeHead(503); res.end(); } else req.socket.destroy();
        return;
      }
      if (file.startsWith(FOLDER)) file = file.slice(FOLDER.length - 1);
      if (file.endsWith('/')) file += 'index.html';
      if (net.broken && file.endsWith(net.broken)) { net.brokenHits++; req.socket.destroy(); return; }
      const full = path.join(net.dir, file);
      fs.readFile(full, (err, data) => {
        if (err || !full.startsWith(net.dir)) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'content-type': TYPES[path.extname(full)] || 'application/octet-stream', 'cache-control': 'max-age=600' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function newApp(browser, base, { w, h }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: ENGINE === 'chromium' && w < 1000 });
  const page = await ctx.newPage();
  await page.goto(`${base}data/credits.js`); // any page on the address, to fill localStorage
  await page.evaluate(([name]) => {
    const d = new Date();
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const seed = {
      'td.children': JSON.stringify({ next: 2, list: [{ id: 'c1', name, sayAs: '', animal: 'cat', color: '#E53935' }] }),
      'td.current': 'c1', 'td.migration': 'done', 'td.welcomed': 'yes', 'td.lastVisit': day,
      'td.child.c1.lastVisit': day, 'td.child.c1.unlockAll': 'on', 'td.a2hsSeen': 'yes',
    };
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
  }, [NAME]);
  return { ctx, page };
}
const waitActive = (page) => page.evaluate(() => Promise.race([
  navigator.serviceWorker.ready.then((r) => new Promise((res) => {
    const go = () => (r.active.state === 'activated' ? res(true) : r.active.addEventListener('statechange', go, { once: true }));
    go();
  })),
  new Promise((res) => setTimeout(() => res(false), 60000)),
]));
const controlled = (page) => page.evaluate(() => !!navigator.serviceWorker.controller);
const cacheNames = (page) => page.evaluate(() => caches.keys());

// Notes everything that goes wrong on a page, until the next take().
function watch(page) {
  let bad = [], served = 0;
  page.on('pageerror', (e) => bad.push(`page error: ${e.message}`));
  // A request the page itself dropped by moving on is not a failure.
  // The look for a newer sw.js fails offline, as expected (see the server above): WebKit reports it here.
  page.on('requestfailed', (r) => { if (new URL(r.url()).pathname.endsWith('/sw.js')) return; if (r.failure()?.errorText !== 'net::ERR_ABORTED') bad.push(`failed: ${new URL(r.url()).pathname} ${r.failure()?.errorText}`); });
  page.on('response', (r) => {
    if (!r.url().startsWith('http')) return;
    if (r.status() >= 400 && !new URL(r.url()).pathname.endsWith('/sw.js')) bad.push(`${r.status()}: ${r.url()}`);
    if (r.fromServiceWorker()) served++;
  });
  return { take: () => { const t = { bad, served }; bad = []; served = 0; return t; } };
}
// Pictures that did not load and fonts that failed, on the screen showing now. A slow
// machine may still be loading them, so it looks again for up to DRAW_MS; what is
// still missing then is a failure.
const DRAW_MS = 10000;
async function undrawn(page) {
  const end = Date.now() + DRAW_MS;
  for (;;) {
    const out = await undrawnNow(page);
    if (!out.length || Date.now() > end) return out;
    await page.waitForTimeout(250);
  }
}
const undrawnNow = (page) => page.evaluate(async () => {
  const out = [];
  for (const i of document.querySelectorAll('img')) if (i.getAttribute('src') && !(i.complete && i.naturalWidth > 0)) out.push(`picture: ${i.getAttribute('src').slice(0, 80)}`);
  for (const el of document.querySelectorAll('svg image')) {
    const src = el.getAttribute('href') ?? el.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
    if (!src) continue;
    const i = new Image();
    i.src = src;
    await i.decode().catch(() => { if (!i.naturalWidth) out.push(`picture: ${src.slice(0, 80)}`); });
  }
  for (const f of document.fonts) if (f.status === 'error') out.push(`font: ${f.family} ${f.weight}`);
  const shown = [...document.querySelectorAll('body > * *')].some((e) => { const r = e.getBoundingClientRect(); return r.width > 100 && r.height > 50; });
  if (!shown) out.push('nothing on the screen');
  return out;
});

// The screens: the device check's own ways to reach them, and a few of its own.
const D = Object.fromEntries(SCREENS.map((s) => [s.id, s]));
const from = (id, name) => ({ ...D[id], name });
const VISIT = [
  { id: 'home', name: 'home', url: '' },
  from('0-door', 'the front door'),
  from('1-room-learn', 'Learn room'), from('1-room-play', 'Play room'), from('1-room-explore', 'Explore room'), from('1-room-deen', 'My Deen room'),
  from('b-abc', 'English letter board'), from('b-num', 'number board'), from('8-urdu-board', 'Urdu letter board'),
  from('2-english-letter', 'tracing A'), from('3-urdu-letter', 'tracing an Urdu letter'), from('4-name', 'her name'),
  { id: 'p-abc', name: 'practice page: English A', url: '?practice=A', wait: 3000 },
  { id: 'p-num', name: 'practice page: number 3', url: '?practice=3', wait: 3000 },
  { id: 'p-urdu', name: 'practice page: Urdu ur-be', url: '?practice=ur-be', wait: 3000 },
  from('9-copy-review', 'review (copy it)'),
  from('1-games-shelf', 'the games shelf'),
  ...SCREENS.filter((s) => s.game && !s.act).map((s) => from(s.id, `game: ${s.game.join(' / ')}`)),
  from('n-page', 'the Numbers page'), from('n-train-2', 'the number train'), from('n-look-3', 'the fireflies'),
  from('q-menu', 'the maze adventures: their menu'), from('q-friend', 'the maze adventures: her friend'), from('q-maze', 'the maze adventures: a maze'), from('q-home', 'the maze adventures: the way home'),
  from('d-drawing-box', 'free drawing, crayon box open'),
  from('d-dots-picker', 'dot to dot: the menu'), from('d-dots-puzzle', 'dot to dot: a puzzle'), from('d-dots-coloring-box', 'dot to dot: colouring, crayon box open'),
  from('x-countries', 'Explore: the countries'), from('x-country', 'Explore: Qatar'),
  from('x-regions', 'Explore: the regions'), from('x-landmarks', 'Explore: a region\'s landmarks'), from('x-landmark', 'Explore: a landmark'),
  from('x-map', 'Explore: the world map'), from('x-surprise', 'Explore: a surprise from the globe'),
  from('w-days-1', 'Explore: the days of the week'), from('w-everyday', 'Explore: the everyday shelf'), from('w-skies', 'Explore: day and night'), from('w-seasons', 'Explore: the seasons'), from('w-weather-2', 'Explore: the weather'),
  { id: 'e-finds', name: 'Explore: her finds', book: 'finds' },
  { id: 'setup', name: 'the children page (?setup=1)', url: '?setup=1' },
];

async function visit(page, base, s) {
  await page.evaluate((s) => {
    localStorage.setItem('td.child.c1.stars', JSON.stringify(['A', '3', 'ur-be', 'name']));
    localStorage.removeItem('td.child.c1.drawBox');
    if (s.seen) localStorage.setItem('td.child.c1.howto', JSON.stringify([s.game[0], s.game[1].split('-')[0]])); else localStorage.removeItem('td.child.c1.howto');
    if (s.quest) localStorage.setItem('td.child.c1.quest', JSON.stringify(s.quest)); else localStorage.removeItem('td.child.c1.quest');
  }, { seen: s.seen, game: s.game, quest: s.quest });
  await page.goto(`${base}index.html${s.url ?? ''}`);
  await page.waitForTimeout(1500);
  let ok = true;
  if (s.game) ok = await openGame(page, s.game);
  if (s.book) ok = await openFromHome(page, s.book);
  if (s.room) ok = await tapHome(page, s.room, 1200);
  if (s.act && ok) ok = await s.act(page);
  await page.waitForTimeout(s.wait ?? 700);
  return ok;
}

// `screens`: this part's share of VISIT. `all`: also read back every file on the list.
async function offlineScreens(browser, base, net, size, screens, all) {
  const { ctx, page } = await newApp(browser, base, size);
  const w = watch(page);
  await page.goto(`${base}index.html`);
  const active = await waitActive(page);
  check(`${size.id} ${size.w}x${size.h}: opened online once: the service worker is active, the open page left alone`, active && !(await controlled(page)));
  await goOffline(ctx);
  net.down = true; net.tries = [];
  w.take();
  await page.reload();
  await page.waitForTimeout(1500);
  const reload = [...((await controlled(page)) ? [] : ['the service worker does not answer for the page']), ...w.take().bad, ...await undrawn(page)];
  check(`${size.id} offline: reloaded`, !reload.length, reload.join('; '));
  const dir = path.join(SHOTS, size.id);
  fs.mkdirSync(dir, { recursive: true });
  for (const s of screens) {
    let ok = false; const fails = [];
    try { ok = await visit(page, base, s); } catch (e) { fails.push(String(e.message).split('\n')[0]); }
    if (!ok) fails.push('could not open the screen');
    fails.push(...await undrawn(page));
    const seen = w.take();
    fails.push(...seen.bad);
    if (!seen.served) fails.push('nothing came from the service worker');
    if (net.tries.length) fails.push(`asked the internet for ${net.tries.splice(0).join(', ')}`);
    await page.screenshot({ path: path.join(dir, `${s.id}.png`) });
    check(`${size.id} offline: ${s.name}`, !fails.length, fails.join('; '));
  }
  // Every file on the list, screens she has not opened included.
  const files = all ? listOf(net.dir) : [];
  const wrong = await page.evaluate(async (files) => {
    const out = [];
    for (const [f, sha] of files) {
      try {
        const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', await (await fetch(f)).arrayBuffer()));
        if (btoa(String.fromCharCode(...sum)) !== sha) out.push(f);
      } catch { out.push(f); }
    }
    return out;
  }, files);
  if (all) check(`${size.id} offline: all ${files.length} files on the list are there, each with the right content`, !wrong.length && !net.tries.length, wrong.slice(0, 5).join(', '));
  net.down = false;
  await ctx.close();
}
const swText = (dir) => fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
const versionOf = (dir) => swText(dir).match(/VERSION = '(\w+)'/)[1];
const listOf = (dir) => [...swText(dir).matchAll(/^ {2}(\[".*"\]),$/gm)].map((m) => JSON.parse(m[1]));

// The internet drops during the first download.
async function brokenInstall(browser, base, net) {
  const { ctx, page } = await newApp(browser, base, SIZES[0]);
  net.broken = 'scene-zoo.webp'; net.brokenHits = 0;
  await page.goto(`${base}index.html`);
  for (let i = 0; i < 60 && !net.brokenHits; i++) await page.waitForTimeout(250);
  await page.waitForTimeout(3000);
  const left = await cacheNames(page);
  const reg = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r?.active || r?.waiting); });
  const works = await tapHome(page, 'learn', 1200);
  check('a first install that breaks partway: no cache left, nothing installed, the app goes on online', net.brokenHits > 0 && !left.length && !reg && works && !(await undrawn(page)).length, JSON.stringify({ hits: net.brokenHits, left, reg, works }));
  net.broken = null;
  await page.goto(`${base}index.html`);
  check('the next start tries again and installs', await waitActive(page));
  await ctx.close();
}

// The app in a folder of its address, opened by the folder alone, as installed from GitHub Pages.
async function inFolder(browser, origin, net) {
  const { ctx, page } = await newApp(browser, origin, SIZES[0]);
  await page.goto(origin + FOLDER.slice(1));
  await waitActive(page);
  await goOffline(ctx);
  net.down = true; net.tries = [];
  await page.close();
  const again = await ctx.newPage();
  const w = watch(again);
  await again.goto(origin + FOLDER.slice(1));
  await again.waitForTimeout(2000);
  const { bad } = w.take();
  check(`offline in the folder ${FOLDER}, opened by the manifest's start address`, (await controlled(again)) && !bad.length && !(await undrawn(again)).length && !net.tries.length, bad.join('; '));
  net.down = false;
  await ctx.close();
}

// Traces `id` through its rounds, as she does, until its star is saved.
async function earnStar(page, base, id) {
  await page.goto(`${base}index.html?char=${id}`);
  await page.waitForTimeout(3500);
  const starred = () => page.evaluate((id) => JSON.parse(localStorage.getItem('td.child.c1.stars') || '[]').includes(id), id);
  const strokes = await page.evaluate(async (id) => {
    // Where the letter is drawn: its lines give the scale, its first start dot ("1") the side.
    const S = await import('/src/session.js');
    const V = await import('/src/variants.js');
    const c = await (await fetch(`/data/chars/${S.charFile(id)}.json`)).json();
    const y = (at) => { const r = document.querySelector(`#lines line[data-y="${at}"]`).getBoundingClientRect(); return r.top + r.height / 2; };
    const unit = y(1) - y(0);
    const plan = V.planStrokes(c, 0);
    const one = [...document.querySelectorAll('#lines text')].find((t) => t.textContent.trim() === '1').getBoundingClientRect();
    const left = one.left + one.width / 2 - plan[0].points[0][0] * unit;
    const a = document.getElementById('area').getBoundingClientRect();
    return plan.map((s) => s.points.map(([px, py]) => [left + px * unit - a.left, y(0) + py * unit - a.top]));
  }, id);
  // Rounds 1 and 2 have the letter in the same place; then the star.
  for (let round = 0; round < 4 && !(await starred()); round++) {
    for (const pts of strokes) {
      await page.evaluate(async (pts) => {
        const el = document.getElementById('area');
        const r = el.getBoundingClientRect();
        const ev = (type, [x, y]) => el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: r.left + x, clientY: r.top + y, bubbles: true, buttons: type === 'pointerup' ? 0 : 1 }));
        ev('pointerdown', pts[0]);
        for (const p of pts.slice(1)) { ev('pointermove', p); await new Promise((res) => setTimeout(res, 6)); }
        ev('pointerup', pts.at(-1));
      }, pts);
      await page.waitForTimeout(1000);
    }
    for (let i = 0; i < 12 && !(await starred()); i++) await page.waitForTimeout(500);
  }
  return starred();
}

async function update(browser, base, net, buildSite) {
  const oldDir = net.dir;
  const { ctx, page } = await newApp(browser, base, SIZES[0]);
  await page.goto(`${base}index.html`);
  await waitActive(page);
  await page.reload();
  check('update: she earns a star for L (traced stroke by stroke)', await earnStar(page, base, 'L'));
  // A voice clip, as the voice recorder saves it (src/voice-store.js).
  await page.evaluate(async () => (await import('/src/voice-store.js')).saveClips([{ id: 'check-clip', wav: new Uint8Array([1, 2, 3]) }]));
  const saved = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));

  // The changed build: index.html (a mark in its head) and one module.
  const root = path.join(TMP, 'changed');
  for (const f of ['index.html', 'manifest.webmanifest', 'sw.js', 'src', 'data', 'assets']) fs.cpSync(path.join(ROOT, f), path.join(root, f), { recursive: true });
  const edit = (f, fn) => fs.writeFileSync(path.join(root, f), fn(fs.readFileSync(path.join(root, f), 'utf8')));
  edit('index.html', (t) => t.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <meta name="check-build" content="2">'));
  edit('src/offline.js', (t) => `${t}\nexport const CHECK_BUILD = 2;\n`);
  net.dir = buildSite(path.join(TMP, 'site-2'), root);
  const [v1, v2] = [versionOf(oldDir), versionOf(net.dir)];
  const running = (p) => p.evaluate(async () => ({ page: document.querySelector('meta[name="check-build"]')?.content ?? '1', module: String((await (await fetch('src/offline.js')).text()).includes('CHECK_BUILD') ? 2 : 1) }));
  const is = (r, n) => r.page === n && r.module === n;

  // She opens the app (the old version answers); the new one downloads behind it.
  let loads = 0;
  await page.goto(`${base}index.html`);
  page.on('load', () => { loads++; });
  const waiting = await page.evaluate(async () => {
    for (let i = 0; i < 240; i++) { const r = await navigator.serviceWorker.getRegistration(); if (r?.waiting) return true; await new Promise((s) => setTimeout(s, 250)); }
    return false;
  });
  await page.waitForTimeout(3000);
  const names = await cacheNames(page);
  check(`update ${v1} -> ${v2}: the new version is downloaded and waits; both caches are there`, v1 !== v2 && waiting && names.length === 2, names.join(', '));
  check('update: the open page keeps the old version, with no reload', is(await running(page), '1') && loads === 0);
  await page.reload();
  await page.waitForTimeout(1500);
  check('update: a reload in the same window still runs the old version', is(await running(page), '1'));
  const before = await saved();
  await page.close();
  await new Promise((r) => setTimeout(r, 1500));

  // Closed, then opened again, with no internet: the new version is all there.
  await goOffline(ctx);
  net.down = true; net.tries = [];
  const again = await ctx.newPage();
  const w = watch(again);
  await again.goto(`${base}index.html`);
  await again.waitForTimeout(2000);
  const { bad } = w.take();
  const now = await cacheNames(again);
  check('update: every page closed, then opened again (offline): the new version runs', is(await running(again), '2') && !bad.length && !net.tries.length, bad.join('; '));
  check('update: the old cache is gone', now.length === 1 && now[0].endsWith(v2), now.join(', '));
  const kept = await again.evaluate(async (before) => {
    const changed = JSON.parse(before).filter(([k, v]) => localStorage.getItem(k) !== v).map(([k]) => k);
    return { star: JSON.parse(localStorage.getItem('td.child.c1.stars')).includes('L'), clip: (await (await import('/src/voice-store.js')).readClips()).has('check-clip'), changed };
  }, before);
  check('update: her star and the voice clip are still there', kept.star && kept.clip && !kept.changed.length, kept.changed.join(', '));
  net.down = false;
  await ctx.close();
}

async function main() {
  const { buildSite } = await import('./build-site.js');
  fs.rmSync(SHOTS, { recursive: true, force: true });
  const site = buildSite(path.join(TMP, 'site'));
  console.log(`Version ${versionOf(site)}, ${listOf(site).length} files`);
  const browser = await playwright[ENGINE].launch();
  const SHARES = 5; // each size's screens, dealt out over this many parts
  const parts = [
    (base, net) => update(browser, base, net, buildSite),
    ...(process.argv.includes('--quick') ? SIZES.slice(0, 1) : SIZES).flatMap((size) => Array.from({ length: SHARES }, (_, k) => (
      (base, net) => offlineScreens(browser, base, net, size, VISIT.filter((_, i) => i % SHARES === k), k === 0)))),
    (base, net) => brokenInstall(browser, base, net),
    (base, net) => inFolder(browser, base, net),
  ];
  const worker = async () => {
    while (parts.length) {
      const part = parts.shift();
      const net = { dir: site, down: false, broken: null, brokenHits: 0, tries: [] };
      const server = await serve(net);
      const out = [];
      await lines.run(out, () => part(`http://127.0.0.1:${server.address().port}/`, net).catch((e) => check('a part of the check stopped', false, e.stack)));
      server.close();
      console.log(out.join('\n'));
    }
  };
  const argOnly = process.argv.indexOf('--part'); // one part alone: update, broken or folder
  if (argOnly > 0) parts.splice(0, parts.length, { update: parts[0], broken: parts.at(-2), folder: parts.at(-1) }[process.argv[argOnly + 1]]);
  try {
    await Promise.all(Array.from({ length: PARTS }, worker));
  } finally {
    await browser.close();
    fs.rmSync(TMP, { recursive: true, force: true });
  }
  const failed = results.filter((ok) => !ok).length;
  console.log(`\n${results.length - failed} of ${results.length} offline checks pass.`);
  process.exitCode = failed ? 1 : 0;
}
main().catch((e) => { console.error(e); process.exit(1); });
