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

test('no filter animates or fades from none, written or left out: it crashed the page in WebKit', () => {
  const all = keyframes(css);
  const filters = Object.entries(all).filter(([, body]) => /filter:/.test(body));
  assert.ok(filters.length >= 9);
  for (const [name, body] of filters) {
    assert.doesNotMatch(body, /filter:\s*none/, `@keyframes ${name}`);
    const at = [...body.matchAll(/([\d.%,\s]+|from|to)\{([^}]*)\}/g)].filter((m) => /filter:/.test(m[2])).flatMap((m) => m[1].split(',').map((k) => k.trim()));
    for (const end of ['0%', '100%']) assert.ok(at.includes(end), `@keyframes ${name} has no filter at ${end}`);
  }
  // A transition: the thing's own rule gives it a filter to start from.
  const fades = [...css.matchAll(/([^{}]+)\{([^{}]*transition:[^;}]*\b(?:filter|all)\b[^}]*)\}/g)];
  assert.ok(fades.length >= 2);
  for (const [, sel, body] of fades) assert.match(body, /(?:^|[;\s])filter:\s*(?!none)/, sel.trim());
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

test('every animation index.html names has its keyframes (without them nothing moves, and nothing fails)', () => {
  const css = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const made = new Set([...css.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]));
  const named = new Set([...css.matchAll(/animation(?:-name)?:\s*([\w-]+)/g)].map((m) => m[1]));
  assert.deepEqual([...named].filter((n) => n !== 'none' && !made.has(n)), []);
});
