// Run: node --test tests/imports.test.js
// A module that calls another module's function must import it. A forgotten import
// only fails when that line runs, on her screen: moving code out of src/screens.js
// once left the Drawing book without one, and it did not open.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const dir = (rel) => readdirSync(new URL(`../${rel}/`, import.meta.url)).filter((f) => f.endsWith('.js'))
  .map((f) => ({ file: `${rel}/${f}`, text: readFileSync(new URL(`../${rel}/${f}`, import.meta.url), 'utf8') }));
const src = dir('src');

test('every function of another module that a module calls is imported', () => {
  const exported = new Set([...src, ...dir('data')].flatMap(({ text }) =>
    [...text.matchAll(/^export (?:async )?(?:function|const) (\w+)/gm)].map((m) => m[1])));
  assert.ok(exported.size > 500);
  for (const { file, text } of src) {
    const code = text.replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
    // Its own names: imported (`as` too), declared, taken apart from an object, or a function's arguments.
    const imports = [...code.matchAll(/^import\s*(?:\{([\s\S]*?)\}|\* as (\w+))/gm)].map((m) => m[1] ?? m[2]).join(' ');
    const calls = new Set([...code.matchAll(/(?<![.\w$])(\w+)\(/g)].map((m) => m[1]));
    for (const name of calls) {
      if (!exported.has(name) || new RegExp(`\\b${name}\\b`).test(imports)) continue;
      const own = new RegExp(`(?:function|const|let|var|async)\\s+${name}\\b|[{,(]\\s*${name}\\s*(?:[,}=)]|\\()|^\\s+(?:async )?${name}\\([^)]*\\) \\{`, 'm');
      assert.match(code, own, `${file} calls ${name}() and does not import it`);
    }
  }
});
