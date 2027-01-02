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
//   node tools/device-checks.cjs --only small-phone,ipad-mini-portrait   only those devices (a device id, or id-orientation)
//   node tools/device-checks.cjs --screens home,name            only those screens
//   node tools/device-checks.cjs --workers 3    three screens at a time (a computer with 4 cores or more)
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
// PR G: on a short screen (a phone held sideways, at most SHORT_SCREEN tall) the
// smallest tap area is SHORT_SIZES.tap (64 px, src/rooms.js), and a round button's
// tap area counts its ::after ring. And these fail too:
//   - a word label wider than its card, touching another card's label or
//     picture, or a picture leaving its card; PR H: a word label under 14 px
//     (src/word-fit.js WORD_MIN), and Memory's words judged face up against
//     their clay card; the game's line within 4 px of Odd one out's dots; a
//     letter board's page dots outside their tile; PR I: the paper with its
//     crayon box open (the first time) and closed, and the colouring step with it open;
//   - any button, message, resting Jugnu or word label on the writing lines
//     (from the top line to the bottom line, first end to last);
//   - on a short screen, a message on a writing board's frame (it sits outside
//     the frame, or inside its surface);
//   - a message, word label, board or anything she taps cut off at an edge;
//   - home in the phone row (phoneLayout) on an installed phone size.
// It plays a made-up child ("Mina").

const { openFromHome, tapTarget, openTopic, tapHome } = require('./room-path.cjs');
// Playwright is loaded only when the check runs, so tests can read DEVICES without it (CI has no Playwright).
const playwright = () => require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const argOut = process.argv.indexOf('--out');
const OUT = argOut > 0 ? path.resolve(process.argv[argOut + 1]) : path.join(ROOT, 'docs', 'screenshots', 'devices');
const NAME = 'Mina'; // made up
const TARGET = 88;   // the smallest touch target, CSS px (src/rooms.js TARGET)
// PR G: on a short screen (a phone held sideways) the smallest tap area, from
// src/rooms.js SHORT_SIZES (read in main), and SHORT_SCREEN from src/render.js.
// PR I: the crayons meet the screen's smallest tap area too (the crayon box).
let SHORT_SCREEN = 520, SHORT_TAP = 64, WORD_MIN = 14;
const NOTE_CLEAR = 4; // PR H: px between the game's line and the dots under it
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
  { id: 'large-phone', o: 'landscape', w: 932, h: 430, cut: 59, engine: 'webkit', note: 'iPhone Pro Max size, installed' },
  { id: 'large-phone', o: 'landscape-safari', w: 932, h: 370, cut: 59, engine: 'webkit', note: 'Safari bars showing' },
  { id: 'large-phone', o: 'landscape-android', w: 915, h: 412, engine: 'chromium', note: 'large Android phone' },
  { id: 'large-phone', o: 'portrait', w: 430, h: 932, engine: 'webkit' },
  // A real iPhone in Safari with the address bar and the tab bar showing (a family
  // photo, Dec 2026: the page is 523 of the screen's 739 px). `screenH`: the screen
  // without the bars. Safari measures CSS vh on that taller screen, so openApp does too.
  { id: 'iphone', o: 'landscape-safari-tabs', w: 852, h: 278, screenH: 393, cut: 59, engine: 'webkit', note: 'Safari, address bar and tab bar showing' },
  { id: 'small-phone', o: 'landscape', w: 667, h: 375, engine: 'webkit', note: 'iPhone SE size, installed' },
  { id: 'small-phone', o: 'landscape-safari', w: 667, h: 330, engine: 'webkit', note: 'Safari bars showing' },
  { id: 'small-phone', o: 'landscape-android', w: 640, h: 360, engine: 'chromium', note: 'small Android phone' },
  { id: 'small-phone', o: 'portrait', w: 375, h: 667, engine: 'webkit' },
  // PR G: the Galaxy S24 Ultra held sideways, installed (two display sizes) and
  // in a browser tab, and a small Android phone's browser tab.
  { id: 'galaxy-s24-ultra', o: 'landscape-full', w: 915, h: 412, engine: 'chromium', note: 'installed' },
  { id: 'galaxy-s24-ultra', o: 'landscape-full-alt', w: 832, h: 384, engine: 'chromium', note: 'installed, at the other display size Android may report' },
  { id: 'galaxy-s24-ultra', o: 'landscape-browser', w: 826, h: 324, engine: 'chromium', note: 'browser bars + side navigation bar, measured from a screen recording' },
  { id: 'small-phone', o: 'landscape-android-browser', w: 592, h: 280, engine: 'chromium', note: 'estimate: Chrome bars + side navigation bar on a 640 x 360 phone' },
  // PR I: a small 7-inch Android tablet, installed and in a browser tab.
  { id: 'small-tablet', o: 'landscape-full', w: 1024, h: 600, engine: 'chromium', note: '7-inch Android tablet (e.g. Amazon Fire 7), installed' },
  { id: 'small-tablet', o: 'landscape-browser', w: 1024, h: 530, engine: 'chromium', note: 'estimate: the same tablet in a browser tab, just above SHORT_SCREEN (520)' },
];

// From the 123 board: the rabbit tile (on a small phone, on the board's next page), then one activity.
function openNumbers(game, wait = 1200) {
  return async (page) => {
    for (let t = 0; t < 4 && !(await page.$('.numbers-tile')); t++) await tapWait(page, '.next-page', 900);
    const ok = await tapWait(page, '.numbers-tile', 1000);
    // A slow computer can need over a second to open the page; one that never comes still fails.
    for (let ms = 0; ok && ms < 5000 && !(await page.$('.nm-tile')); ms += 100) await page.waitForTimeout(100);
    return ok && (!game || tapWait(page, `.nm-tile[data-game="${game}"]`, wait));
  };
}

// From the ABC board: the duck tile (on a small phone, on the board's next page).
async function openCases(page) {
  for (let t = 0; t < 4 && !(await page.$('.cases-tile')); t++) await tapWait(page, '.next-page', 900);
  return tapWait(page, '.cases-tile', 1500);
}

// From the 123 board: the clock tile (on a small phone, on the board's next page).
// level: the child's, saved before the game reads it.
async function openTelling(page, level) {
  await page.evaluate((l) => localStorage.setItem('td.child.c1.telling', JSON.stringify({ level: l })), level);
  for (let t = 0; t < 4 && !(await page.$('.telling-tile')); t++) await tapWait(page, '.next-page', 900);
  return tapWait(page, '.telling-tile', 1800);
}

