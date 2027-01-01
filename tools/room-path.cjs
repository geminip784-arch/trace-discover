// Slice H2: how the browser checks reach a screen through the clay home and
// its rooms (tools/room-checks.cjs, browser-checks.cjs, device-checks.cjs).
// A room's objects take a tap by their own cut-out shape, so a check taps a
// real point on the shape (src/rooms.js tapPoint), with a real mouse click.
// Not part of `npm test`; never loaded by the app.

// Where each screen is: the place at home, then the object in its room.
const WAY = {
  abc: ['learn', 'blackboard'], urdu: ['learn', 'takhti'], num: ['learn', 'abacus'],
  shapes: ['learn', 'shapes'], name: ['learn', 'desk'],
  games: ['play', 'chest'], drawing: ['play', 'easel'], stories: ['play', 'storybook'],
  flip: ['learn', 'blocks'],
  lessons: ['learn', 'books'], 'lessons-play': ['play', 'books'],
  world: ['explore', 'frame'], surprise: ['explore', 'globe'], finds: ['explore', 'map'], everyday: ['explore', 'shelf'],
};
const ZOOM_WAIT = 1100; // the home's zoom (ZOOM_MS) and the room's art
const MAP_WAIT = 1700;  // a tapped continent comes close, then its screen opens (src/world-view.js)
const PICK_WAIT = 900;  // a tapped object pops, then its screen opens

// A point on target `id` of the picture screen showing now (a room object, a
// cubby, a continent), in CSS px; null if it is not there.
function targetPoint(page, id) {
  return page.evaluate(async (id) => {
    const el = document.querySelector(`.pic [data-target="${id}"]`);
    if (!el) return null;
    const pic = document.querySelector('.pic').getBoundingClientRect();
    if (!el.classList.contains('obj')) {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    const R = await import('/src/rooms.js');
    const { ROOMS_ART, WORLD_ART } = await import('/data/rooms.js');
    const { DOORS } = await import('/data/lesson-books.js'); // the little lessons' door in two of the rooms
    const rooms = Object.entries(ROOMS_ART).map(([name, a]) => ({ ...a, objects: [...a.objects, ...(DOORS[name] ? [{ ...DOORS[name], id: 'books' }] : [])] }));
    const room = [...rooms, WORLD_ART].find((a) => a.objects.some((o) => o.id === id && document.querySelector('.pic-bg').getAttribute('src') === a.backdrop));
    const o = room.objects.find((q) => q.id === id);
    const fit = { s: pic.width / room.size[0], x: pic.left, y: pic.top };
    return R.tapPoint({ ...o, shape: R.decodeShape(o.shape) }, fit, room.cell);
  }, id);
}

// A room can open a moment later than ZOOM_WAIT on a busy computer: look again for
// up to LATE ms. A thing that never comes still fails.
const LATE = 5000;
async function untilThere(page, find) {
  let p = await find();
  for (let ms = 0; !p && ms < LATE; ms += 100) { await page.waitForTimeout(100); p = await find(); }
  return p;
}

async function tapTarget(page, id, wait = PICK_WAIT) {
  const p = await untilThere(page, () => targetPoint(page, id));
  if (!p) return false;
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(wait);
  return true;
}

// PR B: a point on one of home's five objects (learn, play, explore, deen,
// today), from src/home-layout.js: on its shape in the painting, or the middle
// of its square in a small phone's row. null when home is not showing.
function homePoint(page, id) {
  return page.evaluate(async (id) => {
    if (!document.querySelector(`.view-shelf .hp-obj[data-place="${id}"]`)) return null;
    const H = await import('/src/home-layout.js');
    const R = await import('/src/rooms.js');
    const L = H.homeLayout(innerWidth, innerHeight);
    const o = H.SCENE_ART.objects.find((q) => q.id === id);
    if (L.mode !== 'scene') { const b = L.objects[id]; return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }
    return R.tapPoint({ ...o, shape: R.decodeShape(o.shape) }, L.fit, H.SCENE_ART.cell);
  }, id);
}
async function tapHome(page, id, wait = ZOOM_WAIT) {
  const p = await untilThere(page, () => homePoint(page, id));
  if (!p) return false;
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(wait);
  return true;
}

// From home: tap the place, then the object. `book` is a WAY key, or 'countries' or 'regions', or a topic of the everyday shelf.
const TOPICS = ['days', 'skies', 'weather', 'seasons'];
const EXPLORE = ['countries', 'regions'];
async function openFromHome(page, book) {
  const [place, object] = WAY[EXPLORE.includes(book) ? 'world' : TOPICS.includes(book) ? 'everyday' : book];
  if (!(await tapHome(page, place))) return false;
  if (!(await tapTarget(page, object, PICK_WAIT))) return false;
  if (TOPICS.includes(book)) return openTopic(page, book);
  // 'countries': through the world map to Asia's. 'regions': and then Pakistan.
  if (EXPLORE.includes(book) && !(await tapTarget(page, 'as', MAP_WAIT))) return false;
  if (book !== 'regions') return true;
  const b = await page.locator('.ex-tile[data-id="pk"]').boundingBox();
  if (!b) return false;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(PICK_WAIT);
  return true;
}

// A topic's tile on the everyday shelf's page.
async function openTopic(page, topic) {
  const b = await page.locator(`.view-everyday .gm-tile[data-game="${topic}"]`).boundingBox();
  if (!b) return false;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(PICK_WAIT);
  return true;
}

module.exports = { openTopic, WAY, targetPoint, tapTarget, homePoint, tapHome, openFromHome, ZOOM_WAIT, PICK_WAIT };
