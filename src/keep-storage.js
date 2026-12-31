// keep-storage.js — asks the browser to keep what the app has saved (the children's
// progress, the voice clips, the offline copy), so it is not cleared when the device
// runs low on space. It cannot stop a person from clearing it: that needs a backup.
//
// Chrome and Safari decide by themselves, with no question on screen, and say yes
// more easily once the app is on the Home Screen. A "no" can turn into a "yes"
// later, so the app asks again on every start.

// Ask, unless it is already granted. Gives 'kept', 'not-kept', or 'unknown' (an old
// browser that cannot say). It never throws.
export async function askToKeep(storage = globalThis.navigator?.storage) {
  try {
    if (typeof storage?.persist !== 'function') return 'unknown';
    if (await storage.persisted?.()) return 'kept';
    return (await storage.persist()) ? 'kept' : 'not-kept';
  } catch {
    return 'unknown';
  }
}

// One ask per start, on the first tap: browsers look at how much the app is used,
// so asking while the page is still loading is the worst moment.
export function keepOnFirstTap(target = globalThis, ask = askToKeep) {
  target.addEventListener('pointerup', () => { ask(); }, { once: true, capture: true });
}

// The children page's line for a grown-up. A yes never promises more than it does, and
// an iPhone's Home Screen app has its own storage: progress made in Safari stays in Safari.
export const KEEP_LINES = {
  kept: 'Saved progress: this browser has agreed not to clear it by itself. Deleting the browser\'s data, or the app, can still delete it.',
  'not-kept': 'Saved progress: this browser may still clear it by itself, for example when the device is low on space. Adding the app to the Home Screen helps, but on an iPad or iPhone it starts there with no progress.',
  unknown: 'Saved progress: this browser does not say whether it keeps it. Adding the app to the Home Screen helps, but on an iPad or iPhone it starts there with no progress.',
};