// A topic of the everyday shelf again, at another level.
async function topicAt(page, topic, level) {
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [`td.child.c1.${topic}`, String(level)]);
  return (await tapWait(page, '#back', 900)) && openTopic(page, topic);
}
const SCREENS = [
  { id: '0-door', url: '?door=1' }, // PR B: the clay front door, its tiles on the path
  { id: '1-home', url: '' },
  // Slice H2: the four rooms and the games shelf.
  { id: '1-room-learn', room: 'learn' },
  { id: '1-room-play', room: 'play' },
  { id: '1-room-explore', room: 'explore' },
  { id: '1-room-deen', room: 'deen' },
  { id: '1-games-shelf', book: 'games' },
  { id: '2-english-letter', url: '?char=A', wait: 3500 },
  { id: '3-urdu-letter', url: '?char=ur-be', wait: 3500 },
  { id: '4-name', url: '?char=name', wait: 3500 },
  { id: '4b-long-name', url: '?char=name', wait: 3500, name: 'Rosamund' }, // made up: 8 letters, the longest the setup page takes
  { id: '4c-long-name-practice', url: '?practice=name', wait: 3500, name: 'Rosamund' },
  { id: '5-practice', url: '?practice=A', wait: 3500 },
  { id: '6-game-match', game: ['match', 'numbers'] },
  { id: '7-game-path', game: ['path', 'path'] },
  // Dec 28: the number scenes after she writes a number: a small one, the most rows, the teens (the first page and while she counts).
  { id: '8-count-5', url: '?scene=5' },
  { id: '8-count-9', url: '?scene=9' },
  { id: '8-count-17', url: '?scene=17' },
  { id: '8-count-17-counting', url: '?scene=17', wait: 1200, act: (page) => tapWait(page, '.sc-group[aria-label="17"]', 1200) },
  // Slice 5S: every game (one set of each kind and every level) and every board.
  { id: 'g-match-colors', game: ['match', 'colors'] },
  { id: 'g-match-shapes', game: ['match', 'shapes'] },
  // Match's levels with the most on a card: ten-frames, the words, two shapes in one card, light and dark.
  { id: 'g-match-numbers-3', game: ['match', 'numbers'], match: 3 },
  { id: 'g-match-letters-3', game: ['match', 'letters'], match: 3 },
  { id: 'g-match-shapes-3', game: ['match', 'shapes'], match: 3 },
  { id: 'g-match-colors-2', game: ['match', 'colors'], match: 2 },
  // The school's Numbers page and its six activities, each at the level with the most on screen.
  { id: 'n-page', book: 'num', act: openNumbers() },
  { id: 'n-feed-3', book: 'num', number: ['num-feed', 3], act: openNumbers('num-feed') },
  { id: 'n-train-2', book: 'num', number: ['num-train', 2], act: openNumbers('num-train') },
  { id: 'n-more-2', book: 'num', number: ['num-more', 2], act: openNumbers('num-more') },
  { id: 'n-ducks-3', book: 'num', number: ['num-ducks', 3], act: openNumbers('num-ducks', 3600) },
  { id: 'n-look-3', book: 'num', number: ['num-look', 3], act: openNumbers('num-look', 4200) },
  { id: 'n-ten-3', book: 'num', number: ['num-ten', 3], act: openNumbers('num-ten') },
  // Telling the time: a clock and three hours, the hand to turn, three clocks.
  { id: 't-read', book: 'num', howto: ['telling'], act: (page) => openTelling(page, 1) },
  { id: 't-set', book: 'num', howto: ['telling'], act: async (page) => {
    if (!(await openTelling(page, 2))) return false;
    await page.evaluate(() => document.querySelectorAll('.np-card')[document.querySelector('.tt').dataset.right].click());
    await page.waitForSelector('.tt-turn', { timeout: 9000 });
    await page.waitForTimeout(1500);
    return true;
  } },
  { id: 't-pick', book: 'num', howto: ['telling'], act: (page) => openTelling(page, 4) },
  // Big and small letters: one letter, and words (the third question of level 4).
  { id: 'c-letters', book: 'abc', cases: 2, act: openCases },
  { id: 'c-words', book: 'abc', cases: 4, act: async (page) => {
    if (!(await openCases(page))) return false;
    for (let i = 0; i < 2; i++) { await page.evaluate(() => document.querySelectorAll('.np-card')[document.querySelector('.cs').dataset.right].click()); await page.waitForTimeout(2600); }
    return true;
  } },
  { id: 'g-path-rooms', game: ['path', 'path-rooms'] },
  { id: 'g-road-food', game: ['path', 'road-food'], seen: true },
  { id: 'g-road-hops', game: ['path', 'road-hops'], seen: true },
  { id: 'g-road-loops', game: ['path', 'road-loops'], seen: true },
  { id: 'g-river-numbers', game: ['path', 'river-numbers'], seen: true },
  { id: 'g-river-letters', game: ['path', 'river-letters'], seen: true },
  { id: 'g-river-colors', game: ['path', 'river-colors'], seen: true },
  // `seen`: without the first-time demo, whose moving thing passes over a basket.
  { id: 'g-sort-colors', game: ['sort', 'sort-colors'], seen: true },
  { id: 'g-sort-kinds', game: ['sort', 'sort-kinds'], seen: true },
  { id: 'g-sort-three', game: ['sort', 'sort-three'], seen: true },
  { id: 'g-sort-again', game: ['sort', 'sort-again'], seen: true },
  { id: 'g-sort-rule', game: ['sort', 'sort-rule'], seen: true },
  { id: 'g-odd-kinds', game: ['odd', 'odd-kinds'] },
  { id: 'g-odd-count', game: ['odd', 'odd-count'], seen: true },
  { id: 'g-odd-small', game: ['odd', 'odd-small'], seen: true },
  { id: 'g-pattern-1', game: ['pattern', 'pattern-1'], seen: true },
  { id: 'g-pattern-3', game: ['pattern', 'pattern-3'], seen: true },
  { id: 'g-pattern-4', game: ['pattern', 'pattern-4'], seen: true },
  // What's missing?, once the cloth is up: five things and an empty place; seven less two, and no empty place.
  { id: 'g-gone-2', game: ['gone', 'gone'], seen: true, gone: 2 },
  { id: 'g-gone-4', game: ['gone', 'gone'], seen: true, gone: 4 },
  { id: 'g-missing-1', game: ['missing', 'missing-1'] },
  { id: 'g-missing-2', game: ['missing', 'missing-2'] },
  { id: 'g-missing-3', game: ['missing', 'missing-3'] },
  { id: 'g-missing-4', game: ['missing', 'missing-4'] },
  { id: 'g-missing-5', game: ['missing', 'missing-5'], howto: ['missing-turn'] },
  { id: 'g-missing-6', game: ['missing', 'missing-6'], howto: ['missing-turn'] },
  { id: 'g-memory-1', game: ['memory', 'memory-1'] },
  { id: 'g-memory-2', game: ['memory', 'memory-2'] },
  { id: 'g-memory-3', game: ['memory', 'memory-3'] },
  // Levels 4 and 5 with every card face up: 20 words in their cards; the letters and the pictures.
  { id: 'g-memory-4-up', game: ['memory', 'memory-4'], act: (page) => allFaceUp(page) },
  { id: 'g-memory-5-up', game: ['memory', 'memory-5'], act: (page) => allFaceUp(page) },
  { id: 'b-abc', book: 'abc' },
  { id: 'b-num', book: 'num' },
  // Extra checks (not in the list asked for): the Urdu board's font, and a review's copy round.
  { id: '8-urdu-board', book: 'urdu' },
  { id: '9-copy-review', url: '?debug=1&char=A&review=1', wait: 3500, debug: true },
  // PR G: the screens the check did not cover yet.
  { id: 'd-drawing', book: 'drawing', boxSeen: true, act: (page) => tapWait(page, '.dw-free', 1500) },
  // Her shelf of free drawings, with more of them than one page holds, and its last page.
  { id: 'd-shelf', book: 'drawing', act: async (page) => (await saveDrawings(page)) && tapWait(page, '.dw-free', 1500) },
  { id: 'd-shelf-last', book: 'drawing', act: async (page) => { let ok = (await saveDrawings(page)) && await tapWait(page, '.dw-free', 1500); while (ok && !(await page.$('.pp-tile .pip.on:last-child'))) ok = await tapWait(page, '.pp-tile:last-child:has(.pips)', 400); return ok; } },
  { id: 'd-dots-picker', book: 'drawing' },
  { id: 'd-dots-puzzle', book: 'drawing', act: (page) => tapWait(page, '.dw-level:not(.locked) .dw-tile', 1500) },
  { id: 'd-dots-coloring', book: 'drawing', act: async (page) => { await tapWait(page, '.dw-level:not(.locked) .dw-tile', 1500); return joinDots(page); } },
  { id: 'g-ispy', game: ['ispy', 'ispy-kitchen'], seen: true, wait: 2500 },
  // I spy's whole rooms: level 2 among shelves, level 3 (two letters) on open ground and under water.
  { id: 'g-ispy-kitchen-2', game: ['ispy', 'ispy-kitchen'], seen: true, ispy: 2, wait: 2500 },
  { id: 'g-ispy-zoo-3', game: ['ispy', 'ispy-zoo'], seen: true, ispy: 3, wait: 2500 },
  { id: 'g-ispy-sea-3', game: ['ispy', 'ispy-sea'], seen: true, ispy: 3, wait: 2500 },
  { id: 'p-chalk-almost', url: '?practice=A', wait: 300, stars: ['A'], act: (page) => missOnPage2(page) },
  { id: 'b-abc-last', book: 'abc', act: (page) => lastBoardPage(page) },
  // PR I: the first time she opens free drawing: the crayon box starts open.
  { id: 'd-drawing-box', book: 'drawing', act: async (page) => { await tapWait(page, '.dw-free', 1500); return page.evaluate(() => !document.querySelector('.dw-box').hidden); } },
  // PR I: the colouring step with its crayon box open (a tap on the crayon button).
  { id: 'd-dots-coloring-box', book: 'drawing', act: async (page) => { await tapWait(page, '.dw-level:not(.locked) .dw-tile', 1500); return (await joinDots(page)) && openBox(page); } },
  // The days of the week: the first train's cards (the whole week has rolled by), and a question about one day (level 4).
  { id: 'w-days-1', book: 'days', howto: ['days'], wait: 6500 },
  { id: 'w-days-4', book: 'days', howto: ['days'], wait: 6500, act: (page) => topicAt(page, 'days', 4) },
  // The everyday shelf's page; day and night: the first row's cards (the whole day has gone by).
  { id: 'w-everyday', book: 'everyday' },
  { id: 'w-skies', book: 'skies', howto: ['skies'], wait: 6200 },
  // The seasons: the first row's cards, and what belongs to each (level 2); the weather: what goes with it (level 2), and a row to remember (level 4).
  { id: 'w-seasons', book: 'seasons', howto: ['seasons'], wait: 5600 },
  { id: 'w-seasons-2', book: 'seasons', howto: ['seasons'], wait: 5600, act: (page) => topicAt(page, 'seasons', 2) },
  { id: 'w-weather-2', book: 'weather', howto: ['weather'], wait: 8200, act: (page) => topicAt(page, 'weather', 2) },
  { id: 'w-weather-4', book: 'weather', howto: ['weather'], wait: 16500, act: (page) => topicAt(page, 'weather', 4) },
  // Explore: the world map, the globe's surprise, Asia's countries, a country with one region, Australia's two sets, Peru's places (the longest names); PR K: Pakistan's regions, a region's landmarks (Sindh's names are the longest), a landmark.
  { id: 'x-map', book: 'world' },
  { id: 'x-surprise', book: 'surprise' },
  { id: 'x-countries', book: 'countries' },
  { id: 'x-country', book: 'countries', act: (page) => tapWait(page, '.ex-tile[data-id="qa"]', 1200) },
  { id: 'x-australia', book: 'world', act: (page) => tapTarget(page, 'oc', 1900) },
  { id: 'x-peru', book: 'world', act: async (page) => (await tapTarget(page, 'sa', 1900)) && tapWait(page, '.ex-tile[data-id="pe"]', 1200) },
  { id: 'x-regions', book: 'regions' },
  { id: 'x-landmarks', book: 'regions', act: (page) => tapWait(page, '.ex-tile[data-id="sindh"]', 1200) },
  { id: 'x-landmark', book: 'regions', act: async (page) => (await tapWait(page, '.ex-tile[data-id="sindh"]', 1200)) && tapWait(page, '.ex-tile[data-id="pk-thatta"]', 1200) },
  // The little lessons: the bookcase from both rooms, a page, and the grown-up's page after the last.
  { id: 'l-books', book: 'lessons' },
  { id: 'l-books-play', book: 'lessons-play' },
  { id: 'l-page', book: 'lessons', act: async (page) => (await tapTarget(page, 'lamb', 1200)) && tapWait(page, '.ls-next', 1200) },
  { id: 'l-talk', book: 'lessons', act: async (page) => { let ok = await tapTarget(page, 'lamb', 1200); for (let i = 0; i < 10; i++) ok = ok && await tapWait(page, '.ls-next', i === 9 ? 1200 : 150); return ok; } },
  // The maze adventures: their menu, the picker, the hardest maze and the way home (every step of each: tools/quest-shots.cjs).
  { id: 'q-friend', book: 'games', act: (page) => openMaze(page, 'quest-elephant', 4000) },
  { id: 'q-maze', book: 'games', quest: { step: 'search', friend: 'rabbit', level: 3 }, act: (page) => openMaze(page, 'quest-duck', 5000) },
  { id: 'q-home', book: 'games', quest: { game: 'quest-fish', step: 'home', friend: 'dragon', helped: true, level: 3 }, act: (page) => openMaze(page, 'quest-fish', 3000) },
  { id: 'q-menu', book: 'games', act: (page) => tapTarget(page, 'quest', 1500) },
  // The shape sorter's page, and a shape to trace.
  { id: 's-shapes', book: 'shapes' },
  { id: 's-triangle', book: 'shapes', act: (page) => tapWait(page, '[data-game="shape-triangle"]', 3500) },
  // The flip books, from the toy blocks: the five steps, a book, a wrong word beside the asked one, three pictures, a sentence.
  { id: 'f-steps', book: 'flip' },
  // The words to trace, from the flip books' page: a page of words, and one with letters above and below the line.
  { id: 'w-words', book: 'flip', act: (page) => tapWait(page, '[data-game="words"]', 1200) },
  { id: 'w-trace', book: 'flip', act: async (page) => (await tapWait(page, '[data-game="words"]', 900)) && (await tapWait(page, '[data-game="more"]', 900)) && tapWait(page, '[data-game="word-pig"]', 3500) },
  { id: 'f-first', book: 'flip', howto: ['flip'], act: (page) => tapWait(page, '[data-game="flip-1"]', 1500) },
  { id: 'f-first-wrong', book: 'flip', howto: ['flip'], act: (page) => missWord(page) },
  { id: 'f-read', book: 'flip', howto: ['flip'], act: (page) => tapWait(page, '[data-game="flip-2"]', 1500) },
  { id: 'f-middle-wrong', book: 'flip', howto: ['flip'], act: (page) => missWord(page, 4) },
  { id: 'f-sentence-wrong', book: 'flip', howto: ['flip'], act: (page) => missWord(page, 5) },
  // PR H: Memory's level 3 with every card face up: every word inside its clay card.
  { id: 'g-memory-3-up', game: ['memory', 'memory-3'], act: (page) => allFaceUp(page) },
];

