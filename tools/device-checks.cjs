// Slice 5Q: the device check. Drives the real app on many screen sizes, in
// Chromium (Android Chrome) and WebKit (iPad and iPhone Safari), takes
// screenshots and fails if the layout breaks. Not part of `npm test`, never
// loaded by the app, and it adds no package: it needs a computer that already
// has Playwright (and, for Safari, Playwright's WebKit).
//
//   node tools/device-checks.cjs                every device, both engines
//   node tools/device-checks.cjs --tab-only     only the Galaxy Tab sizes (Chromium)
//   node tools/device-checks.cjs --out <dir>    write screenshots there instead
//   node tools/device-checks.cjs --no-webkit    skip Safari
//   node tools/device-checks.cjs --webkit-in-chromium   where Playwright's WebKit is not
//                                               installed: the Safari sizes run in Chromium
//                                               instead (the layout check only, not Safari
//                                               itself); their screenshots go to --out or a
//                                               temporary folder, never over the Safari ones
//   node tools/device-checks.cjs --only small-phone,ipad-mini   only those devices
//   node tools/device-checks.cjs --screens home,name            only those screens
//
// Screenshots: docs/screenshots/devices/<device>-<orientation>/<screen>.png
//
// The layout check, on every screen of every size (upright phones and iPads
// show the turn picture, so only that is checked there):
//   - every button and tile she can tap is at least 88 CSS px each way;
//   - no two tappable things overlap;
//   - no tappable thing is cut off by the screen's edge;
//   - no button sits on the letter (its strokes' box), Jugnu, the round lights
//     or the picture word;
//   - the letter itself is not cut off and not smaller than MIN_UNIT;
//   - (PR B) each of home's five objects shows at least 88 px each way.
// It plays a made-up child ("Mina").

const { openFromHome, tapTarget, tapHome } = require('./room-path.cjs');
const { chromium, webkit } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const argOut = process.argv.indexOf('--out');
const OUT = argOut > 0 ? path.resolve(process.argv[argOut + 1]) : path.join(ROOT, 'docs', 'screenshots', 'devices');
const NAME = 'Mina'; // made up
const TARGET = 88;   // the smallest touch target, CSS px
const MIN_UNIT = 64; // the smallest sky-to-grass distance on screen, CSS px: smaller and a letter is too small to trace
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };

// The sizes, in CSS px. `safari` sizes are what Safari shows with its bars;
// the others are the full screen (installed home-screen app).
const DEVICES = [
  { id: 'galaxy-tab', o: 'landscape', w: 1280, h: 626, engine: 'chromium', note: 'Chrome' },
  { id: 'galaxy-tab', o: 'landscape-full', w: 1280, h: 800, engine: 'chromium', note: 'installed' },
  { id: 'ipad-10', o: 'landscape', w: 1180, h: 820, engine: 'webkit' },
  { id: 'ipad-10', o: 'portrait', w: 820, h: 1180, engine: 'webkit' },
  { id: 'ipad-mini', o: 'landscape', w: 1133, h: 744, engine: 'webkit' },
  { id: 'ipad-mini', o: 'portrait', w: 744, h: 1133, engine: 'webkit' },
  { id: 'large-phone', o: 'landscape', w: 932, h: 430, engine: 'webkit', note: 'iPhone Pro Max size, installed' },
  { id: 'large-phone', o: 'landscape-safari', w: 932, h: 370, engine: 'webkit', note: 'Safari bars showing' },
  { id: 'large-phone', o: 'landscape-android', w: 915, h: 412, engine: 'chromium', note: 'large Android phone' },
  { id: 'large-phone', o: 'portrait', w: 430, h: 932, engine: 'webkit' },
  { id: 'small-phone', o: 'landscape', w: 667, h: 375, engine: 'webkit', note: 'iPhone SE size, installed' },
  { id: 'small-phone', o: 'landscape-safari', w: 667, h: 330, engine: 'webkit', note: 'Safari bars showing' },
  { id: 'small-phone', o: 'landscape-android', w: 640, h: 360, engine: 'chromium', note: 'small Android phone' },
  { id: 'small-phone', o: 'portrait', w: 375, h: 667, engine: 'webkit' },
];

