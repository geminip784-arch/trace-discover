// PR K: Explore by country, and Explore slice 1: the world map and the surprise globe,
// checked in a real browser (Chromium). Not part of
// `npm test`; needs Playwright, as tools/device-checks.cjs.
//   node tools/explore-checks.cjs            the checks, at every size below
//   node tools/explore-checks.cjs --shots    and docs/screenshots/explore-map/<size>-<screen>.jpg
// It taps from home through the world map to every country and a landmark, and the globe, at each size; goes through every line of
// every landmark she can see, in every country, and checks that every one fits its panel; plays a made-up voice file (a soft
// tone, not in the repository) and checks that only listed files are asked for; hides
// a landmark with no picture; and shows the map with only one continent lit, and the country cards with 15 made-up countries.

const fs = require('fs');
const path = require('path');
const { openApp, serve } = require('./device-checks.cjs');
const { openFromHome, tapHome, tapTarget } = require('./room-path.cjs');

const OUT = path.join(__dirname, '..', 'docs', 'screenshots', 'explore-map');
const SHOTS = process.argv.includes('--shots');
const SIZES = [
  { id: 'tablet', w: 1280, h: 800 }, { id: 'small-tablet', w: 1024, h: 600 }, { id: 'phone', w: 915, h: 412 },
  { id: 'small-tablet-browser', w: 1024, h: 530 }, { id: 'small-phone', w: 592, h: 280 },
].map((s) => ({ ...s, engine: 'chromium', dsf: SHOTS ? 2 : 1 }));