// PR G: the actions that reach a screen inside a book.
async function tapWait(page, selector, ms) {
  const ok = await page.evaluate((sel) => { const el = document.querySelector(sel); el?.click(); return !!el; }, selector);
  await page.waitForTimeout(ms);
  return ok;
}
// 20 free drawings on her shelf, made by code: a house, a sun, a flower, a rainbow.
function saveDrawings(page) {
  return page.evaluate(async () => {
    const { savePaper, readPapers } = await import('/src/storage.js');
    const ink = (color, pts) => ({ kind: 'ink', color, width: 22, pts });
    const ring = (color, x, y, r, to = 6.4) => ink(color, Array.from({ length: 40 }, (_, i) => [x + r * Math.cos((i / 39) * to), y - r * Math.sin((i / 39) * to)]));
    const all = [
      [ink('#E53935', [[420, 380], [640, 200], [860, 380], [420, 380]]), ink('#795548', [[460, 380], [460, 620], [820, 620], [820, 380]]), ring('#FDD835', 1080, 150, 70)],
      [ring('#FB8C00', 640, 320, 130), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ink('#FDD835', [[640 + 170 * Math.cos(i * 0.785), 320 + 170 * Math.sin(i * 0.785)], [640 + 250 * Math.cos(i * 0.785), 320 + 250 * Math.sin(i * 0.785)]]))],
      [ink('#2E7D32', [[640, 640], [630, 480], [640, 360]]), ...[0, 1, 2, 3, 4].map((i) => ring('#EC407A', 640 + 95 * Math.cos(i * 1.257), 270 + 95 * Math.sin(i * 1.257), 50)), ring('#FDD835', 640, 270, 30)],
      ['#E53935', '#FB8C00', '#FDD835', '#7CB342', '#1565C0', '#8E24AA'].map((c, i) => ring(c, 640, 560, 420 - i * 34, 3.14)),
    ];
    for (let i = 0; i < 20; i++) savePaper(null, { h: 700, strokes: all[i % 4] });
    return readPapers().length === 20;
  });
}
// A flip book: every page, then the tick, so that a wrong word stands beside the asked one. The deal decides
// which word comes up first: if it is the asked one, a page flips once more, so the check never needs luck.
async function missWord(page, step = 1) {
  if (!(await tapWait(page, `[data-game="flip-${step}"]`, 1500))) return false;
  const tap = async (el) => {
    const b = await el.boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(100);
  };
  for (const el of await page.$$('.fl-page.turns')) await tap(el);
  const right = await page.evaluate(() => {
    const shown = [...document.querySelectorAll('.fl-page')].map((p) => p.querySelector('.fl-leaf:not(.fl-over) span')?.textContent);
    return shown.join('') === document.querySelector('.fl-asked').dataset.word.replaceAll('-', '');
  });
  if (right) await tap(await page.$('.fl-page.turns'));
  await tap(await page.$('.fl-tick'));
  return !!(await page.$('.fl-made'));
}
// A dot-to-dot puzzle: her finger goes through every dot, part by part, until the crayons come.
async function joinDots(page) {
  for (let part = 0; part < 3; part++) {
    await page.waitForTimeout(600);
    const pts = await page.evaluate(() => [...document.querySelectorAll('.dw-dots .dw-dot-fill')].map((c) => { const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }));
    if (!pts.length) break;
    await page.mouse.move(...pts[0]);
    await page.mouse.down();
    for (const p of [...pts.slice(1), pts[0]]) {
      const [x0, y0] = (await page.evaluate(() => window.__last)) ?? p;
      for (let i = 1; i <= 8; i++) await page.mouse.move(x0 + ((p[0] - x0) * i) / 8, y0 + ((p[1] - y0) * i) / 8);
      await page.evaluate((q) => { window.__last = q; }, p);
    }
    await page.mouse.up();
    await page.evaluate(() => { window.__last = null; });
    await page.waitForTimeout(1800);
    if (await page.$('.dw-tick')) break;
  }
  await page.waitForTimeout(800);
  return !!(await page.$('.dw-tick'));
}
// The practice pages: trace page 1, then on page 2 one stroke and the check button: "Almost!".
function areaDraw(page, pts) {
  return page.evaluate(async (pts) => {
    const el = document.getElementById('area');
    const r = el.getBoundingClientRect();
    const ev = (type, [x, y]) => el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: r.left + x, clientY: r.top + y, bubbles: true, buttons: type === 'pointerup' ? 0 : 1 }));
    ev('pointerdown', pts[0]);
    for (const p of pts.slice(1)) { ev('pointermove', p); await new Promise((res) => setTimeout(res, 4)); }
    ev('pointerup', pts[pts.length - 1]);
  }, pts);
}
const pageStrokes = (page) => page.evaluate(async () => {
  const R = await import('/src/render.js');
  const p = document.getElementById('area').practicePage;
  const px = R.letterToPx(p.layout, p.offset);
  return p.letters.map((c) => c.strokes.map((s) => { const pts = s.points.map(px); return s.kind === 'line' ? pts : [pts[Math.floor(pts.length / 2)]]; }));
});
async function missOnPage2(page) {
  await page.waitForTimeout(2500);
  for (const letter of await pageStrokes(page)) for (const s of letter) { await areaDraw(page, s); await page.waitForTimeout(700); }
  for (let i = 0; i < 40; i++) {
    const lit = await page.evaluate(() => [...document.querySelectorAll('#rounds .rl')].map((e) => (e.classList.contains('done') ? 'd' : e.classList.contains('now') ? 'n' : '-')).join(''));
    if (lit === 'dn-') break;
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(1200);
  const p2 = await pageStrokes(page);
  await areaDraw(page, p2[0][0]);
  await page.waitForTimeout(600);
  await page.evaluate(() => document.getElementById('done').click());
  await page.waitForTimeout(500);
  return page.evaluate(() => document.getElementById('note').classList.contains('on'));
}
// PR I: a tap on the crayon button: the crayon box opens.
async function openBox(page) {
  await page.evaluate(() => document.querySelector('.dw-pick')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 3 })));
  await page.waitForTimeout(500);
  return page.evaluate(() => !!document.querySelector('.dw-box:not([hidden])'));
}
// PR H: every Memory card turned face up (as if each were turned), to see every word.
async function allFaceUp(page) {
  await page.evaluate(() => document.querySelectorAll('.mm-card').forEach((c) => c.classList.add('up')));
  await page.waitForTimeout(900);
  return true;
}
// A letter board's last page (a phone's pages; the tablet has one page).
async function lastBoardPage(page) {
  for (let i = 0; i < 8; i++) {
    const more = await page.evaluate(() => {
      const pips = [...document.querySelectorAll('.next-page .pip')];
      if (!pips.length || pips[pips.length - 1].classList.contains('on')) return false;
      document.querySelector('.next-page').click();
      return true;
    });
    if (!more) break;
    await page.waitForTimeout(1200);
  }
  return true;
}

