// dot-shots.cjs — plays the Drawing book's dot-to-dot pictures in the real app,
// from the easel to the crayons. Not part of `npm test`.
//   node tools/dot-shots.cjs                  all 16 pictures on a phone, the smallest phone, an iPhone in Safari's tabs and the tablet
//   node tools/dot-shots.cjs --only phone --pictures L1:house,L3:castle-dragon
//   node tools/dot-shots.cjs --shots <folder> also pictures (the dots, the colors, the crayons)
//   node tools/dot-shots.cjs --root <dir>     another checkout, to compare (no check of the sizes)
//   node tools/dot-shots.cjs --webkit         Safari's engine
// It prints how far apart two dots in a row are at the closest (px), and fails on
// a page error, a dot off the paper, a line that does not reach its dot, a phone
// where dots in a row are under 28 px apart, or crayons that do not color where
// her finger is.
const fs = require('fs');
const path = require('path');
const playwright = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome } = require('./room-path.cjs');

const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const ROOT = arg('--root') ? path.resolve(arg('--root')) : path.join(__dirname, '..');
const OUT = arg('--shots');
const SCREENS = {
  phone: { w: 915, h: 412 }, small: { w: 592, h: 280 }, iphone: { w: 852, h: 278, screenH: 393, cut: 59 }, tablet: { w: 1280, h: 800 },
};
const only = arg('--only')?.split(',') ?? Object.keys(SCREENS);
const ONE = ['house', 'sun', 'fish', 'car', 'cat', 'tree'];
const TWO = ['boat', 'butterfly', 'duck', 'rocket', 'whale', 'crown'];
const PICTURES = [...ONE.map((p) => `L1:${p}`), ...TWO.map((p) => `L2:${p}`), ...['castle-dragon', 'dinosaur-volcano', 'elephant-palm', 'robot-spaceship'].map((p) => `L3:${p}`)];
const pictures = arg('--pictures')?.split(',') ?? PICTURES;
const MIN_GAP = 28;
const fails = [];

const readDots = (page) => page.evaluate(() => {
  const paper = document.querySelector('.dw-board').getBoundingClientRect();
  const dots = [...document.querySelectorAll('.dw-dots .dw-dot-fill')].map((c) => { const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; });
  return { dots, off: dots.filter(([x, y, r]) => x - r < paper.left || x + r > paper.right || y - r < paper.top || y + r > paper.bottom).length };
});

async function play(browser, base, name, id) {
  const [level, picture] = [Number(id[1]), id.slice(3)];
  const engine = process.argv.includes('--webkit') ? 'webkit' : 'chromium';
  const { ctx, page, errors } = await D.openApp(browser, base, { ...SCREENS[name], engine, dsf: OUT ? 2 : 1 }, '', undefined, { 'td.child.c1.drawings': JSON.stringify([...ONE.slice(0, 3).map((p) => `L1:${p}`), ...TWO.slice(0, 3).map((p) => `L2:${p}`)]) });
  const shot = async (what) => { if (OUT) await page.screenshot({ path: path.join(OUT, `${name}-${id.replace(':', '-')}-${what}.jpg`), type: 'jpeg', quality: 72 }); };
  const say = (what) => fails.push(`${name} ${id}: ${what}`);
  try {
    await openFromHome(page, 'drawing');
    await page.locator(`.dw-tile[aria-label="${id}"]`).click();
    let gap = Infinity;
    for (let part = 1; part <= (level === 3 ? 2 : 1); part++) {
      await page.waitForFunction(() => document.querySelector('.dw-dots:not(.dw-fading) .dw-dot'), null, { timeout: 8000 });
      await page.waitForTimeout(700); // the view has settled
      const { dots, off } = await readDots(page);
      if (off) say(`thing ${part}: ${off} dots off the paper`);
      dots.forEach((a, i) => { const b = dots[(i + 1) % dots.length]; gap = Math.min(gap, Math.hypot(a[0] - b[0], a[1] - b[1])); });
      await shot(`dots-${part}`);
      await page.mouse.move(dots[0][0], dots[0][1]);
      await page.mouse.down();
      for (let i = 1; i <= dots.length; i++) {
        const [x, y] = dots[i % dots.length];
        await page.mouse.move(x, y, { steps: 6 });
        const at = await page.evaluate(() => [...document.querySelectorAll('.dw-dot')].findIndex((g) => g.classList.contains('at')));
        if (i < dots.length && at !== i) { say(`thing ${part}: dot ${i + 1} not reached`); break; }
        if (i === 3) await shot(`line-${part}`);
      }
      await page.mouse.up();
      await page.waitForTimeout(1000);
      await shot(`colors-${part}`);
    }
    await page.waitForSelector('.dw-tick', { timeout: 8000 });
    await page.waitForTimeout(900);
    // A crayon line shows where her finger is, and stays there after a resize would redraw it.
    const p = await page.evaluate(() => { const r = document.querySelector('.dw-board').getBoundingClientRect(); return [r.left + r.width * 0.3, r.top + r.height * 0.4]; });
    await page.mouse.move(...p); await page.mouse.down(); await page.mouse.move(p[0] + 60, p[1], { steps: 5 }); await page.mouse.up();
    const inked = () => page.evaluate(([x, y]) => {
      const c = document.querySelector('.dw-canvas'), r = c.getBoundingClientRect();
      return c.getContext('2d').getImageData(Math.round(((x - r.left) / r.width) * c.width), Math.round(((y - r.top) / r.height) * c.height), 1, 1).data[3] > 0;
    }, [p[0] + 30, p[1]]);
    await page.waitForTimeout(100);
    if (!(await inked())) say('the crayon line is not under her finger');
    await page.evaluate(() => dispatchEvent(new Event('resize')));
    await page.waitForTimeout(100);
    if (!(await inked())) say('the crayon line moved after a resize');
    await shot('crayons');
    if (!arg('--root') && name !== 'tablet' && gap < MIN_GAP) say(`dots in a row only ${gap.toFixed(1)} px apart`);
    console.log(`${name.padEnd(7)} ${id.padEnd(16)} closest dots in a row: ${gap.toFixed(1)} px`);
  } catch (e) { say(e.message.split('\n')[0]); }
  if (errors.length) say(`page error: ${errors[0]}`);
  await ctx.close();
}

async function main() {
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const server = await D.serve(ROOT);
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await playwright[process.argv.includes('--webkit') ? 'webkit' : 'chromium'].launch();
  const jobs = only.flatMap((name) => pictures.map((id) => [name, id]));
  await Promise.all([1, 2, 3, 4].map(async () => { while (jobs.length) await play(browser, base, ...jobs.shift()); })); // four at a time
  await browser.close();
  server.close();
  for (const f of fails) console.log(`FAIL ${f}`);
  console.log(fails.length ? `${fails.length} failed` : 'all passed');
  process.exitCode = fails.length ? 1 : 0;
}
main().catch((e) => { console.error(e); process.exit(1); });