const SCREENS = [
  { id: '0-door', url: '?door=1' }, // PR B: the clay front door, its tiles on the path
  { id: '1-home', url: '' },
  // Slice H2: the four rooms, the games shelf and her gallery.
  { id: '1-room-learn', room: 'learn' },
  { id: '1-room-play', room: 'play' },
  { id: '1-room-explore', room: 'explore' },
  { id: '1-room-deen', room: 'deen' },
  { id: '1-games-shelf', book: 'games' },
  { id: '1-gallery', book: 'gallery' },
  { id: '2-english-letter', url: '?char=A', wait: 3500 },
  { id: '3-urdu-letter', url: '?char=ur-be', wait: 3500 },
  { id: '4-name', url: '?char=name', wait: 3500 },
  { id: '4b-long-name', url: '?char=name', wait: 3500, name: 'Rosamund' }, // made up: 8 letters, the longest the setup page takes
  { id: '4c-long-name-practice', url: '?practice=name', wait: 3500, name: 'Rosamund' },
  { id: '5-practice', url: '?practice=A', wait: 3500 },
  { id: '6-game-match', game: ['match', 'numbers'] },
  { id: '7-game-path', game: ['path', 'path'] },
  // Slice 5S: every game (one set of each kind and every level) and every board.
  { id: 'g-match-colors', game: ['match', 'colors'] },
  { id: 'g-match-shapes', game: ['match', 'shapes'] },
  { id: 'g-count-1', game: ['count', 'count-1'] },
  { id: 'g-path-rooms', game: ['path', 'path-rooms'] },
  { id: 'g-sort-colors', game: ['sort', 'sort-colors'] },
  { id: 'g-sort-kinds', game: ['sort', 'sort-kinds'] },
  { id: 'g-odd-kinds', game: ['odd', 'odd-kinds'] },
  { id: 'g-missing-1', game: ['missing', 'missing-1'] },
  { id: 'g-missing-2', game: ['missing', 'missing-2'] },
  { id: 'g-missing-3', game: ['missing', 'missing-3'] },
  { id: 'g-missing-4', game: ['missing', 'missing-4'] },
  { id: 'g-memory-1', game: ['memory', 'memory-1'] },
  { id: 'g-memory-2', game: ['memory', 'memory-2'] },
  { id: 'g-memory-3', game: ['memory', 'memory-3'] },
  { id: 'b-abc', book: 'abc' },
  { id: 'b-num', book: 'num' },
  // Extra checks (not in the list asked for): the Urdu board's font, and a review's copy round.
  { id: '8-urdu-board', book: 'urdu' },
  { id: '9-copy-review', url: '?debug=1&char=A&review=1', wait: 3500, debug: true },
];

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
  if (!ok || process.argv.includes('--verbose')) console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