// `root` (PR H): another checkout to serve (tools/pr-h-shots.cjs's before pictures).
function serve(root = ROOT) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
      if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  if (!ok || process.argv.includes('--verbose')) console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

async function openApp(browser, base, dev, url, name = NAME, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: dev.w, height: dev.h }, deviceScaleFactor: dev.dsf ?? 1, hasTouch: true, isMobile: dev.engine === 'chromium' && dev.w < 1000, ...(dev.cut ? { userAgent: IPHONE } : {}) });
  // The same "random" deal on every run (a fixed seed), so before and after
  // screenshots of a game can be compared picture for picture.
  await ctx.addInitScript(() => {
    let seed = 20261201;
    Math.random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  });
  // Playwright's vh is always the visible height; Safari's is the height without its bars.
  // `cut`: the camera cutout's width, which iOS reports at both sides (Playwright reports none).
  if (dev.screenH || dev.cut) {
    await ctx.route('**/index.html*', async (route) => {
      const res = await route.fetch();
      const body = (await res.text())
        .replace(/\b(\d+(?:\.\d+)?)vh\b/g, (_, n) => `${(n * (dev.screenH ?? dev.h)) / 100}px`)
        .replace(/env\(safe-area-inset-(?:left|right)[^)]*\)/g, `${dev.cut ?? 0}px`);
      await route.fulfill({ response: res, body });
    });
  }
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.goto(`${base}viewport.html`);
  await page.evaluate(([name, day, extra]) => {
    localStorage.clear();
    localStorage.setItem('td.children', JSON.stringify({ next: 2, list: [{ id: 'c1', name, sayAs: '', animal: 'cat', color: '#E53935' }] }));
    localStorage.setItem('td.current', 'c1');
    localStorage.setItem('td.migration', 'done');
    localStorage.setItem('td.welcomed', 'yes');
    localStorage.setItem('td.lastVisit', day);
    localStorage.setItem('td.child.c1.lastVisit', day);
    localStorage.setItem('td.child.c1.unlockAll', 'on');
    localStorage.setItem('td.a2hsSeen', 'yes'); // the parent's grey line is checked on its own
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
  }, [name, today(), extra]);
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

