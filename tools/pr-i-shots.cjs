// PR I: before and after pictures of the drawing book in clay (the paper, the
// dot-to-dot picker, a dot puzzle and its colouring step) on the tablet
// (installed), the S24 (installed), the smallest phone and the small 7-inch
// tablet, and Memory's level 3 face up on the small tablet. The device check's
// screens and sizes (tools/device-checks.cjs). Dev only: not part of `npm test`,
// never loaded by the app; it needs a computer that already has Playwright.
// JPEG at twice the CSS size, to keep the repository small.
//
//   node tools/pr-i-shots.cjs after                    this checkout
//   node tools/pr-i-shots.cjs before --root <dir>      another checkout (main before PR I)
//   node tools/pr-i-shots.cjs after 2-picker           only the pictures whose names start so
//
// Pictures: docs/screenshots/pr-i/<name>-<before|after>.jpg

const D = require('./device-checks.cjs');
const { openFromHome, tapHome } = require('./room-path.cjs');
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'docs', 'screenshots', 'pr-i');
const size = (id, o) => D.DEVICES.find((d) => d.id === id && d.o === o);
const SIZES = [
  ['tablet', size('galaxy-tab', 'landscape-full')],
  ['s24', size('galaxy-s24-ultra', 'landscape-full')],
  ['smallest-phone', size('small-phone', 'landscape-android-browser')],
  ['small-tablet', size('small-tablet', 'landscape-full')],
];
const screen = (id) => D.SCREENS.find((s) => s.id === id);
// [name, size, screen]
const SHOTS = [
  ...SIZES.flatMap(([n, dev]) => [
    [`1-paper-${n}`, dev, 'd-drawing'],
    [`2-picker-${n}`, dev, 'd-dots-picker'],
    [`3-dots-${n}`, dev, 'd-dots-puzzle'],
    [`3-coloring-${n}`, dev, 'd-dots-coloring'],
  ]),
  ['4-memory-3-up-small-tablet', size('small-tablet', 'landscape-full'), 'g-memory-3-up'],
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
    const { ctx, page } = await D.openApp(browser, base, { ...dev, engine: 'chromium', dsf: 2 }, s.url ?? '', s.name);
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