async function openApp(browser, base, dev, url, name = NAME) {
  const ctx = await browser.newContext({ viewport: { width: dev.w, height: dev.h }, deviceScaleFactor: 1, hasTouch: true, isMobile: dev.engine === 'chromium' && dev.w < 1000 });
  // The same "random" deal on every run (a fixed seed), so before and after
  // screenshots of a game can be compared picture for picture.
  await ctx.addInitScript(() => {
    let seed = 20261201;
    Math.random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.goto(`${base}viewport.html`);
  await page.evaluate(([name, day]) => {
    localStorage.clear();
    localStorage.setItem('td.children', JSON.stringify({ next: 2, list: [{ id: 'c1', name, sayAs: '', animal: 'cat', color: '#E53935' }] }));
    localStorage.setItem('td.current', 'c1');
    localStorage.setItem('td.migration', 'done');
    localStorage.setItem('td.welcomed', 'yes');
    localStorage.setItem('td.lastVisit', day);
    localStorage.setItem('td.child.c1.lastVisit', day);
    localStorage.setItem('td.child.c1.unlockAll', 'on');
    localStorage.setItem('td.a2hsSeen', 'yes'); // the parent's grey line is checked on its own
  }, [name, today()]);
  await page.goto(`${base}index.html${url}`);
  await page.waitForTimeout(1500);
  return { ctx, page, errors };
}

async function tap(page, selector) {
  const el = await page.$(selector);
  if (!el) return false;
  await el.click({ force: true });
  await page.waitForTimeout(1200);
  return true;
}

// Slice H2: through the Play room's toy chest and the games shelf's cubby.
async function openGame(page, [kind, game]) {
  if (!(await openFromHome(page, 'games'))) return false;
  if (!(await tapTarget(page, kind))) return false;
  if (!(await tap(page, `[data-game="${game}"]`))) return false;
  await page.waitForTimeout(2500);
  return true;
}

// Everything the layout check needs, measured in the page.
function measure(page) {
  return page.evaluate(async () => {
    const vis = (el) => {
      if (!el || el.hidden || el.closest('[hidden]')) return false;
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
    const label = (el) => el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}${el.dataset.game ? `[${el.dataset.game}]` : ''}${el.dataset.kind ? `[${el.dataset.kind}]` : ''}`;
    const turn = document.getElementById('turn');
    const upright = turn && vis(turn);
    // Buttons and tiles she can tap: real buttons, role=button, and the menus' tiles.
    // Slice 5S: and the games' pieces she taps or drags.
    const tapSel = 'button, [role="button"], .tile, .next-tile, .gm-card, .gm-animal, .st-thing, .od-card, .mp-piece, .mm-card, .ct-tile';
    const taps = upright ? [] : [...document.querySelectorAll(tapSel)]
      .filter((el) => vis(el) && !el.parentElement.closest(tapSel) && getComputedStyle(el).pointerEvents !== 'none')
      .filter((el) => !el.closest('[style*="z-index: 10"]')) // ?debug=1's grown-up panels
      .map((el) => ({ label: label(el), ...box(el), fixed: el.classList.contains('btn') }));
    // Things a button must never sit on.
    const keep = [];
    for (const id of ['jugnu', 'rounds', 'wordpic']) {
      const el = document.getElementById(id);
      if (vis(el)) keep.push({ label: `#${id}`, ...box(el) });
    }
    // The letter: the bounding box of the track drawn in #lines (paths, not the lines themselves).
    let letter = null;
    let unit = null;
    const area = document.getElementById('area');
    if (vis(area)) {
      const lines = document.getElementById('lines');
      const parts = [...lines.querySelectorAll('path, circle, polyline')].filter((el) => vis(el));
      if (parts.length) {
        const rs = parts.map((el) => el.getBoundingClientRect());
        const x = Math.min(...rs.map((r) => r.left)); const y = Math.min(...rs.map((r) => r.top));
        letter = { label: 'letter', x, y, w: Math.max(...rs.map((r) => r.right)) - x, h: Math.max(...rs.map((r) => r.bottom)) - y };
      }
      // One unit (sky line to grass line) from the guide lines: the four lines
      // (sky, fence, grass, tail) or Urdu's band (half a unit); her name on two
      // rows has two sets of lines, the first set is measured.
      // PR E: the copy round's model card has its own small lines (inside .model-card): not her lines.
      const ys = [...lines.querySelectorAll('line')].filter((l) => !l.closest('.model-card')).map((l) => Number(l.getAttribute('y1'))).sort((a, b) => a - b);
      const urdu = ys.length === 2;
      if (urdu) unit = 2 * (ys[1] - ys[0]);
      else if (ys.length >= 3) unit = ys[2] - ys[0];
    }
    // PR B: home's five objects (cut-outs of the painting; a tap is judged by their shape, not a box).
    const homeObjs = upright ? [] : [...document.querySelectorAll('.view-shelf .hp-obj')].filter(vis).map((el) => ({ label: `home ${el.dataset.place}`, ...box(el) }));
    return { upright, taps, keep, letter, unit, homeObjs, vw: innerWidth, vh: innerHeight, scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight };
  });
}

const overlap = (a, b, slack = 1) => a.x + a.w - slack > b.x && b.x + b.w - slack > a.x && a.y + a.h - slack > b.y && b.y + b.h - slack > a.y;

function judge(tag, m) {
  const fails = [];
  if (m.scrollW > m.vw + 1 || m.scrollH > m.vh + 1) fails.push(`page scrolls (${m.scrollW}x${m.scrollH})`);
  if (m.upright) return fails;
  for (const t of m.taps) {
    if (t.w < TARGET - 0.5 || t.h < TARGET - 0.5) fails.push(`${t.label} is ${Math.round(t.w)}x${Math.round(t.h)} (under ${TARGET})`);
    if (t.x < -1 || t.y < -1 || t.x + t.w > m.vw + 1 || t.y + t.h > m.vh + 1) fails.push(`${t.label} is cut off by the screen edge`);
  }
  for (let i = 0; i < m.taps.length; i++) {
    for (let j = i + 1; j < m.taps.length; j++) {
      if (overlap(m.taps[i], m.taps[j])) fails.push(`${m.taps[i].label} overlaps ${m.taps[j].label}`);
    }
  }
  // Home's objects: the part on screen at least TARGET each way (the painting may cut a sliver of one).
  for (const o of m.homeObjs ?? []) {
    const w = Math.min(o.x + o.w, m.vw) - Math.max(o.x, 0), h = Math.min(o.y + o.h, m.vh) - Math.max(o.y, 0);
    if (w < TARGET - 0.5 || h < TARGET - 0.5) fails.push(`${o.label} is ${Math.round(w)}x${Math.round(h)} on screen (under ${TARGET})`);
  }
  const btns = m.taps.filter((t) => t.fixed);
  const keep = [...m.keep, ...(m.letter ? [m.letter] : [])];
  for (const b of btns) for (const k of keep) if (overlap(b, k)) fails.push(`${b.label} sits on ${k.label}`);
  if (m.unit !== null && m.unit < MIN_UNIT) fails.push(`the letter is tiny: ${Math.round(m.unit)} px sky to grass (under ${MIN_UNIT})`);
  if (m.letter) {
    const l = m.letter;
    if (l.x < -1 || l.y < -1 || l.x + l.w > m.vw + 1 || l.y + l.h > m.vh + 1) fails.push('the letter is cut off');
  }
  return fails;
}

async function main() {
  const tabOnly = process.argv.includes('--tab-only');
  const argOnly = process.argv.indexOf('--only');
  const only = argOnly > 0 ? process.argv[argOnly + 1].split(',') : null;
  const argScreens = process.argv.indexOf('--screens');
  const screens = argScreens > 0 ? SCREENS.filter((s) => process.argv[argScreens + 1].split(',').some((k) => s.id.includes(k))) : SCREENS;
  const devices = DEVICES.filter((d) => (tabOnly ? d.id === 'galaxy-tab' : true))
    .filter((d) => !only || only.some((k) => `${d.id}-${d.o}`.includes(k)))
    .filter((d) => !(process.argv.includes('--no-webkit') && d.engine === 'webkit'));
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const engines = {};
  const summary = [];
  for (const dev of devices) {
    const stand = dev.engine === 'webkit' && process.argv.includes('--webkit-in-chromium');
    const engine = stand ? 'chromium' : dev.engine;
    if (!engines[engine]) engines[engine] = await (engine === 'webkit' ? webkit : chromium).launch();
    const browser = engines[engine];
    const dir = stand && argOut < 0 ? path.join(require('os').tmpdir(), 'device-checks-webkit-in-chromium', `${dev.id}-${dev.o}`) : path.join(OUT, `${dev.id}-${dev.o}`);
    fs.mkdirSync(dir, { recursive: true });
    const tag = `${dev.id}-${dev.o} ${dev.w}x${dev.h} ${stand ? 'chromium (for webkit)' : dev.engine}`;
    const row = { tag, fails: [] };
    for (const s of screens) {
      const { ctx, page, errors } = await openApp(browser, base, dev, s.url ?? '', s.name);
      let ok = true;
      // Upright, the turn picture covers everything: that picture is the screenshot.
      const upright = await page.evaluate(() => { const t = document.getElementById('turn'); return !!t && !t.hidden; });
      if (s.game && !upright) ok = await openGame(page, s.game);
      if (s.book && !upright) ok = await openFromHome(page, s.book);
      if (s.room && !upright) ok = await tapHome(page, s.room, 1200);
      // ?debug=1's own panels (grown-up tools) are not part of the layout.
      if (s.debug) await page.evaluate(() => { for (const el of document.body.children) if (el.matches('pre, div') && el.style.zIndex === '10') el.remove(); });
      await page.waitForTimeout(s.wait ?? 600);
      await page.screenshot({ path: path.join(dir, `${s.id}.png`) });
      const m = await measure(page);
      const fails = [...(ok ? [] : ['could not open the screen']), ...judge(tag, m), ...errors.map((e) => `page error: ${e}`)];
      check(`${tag} ${s.id}`, fails.length === 0, fails.join('; '));
      for (const f of fails) row.fails.push(`${s.id}: ${f}`);
      await ctx.close();
    }
    summary.push(row);
  }
  for (const b of Object.values(engines)) await b.close();
  server.close();
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(summary, null, 2));
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length} of ${results.length} screens pass the layout check.`);
  process.exitCode = failed.length ? 1 : 0;
}

main().catch((e) => { console.error(e); process.exit(1); });