// From the games shelf: the clay maze, then that maze's tile.
async function openMaze(page, game, wait) {
  if (!(await tapTarget(page, 'quest')) || !(await tap(page, `[data-game="${game}"]`))) return false;
  await page.waitForTimeout(wait);
  return true;
}

// Slice H2: through the Play room's toy chest and the games shelf's cubby.
async function openGame(page, [kind, game]) {
  if (!(await openFromHome(page, 'games'))) return false;
  if (!(await tapTarget(page, kind))) return false;
  if (kind !== game && !(await tap(page, `[data-game="${game}"]`))) return false; // a kind with one set opens at once
  if (kind === 'gone') await page.waitForSelector('.gn-board:not(.gn-busy)', { timeout: 30000 }); // the row has gone under the cloth
  await page.waitForTimeout(kind === 'gone' ? 500 : 2500);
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
    const tapSel = 'button, [role="button"], .tile, .next-tile, .gm-card, .gm-animal, .st-thing, .od-card, .mp-piece, .mm-card';
    const taps = upright ? [] : [...document.querySelectorAll(tapSel)]
      .filter((el) => vis(el) && !el.parentElement.closest(tapSel) && getComputedStyle(el).pointerEvents !== 'none')
      .filter((el) => !el.closest('[style*="z-index: 10"]')) // ?debug=1's grown-up panels
      .map((el) => {
        // PR G: a round button drawn smaller than its tap area on a short screen
        // takes taps on its ::after ring too (index.html .btn::after).
        const b = box(el);
        const a = getComputedStyle(el, '::after');
        const tw = a.content !== 'none' && a.position === 'absolute' ? parseFloat(a.width) || 0 : 0;
        const th = a.content !== 'none' && a.position === 'absolute' ? parseFloat(a.height) || 0 : 0;
        return { label: label(el), ...b, tapW: Math.max(b.w, tw), tapH: Math.max(b.h, th), fixed: el.classList.contains('btn') };
      });
    // Things a button must never sit on.
    const keep = [];
    for (const id of ['jugnu', 'rounds', 'wordpic']) {
      const el = document.getElementById(id);
      if (vis(el)) keep.push({ label: `#${id}`, ...box(el) });
    }
    // PR I: the Drawing book's paper and its resting Jugnu: no button on them.
    for (const el of document.querySelectorAll('.view-paper .dw-board, .view-dots .dw-board, .view-paper .buddy, .view-dots .buddy')) {
      if (vis(el)) keep.push({ label: el.classList.contains('buddy') ? 'Jugnu' : 'the paper', ...box(el) });
    }
    // PR K: Explore's landmark, its words and the resting Jugnu.
    for (const el of document.querySelectorAll('.ex-big, .ex-panel, .view-regions .buddy, .view-landmarks .buddy, .view-landmark .buddy')) if (vis(el)) keep.push({ label: label(el), ...box(el) });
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
    // PR G: the writing lines (top line to bottom line, first end to last), in screen px.
    let lines = null;
    if (vis(area)) {
      const ls = [...document.getElementById('lines').querySelectorAll('line')].filter((l) => !l.closest('.model-card') && vis(l)).map((l) => l.getBoundingClientRect());
      if (ls.length) {
        const x = Math.min(...ls.map((r) => r.left)), y = Math.min(...ls.map((r) => r.top));
        lines = { label: 'the writing lines', x, y, w: Math.max(...ls.map((r) => r.right)) - x, h: Math.max(...ls.map((r) => r.bottom)) - y };
      }
    }
    // PR G: the messages (the grown-up's line while it shows) and the resting Jugnu.
    const notes = ['note', 'homenote'].map((id) => document.getElementById(id))
      .filter((el) => vis(el) && (el.id !== 'note' || el.classList.contains('on')) && el.textContent.trim())
      .map((el) => ({ label: `#${el.id}`, ...box(el) }));
    const buddies = [...document.querySelectorAll('.buddy')].filter((el) => vis(el) && !el.classList.contains('away')).map((el) => ({ label: 'Jugnu', ...box(el) }));
    // PR G: the board's frame on the writing screens (the picture minus its writing surface).
    let frame = null;
    const art = document.getElementById('board-art');
    if (vis(area) && vis(art) && area.dataset.board) {
      const D = await import('/data/boards.js');
      const kind = area.dataset.board;
      const a = D.BOARD_ART[kind];
      if (a) {
        const r = box(art);
        const sf = a.surface;
        frame = { image: r, surface: { x: r.x + sf[0] * r.w, y: r.y + sf[1] * r.h, w: sf[2] * r.w, h: sf[3] * r.h } };
      }
    }
    // PR G: every word label, with its card and its picture. A label drawn by
    // CSS (.has-word::after) is copied into a real element for a moment to be measured.
    const words = [];
    // PR H: a label's size on screen (its font size times the board's scale).
    const px = (el) => parseFloat(getComputedStyle(el).fontSize) * (el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1);
    for (const el of document.querySelectorAll('.sc-word.show, .mm-word')) {
      if (!vis(el)) continue;
      // PR H: a Memory word is judged against its clay card (.mm-face), not its place.
      const card = el.closest('.wt-tile, .sc-obj, .mm-face') ?? el.parentElement;
      const pic = card.querySelector('.wt-pic > img, .wt-pic > svg, :scope > img, :scope > svg');
      words.push({ label: `word "${el.textContent.trim().replace(/\s+/g, ' ')}"`, word: box(el), card: box(card), pic: pic && vis(pic) ? box(pic) : null, px: px(el) });
    }
    // PR K: Explore's names, inside their clay cards.
    for (const el of document.querySelectorAll('.ex-name')) {
      if (!vis(el)) continue;
      const r = document.createRange();
      r.selectNodeContents(el);
      words.push({ label: `name "${el.textContent}"`, word: box(r), card: box(el.parentElement), pic: null, px: px(el) });
    }
    for (const el of document.querySelectorAll('.has-word')) {
      if (!vis(el)) continue;
      const a = getComputedStyle(el, '::after');
      if (a.content === 'none' || a.display === 'none') continue;
      const probe = document.createElement('span');
      for (let i = 0; i < a.length; i++) probe.style.setProperty(a[i], a.getPropertyValue(a[i]));
      probe.style.setProperty('content', 'normal');
      probe.textContent = el.dataset.word;
      el.appendChild(probe);
      const pic = el.querySelector(':scope > img, :scope > svg');
      // A word under a loose thing (Sort's things, a road's ends) has no card: it
      // may be wider than its picture, as long as it touches nothing else.
      const card = el.matches('.gm-card, .od-card, .wt-tile, .sc-obj, .mm-card') ? box(el) : null;
      if (el.classList.contains('wrap')) probe.textContent = el.dataset.lines; // PR H: on two lines
      words.push({ label: `word "${el.dataset.word}"`, word: box(probe), card, pic: pic && vis(pic) ? box(pic) : null, px: px(probe) });
      probe.remove();
    }
    // PR B: home's five objects (cut-outs of the painting; a tap is judged by their shape, not a box).
    const homeObjs = upright ? [] : [...document.querySelectorAll('.view-shelf .hp-obj')].filter(vis).map((el) => ({ label: `home ${el.dataset.place}`, ...box(el) }));
    // PR G: does home fall back to the phone row (src/home-layout.js phoneLayout)?
    let homeRow = null;
    if (document.querySelector('.view-shelf .hp-obj')) homeRow = (await import('/src/home-layout.js')).homeLayout(innerWidth, innerHeight).mode === 'row';
    // PR G: the boards and the drawing paper, which must not be cut off either.
    const boards = [...document.querySelectorAll('.board, .gm-board, .ex-big, .ex-panel')].filter(vis).map((el) => ({ label: label(el), ...box(el) }));
    // PR H: a letter board's page dots, with the next-page tile they sit in.
    const pagePips = [...document.querySelectorAll('.page-pips')].filter(vis).map((el) => ({ label: 'the page dots', ...box(el), tile: box(el.closest('.tile') ?? el.parentElement) }));
    // PR H: Odd one out's progress dots.
    const dots = [...document.querySelectorAll('.od-dot')].filter(vis).map((el) => ({ label: 'a progress dot', ...box(el) }));
    return { upright, taps, keep, letter, unit, homeObjs, lines, notes, buddies, frame, words, homeRow, boards, dots, pagePips, vw: innerWidth, vh: innerHeight, scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight };
  });
}

