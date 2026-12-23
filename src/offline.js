// offline.js — registers the service worker (sw.js), so the app works with no
// internet after it has been opened online once (PR J). Called by index.html only.

// Only the shipped site registers: tools/build-site.js marks its index.html
// (<meta name="shipped" content="yes">); the repository's own copy, which the
// browser checks and dev pages are served beside, says "no". And only over
// HTTPS, or on this computer (localhost), for tools/offline-checks.cjs.
export function mayRegister({ shipped, protocol, hostname }) {
  return shipped === 'yes' && (protocol === 'https:' || ['localhost', '127.0.0.1'].includes(hostname));
}

export function registerOffline() {
  const shipped = document.querySelector('meta[name="shipped"]')?.content;
  if (!('serviceWorker' in navigator) || !mayRegister({ shipped, protocol: location.protocol, hostname: location.hostname })) return;
  // After the first screen's own files, so the big download never slows it down.
  // A failure is silent: the app goes on online, and the next start tries again.
  // Already installed: look for a new version now. Chrome does so by itself on every
  // start; WebKit (Safari) did not until the start after. It still waits its turn (sw.js).
  const go = () => navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' })
    .then((reg) => (reg.active && !reg.installing && !reg.waiting ? reg.update() : null)).catch(() => {});
  if (document.readyState === 'complete') go();
  else addEventListener('load', go, { once: true });
}