let failed = 0, passed = 0;
function check(name, ok, detail = '') {
  if (ok) passed++; else failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? `  (${detail})` : ''}`);
}
const screenOf = (page) => page.evaluate(() => document.body.dataset.screen);
// The line showing, and which dot is green (1 to 3): "pk-k2-1 dot 1".
const lineOf = (page) => page.evaluate(() => `${document.querySelector('.ex-panel')?.dataset.line} dot ${[...document.querySelectorAll('.ex-dot')].map((d, i) => (d.classList.contains('on') ? i + 1 : '')).join('')}`);
async function tapOn(page, sel, wait = 700) {
  const b = await page.locator(sel).boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(wait);
}
const shot = (page, size, name) => (SHOTS && ['tablet', 'phone'].includes(size.id) ? page.screenshot({ path: path.join(OUT, `${size.id}-${name}.jpg`), type: 'jpeg', quality: 80 }) : null);
const tileIds = (page) => page.evaluate(() => [...document.querySelectorAll('.ex-tile')].map((e) => e.dataset.id).join());
const namesWhole = (page) => page.evaluate(() => [...document.querySelectorAll('.ex-tile')].every((e) => { const r = e.getBoundingClientRect(), n = e.querySelector('.ex-name'); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && n.scrollWidth <= n.clientWidth && n.scrollHeight <= n.clientHeight + 1; }));
// The countries she sees on each continent, in order. A continent with one country opens it at once.
const LIT = { as: 'pk,qa,sa,tr,cn,in,jo', eu: 'fr,it', na: 'mx,us', sa: 'br,pe', af: 'eg', oc: 'au' };
const NAMES = { as: 'asia', eu: 'europe', na: 'north-america', sa: 'south-america' };
const loaded = (page) => page.evaluate(() => [...document.querySelectorAll('.view img')].every((i) => i.complete && i.naturalWidth > 0));

// A second of a soft tone as a WAV file (the browser reads what it is from its bytes).
function toneFile() {
  const rate = 8000, n = rate, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(2000 * Math.sin((2 * Math.PI * 440 * i) / rate)), 44 + i * 2);
  return b;
}

async function walk(browser, base, size, docs) {
  const tag = `${size.id} ${size.w}x${size.h}:`;
  const { ctx, page, errors } = await openApp(browser, base, size, '');
  const bad = [];
  page.on('response', (r) => { if (r.status() >= 400) bad.push(r.url()); });
  await openFromHome(page, 'world');
  const map = await page.evaluate(() => ({ all: document.querySelectorAll('.pic .obj').length, lit: [...document.querySelectorAll('.pic .obj.due')].map((e) => e.dataset.target).join() }));
  const all = Object.keys(LIT).sort().join();
  check(`${tag} the board opens the world map: seven continents, six lit`, (await screenOf(page)) === 'world' && map.all === 7 && map.lit.split(',').sort().join() === all && await loaded(page), JSON.stringify(map));
  await shot(page, size, 'map');
  await page.waitForTimeout(2300);
  check(`${tag} the map waits for her`, (await screenOf(page)) === 'world');
  await tapTarget(page, 'an', 500);
  check(`${tag} Antarctica is quiet: Jugnu thinks, and the map stays`, (await screenOf(page)) === 'world' && await page.evaluate(() => !!document.querySelector('.soon img')));
  const goBack = async () => { await page.evaluate(() => document.getElementById('back').click()); await page.waitForTimeout(500); return screenOf(page); };
  // Every country, by its continent, against its facts document.
  for (const [continent, ids] of Object.entries(LIT)) {
    const list = ids.split(',');
    const up = list.length > 1 ? 'countries' : 'world';
    await tapTarget(page, continent, 1900);
    if (list.length > 1) {
      check(`${tag} ${NAMES[continent]}: its countries as flags, ${ids}`, (await screenOf(page)) === 'countries' && (await tileIds(page)) === ids && await namesWhole(page) && await loaded(page), await tileIds(page));
      await shot(page, size, NAMES[continent]);
    }
    for (const id of list.filter((c) => c !== 'pk')) {
      if (list.length > 1) await tapOn(page, `.ex-tile[data-id="${id}"]`, 1100);
      const { regions } = docs.find((d) => d.id === id);
      const places = (r) => r.landmarks.map((l) => l.id).join();
      if (regions.length > 1) {
        check(`${tag} ${id}: its ${regions.length} sets of places`, (await screenOf(page)) === 'regions' && (await page.locator('.ex-tile').count()) === regions.length && await namesWhole(page) && await loaded(page));
        await shot(page, size, id);
      }
      for (const [n, r] of regions.entries()) {
        if (regions.length > 1) { await page.locator('.ex-tile').nth(n).click(); await page.waitForTimeout(1100); }
        check(`${tag} ${id}: ${r.name}, 4 places`, (await screenOf(page)) === 'landmarks' && (await tileIds(page)) === places(r) && await namesWhole(page) && await loaded(page), await tileIds(page));
        await shot(page, size, regions.length > 1 ? `${id}-${n + 1}` : id);
        if (regions.length > 1) check(`${tag} ${id}: back is its sets`, (await goBack()) === 'regions');
      }
      check(`${tag} ${id}: back is the ${up === 'world' ? 'map' : 'countries'}`, (await goBack()) === up);
    }
    if (list.length > 1) check(`${tag} ${NAMES[continent]}: back is the map`, (await goBack()) === 'world');
  }
  await tapTarget(page, 'as', 1900);
  await tapOn(page, '.ex-tile[data-id="pk"]', 1100);
  check(`${tag} Pakistan opens its 6 regions`, (await screenOf(page)) === 'regions' && (await page.locator('.ex-tile').count()) === 6 && await loaded(page));
  await shot(page, size, 'regions');
  await tapOn(page, '.ex-tile[data-id="kpk"]');
  await page.waitForTimeout(400);
  check(`${tag} a region opens its 4 landmarks`, (await screenOf(page)) === 'landmarks' && (await page.locator('.ex-tile').count()) === 4 && await loaded(page));
  await shot(page, size, 'landmarks');
  await tapOn(page, '.ex-tile[data-id="pk-khyber"]');
  const seen = [await lineOf(page)];
  await page.waitForTimeout(400);
  await shot(page, size, 'landmark');
  for (let i = 0; i < 3; i++) { await tapOn(page, '.ex-next', 150); seen.push(await lineOf(page)); }
  check(`${tag} a landmark starts on line 1; next gives 2, 3, then 1, and the green dot goes with it`, seen.join() === [1, 2, 3, 1].map((n) => `pk-khyber-${n} dot ${n}`).join(), seen.join());
  const back = [];
  for (let i = 0; i < 5; i++) back.push(await goBack());
  check(`${tag} back: the region, the regions, the countries, the map, the Explore room`, back.join() === 'landmarks,regions,countries,world,room', back.join());
  // Home while a continent is coming close: she stays home.
  await tapTarget(page, 'frame', 900);
  await tapTarget(page, 'as', 200);
  await page.evaluate(() => document.getElementById('home').click());
  await page.waitForTimeout(1500);
  check(`${tag} home from the map stays home`, (await screenOf(page)) === 'shelf');
  // The globe, on the right side of its sphere (it used to miss there).
  await tapHome(page, 'explore');
  await shot(page, size, 'room');
  const g = await page.evaluate(() => { const r = document.querySelector('.pic [data-target="globe"]').getBoundingClientRect(); return { x: r.left + r.width * 0.86, y: r.top + r.height * 0.3 }; });
  await page.mouse.click(g.x, g.y);
  await page.waitForTimeout(900);
  const places = [await page.evaluate(() => document.querySelector('.ex-title')?.textContent)];
  await shot(page, size, 'surprise');
  const inside = await page.evaluate(() => ['.ex-again', '.ex-next'].every((s) => { const r = document.querySelector(s).getBoundingClientRect(); const least = innerHeight <= 520 ? 64 : 88; return r.width >= least && r.height >= least && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }));
  for (let i = 0; i < 4; i++) { await tapOn(page, '.ex-again', 600); places.push(await page.evaluate(() => document.querySelector('.ex-title')?.textContent)); }
  await page.evaluate(() => document.getElementById('back').click());
  await page.waitForTimeout(400);
  check(`${tag} the globe: a surprise place, four more from its small globe, all different; back to the room`, inside && places.every(Boolean) && new Set(places).size === 5 && (await screenOf(page)) === 'room', places.join('; '));
  // Every line in its panel, clear of the buttons and the screen's edges (the screen's own drawing code).
  const over = await page.evaluate(async () => {
    const { drawLandmark } = await import('/src/explore-view.js');
    const { visibleCountries } = await import('/src/explore.js');
    const out = [];
    let lines = 0;
    const view = document.createElement('div');
    view.className = 'view view-landmark';
    view.style.animation = 'none';
    document.getElementById('shell').replaceChildren(view);
    for (const surprise of [false, true]) for (const c of visibleCountries()) for (const r of c.regions) for (const l of r.landmarks) {
      lines += l.lines.length;
      const tops = new Set();
      const page = drawLandmark(view, { country: c.id, region: r.id, landmark: l.id, surprise }, { tap() {}, music() {}, again() {} });
      for (const line of l.lines) {
        for (const spoken of [false, true]) {
          const p = view.querySelector('.ex-panel');
          for (const q of p.querySelectorAll('.ex-line')) q.classList.toggle('spoken', spoken);
          const a = p.getBoundingClientRect(), n = view.querySelector('.ex-next').getBoundingClientRect(), d = view.querySelector('.ex-dots').getBoundingClientRect(), big = view.querySelector('.ex-big').getBoundingClientRect();
          if (!spoken) tops.add(Math.round(n.top));
          if (p.dataset.line !== line.id || p.querySelector('.ex-line.on').textContent !== line.text) out.push(`${line.id}: another line shows`);
          if (a.top < 4 || d.top < a.bottom || d.bottom > n.top || view.querySelector('.ex-buttons').getBoundingClientRect().left < big.right || view.querySelector('.ex-buttons').getBoundingClientRect().right > innerWidth || n.bottom > innerHeight - 4 || a.left < big.right || a.right > innerWidth || p.scrollWidth > p.clientWidth || p.scrollHeight > p.clientHeight) out.push(`${line.id}${spoken ? ' (spoken)' : ''}`);
        }
        view.querySelector('.ex-next').click();
      }
      if (tops.size > 1) out.push(`${l.id}: the button moves`);
      page.stop();
    }
    return { out, lines: lines / 2 };
  });
  check(`${tag} all ${over.lines} lines fit, and the button stays in one place`, over.lines === docs.flatMap((d) => d.regions.flatMap((q) => q.landmarks.flatMap((l) => l.lines))).length && !over.out.length, over.out.join(', '));
  check(`${tag} no error, no missing file`, !errors.length && !bad.length, [...errors, ...bad].join('; '));
  await ctx.close();
}

// A voice for lines 1 and 3 of one landmark; line 2 has none. Files the server does not have are made here.
async function voices(browser, base, size) {
  const { ctx, page, errors } = await openApp(browser, base, size, '');
  const asked = [];
  await page.route('**/data/explore/files.js', async (route) => {
    const body = await (await route.fetch()).text();
    await route.fulfill({ contentType: 'text/javascript', body: body.replace('VOICE_FILES = []', "VOICE_FILES = ['pk-k2-1', 'pk-k2-3']") });
  });
  await page.route('**/assets/voice/**', (route) => { asked.push(path.basename(route.request().url())); return route.fulfill({ contentType: 'audio/mpeg', body: toneFile() }); });
  await page.addInitScript(() => {
    window.__clips = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { window.__clips.push(this.buffer.duration); return start.apply(this, a); };
  });
  await page.reload();
  await page.waitForTimeout(1500);
  await openFromHome(page, 'regions');
  await tapOn(page, '.ex-tile[data-id="gilgit-baltistan"]');
  await tapOn(page, '.ex-tile[data-id="pk-k2"]', 900);
  const small = () => page.evaluate(() => ({ spoken: document.querySelector('.ex-line.on').classList.contains('spoken'), text: document.querySelector('.ex-line.on').textContent.length > 0, clips: window.__clips.length }));
  const one = await small();
  if (SHOTS) await page.screenshot({ path: path.join(OUT, 'tablet-landmark-with-voice.jpg'), type: 'jpeg', quality: 80 });
  await tapOn(page, '.ex-next', 400);
  const two = await small();
  await tapOn(page, '.ex-next', 400);
  const three = await small();
  check('voice: line 1 plays on arrival with its words small; line 2 has no file: words only; line 3 plays',
    one.spoken && one.text && one.clips === 1 && !two.spoken && two.text && two.clips === 1 && three.spoken && three.clips === 2 && !errors.length, JSON.stringify([one, two, three, errors]));
  check('voice: only the listed files are asked for', asked.join() === 'pk-k2-1.mp3,pk-k2-3.mp3', asked.join());
  await ctx.close();
}

// Only one continent with countries (as if the others were not there): nothing to choose, so the map comes close by itself.
async function oneContinent(browser, base, size) {
  const tag = `one continent, ${size.id}:`;
  const { ctx, page, errors } = await openApp(browser, base, size, '');
  await page.route('**/data/explore/countries.js', (route) => route.fulfill({ contentType: 'text/javascript', body: "import { PAKISTAN } from './pk.js';\nimport { QATAR } from './qa.js';\nexport const COUNTRIES = [PAKISTAN, QATAR];" }));
  await page.reload();
  await page.waitForTimeout(1500);
  await openFromHome(page, 'world');
  await page.waitForTimeout(2300);
  check(`${tag} the map comes close by itself`, (await screenOf(page)) === 'countries' && (await tileIds(page)) === 'pk,qa');
  await page.evaluate(() => document.getElementById('back').click());
  await page.waitForTimeout(500);
  check(`${tag} back is the Explore room, never the map, which would send her in again`, (await screenOf(page)) === 'room');
  await tapTarget(page, 'frame', 600);
  await page.mouse.click(size.w * 0.6, size.h * 0.45);
  await page.waitForTimeout(1000);
  check(`${tag} a tap on the map goes at once`, (await screenOf(page)) === 'countries' && !errors.length, errors.join('; '));
  await ctx.close();
}

// Fifteen made-up countries: nine in Asia, three in Africa, two in Europe, one in South America.
const MANY = ['Pakistan', 'Saudi Arabia', 'Türkiye', 'Qatar', 'Japan', 'China', 'Indonesia', 'Malaysia', 'Uzbekistan', 'Egypt', 'Kenya', 'Morocco', 'France', 'Italy', 'Brazil'];
async function many(browser, base, size) {
  const tag = `15 countries, ${size.id} ${size.w}x${size.h}:`;
  const { ctx, page, errors } = await openApp(browser, base, size, '');
  await page.route('**/data/explore/files.js', async (route) => {
    const body = await (await route.fetch()).text();
    await route.fulfill({ contentType: 'text/javascript', body: body.replace("  'pk-mohenjo',\n", '') });
  });
  await page.route('**/assets/flags/c*.webp', (route) => route.fulfill({ contentType: 'image/webp', body: fs.readFileSync(path.join(__dirname, '..', 'assets/flags/pk.webp')) }));
  await page.route('**/data/explore/countries.js', (route) => route.fulfill({ contentType: 'text/javascript',
    body: `import { PAKISTAN } from './pk.js';