const btns = (m) => m.taps.filter((t) => t.fixed);
const overlap = (a, b, slack = 1) => a.x + a.w - slack > b.x && b.x + b.w - slack > a.x && a.y + a.h - slack > b.y && b.y + b.h - slack > a.y;

// PR G: the installed phone sizes, where home must show its painting, never the row.
const INSTALLED_PHONE = (dev) => ['landscape-full', 'landscape-full-alt'].includes(dev.o) || (['large-phone', 'small-phone'].includes(dev.id) && dev.o === 'landscape');
const inside = (a, b, slack = 1) => a.x >= b.x - slack && a.y >= b.y - slack && a.x + a.w <= b.x + b.w + slack && a.y + a.h <= b.y + b.h + slack;
const cutOff = (b, m) => b.x < -1 || b.y < -1 || b.x + b.w > m.vw + 1 || b.y + b.h > m.vh + 1;

function judge(tag, m, dev = {}) {
  const fails = [];
  const short = m.vh <= SHORT_SCREEN;
  const min = short ? SHORT_TAP : TARGET;
  if (m.scrollW > m.vw + 1 || m.scrollH > m.vh + 1) fails.push(`page scrolls (${m.scrollW}x${m.scrollH})`);
  if (m.upright) return fails;
  for (const t of m.taps) {
    if (t.tapW < min - 0.5 || t.tapH < min - 0.5) fails.push(`${t.label} is ${Math.round(t.tapW)}x${Math.round(t.tapH)} (under ${min})`);
    if (cutOff(t, m)) fails.push(`${t.label} is cut off by the screen edge`);
    if (dev.cut && (t.x < dev.cut || t.x + t.w > m.vw - dev.cut)) fails.push(`${t.label} is under the camera cutout`);
  }
  for (let i = 0; i < m.taps.length; i++) {
    for (let j = i + 1; j < m.taps.length; j++) {
      if (overlap(m.taps[i], m.taps[j])) fails.push(`${m.taps[i].label} overlaps ${m.taps[j].label}`);
    }
  }
  // Home's objects: the part on screen at least TARGET each way (the painting may cut a sliver of one).
  for (const o of m.homeObjs ?? []) {
    const w = Math.min(o.x + o.w, m.vw) - Math.max(o.x, 0), h = Math.min(o.y + o.h, m.vh) - Math.max(o.y, 0);
    if (w < min - 0.5 || h < min - 0.5) fails.push(`${o.label} is ${Math.round(w)}x${Math.round(h)} on screen (under ${min})`);
  }
  if (m.homeRow && INSTALLED_PHONE(dev)) fails.push('home falls back to the row of objects (phoneLayout), not the painting');
  // PR G: nothing over the writing lines: no button, message, Jugnu or word label.
  if (m.lines) {
    for (const b of [...btns(m), ...m.notes, ...m.buddies, ...m.words.map((w) => ({ ...w.word, label: w.label }))]) {
      if (overlap(b, m.lines)) fails.push(`${b.label} sits on the writing lines`);
    }
  }
  // PR G: a message is outside the board's frame, or inside its surface: never on the frame.
  // PR H: on every screen, the tablet and the iPads too.
  if (m.frame) for (const n of m.notes) if (overlap(n, m.frame.image) && !inside(n, m.frame.surface)) fails.push(`${n.label} sits on the board's frame`);
  // PR G: word labels: no wider than their card, never on another card's label or
  // picture, and a picture never leaves its card.
  m.words.forEach((a, i) => {
    // PR H: a word never shrinks below WORD_MIN (14 px; src/word-fit.js): it goes onto two lines instead.
    if (a.px && a.px < WORD_MIN - 0.5) fails.push(`${a.label} is ${a.px.toFixed(1)} px (under ${WORD_MIN})`);
    if (a.card && a.word.w > a.card.w + 1) fails.push(`${a.label} is wider than its card (${Math.round(a.word.w)} > ${Math.round(a.card.w)})`);
    if (a.card && a.pic && !inside(a.pic, a.card, 2)) fails.push(`the picture of ${a.label} leaves its card`);
    m.words.forEach((b, j) => {
      if (i === j) return;
      if (j > i && overlap(a.word, b.word, 0)) fails.push(`${a.label} touches ${b.label}`);
      if (b.pic && overlap(a.word, b.pic)) fails.push(`${a.label} touches the picture of ${b.label}`);
    });
  });
  // PR H: a letter board's page dots stay inside their tile (off the board's frame).
  for (const p of m.pagePips ?? []) if (!inside(p, p.tile)) fails.push(`${p.label} leave their tile`);
  // PR H: the game's line keeps NOTE_CLEAR px from Odd one out's dots.
  const grow = (b, k) => ({ x: b.x - k, y: b.y - k, w: b.w + 2 * k, h: b.h + 2 * k });
  for (const n of m.notes) if ((m.dots ?? []).some((d) => overlap(grow(n, NOTE_CLEAR), d, 0))) fails.push(`${n.label} touches the progress dots`);
  // PR G: nothing cut off at an edge: messages, labels, boards.
  for (const b of [...m.notes, ...m.words.map((w) => ({ ...w.word, label: w.label })), ...m.boards]) if (cutOff(b, m)) fails.push(`${b.label} is cut off by the screen edge`);
  const keep = [...m.keep, ...(m.letter ? [m.letter] : [])];
  for (const b of btns(m)) for (const k of keep) if (overlap(b, k)) fails.push(`${b.label} sits on ${k.label}`);
  if (m.unit !== null && m.unit < MIN_UNIT) fails.push(`the letter is tiny: ${Math.round(m.unit)} px sky to grass (under ${MIN_UNIT})`);
  if (m.letter) {
    const l = m.letter;
    if (l.x < -1 || l.y < -1 || l.x + l.w > m.vw + 1 || l.y + l.h > m.vh + 1) fails.push('the letter is cut off');
  }
  return fails;
}

