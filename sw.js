// sw.js — the service worker: the installed app works with no internet (PR J).
//
// This file is the source, written by hand, with an empty list. The published
// one, _site/sw.js, is GENERATED: tools/build-site.js puts the version and the
// list of files into the two marked lines. Never edit _site/sw.js.
//
// - Install: every file the site ships is downloaded into this version's own
//   cache, all or nothing (addAll writes nothing if one download fails). Each
//   file must match its hash, so a cache never mixes two builds. A failed
//   install is thrown away by the browser and tried again the next time.
// - Updates: a new version installs in the background and then waits. No
//   skipWaiting and no clients.claim: it takes over the next time the app starts
//   after every window is closed, never in the middle of a session.
// - It never touches localStorage or IndexedDB (her progress, the voice clips).

const VERSION = 'dev'; // BUILD:VERSION
const FILES = []; // BUILD:FILES — [path, sha256 in base64]

// Other sites on the same address (github.io) have caches of their own: only
// caches whose name starts with PREFIX are ever deleted here.
const PREFIX = 'little-lanterns-';
const CACHE = PREFIX + VERSION;
const urlOf = (file) => new URL(file, self.registration.scope).href;
const inList = new Set(FILES.map(([file]) => file));

async function install() {
  const cache = await caches.open(CACHE);
  // Already whole: a build that was published before and has come back.
  if ((await cache.keys()).length === FILES.length) return;
  try {
    // no-cache: ask the server, not the browser's own copy, which may be old.
    await cache.addAll(FILES.map(([file, sha]) => new Request(urlOf(file), { cache: 'no-cache', integrity: `sha256-${sha}` })));
  } catch (err) {
    await caches.delete(CACHE);
    throw err;
  }
}

async function deleteOldCaches() {
  for (const name of await caches.keys()) {
    if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
  }
}

// The listed file a request is for, or null. The part after "?" does not count
// (index.html?char=A is index.html), and the app's address itself is index.html.
function fileFor(request) {
  if (request.method !== 'GET') return null;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return null;
  let file;
  try { file = decodeURIComponent(url.pathname.slice(scope.pathname.length)) || 'index.html'; } catch { return null; }
  return inList.has(file) ? file : null;
}

async function fromCache(file, request) {
  const hit = await (await caches.open(CACHE)).match(urlOf(file), { ignoreVary: true });
  return hit ?? fetch(request);
}

self.addEventListener('install', (e) => e.waitUntil(install()));
self.addEventListener('activate', (e) => e.waitUntil(deleteOldCaches()));
self.addEventListener('fetch', (e) => {
  const file = fileFor(e.request);
  if (file) e.respondWith(fromCache(file, e.request)); // anything else: the network, as without a service worker
});
