// flip-shots.cjs — plays the flip books in the real app, both steps, from the Learn room's toy blocks to
// the star. Not part of `npm test`.
//   node tools/flip-shots.cjs              the tablet, an iPad, a phone and the smallest phone
//   node tools/flip-shots.cjs --shots      also pictures of the tablet and the smallest phone into docs/screenshots/flip/
//   node tools/flip-shots.cjs --only tablet
//   node tools/flip-shots.cjs --webkit     in WebKit, Safari's engine
// It fails on a page error, a tick that works before she flips, a wrong word that shows no picture or no
// glow, a wrong word that is taken, or a play that does not end at the two steps with its star.
const fs = require('fs');
const path = require('path');
const D = require('./device-checks.cjs');
const { openFromHome } = require('./room-path.cjs');

const engine = process.argv.includes('--webkit') ? 'webkit' : 'chromium';
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs/screenshots/flip');
const SCREENS = { tablet: { w: 1280, h: 800 }, ipad: { w: 1024, h: 768 }, phone: { w: 915, h: 412 }, small: { w: 592, h: 280 } };
const SHOTS = process.argv.includes('--shots');
const argOnly = process.argv.indexOf('--only');
const only = argOnly > 0 ? process.argv[argOnly + 1].split(',') : Object.keys(SCREENS);
const fails = [];

const state = (page) => page.evaluate(() => {
  const word = (el) => el?.dataset.clip?.replace('flip-word-', '');
  return {
    done: document.querySelectorAll('.od-dot.on').length,
    asked: word(document.querySelector('.fl-asked')),
    made: word(document.querySelector('.fl-made')),
    at: (document.querySelector('.fl-first .fl-leaf:not(.fl-over)')?.textContent ?? '') + (document.querySelector('.fl-end .fl-leaf')?.textContent ?? ''),
    cards: [...document.querySelectorAll('.fl-pick')].map(word),
    off: [...document.querySelectorAll('.fl-pick.off')].map(word),
    glow: !!document.querySelector('.fl-end.glow') && !!document.querySelector('.fl-word i.glow'),
    waiting: !!document.querySelector('.fl-tick.off'),
    won: !!document.querySelector('.fl-right'),
    note: document.getElementById('note').textContent,
  };
});

async function play(page, name, level, shot) {
  const bad = (what) => fails.push(`${name} step ${level}: ${what}`);
  const tap = async (sel, nth = 0) => {
    const b = await page.locator(sel).nth(nth).boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(80);
  };
  for (let round = 1; round <= 5; round++) {
    await page.waitForFunction((n) => document.querySelectorAll('.od-dot.on').length === n && !document.querySelector('.fl-right') && document.querySelector('.fl-card'), round - 1, { timeout: 15000 });
    await page.waitForTimeout(100);
    let s = await state(page);
    if (round === 1) await shot(`step-${level}-start`);
    const wrongFirst = round < 3; // two rounds with a wrong word, then right at once
    if (level === 1) {
      if (!s.waiting) bad('the tick works before she flips');
      await tap('.fl-tick');
      if ((await state(page)).made) bad('the empty page was checked');
      const flipTo = async (ok) => { for (let i = 0; i < 5; i++) { await tap('.fl-first'); s = await state(page); if (ok(s.at)) return; } bad(`no page for ${s.asked}`); };
      if (wrongFirst) {
        await flipTo((w) => w !== s.asked);
        if (round === 1) { await page.waitForTimeout(500); await shot(`step-${level}-flipped`); }
        await tap('.fl-tick');
        s = await state(page);
        if (s.made !== s.at || !s.glow || s.won) bad(`"${s.at}" for "${s.asked}": ${JSON.stringify(s)}`);
        if (round === 1) { await page.waitForTimeout(400); await shot(`step-${level}-wrong`); }
      }
      await flipTo((w) => w === s.asked);
      await tap('.fl-tick');
    } else {
      if (wrongFirst) {
        await tap('.fl-pick', s.cards.findIndex((w) => w !== s.at));
        s = await state(page);
        if (s.off.length !== 1 || !s.glow || s.won) bad(`a wrong picture for "${s.at}": ${JSON.stringify(s)}`);
        if (round === 1) { await page.waitForTimeout(400); await shot(`step-${level}-wrong`); }
      }
      await tap('.fl-pick', s.cards.indexOf(s.at));
    }
    s = await state(page);
    if (!s.won) { bad(`round ${round}: the right word is not taken: ${JSON.stringify(s)}`); return; }
    if (round === 1) { await page.waitForTimeout(1400); await shot(`step-${level}-right`); }
  }
  await page.waitForSelector('.view-flip .gm-tile .star', { timeout: 15000 });
  await page.waitForTimeout(500);
  if (level === 1) await shot('steps');
  console.log(`ok   ${name} step ${level}: played to the end`);
}

// One step on one screen, in its own window.
async function run(browser, base, name, level) {
  const { ctx, page, errors } = await D.openApp(browser, base, { ...SCREENS[name], engine, dsf: SHOTS ? 2 : 1 }, '', undefined, level === 2 ? { 'td.child.c1.howto': '["flip"]' } : {});
  const shot = async (id) => { if (SHOTS && ['tablet', 'small'].includes(name)) await page.screenshot({ path: path.join(OUT, `${name}-${id}.jpg`), type: 'jpeg', quality: 72 }); };
  if (level === 1) {
    await require('./room-path.cjs').tapHome(page, 'learn');
    await page.waitForTimeout(500);
    await shot('room');
    await require('./room-path.cjs').tapTarget(page, 'blocks');
  } else await openFromHome(page, 'flip');
  await page.click(`[data-game="flip-${level}"]`);
  if (level === 1) { // the first time, Jugnu shows how: taps wait until he is done
    await page.waitForSelector('.fl-board .gm-jugnu', { timeout: 10000 });
    await page.waitForTimeout(1300);
    await shot('jugnu-shows');
    await page.waitForFunction(() => !document.querySelector('.fl-board .gm-jugnu'), null, { timeout: 20000 });
  } else await page.waitForTimeout(700);
  await play(page, name, level, shot);
  if (!String(await page.evaluate(() => localStorage.getItem('td.child.c1.games'))).includes(`flip-${level}`)) fails.push(`${name}: no star for step ${level}`);
  for (const e of errors) fails.push(`${name}: page error ${e}`);
  await ctx.close();
}

(async () => {
  if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
  const server = await D.serve(ROOT);
  const browser = await require('playwright')[engine].launch();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const jobs = only.flatMap((name) => [1, 2].map((level) => [name, level]));
  await Promise.all([1, 2, 3, 4].map(async () => { // four windows at a time
    for (let j = jobs.shift(); j; j = jobs.shift()) await run(browser, base, ...j).catch((e) => fails.push(`${j.join(' step ')}: ${String(e.message).split('\n')[0]}`));
  }));
  await browser.close();
  server.close();
  for (const f of fails) console.log(`FAIL ${f}`);
  console.log(fails.length ? `${fails.length} problems.` : 'Both steps play to the end.');
  process.exitCode = fails.length ? 1 : 0;
})();
