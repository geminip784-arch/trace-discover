// Safari on an iPad or iPhone: two CSS mistakes that Chrome forgives.
// The full check is tools/device-checks.cjs in WebKit (.github/workflows/safari.yml).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// The body of every @keyframes block, by name.
function keyframes(text) {
  const out = {};
  for (const m of text.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
    let depth = 1, i = m.index + m[0].length;
    const from = i;
    for (; depth > 0 && i < text.length; i++) depth += { '{': 1, '}': -1 }[text[i]] ?? 0;
    out[m[1]] = text.slice(from, i - 1);
  }
  return out;
}

test('no animation goes through "filter: none": it crashed the page in WebKit', () => {
  const all = keyframes(css);
  assert.ok(all['obj-light'].includes('drop-shadow')); // the twinkle on home's and the rooms' objects
  for (const [name, body] of Object.entries(all)) assert.doesNotMatch(body, /filter:\s*none/, `@keyframes ${name}`);
});

test('heights use dvh, never vh: Safari measures vh without its bars, so buttons were cut off', () => {
  assert.match(css, /--btn: clamp\(56px, 18dvh, 88px\)/); // the same share as SHORT_SIZES in src/rooms.js
  assert.deepEqual(css.match(/\b[\d.]+vh\b/g) ?? [], []);
});

test('the iPhone camera cutout: the columns widen by it, corners grow no taller, and without one nothing moves', async () => {
  const { setCutout, shortColumn } = await import('../src/rooms.js');
  const { musicBox, leftRoom } = await import('../src/render.js');
  const { phoneArea } = await import('../src/phone-layout.js');
  const at = (h) => ({ col: shortColumn(h), music: musicBox(h), area: phoneArea(852, h) });
  const before = at(278), tablet = leftRoom(626);
  setCutout(59);
  const cut = at(278);
  assert.equal(cut.col, before.col + 59);
  assert.deepEqual(cut.music, { w: before.music.w + 59, h: before.music.h });
  assert.equal(cut.area.x, before.area.x + 59);
  assert.equal(cut.area.x + cut.area.w, before.area.x + before.area.w - 59); // clear on both sides
  assert.equal(leftRoom(626), tablet); // the Galaxy Tab
  setCutout(0);
  assert.deepEqual(at(278), before);
});
