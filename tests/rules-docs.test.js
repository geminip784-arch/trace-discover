// The rules documents: a short CLAUDE.md core and topic files in docs/rules/.
// Guards that the core stays small, every topic file it points to exists,
// and the key rules are still written down somewhere.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const claudePath = join(root, 'CLAUDE.md');
const rulesDir = join(root, 'docs', 'rules');

const claude = readFileSync(claudePath, 'utf8');

function readTable(text) {
  const at = text.indexOf('## Read before you touch');
  assert.ok(at >= 0, 'CLAUDE.md has a "Read before you touch" section');
  const files = [];
  for (const line of text.slice(at).split('\n')) {
    const m = line.match(/^\|\s*`([^`]+)`\s*\|/);
    if (m) files.push(m[1]);
  }
  return files;
}

test('CLAUDE.md is under 8 KB', () => {
  const size = Buffer.byteLength(claude, 'utf8');
  assert.ok(size < 8 * 1024, `CLAUDE.md is ${size} bytes`);
});

test('every file in the "Read before you touch" table exists', () => {
  const files = readTable(claude);
  assert.ok(files.length >= 6, 'the table lists the topic files');
  for (const f of files) assert.ok(existsSync(join(root, f)), `${f} exists`);
});

test('every topic file in docs/rules/ is in the table', () => {
  const listed = new Set(readTable(claude));
  for (const f of readdirSync(rulesDir).filter((n) => n.endsWith('.md'))) {
    assert.ok(listed.has(`docs/rules/${f}`), `docs/rules/${f} is in the table`);
  }
});

test('the key rules are still written down', () => {
  const all = [claude, ...readdirSync(rulesDir)
    .filter((n) => n.endsWith('.md'))
    .map((n) => readFileSync(join(rulesDir, n), 'utf8'))].join('\n').toLowerCase();
  const phrases = ['DEFAULTS.stages', 'geometry.js', 'withMinLeeway', 'CHECK.share',
    'COVERAGE', 'strokeChecked', 'privacy.test.js', 'SITE', 'npm run art',
    'art:rooms', '88', 'school workbook photos'];
  for (const p of phrases) assert.ok(all.includes(p.toLowerCase()), `"${p}" is in the rules`);
});
