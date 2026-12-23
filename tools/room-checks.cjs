// Slice H2: the clay home and its four rooms, checked in a real browser
// (Chrome, through Playwright). Not part of `npm test`, never loaded by the
// app, and it adds no package: it needs a computer that already has Playwright.
//
//   node tools/room-checks.cjs           every check, at 1280 x 800, 1280 x 626 and a phone (667 x 375)
//   node tools/room-checks.cjs --quick   1280 x 800 only
//
// On each size: home shows its five objects (the four places and the lantern,
// PR B), Jugnu, the logo where there is room, and the switch-child button; the
// lantern cheers with nothing due and opens today's letter when one is due. Each place opens its room. In each room,
// every object is tapped (on its own cut-out shape, src/rooms.js tapPoint) and
// must open the right screen, or bring Jugnu's "coming soon" and stay; from
// that screen back returns to the room, and home always returns home. Every
// piece of decor answers with a sparkle and goes nowhere. The games shelf's
// cubbies open their kind; the gallery's frames open a find scene and back
// returns to the gallery. A due letter makes the Learn place and its object
// glow, and nothing glows when nothing is due. Screenshots go to
// docs/screenshots/rooms/ (for the pull request). Every check fails on a page error.

const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { targetPoint, tapTarget, tapHome, ZOOM_WAIT, PICK_WAIT } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(ROOT, 'docs', 'screenshots', 'rooms');
const SIZES = process.argv.includes('--quick') ? [[1280, 800]] : [[1280, 800], [1280, 626], [667, 375]];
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
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail && !ok ? `  (${detail})` : ''}`);
}

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
async function openHome(browser, base, [w, h], seed = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.goto(`${base}viewport.html`);
  await page.evaluate(([name, seed, day]) => {
    localStorage.clear();
    localStorage.setItem('td.children', JSON.stringify({ next: 2, list: [{ id: 'c1', name, sayAs: '', animal: 'cat', color: '#E53935' }] }));
    localStorage.setItem('td.current', 'c1');
    localStorage.setItem('td.migration', 'done');
    localStorage.setItem('td.welcomed', 'yes');
    localStorage.setItem('td.lastVisit', day);
    localStorage.setItem('td.child.c1.lastVisit', day);
    localStorage.setItem('td.a2hsSeen', 'yes');
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
  }, [NAME, seed, today()]);
  await page.goto(`${base}index.html`);
  await page.waitForTimeout(1500);
  return { page, errors };
}

const screenOf = (page) => page.evaluate(() => document.body.dataset.screen);
const roomOf = (page) => page.evaluate(() => [...(document.querySelector('.view-room')?.classList ?? [])].find((c) => c.startsWith('view-room-'))?.slice(10) ?? null);
const visible = (page, id) => page.evaluate((id) => { const b = document.getElementById(id); return !!b && !b.hidden; }, id);
const click = (page, sel) => page.evaluate((sel) => document.querySelector(sel).click(), sel);
const imagesLoaded = (page) => page.evaluate(() => [...document.querySelectorAll('#shell img')].filter((i) => !i.closest('[hidden]')).filter((i) => !(i.complete && i.naturalWidth > 0)).map((i) => i.getAttribute('src')));

async function openRoom(page, room) {
  await tapHome(page, room);
}

// What each object must open (src/rooms.js ROOMS), and how to know it did.
const EXPECT = {
  abc: { screen: 'board', sel: '.tile[aria-label="A"]' },
  urdu: { screen: 'board', sel: '.tile[aria-label="ur-be"]' },
  num: { screen: 'board', sel: '.tile[aria-label="7"]' },
  shapes: { screen: 'play', sel: '.view-play-shapes' },
  name: { screen: ['write', 'name'] },
  games: { screen: 'games', sel: '.pic [data-target="match"]' },
  drawing: { screen: 'drawing', sel: '.view-drawing' },
  gallery: { screen: 'gallery', sel: '.pic [data-target="kitchen"] .thumb svg' },
  finds: { screen: 'toys', sel: '.finds' },
  world: { screen: 'regions', sel: '.ex-tile' }, // PR K: one country, so straight to its regions
};

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const { ROOMS, ROOM_IDS, CUBBIES, GALLERY_PLACES } = await import('../src/rooms.js');
  const { ROOMS_ART } = await import('../data/rooms.js');
  const { gamesOf } = await import('../src/games.js');

  for (const size of SIZES) {
    const tag = size.join('x');
    const shotName = (n) => path.join(SHOTS, `${n}-${tag}.png`);

    // 1. Home.
    {
      const { page, errors } = await openHome(browser, base, size);
      await page.waitForTimeout(600);
      // PR B: the painting's five objects, Jugnu, and the logo where the layout has room for it.
      const seen = await page.evaluate(async () => {
        const H = await import('/src/home-layout.js');
        const L = H.homeLayout(innerWidth, innerHeight);
        const objs = [...document.querySelectorAll('.hp-obj')].map((e) => e.dataset.place);
        const logo = !document.querySelector('.hp-logo').hidden;
        const jugnu = !!document.querySelector('.hp-jugnu');
        return { objs, logo, jugnu, wantLogo: !!L.logo, mode: L.mode };
      });
      const missing = await imagesLoaded(page);
      const sw = await visible(page, 'switch');
      check(`${tag} home (${seen.mode}): ${seen.objs.join(', ')}, Jugnu${seen.logo ? ', the logo' : ''}; switch child shown; every picture loaded`, (await screenOf(page)) === 'shelf' && seen.objs.join() === 'learn,play,explore,deen,today' && seen.jugnu && seen.logo === seen.wantLogo && sw && !missing.length && !errors.length, `${missing} ${errors}`);
      // The lantern with nothing due: Jugnu cheers, home stays.
      await tapHome(page, 'today', 700);
      check(`${tag} home: the lantern with nothing due cheers and stays home`, (await screenOf(page)) === 'shelf' && await page.evaluate(() => !document.querySelector('.today-disc')));
      await page.screenshot({ path: shotName('home') });
      // Switch child goes to the door (its gear opens the children page, as before).
      await click(page, '#switch');
      await page.waitForTimeout(700);
      check(`${tag} home: switch child opens the door with its gear`, (await screenOf(page)) === 'door' && await page.evaluate(() => !!document.querySelector('.gear')));
      await page.close();
    }

    // 2. Each room: every object, every piece of decor, back and home.
    for (const room of ROOM_IDS) {
      const { page, errors } = await openHome(browser, base, size);
      await openRoom(page, room);
      const missing = await imagesLoaded(page);
      const homeBtn = await visible(page, 'home');
      check(`${tag} ${room}: the room opens with its cut-outs loaded and the home button`, (await screenOf(page)) === 'room' && (await roomOf(page)) === room && !missing.length && homeBtn && !errors.length, `${missing} ${errors}`);
      await page.screenshot({ path: shotName(`room-${room}`) });
      for (const [object, go] of Object.entries(ROOMS[room])) {
        const p = await targetPoint(page, object);
        if (!p) { check(`${tag} ${room}: ${object} is there`, false); continue; }
        await page.mouse.click(p.x, p.y);
        if (go === 'soon') {
          await page.waitForTimeout(450);
          const soon = await page.evaluate(() => ({ jugnu: /jugnu-think/.test(document.querySelector('.soon img')?.getAttribute('src') ?? ''), note: document.getElementById('note')?.textContent ?? '' }));
          if (room === 'deen' && object === 'arch' || room === 'play' && object === 'storybook') await page.screenshot({ path: shotName(`soon-${room}-${object}`) });
          check(`${tag} ${room}: ${object} brings Jugnu thinking and "Coming soon", and stays in the room`, soon.jugnu && soon.note === 'Coming soon' && (await screenOf(page)) === 'room' && !errors.length, JSON.stringify(soon));
          continue;
        }
        await page.waitForTimeout(PICK_WAIT);
        const e = EXPECT[go];
        const screen = await screenOf(page);
        const there = e.sel ? await page.evaluate((sel) => !!document.querySelector(sel), e.sel) : true;
        check(`${tag} ${room}: ${object} opens ${go} (${screen})`, [e.screen].flat().includes(screen) && there && !errors.length, errors.join('; '));
        if (size[0] === 1280 && size[1] === 800 && ['games', 'gallery'].includes(go)) await page.screenshot({ path: shotName(go === 'games' ? 'games-shelf' : 'gallery') });
        // Back returns to the room (her name's writing screen has home only).
        if (await visible(page, 'back')) {
          await click(page, '#back');
          await page.waitForTimeout(700);
          check(`${tag} ${room}: back from ${go} returns to the ${room} room`, (await screenOf(page)) === 'room' && (await roomOf(page)) === room);
        } else {
          await click(page, '#home');
          await page.waitForTimeout(700);
          check(`${tag} ${room}: home from ${go} returns home`, (await screenOf(page)) === 'shelf');
          await openRoom(page, room);
        }
      }
      // Decor: a sparkle, no new screen.
      for (const d of ROOMS_ART[room].decor) {
        // The point of the decor nearest its middle that is on screen and out of
        // every object's reach (near an object, the object rightly takes the tap).
        const p = await page.evaluate(async ({ room, id }) => {
          const R = await import('/src/rooms.js');
          const { ROOMS_ART } = await import('/data/rooms.js');
          const art = ROOMS_ART[room];
          const [bx, by, bw, bh] = art.decor.find((q) => q.id === id).box;
          const r = document.querySelector('.pic').getBoundingClientRect();
          const fit = { s: r.width / art.size[0], x: r.left, y: r.top };
          const objects = art.objects.map((o) => ({ ...o, shape: R.decodeShape(o.shape) }));
          let best = null;
          for (let i = 1; i < 20; i++) for (let j = 1; j < 20; j++) {
            const u = i / 20 - 0.5, v = j / 20 - 0.5;
            if (u * u + v * v > 0.2) continue; // well inside the ellipse
            const x = fit.x + (bx + (u + 0.5) * bw) * fit.s, y = fit.y + (by + (v + 0.5) * bh) * fit.s;
            if (x < 8 || y < 8 || x > innerWidth - 8 || y > innerHeight - 8) continue;
            if (x < 124 && (y < 120 || y > innerHeight - 120)) continue; // under a corner button
            if (innerHeight <= 520 && x > innerWidth - 124 && y < 112) continue; // music, top right on a short screen
            if (R.hitTest(objects, fit, x, y, { cell: art.cell })) continue;
            const d = u * u + v * v;
            if (!best || d < best.d) best = { x, y, d };
          }
          return best ?? { x: -1, y: -1 };
        }, { room, id: d.id });
        // Decor at the picture's very edge may be cropped off a screen: nothing to tap there.
        if (p.x < 8 || p.y < 8 || p.x > size[0] - 8 || p.y > size[1] - 8) { check(`${tag} ${room}: decor ${d.id} is off this screen (cropped)`, true); continue; }
        await page.mouse.click(p.x, p.y);
        await page.waitForTimeout(150);
        const sparkle = await page.evaluate(() => !!document.querySelector('.sparkle'));
        check(`${tag} ${room}: decor ${d.id} sparkles and stays`, sparkle && (await screenOf(page)) === 'room');
        await page.waitForTimeout(800);
      }
      // A tap on the bare wall: nothing.
      await page.mouse.click(size[0] - 30, 30);
      await page.waitForTimeout(400);
      check(`${tag} ${room}: a tap on the bare wall does nothing`, (await screenOf(page)) === 'room' && !(await page.evaluate(() => document.querySelector('.pic .picked'))));
      // Home always returns home.
      await click(page, '#home');
      await page.waitForTimeout(700);
      check(`${tag} ${room}: home returns home`, (await screenOf(page)) === 'shelf' && !errors.length, errors.join('; '));
      await page.close();
    }

    // 3. The games shelf: every cubby opens its kind; back goes up to the shelf, then to the Play room.
    {
      const { page, errors } = await openHome(browser, base, size);
      await openRoom(page, 'play');
      await tapTarget(page, 'chest');
      for (const { kind } of CUBBIES) {
        await tapTarget(page, kind);
        if (gamesOf(kind).length === 1) { // one set: the shelf opens it at once (the jungle adventure)
          check(`${tag} games shelf: ${kind} opens its game`, (await screenOf(page)) === 'play' && !errors.length, `${errors}`);
          await click(page, '#back');
          await page.waitForTimeout(700);
          continue;
        }
        const n = await page.evaluate(() => document.querySelectorAll('.gm-tile').length);
        check(`${tag} games shelf: the ${kind} cubby opens its ${gamesOf(kind).length} sets`, (await screenOf(page)) === 'games' && n === gamesOf(kind).length && !errors.length, `${n} ${errors}`);
        await click(page, '#back');
        await page.waitForTimeout(700);
      }
      await click(page, '#back');
      await page.waitForTimeout(700);
      check(`${tag} games shelf: back returns to the Play room`, (await screenOf(page)) === 'room' && (await roomOf(page)) === 'play');
      await page.close();
    }

    // 3b. The rolled map (PR #77): a cut-out object in the Explore room; taps at
    // its top, middle and bottom each open her collection of finds.
    for (const part of ['top', 'middle', 'bottom']) {
      const { page, errors } = await openHome(browser, base, size);
      await openRoom(page, 'explore');
      const p = await page.evaluate(async (part) => {
        const R = await import('/src/rooms.js');
        const { ROOMS_ART } = await import('/data/rooms.js');
        const art = ROOMS_ART.explore;
        const o = art.objects.find((q) => q.id === 'map');
        const el = document.querySelector('.pic img.obj[data-target="map"]');
        const t = { ...o, shape: R.decodeShape(o.shape) };
        const ons = [];
        for (let r = 0; r < t.shape.rows; r++) for (let c = 0; c < t.shape.cols; c++) if (t.shape.on[r * t.shape.cols + c]) ons.push([c, r]);
        const rows = [...new Set(ons.map(([, r]) => r))];
        const r = rows[Math.round({ top: 0.12, middle: 0.5, bottom: 0.88 }[part] * (rows.length - 1))];
        const inRow = ons.filter(([, q]) => q === r);
        const [c] = inRow[inRow.length >> 1];
        const pic = document.querySelector('.pic').getBoundingClientRect();
        const s = pic.width / art.size[0];
        return { cutout: !!el && el.complete && el.naturalWidth > 0, x: pic.left + (o.box[0] + (c + 0.5) * art.cell) * s, y: pic.top + (o.box[1] + (r + 0.5) * art.cell) * s };
      }, part);
      await page.mouse.click(p.x, p.y);
      await page.waitForTimeout(PICK_WAIT);
      const finds = await page.evaluate(() => !!document.querySelector('.finds'));
      if (part === 'middle' && tag === '1280x800') await page.screenshot({ path: shotName('map-opens-finds') });
      check(`${tag} explore: the rolled map is a cut-out; a tap at its ${part} opens her finds`, p.cutout && (await screenOf(page)) === 'toys' && finds && !errors.length, errors.join('; '));
      await page.close();
    }

    // 4. The gallery: every frame opens a find scene; back returns to the gallery, then to Explore.
    {
      const { page, errors } = await openHome(browser, base, size);
      await openRoom(page, 'explore');
      await tapTarget(page, 'frame');
      for (const place of GALLERY_PLACES) {
        await tapTarget(page, place, 1400);
        const screen = await screenOf(page);
        if (place === 'zoo' && tag === '1280x800') await page.screenshot({ path: shotName('gallery-zoo-scene') });
        const back = await visible(page, 'back');
        check(`${tag} gallery: the ${place} frame opens a find scene (${screen})`, screen === 'find' && !errors.length, errors.join('; '));
        if (back) await click(page, '#back');
        await page.waitForTimeout(700);
        check(`${tag} gallery: back from the ${place} scene returns to the gallery`, (await screenOf(page)) === 'gallery');
      }
      await click(page, '#back');
      await page.waitForTimeout(700);
      check(`${tag} gallery: back returns to the Explore room`, (await screenOf(page)) === 'room' && (await roomOf(page)) === 'explore');
      await page.close();
    }

    // 5. The due glow: ب due makes the Learn place, Today and the takhti glow; nothing due: nothing glows.
    {
      const due = { 'td.child.c1.stars': JSON.stringify(['ur-be']), 'td.child.c1.reviews': JSON.stringify({ enrolled: true, letters: { 'ur-be': { step: 0, due: '2026-01-01' } }, graduated: [] }) };
      const { page, errors } = await openHome(browser, base, size, due);
      const home = await page.evaluate(() => [...document.querySelectorAll('.hp-obj.due')].map((e) => e.dataset.place));
      const disc = await page.evaluate(() => document.querySelector('.today-disc')?.textContent ?? '');
      if (tag === '1280x800') await page.screenshot({ path: shotName('home-due') });
      check(`${tag} due: the lantern's disc shows ب (${disc})`, disc === 'ب');
      await openRoom(page, 'learn');
      const room = await page.evaluate(() => [...document.querySelectorAll('.pic .due')].map((e) => e.dataset.target));
      if (tag === '1280x800') await page.screenshot({ path: shotName('room-learn-due') });
      check(`${tag} due: ب due glows on the Learn place and Today (${home}), and on the takhti (${room})`, home.join() === 'learn,today' && room.join() === 'takhti' && !errors.length, errors.join('; '));
      await page.close();
      // The lantern opens today's letter (as Today did).
      const lit = await openHome(browser, base, size, due);
      await tapHome(lit.page, 'today', 1500);
      check(`${tag} due: the lantern opens ب to write`, (await screenOf(lit.page)) === 'write' && !lit.errors.length, lit.errors.join('; '));
      await lit.page.close();
      const quiet = await openHome(browser, base, size);
      const none = await quiet.page.evaluate(() => document.querySelectorAll('.hp-obj.due').length);
      await openRoom(quiet.page, 'learn');
      const none2 = await quiet.page.evaluate(() => document.querySelectorAll('.pic .due').length);
      check(`${tag} due: nothing due, nothing glows`, none === 0 && none2 === 0);
      await quiet.page.close();
    }
  }

  await browser.close();
  server.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length} of ${results.length} checks pass.`);
  process.exitCode = failed.length ? 1 : 0;
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