// One screen on one size: opens it, takes its screenshot, and returns what is wrong with it.
async function checkScreen(browser, base, { dev, s, dir, row }) {
  const extra = {};
  if (s.stars) extra['td.child.c1.stars'] = JSON.stringify(s.stars);
  if (s.number) { extra['td.child.c1.howto'] = JSON.stringify([s.number[0]]); extra['td.child.c1.numbers'] = JSON.stringify({ [s.number[0]]: s.number[1] }); }
  if (s.match) { extra['td.child.c1.howto'] = '["match"]'; extra['td.child.c1.match'] = JSON.stringify({ [s.game[1]]: s.match }); }
  if (s.cases) { extra['td.child.c1.howto'] = '["cases"]'; extra['td.child.c1.cases'] = JSON.stringify({ level: s.cases }); }
  if (s.ispy) extra['td.child.c1.ispy'] = JSON.stringify({ level: s.ispy });
  if (s.gone) extra['td.child.c1.gone'] = String(s.gone);
  if (s.seen) extra['td.child.c1.howto'] = JSON.stringify([s.game[0], s.game[1].split('-')[0]]);
  if (s.howto) extra['td.child.c1.howto'] = JSON.stringify(s.howto);
  if (s.quest) extra['td.child.c1.quest'] = JSON.stringify(s.quest);
  if (s.boxSeen) extra['td.child.c1.drawBox'] = 'yes';
  // A page that crashes or never opens fails on its own screen, and the check goes on.
  let ctx = null;
  let fails;
  try {
    const opened = await openApp(browser, base, dev, s.url ?? '', s.name, extra);
    ctx = opened.ctx;
    const { page, errors } = opened;
    let ok = true;
    // Upright, the turn picture covers everything: that picture is the screenshot.
    const upright = await page.evaluate(() => { const t = document.getElementById('turn'); return !!t && !t.hidden; });
    if (s.game && !upright) ok = await openGame(page, s.game);
    if (s.book && !upright) ok = await openFromHome(page, s.book);
    if (s.room && !upright) ok = await tapHome(page, s.room, 1200);
    if (s.act && ok && !upright) ok = await s.act(page);
    // ?debug=1's own panels (grown-up tools) are not part of the layout.
    if (s.debug) await page.evaluate(() => { for (const el of document.body.children) if (el.matches('pre, div') && el.style.zIndex === '10') el.remove(); });
    await page.waitForTimeout(s.wait ?? 600);
    await page.screenshot({ path: path.join(dir, `${s.id}.png`) });
    const m = await measure(page);
    fails = [...(ok ? [] : ['could not open the screen']), ...judge(row.tag, m, dev), ...errors.map((e) => `page error: ${e}`)];
    check(`${row.tag} ${s.id}`, fails.length === 0, fails.join('; '));
    // PR I: Memory's level 3 card size on this screen (the first card's box, face up).
    if (s.id === 'g-memory-3-up' && !upright) {
      row.memory3 = await page.evaluate(() => { const c = document.querySelector('.mm-card .mm-face') ?? document.querySelector('.mm-card'); if (!c) return null; const r = c.getBoundingClientRect(); return `${Math.round(r.width)} x ${Math.round(r.height)}`; });
      console.log(`     ${row.tag} Memory level 3 card: ${row.memory3} px`);
    }
  } catch (e) {
    fails = [`the page crashed or stopped answering: ${String(e.message || e).split('\n')[0]}`];
    check(`${row.tag} ${s.id}`, false, fails[0]);
  }
  await ctx?.close().catch(() => {});
  return fails;
}

