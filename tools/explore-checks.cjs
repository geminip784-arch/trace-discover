// PR K: Explore by country, checked in a real browser (Chromium). Not part of
// `npm test`; needs Playwright, as tools/device-checks.cjs.
//   node tools/explore-checks.cjs            the checks, at every size below
//   node tools/explore-checks.cjs --shots    and docs/screenshots/pr-k/<size>-<screen>.png
// It taps from home to a landmark at each size; goes through all 24 landmarks' 72
// lines and checks that every one fits its panel; plays a made-up voice file (a soft
// tone, not in the repository) and checks that only listed files are asked for; hides
// a landmark with no picture; and shows the country picker with a second, made-up country.

const fs = require('fs');
const path = require('path');
const { openApp, serve } = require('./device-checks.cjs');
const { openFromHome } = require('./room-path.cjs');

const OUT = path.join(__dirname, '..', 'docs', 'screenshots', 'pr-k');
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
const shot = (page, size, name) => (SHOTS && !size.id.includes('-browser') && size.id !== 'small-phone' ? page.screenshot({ path: path.join(OUT, `${size.id}-${name}.png`) }) : null);
const loaded = (page) => page.evaluate(() => [...document.querySelectorAll('.view img')].every((i) => i.complete && i.naturalWidth > 0));

// A second of a soft tone as a WAV file (the browser reads what it is from its bytes).
function toneFile() {
  const rate = 8000, n = rate, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(2000 * Math.sin((2 * Math.PI * 440 * i) / rate)), 44 + i * 2);
  return b;
}

async function walk(browser, base, size) {
  const tag = `${size.id} ${size.w}x${size.h}:`;
  const { ctx, page, errors } = await openApp(browser, base, size, '');
  const bad = [];
  page.on('response', (r) => { if (r.status() >= 400) bad.push(r.url()); });
  await openFromHome(page, 'world');
  await page.waitForTimeout(500);
  check(`${tag} the globe opens the 6 regions, no country picker`, (await screenOf(page)) === 'regions' && (await page.locator('.ex-tile').count()) === 6 && await loaded(page));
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
  for (let i = 0; i < 3; i++) { await page.evaluate(() => document.getElementById('back').click()); await page.waitForTimeout(400); back.push(await screenOf(page)); }
  check(`${tag} back: the region, the regions, the Explore room`, back.join() === 'landmarks,regions,room', back.join());
  // Every line in its panel, clear of the buttons and the screen's edges (the screen's own drawing code).
  const over = await page.evaluate(async () => {
    const { drawLandmark } = await import('/src/explore-view.js');
    const { PAKISTAN } = await import('/data/explore/pk.js');
    const out = [];
    const view = document.createElement('div');
    view.className = 'view view-landmark';
    view.style.animation = 'none';
    document.getElementById('shell').replaceChildren(view);
    for (const r of PAKISTAN.regions) for (const l of r.landmarks) {
      const tops = new Set();
      const page = drawLandmark(view, { country: 'pk', region: r.id, landmark: l.id }, { tap() {}, music() {} });
      for (const line of l.lines) {
        for (const spoken of [false, true]) {
          const p = view.querySelector('.ex-panel');
          for (const q of p.querySelectorAll('.ex-line')) q.classList.toggle('spoken', spoken);
          const a = p.getBoundingClientRect(), n = view.querySelector('.ex-next').getBoundingClientRect(), d = view.querySelector('.ex-dots').getBoundingClientRect(), big = view.querySelector('.ex-big').getBoundingClientRect();
          if (!spoken) tops.add(Math.round(n.top));
          if (p.dataset.line !== line.id || p.querySelector('.ex-line.on').textContent !== line.text) out.push(`${line.id}: another line shows`);
          if (a.top < 4 || d.top < a.bottom || d.bottom > n.top || n.bottom > innerHeight - 4 || a.left < big.right || a.right > innerWidth || p.scrollWidth > p.clientWidth || p.scrollHeight > p.clientHeight) out.push(`${line.id}${spoken ? ' (spoken)' : ''}`);
        }
        view.querySelector('.ex-next').click();
      }
      if (tops.size > 1) out.push(`${l.id}: the button moves`);
      page.stop();
    }
    return out;
  });
  check(`${tag} all 72 lines fit, and the button stays in one place`, !over.length, over.join(', '));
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
  await openFromHome(page, 'world');
  await tapOn(page, '.ex-tile[data-id="gilgit-baltistan"]');
  await tapOn(page, '.ex-tile[data-id="pk-k2"]', 900);
  const small = () => page.evaluate(() => ({ spoken: document.querySelector('.ex-line.on').classList.contains('spoken'), text: document.querySelector('.ex-line.on').textContent.length > 0, clips: window.__clips.length }));
  const one = await small();
  if (SHOTS) await page.screenshot({ path: path.join(OUT, 'tablet-landmark-with-voice.png') });
  await tapOn(page, '.ex-next', 400);
  const two = await small();
  await tapOn(page, '.ex-next', 400);
  const three = await small();
  check('voice: line 1 plays on arrival with its words small; line 2 has no file: words only; line 3 plays',
    one.spoken && one.text && one.clips === 1 && !two.spoken && two.text && two.clips === 1 && three.spoken && three.clips === 2 && !errors.length, JSON.stringify([one, two, three, errors]));
  check('voice: only the listed files are asked for', asked.join() === 'pk-k2-1.mp3,pk-k2-3.mp3', asked.join());
  await ctx.close();
}

async function hiddenAndTwo(browser, base, size) {
  const { ctx, page, errors } = await openApp(browser, base, size, '');
  await page.route('**/data/explore/files.js', async (route) => {
    const body = await (await route.fetch()).text();
    await route.fulfill({ contentType: 'text/javascript', body: body.replace("  'pk-mohenjo',\n", '') });
  });
  await page.route('**/data/explore/countries.js', (route) => route.fulfill({ contentType: 'text/javascript',
    body: "import { PAKISTAN } from './pk.js';\nexport const COUNTRIES = [PAKISTAN, { ...PAKISTAN, id: 'xx', name: 'Second country', regions: PAKISTAN.regions.slice(4) }];" }));
  await page.reload();
  await page.waitForTimeout(1500);
  await openFromHome(page, 'world');
  await page.waitForTimeout(300);
  check('two countries: the country picker opens first', (await screenOf(page)) === 'world' && (await page.locator('.ex-tile').count()) === 2 && await loaded(page));
  await tapOn(page, '.ex-tile[data-id="pk"]');
  await tapOn(page, '.ex-tile[data-id="sindh"]');
  check('a landmark with no picture is hidden: Sindh shows 3', (await page.locator('.ex-tile').count()) === 3 && await loaded(page) && !errors.length, errors.join('; '));
  await ctx.close();
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await require('playwright').chromium.launch();
  await Promise.all([walk(browser, base, SIZES[0]), walk(browser, base, SIZES[1]), walk(browser, base, SIZES[2])]);
  await Promise.all([walk(browser, base, SIZES[3]), walk(browser, base, SIZES[4]), voices(browser, base, SIZES[0]), hiddenAndTwo(browser, base, SIZES[0])]);
  await browser.close();
  server.close();
  console.log(`\n${passed} of ${passed + failed} checks pass.`);
  process.exitCode = failed ? 1 : 0;
}
main().catch((e) => { console.error(e); process.exit(1); });
