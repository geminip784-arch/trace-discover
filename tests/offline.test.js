// Run: node --test tests/offline.test.js
// PR J: the service worker's generated list and version (tools/build-site.js),
// what sw.js does on install, update and fetch (run here with a pretend browser),
// and where it may be registered (src/offline.js). The real browser:
// node tools/offline-checks.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildSite, notShipped, SITE } from '../tools/build-site.js';
import { mayRegister } from '../src/offline.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'offline-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const listDir = (dir, at = '') => fs.readdirSync(path.join(dir, at), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? listDir(dir, `${at}${e.name}/`) : [`${at}${e.name}`]));

// A generated sw.js in a pretend browser: its caches, its listeners, its network.
const SCOPE = 'https://example.test/app/';
function run(code, { store = new Map(), fail = () => false } = {}) {
  const on = {};
  const calls = { skipWaiting: 0, claim: 0, fetched: [] };
  const cacheOf = (name) => {
    if (!store.has(name)) store.set(name, new Map());
    const m = store.get(name);
    return {
      keys: async () => [...m.keys()],
      match: async (url) => m.get(url),
      addAll: async (reqs) => {
        for (const r of reqs) if (fail(r.url)) throw new TypeError('Failed to fetch');
        for (const r of reqs) m.set(r.url, { from: name, integrity: r.integrity });
      },
    };
  };
  const context = vm.createContext({
    URL, Set, decodeURIComponent,
    Request: class { constructor(url, init = {}) { Object.assign(this, { url, method: 'GET' }, init); } },
    fetch: async (r) => { calls.fetched.push(r.url); return { from: 'network' }; },
    caches: { open: async (n) => cacheOf(n), keys: async () => [...store.keys()], delete: async (n) => store.delete(n) },
    self: {
      registration: { scope: SCOPE },
      addEventListener: (type, fn) => { on[type] = fn; },
      skipWaiting: () => { calls.skipWaiting++; },
      clients: { claim: () => { calls.claim++; } },
    },
  });
  const made = vm.runInContext(`${code}\n;({ VERSION, FILES, CACHE })`, context);
  const event = async (type) => { let p; on[type]({ waitUntil: (q) => { p = q; } }); await p; };
  // What the service worker answers; undefined: it leaves the request to the browser.
  const ask = async (url, method = 'GET') => { let p; on.fetch({ request: { url, method }, respondWith: (q) => { p = q; } }); return p; };
  return { ...made, FILES: JSON.parse(JSON.stringify(made.FILES)), store, calls, event, ask };
}
const swOf = (dir) => fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');

const site = path.join(tmp, 'site');
buildSite(site);
const sw = run(swOf(site));

test('the generated list is exactly the files in the site, without sw.js, each with its hash', () => {
  const files = sw.FILES.map(([f]) => f);
  assert.deepEqual([...files].sort(), listDir(site).filter((f) => f !== 'sw.js').sort());
  assert.equal(new Set(files).size, files.length);
  assert.ok(files.length > 400 && files.includes('index.html') && files.includes('manifest.webmanifest') && files.includes('data/chars/index.json'));
  for (const [f, sha] of sw.FILES) assert.equal(sha, createHash('sha256').update(fs.readFileSync(path.join(site, f))).digest('base64'), f);
});

test('no dev page, dev-only module or unshipped art is in the list', () => {
  const files = new Set(sw.FILES.map(([f]) => f));
  for (const f of [...SITE.devPages, ...SITE.devModules]) assert.ok(!files.has(f), f);
  assert.deepEqual([...files].filter(notShipped), []);
});

