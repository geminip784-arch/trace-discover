// Slice H2: how the browser checks reach a screen through the clay home and
// its rooms (tools/room-checks.cjs, browser-checks.cjs, device-checks.cjs).
// A room's objects take a tap by their own cut-out shape, so a check taps a
// real point on the shape (src/rooms.js tapPoint), with a real mouse click.
// Not part of `npm test`; never loaded by the app.

// Where each screen is: the place at home, then the object in its room.
const WAY = {
  abc: ['learn', 'blackboard'], urdu: ['learn', 'takhti'], num: ['learn', 'abacus'],
  shapes: ['learn', 'shapes'], name: ['learn', 'parrot'],
  games: ['play', 'chest'], drawing: ['play', 'easel'], stories: ['play', 'storybook'],
  gallery: ['explore', 'frame'], world: ['explore', 'globe'], finds: ['explore', 'map'],
};
const ZOOM_WAIT = 1100; // the home's zoom (ZOOM_MS) and the room's art
const PICK_WAIT = 900;  // a tapped object pops, then its screen opens

// A point on target `id` of the picture screen showing now (a room object, a
// cubby or a frame), in CSS px; null if it is not there.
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
    const { ROOMS_ART } = await import('/data/rooms.js');
    const room = Object.values(ROOMS_ART).find((a) => a.objects.some((o) => o.id === id && document.querySelector('.pic-bg').getAttribute('src') === a.backdrop));
    const o = room.objects.find((q) => q.id === id);
    const fit = { s: pic.width / room.size[0], x: pic.left, y: pic.top };
    return R.tapPoint({ ...o, shape: R.decodeShape(o.shape) }, fit, room.cell);
  }, id);
}

async function tapTarget(page, id, wait = PICK_WAIT) {
  const p = await targetPoint(page, id);
  if (!p) return false;
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(wait);
  return true;
}

// From home: tap the place, then the object. `book` is a WAY key.
async function openFromHome(page, book) {
  const [place, object] = WAY[book];
  const el = await page.$(`.hp[aria-label="${place}"]`);
  if (!el) return false;
  await page.evaluate((place) => document.querySelector(`.hp[aria-label="${place}"]`).click(), place);
  await page.waitForTimeout(ZOOM_WAIT);
  return tapTarget(page, object);
}

module.exports = { WAY, targetPoint, tapTarget, openFromHome, ZOOM_WAIT, PICK_WAIT };
