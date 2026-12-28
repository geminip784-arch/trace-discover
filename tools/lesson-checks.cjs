// The little lessons' pages, checked in a real browser. Not part of `npm test`; needs Playwright.
//   node tools/lesson-checks.cjs [--shots <folder>]
// Draws every page of all 13 lessons at every size below and fails when words leave their panel,
// are too small, or a button is small, covered or off the screen. A lesson with no pictures of
// its own yet is drawn on a stand-in picture, so its words are checked before its art is made.

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { openApp, serve } = require('./device-checks.cjs');

const at = process.argv.indexOf('--shots');
const OUT = at > 0 ? process.argv[at + 1] : null;
const SIZES = [
  { id: 'tablet', w: 1280, h: 800, tap: 88, words: 20 }, { id: 'tablet-browser', w: 1280, h: 626, tap: 88, words: 18 },
  { id: 'ipad-portrait', w: 820, h: 1180, tap: 88, words: 18 }, { id: 'small-tablet', w: 1024, h: 530, tap: 88, words: 15 },
  { id: 'phone', w: 915, h: 412, tap: 64, words: 14 }, { id: 'small-phone', w: 592, h: 280, tap: 58, words: 12 },
];

(async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  let failed = 0;
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  for (const size of SIZES) {
    const { ctx, page, errors } = await openApp(browser, base, { ...size, engine: 'chromium', dsf: OUT ? 2 : 1 }, '');
    const { bad, least } = await page.evaluate(async ({ tap, words }) => {
      const { LESSONS } = await import('/data/lessons.js');
      const { LESSON_SCENES } = await import('/data/lesson-scenes.js');
      const { TALK_PAGE, PAGES } = await import('/src/lessons.js');
      const { drawLesson } = await import('/src/lesson-view.js');
      const stand = { scene: 'scenes/scene-garden.webp', things: [{ art: 'story/story-tortoise-1.webp', x: 34, w: 21, floor: 64 }, { art: 'story/story-duck-1.webp', x: 60, w: 14, floor: 64 }] };
      const scenes = Object.fromEntries(LESSONS.map((l) => [l.id, LESSON_SCENES[l.id] ?? Array(PAGES).fill(stand)]));
      const view = document.createElement('div');
      view.className = 'view';
      document.body.replaceChildren(view);
      await document.fonts.load('500 20px Fredoka');
      const bad = [], least = { page: 99, talk: 99 };
      window.lessonShow = (lesson, p) => drawLesson(view, { screen: 'lesson', lesson, page: p }, { scenes, onNext() {}, onBefore() {} });
      for (const l of LESSONS) for (let p = 1; p <= TALK_PAGE; p++) {
        const shown = window.lessonShow(l.id, p);
        const box = (s) => view.querySelector(s).getBoundingClientRect();
        const w = box('.ls-words'), panel = box('.ls-panel'), px = parseFloat(getComputedStyle(view.querySelector('.ls-words')).fontSize);
        const kind = p === TALK_PAGE ? 'talk' : 'page';
        least[kind] = Math.min(least[kind], px);
        // The grown-up's page may scroll.
        if ((kind === 'page' && (w.top < panel.top || w.bottom > panel.bottom)) || w.left < panel.left || w.right > panel.right) bad.push(`${l.id} ${p}: words outside the panel`);
        if (px < words && kind === 'page') bad.push(`${l.id} ${p}: words ${px}px`);
        for (const s of ['.ls-before', '.ls-next']) {
          const b = box(s);
          if (b.width < tap || b.height < tap) bad.push(`${l.id} ${p}: ${s} ${b.width}px`);
          if (b.left < 0 || b.right > innerWidth || b.bottom > innerHeight) bad.push(`${l.id} ${p}: ${s} off the screen`);
          if (document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) !== view.querySelector(s)) bad.push(`${l.id} ${p}: ${s} covered`);
        }
        shown.stop();
      }
      return { bad, least };
    }, size);
    bad.push(...errors);
    failed += bad.length;
    console.log(`${bad.length ? 'FAIL' : 'ok  '} ${size.id} ${size.w}x${size.h}: words ${least.page}px or more, the grown-up page ${least.talk}px${bad.length ? `\n  ${bad.slice(0, 6).join('\n  ')}` : ''}`);
    if (OUT) for (const p of [9, 11]) {
      await page.evaluate((n) => window.lessonShow('wolf-pup', n), p);
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUT, `${size.id}-${p}.jpg`), type: 'jpeg', quality: 80 });
    }
    await ctx.close();
    // The real way in: each room's door, a book, two pages, and back out again.
    if (size.w > size.h) for (const room of ['learn', 'play']) {
      const app = await openApp(browser, base, { ...size, engine: 'chromium', dsf: 1 }, '');
      const problem = await app.page.evaluate(async ({ room, tap }) => {
        const { tapPoint, decodeShape } = await import('/src/rooms.js');
        const { DOORS } = await import('/data/lesson-books.js');
        const { ROOMS_ART } = await import('/data/rooms.js');
        const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
        const at = (x, y) => document.elementFromPoint(x, y)?.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
        const middle = (sel) => { const b = document.querySelector(sel).getBoundingClientRect(); at(b.left + b.width / 2, b.top + b.height / 2); };
        const now = () => document.body.dataset.screen;
        middle(`[data-place="${room}"]`);
        await wait(1600);
        const pic = document.querySelector('.pic').getBoundingClientRect();
        const p = tapPoint({ ...DOORS[room], shape: decodeShape(DOORS[room].shape) }, { s: pic.width / ROOMS_ART[room].size[0], x: pic.left, y: pic.top });
        at(p.x, p.y);
        await wait(600);
        if (now() !== 'lessons') return `the door opens ${now()}`;
        const books = [...document.querySelectorAll('.pic [data-target]')].map((e) => e.getBoundingClientRect());
        if (books.length !== 13) return `${books.length} books`;
        const small = books.find((b) => b.width < Math.min(tap, 88) || b.height < Math.min(tap, 88) || b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight);
        if (small) return `a book is ${Math.round(small.width)} x ${Math.round(small.height)} at ${Math.round(small.left)}, ${Math.round(small.top)}`;
        middle('[data-target="lamb"]');
        await wait(600);
        if (now() !== 'lesson' || !document.querySelector('.ls-words').textContent.startsWith('Lamb lives')) return 'the book did not open';
        // Nothing lies over the words, and no button over another.
        const parts = [...document.querySelectorAll('.btn, .ls-next, .ls-panel')].filter((e) => e.offsetWidth && !e.closest('[hidden]')).map((e) => ({ name: e.id || e.className, b: e.getBoundingClientRect() }));
        for (const [i, a] of parts.entries()) for (const c of parts.slice(i + 1)) {
          if (a.b.left < c.b.right && c.b.left < a.b.right && a.b.top < c.b.bottom && c.b.top < a.b.bottom) return `${a.name} lies over ${c.name}`;
        }
        middle('.ls-next');
        await wait(100);
        if (!document.querySelector('.ls-words').textContent.startsWith('Behind the gate')) return 'the page did not turn';
        for (const to of ['lessons', 'room']) {
          middle('#back');
          await wait(600);
          if (now() !== to) return `back went to ${now()}, not ${to}`;
        }
        return document.querySelector(`.view-room-${room}`) ? '' : 'back went to the other room';
      }, { room, tap: size.tap });
      const wrong = [problem, ...app.errors].filter(Boolean);
      failed += wrong.length;
      console.log(`${wrong.length ? 'FAIL' : 'ok  '} ${size.id}: the ${room} room's door, the bookcase, a book and back ${wrong.join('; ')}`);
      await app.ctx.close();
    }
  }
  await browser.close();
  server.close();
  process.exit(failed ? 1 : 0);
})();
