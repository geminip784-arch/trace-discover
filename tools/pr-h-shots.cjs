// PR H: before and after pictures of the bug sweep's fixes, each on the size
// where the bug shows (the device check's screens and sizes, tools/device-checks.cjs).
// Dev only: not part of `npm test`, never loaded by the app; it needs a computer
// that already has Playwright. JPEG at twice the CSS size, to keep the repository small.
//
//   node tools/pr-h-shots.cjs after                    this checkout
//   node tools/pr-h-shots.cjs before --root <dir>      another checkout (main before PR H)
//   node tools/pr-h-shots.cjs after 1-check,9-paper    only those pictures
//
// Pictures: docs/screenshots/pr-h/<name>-<before|after>.jpg

const D = require('./device-checks.cjs');
const { openFromHome, tapHome } = require('./room-path.cjs');
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'docs', 'screenshots', 'pr-h');
const size = (id, o) => D.DEVICES.find((d) => d.id === id && d.o === o);
const TAB = size('galaxy-tab', 'landscape-full');
const TAB_CHROME = size('galaxy-tab', 'landscape');
const S24 = size('galaxy-s24-ultra', 'landscape-full');
const SMALL_SAFARI = size('small-phone', 'landscape-safari');
const SMALLEST = size('small-phone', 'landscape-android-browser');
const screen = (id) => D.SCREENS.find((s) => s.id === id);
// [name, size, screen]: the fix's number first.
const SHOTS = [
  ['1-2-check-and-almost-tablet-installed', TAB, 'p-chalk-almost'],
  ['2-almost-tablet-chrome', TAB_CHROME, 'p-chalk-almost'],
  ['3-word-labels-smallest-phone', SMALLEST, 'g-sort-colors'],
  ['3-memory-words-smallest-phone', SMALLEST, 'g-memory-3-up'],
  ['4-memory-face-up-s24', S24, 'g-memory-3-up'],
  ['4-memory-face-up-tablet', TAB, 'g-memory-3-up'],
  ['5-odd-dots-s24', S24, 'g-odd-kinds'],
  ['6-drawing-jugnu-s24', S24, 'd-drawing'],
  ['7-dots-coloring-small-phone-safari', SMALL_SAFARI, 'd-dots-coloring'],
  ['8-abc-board-smallest-phone', SMALLEST, 'b-abc'],
  ['9-paper-smallest-phone', SMALLEST, 'd-drawing'],
  ['9-paper-drawer-open-smallest-phone', SMALLEST, 'd-drawing-drawer'],
];

async function main() {
  const tag = process.argv[2];
  if (!['before', 'after'].includes(tag)) throw new Error('say before or after');
  const argRoot = process.argv.indexOf('--root');
  const root = argRoot > 0 ? path.resolve(process.argv[argRoot + 1]) : path.join(__dirname, '..');
  const only = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3].split(',') : null;
  fs.mkdirSync(OUT, { recursive: true });
  const server = await D.serve(root);
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  for (const [name, dev, id] of SHOTS.filter(([n]) => !only || only.some((k) => n.startsWith(k)))) {
    const s = screen(id);
    const extra = s.stars ? { 'td.child.c1.stars': JSON.stringify(s.stars) } : {};
    const { ctx, page } = await D.openApp(browser, base, { ...dev, engine: 'chromium', dsf: 2 }, s.url ?? '', s.name, extra);
    if (s.game) await D.openGame(page, s.game);
    if (s.book) await openFromHome(page, s.book);
    if (s.room) await tapHome(page, s.room, 1200);
    if (s.act) await s.act(page);
    await page.waitForTimeout(s.wait ?? 600);
    const file = path.join(OUT, `${name}-${tag}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 72 });
    console.log(path.relative(process.cwd(), file));
    await ctx.close();
  }
  await browser.close();
  server.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