const on = (i) => (i < 9 ? 'as' : i < 12 ? 'af' : i < 14 ? 'eu' : 'sa');
export const COUNTRIES = ${JSON.stringify(MANY)}.map((name, i) => (i ? { ...PAKISTAN, id: 'c' + i, name, continent: on(i), regions: [PAKISTAN.regions[i % 6]] } : PAKISTAN));` }));
  await page.reload();
  await page.waitForTimeout(1500);
  await openFromHome(page, 'world');
  await page.waitForTimeout(2500);
  const lit = await page.evaluate(() => [...document.querySelectorAll('.pic .obj.due')].map((e) => e.dataset.target).sort().join());
  check(`${tag} the map waits for her, four continents lit`, (await screenOf(page)) === 'world' && lit === 'af,as,eu,sa', lit);
  await shot(page, size, 'map-many');
  await tapTarget(page, 'oc', 500);
  check(`${tag} a quiet continent brings Jugnu thinking, and the map stays`, (await screenOf(page)) === 'world' && await page.evaluate(() => !!document.querySelector('.soon img')));
  await shot(page, size, 'map-soon');
  await tapTarget(page, 'as', 1700);
  const cards = await page.evaluate(() => [...document.querySelectorAll('.ex-tile')].map((e) => { const r = e.getBoundingClientRect(), n = e.querySelector('.ex-name'); return { w: r.width, h: r.height, on: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, cut: n.scrollWidth > n.clientWidth || n.scrollHeight > n.clientHeight + 1 }; }));
  const least = size.h <= 520 ? 64 : 88;
  check(`${tag} Asia shows its 9 countries, each card at least ${least} px, on screen, its name whole`, (await screenOf(page)) === 'countries' && cards.length === 9 && cards.every((c) => c.w >= least && c.h >= least && c.on && !c.cut) && await loaded(page), JSON.stringify(cards));
  await shot(page, size, 'countries');
  await tapOn(page, '.ex-tile[data-id="c1"]');
  check(`${tag} a country with one region opens its landmarks; one with no picture is hidden (Sindh: 3)`, (await screenOf(page)) === 'landmarks' && (await page.locator('.ex-tile').count()) === 3 && await loaded(page));
  const back = [];
  for (let i = 0; i < 3; i++) { await page.evaluate(() => document.getElementById('back').click()); await page.waitForTimeout(400); back.push(await screenOf(page)); }
  check(`${tag} back: the countries, the map, the Explore room`, back.join() === 'countries,world,room', back.join());
  check(`${tag} no error`, !errors.length, errors.join('; '));
  await ctx.close();
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const docs = (await import('./explore-facts.js')).factsDocs();
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await require('playwright').chromium.launch();
  await Promise.all([walk(browser, base, SIZES[0], docs), walk(browser, base, SIZES[1], docs), walk(browser, base, SIZES[2], docs)]);
  await Promise.all([walk(browser, base, SIZES[3], docs), walk(browser, base, SIZES[4], docs), voices(browser, base, SIZES[0]), many(browser, base, SIZES[0])]);
  await Promise.all([many(browser, base, SIZES[1]), many(browser, base, SIZES[2]), many(browser, base, SIZES[4]), oneContinent(browser, base, SIZES[0])]);
  await browser.close();
  server.close();
  console.log(`\n${passed} of ${passed + failed} checks pass.`);
  process.exitCode = failed ? 1 : 0;
}
main().catch((e) => { console.error(e); process.exit(1); });
