// demo-skip.js — Slice 5T: her touch during one of Jugnu's demonstrations
// stops it at once, so she can write. Used by every writing screen (game.js,
// practice-game.js, name-game.js, name-practice-game.js). No DOM of its own.
//
// A screen wraps each demonstration it shows while she waits (a hint, a
// reason, the usual way, the strokes she traced the other way, the name on
// the card) in begin() ... end(). Her touch calls skip(): `onSkip` stops
// Jugnu and clears his trails, the demonstration's `done` promise resolves and
// its `skipped` flag is set, so the screen goes straight on to what follows.
// Jugnu's assists (he writes a stroke or the letter for her, never stuck) are
// not demonstrations and are never skipped.

export function createDemoSkip(onSkip) {
  let current = null;
  return {
    // A demonstration starts: { skipped, done } (done resolves when skipped).
    begin() {
      let resolve;
      const done = new Promise((r) => { resolve = r; });
      const show = { skipped: false, done };
      current = { show, resolve };
      return show;
    },
    // It has finished (or was stopped some other way).
    end(show) {
      if (current?.show === show) current = null;
    },
    active: () => current !== null,
    // Her touch: end the running demonstration at once. false when none runs.
    skip() {
      if (!current) return false;
      const { show, resolve } = current;
      current = null;
      show.skipped = true;
      onSkip();
      resolve();
      return true;
    },
  };
}

// Wait `ms`, or less if the demonstration `show` is skipped meanwhile.
export const waitOrSkip = (wait, ms, show) => Promise.race([wait(ms), show.done]);