async function main() {
  ({ SHORT_SCREEN } = await import('../src/render.js'));
  SHORT_TAP = (await import('../src/rooms.js')).SHORT_SIZES.object;
  WORD_MIN = (await import('../src/word-fit.js')).WORD_MIN;
  const tabOnly = process.argv.includes('--tab-only');
  const argOnly = process.argv.indexOf('--only');
  const only = argOnly > 0 ? process.argv[argOnly + 1].split(',') : null;
  const argScreens = process.argv.indexOf('--screens');
  const screens = argScreens > 0 ? SCREENS.filter((s) => process.argv[argScreens + 1].split(',').some((k) => s.id.includes(k))) : SCREENS;
  const devices = DEVICES.filter((d) => (tabOnly ? d.id === 'galaxy-tab' : true))
    .filter((d) => !only || only.some((k) => `${d.id}-${d.o}` === k || d.id === k))
    .filter((d) => !(process.argv.includes('--no-webkit') && d.engine === 'webkit'));
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  // Every screen of every size is one job: it has a page and a storage of its own, so
  // jobs can run side by side. The report keeps the order of DEVICES and SCREENS.
  const jobs = [];
  const summary = devices.map((dev) => {
    const stand = dev.engine === 'webkit' && process.argv.includes('--webkit-in-chromium');
    const dir = stand && argOut < 0 ? path.join(require('os').tmpdir(), 'device-checks-webkit-in-chromium', `${dev.id}-${dev.o}`) : path.join(OUT, `${dev.id}-${dev.o}`);
    fs.mkdirSync(dir, { recursive: true });
    const row = { tag: `${dev.id}-${dev.o} ${dev.w}x${dev.h} ${stand ? 'chromium (for webkit)' : dev.engine}`, fails: [], screens: screens.length };
    for (const s of screens) jobs.push({ dev, s, dir, row, engine: stand ? 'chromium' : dev.engine });
    return row;
  });
  const argWorkers = process.argv.indexOf('--workers');
  const workers = argWorkers > 0 ? Number(process.argv[argWorkers + 1]) : 1;
  if (!(Number.isInteger(workers) && workers >= 1)) throw new Error('--workers needs a whole number, 1 or more');
  let next = 0;
  // Each worker has its own browser, so one that crashes takes no other worker's screen with it.
  await Promise.all(Array.from({ length: Math.min(workers, jobs.length) }, async () => {
    const engines = {};
    while (next < jobs.length) {
      const job = jobs[next++];
      if (!engines[job.engine]) engines[job.engine] = await playwright()[job.engine].launch();
      job.fails = await checkScreen(engines[job.engine], base, job);
    }
    for (const b of Object.values(engines)) await b.close();
  }));
  for (const { row, s, fails } of jobs) for (const f of fails) row.fails.push(`${s.id}: ${f}`);
  server.close();
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(summary, null, 2));
  const failed = results.filter((r) => !r.ok);
  // PR I: one summary line per device.
  for (const r of summary) console.log(`${r.fails.length ? "FAIL" : "ok  "} ${r.tag}: ${r.screens - new Set(r.fails.map((f) => f.split(":")[0])).size} of ${r.screens} screens pass${r.memory3 ? `; Memory level 3 card ${r.memory3} px` : ''}`);
  console.log(`\n${results.length - failed.length} of ${results.length} screens pass the layout check.`);
  process.exitCode = failed.length ? 1 : 0;
}

// PR H: tools/pr-h-shots.cjs loads this file for its sizes, screens and helpers.
module.exports = { DEVICES, SCREENS, openApp, openGame, measure, judge, serve, tapWait, saveDrawings };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