test('the version changes when a shipped file changes, and only then', () => {
  // A copy of the repository's shipped part, to change.
  const root = path.join(tmp, 'root');
  for (const f of [...SITE.files, 'sw.js', ...SITE.dirs]) fs.cpSync(path.join(ROOT, f), path.join(root, f), { recursive: true });
  const out = path.join(tmp, 'again');
  const version = () => run(swOf(buildSite(out, root))).VERSION;
  assert.match(sw.VERSION, /^[0-9a-f]{12}$/);
  assert.equal(version(), sw.VERSION, 'a rebuild with no change');
  // Files that are not shipped: a dev page, a dev-only module, art no screen draws.
  fs.writeFileSync(path.join(root, 'recorder.html'), 'changed');
  fs.appendFileSync(path.join(root, SITE.devModules[0]), '\n// changed\n');
  fs.appendFileSync(path.join(root, 'assets/fonts/README.md'), 'changed');
  assert.equal(version(), sw.VERSION, 'a file that is not shipped');
  const seen = new Set([sw.VERSION]);
  for (const f of ['src/session.js', 'data/chars/index.json', 'assets/jugnu.svg', 'index.html', 'sw.js']) {
    const before = fs.readFileSync(path.join(root, f));
    fs.appendFileSync(path.join(root, f), '\n');
    const v = version();
    assert.ok(!seen.has(v), `${f} changed: a new version`);
    seen.add(v);
    fs.writeFileSync(path.join(root, f), before);
  }
  fs.writeFileSync(path.join(root, 'src/new-file.js'), '');
  assert.ok(!seen.has(version()), 'a file added');
  fs.rmSync(path.join(root, 'src/new-file.js'));
  assert.equal(version(), sw.VERSION, 'changed back');
});

test('install fills this version\'s cache, checked by hash; it never takes over open pages', async () => {
  const w = run(swOf(site));
  await w.event('install');
  await w.event('activate');
  const kept = w.store.get(w.CACHE);
  assert.equal(kept.size, w.FILES.length);
  assert.ok(kept.get(`${SCOPE}index.html`).integrity.startsWith('sha256-'));
  assert.deepEqual([w.calls.skipWaiting, w.calls.claim], [0, 0]);
  assert.ok(!/skipWaiting\(|\.claim\(|localStorage\.|indexedDB\./.test(swOf(site)));
});

test('an install that fails partway fails, leaves no cache behind, and can be tried again', async () => {
  const store = new Map([['little-lanterns-old', new Map()]]);
  let down = true;
  const w = run(swOf(site), { store, fail: (url) => down && url.endsWith('jugnu.svg') });
  await assert.rejects(w.event('install'));
  assert.deepEqual([...store.keys()], ['little-lanterns-old'], 'the version in use is not touched');
  down = false;
  await w.event('install');
  assert.equal(store.get(w.CACHE).size, w.FILES.length);
});

test('old caches go when the new version activates, not before; other caches stay', async () => {
  const store = new Map([['little-lanterns-old', new Map()], ['another-site', new Map()]]);
  const w = run(swOf(site), { store });
  await w.event('install');
  assert.ok(store.has('little-lanterns-old'));
  await w.event('activate');
  assert.deepEqual([...store.keys()].sort(), ['another-site', w.CACHE].sort());
});

test('listed files come from the cache; everything else is left to the network', async () => {
  const w = run(swOf(site));
  await w.event('install');
  for (const u of ['', 'index.html', '?setup=1', 'index.html?char=A', 'data/chars/index.json', 'assets/jugnu.svg']) {
    assert.equal((await w.ask(SCOPE + u))?.from, w.CACHE, u);
  }
  for (const u of ['sw.js', 'recorder.html', 'nothing-here.js', '%E0%A4%A']) assert.equal(await w.ask(SCOPE + u), undefined, u);
  assert.equal(await w.ask('https://example.test/index.html'), undefined, 'outside the app\'s folder');
  assert.equal(await w.ask('https://elsewhere.test/app/index.html'), undefined, 'another site');
  assert.equal(await w.ask(`${SCOPE}index.html`, 'POST'), undefined);
  assert.deepEqual(w.calls.fetched, []);
  // The browser cleared the cache: the network again, not an error.
  w.store.clear();
  assert.equal((await w.ask(`${SCOPE}index.html`)).from, 'network');
});

test('only the shipped site registers it, over HTTPS or on this computer; no dev page does', () => {
  const at = (shipped, url) => { const { protocol, hostname } = new URL(url); return mayRegister({ shipped, protocol, hostname }); };
  assert.ok(at('yes', 'https://example.test/app/') && at('yes', 'http://localhost:8080/') && at('yes', 'http://127.0.0.1:8080/'));
  assert.ok(!at('yes', 'http://example.test/') && !at('no', 'https://example.test/') && !at(undefined, 'http://localhost/'));
  const mark = (dir) => fs.readFileSync(path.join(dir, 'index.html'), 'utf8').match(/<meta name="shipped" content="(\w+)">/)[1];
  assert.equal(mark(ROOT), 'no');
  assert.equal(mark(site), 'yes');
  for (const f of [...SITE.devPages, ...SITE.devModules]) assert.ok(!/offline\.js|serviceWorker/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')), f);
});
