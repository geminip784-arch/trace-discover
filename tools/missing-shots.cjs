// missing-shots.cjs — plays Missing piece's levels 5 and 6 (the pieces she turns) in the real app,
// from the games shelf to the star. Not part of `npm test`.
//   node tools/missing-shots.cjs            the tablet, a phone and the smallest phone, under a minute
//   node tools/missing-shots.cjs --shots    also pictures into docs/screenshots/missing-turns/
//   --only tablet,phone,small  --levels 5,6  --out <dir>
// It fails on a page error, a piece whose touch area is under 88 px (64 on a short screen), a tap
// that does not turn a piece a quarter, the right piece going in the wrong way round, a hint or a
// "?" that fills a gap or leaves a piece lying another way, or a play that does not end in the star.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const D = require('./device-checks.cjs');
const { openFromHome, tapTarget } = require('./room-path.cjs');

const ROOT = path.join(__dirname, '..');
const arg = (name, all) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1].split(',') : all; };
const SCREENS = { tablet: { w: 1280, h: 800 }, phone: { w: 826, h: 324 }, small: { w: 592, h: 280 } };
const SHOTS = process.argv.includes('--shots');
const OUT = arg('--out', [path.join(ROOT, 'docs/screenshots/missing-turns')])[0];
const only = arg('--only', Object.keys(SCREENS));
const LEVELS = arg('--levels', ['5', '6']).map(Number);
const fails = [];

async function run(browser, base, rules, name, level) {
  const at = `${name} level ${level}`;
  const game = `missing-${level}`;
  const size = SCREENS[name];
  // Every level before is done; the demo has not been seen.
  const { ctx, page, errors } = await D.openApp(browser, base, { ...size, engine: 'chromium', dsf: SHOTS ? 2 : 1 }, '', undefined,
    { 'td.child.c1.unlockAll': 'off', 'td.child.c1.missing': '{"1":3,"2":3,"3":3,"4":3,"5":3}' });
  const shot = async (id) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `${name}-${level}${id}.jpg`), type: 'jpeg', quality: 72 }); };
  const look = () => page.evaluate(() => {
    const mid = (r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height });
    return {
      pieces: [...document.querySelectorAll('.mp-piece')].map((el) => ({
        label: el.dataset.piece, right: Number(el.dataset.right), inGap: el.classList.contains('mp-in'),
        deg: Math.round(Number(el.querySelector('.mp-turn').getAttribute('transform').match(/-?[\d.]+/)[0])) % 360,
        ...mid((el.querySelector('.mp-hit') ?? el.querySelector('.mp-turn .clay-body')).getBoundingClientRect()),
      })),
      gaps: [...document.querySelectorAll('.mp-gap')].map((el) => ({ gap: Number(el.dataset.gap), ...mid(el.getBoundingClientRect()) })),
    };
  });
  const drag = async (a, b) => {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 3 });
    await page.mouse.move(b.x, b.y, { steps: 3 });
    await page.mouse.up();
  };
  const same = (a, b) => JSON.stringify(a.pieces.map((p) => [p.label, p.deg, p.inGap]).sort()) === JSON.stringify(b.pieces.map((p) => [p.label, p.deg, p.inGap]).sort());
  try {
    await openFromHome(page, 'games');
    await tapTarget(page, 'missing');
    await page.waitForSelector(`[data-game="${game}"]:not(.locked)`);
    await page.waitForTimeout(500);
    if (level === LEVELS[0]) await shot('-menu');
    await page.click(`[data-game="${game}"]`);
    for (let no = 1; no <= 3; no++) {
      await page.waitForFunction(() => document.querySelector('.mp-piece') && !document.querySelector('.mp-in'), null, { timeout: 15000 });
      await page.waitForTimeout(150);
      const start = await look();
      if (no === 1) {
        // The demo plays by itself the first time; nothing may change.
        await page.waitForSelector('img.gm-jugnu', { timeout: 5000 });
        await page.waitForTimeout(700);
        await shot('-demo');
        await page.waitForSelector('img.gm-jugnu', { state: 'detached', timeout: 9000 });
        if (!same(start, await look())) fails.push(`${at}: the demo changed the round`);
        await shot('');
        const least = size.h < 500 ? 64 : 88;
        const tray = await page.evaluate(() => { const r = document.querySelector('.mp-hit')?.getBoundingClientRect(); return r ? Math.min(r.width, r.height) : null; });
        if (tray !== null && tray < least - 0.5) fails.push(`${at}: a piece's touch area is ${Math.round(tray)} px`);
        // The right piece the wrong way round, three times: it comes back, then the hint.
        const g = start.gaps.find((x) => x.gap === 0);
        for (let k = 0; k < 3; k++) { await drag(start.pieces.find((p) => p.right === 0), g); await page.waitForTimeout(850); }
        await page.waitForSelector('.mp-look', { timeout: 3000 });
        await page.waitForTimeout(650);
        await shot('-hint');
        await page.waitForTimeout(1700);
        if (!same(start, await look())) fails.push(`${at}: a wrong try or a hint changed the round`);
      }
      for (const { gap } of start.gaps) {
        let now = await look();
        let p = now.pieces.find((x) => x.right === gap);
        const [, shape, part] = p.label.match(/^.+?-(circle|square|triangle|rectangle|card)-(.+)$/);
        for (let k = 0; k < 4 && !rules.rightTurns(shape, part).includes(p.deg / 90); k++) {
          const was = p.deg;
          await page.mouse.click(p.x, p.y);
          await page.waitForTimeout(330);
          p = (await look()).pieces.find((x) => x.right === gap);
          if (p.deg !== (was + 90) % 360) fails.push(`${at}: a tap turned a piece from ${was} to ${p.deg}`);
        }
        if (no === 1 && gap === 1) await shot('-turned');
        await drag(p, now.gaps.find((x) => x.gap === gap));
        await page.waitForTimeout(380);
      }
      const done = await look();
      if (no === 1) await shot('-done');
      if (done.pieces.filter((p) => p.inGap).length !== start.gaps.length) fails.push(`${at}: round ${no} is not done`);
      if (no < 3) await page.waitForFunction(() => !document.querySelector('.mp-in'), null, { timeout: 9000 });
    }
    await page.waitForSelector(`[data-game="${game}"] .star`, { timeout: 20000 });
    console.log(`ok   ${at}: played to the star`);
  } catch (e) {
    fails.push(`${at}: ${String(e.message).split('\n')[0]}`);
    await page.screenshot({ path: `/tmp/missing-fail-${name}-${level}.png` });
  }
  if (errors.length) fails.push(`${at}: ${errors.join(' | ')}`);
  await ctx.close();
}

(async () => {
  if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
  const rules = await import('../src/missing-rules.js');
  const server = await D.serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const jobs = only.flatMap((name) => LEVELS.map((level) => [name, level]));
  await Promise.all(Array.from({ length: 3 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await run(browser, base, rules, ...j); }));
  await browser.close();
  server.close();
  for (const f of fails) console.log(`FAIL ${f}`);
  console.log(fails.length ? `${fails.length} failed` : 'all played to the star');
  process.exit(fails.length ? 1 : 0);
})();
