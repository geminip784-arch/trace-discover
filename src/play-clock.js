// play-clock.js — counts one child's playing time for the play time limit (the rules are in
// src/play-limit.js) and says when the day is over. The shell (src/screens.js) owns the
// screens; this only watches the time. With no limit set nothing is counted or saved.

import { tickTime, timeUp, closes, counts, TICK_MS } from './play-limit.js';
import { readPlayLimit, readPlayed, savePlayed } from './storage.js';

// today(): the day now. stateNow(): the screen she is on. isPaused(): nobody can play (the
// tablet is upright). onClose(): the screen she is on closes now. onOpen(): the goodnight is
// over (a new day, or a parent changed the limit).
export function createPlayClock({ today, stateNow, isPaused = () => false, onClose, onOpen }) {
  const now = () => performance.now();
  let last = now();
  let touched = now();
  let down = false; // her finger is on the screen
  const touch = (on) => () => { down = on; touched = now(); };
  document.addEventListener('pointerdown', touch(true), { capture: true });
  for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, touch(false), { capture: true });

  const isUp = () => timeUp(readPlayLimit(), readPlayed(today()));

  function tick() {
    const t = now();
    const since = t - last;
    last = t;
    if (document.hidden || isPaused()) return;
    const state = stateNow();
    if (!counts(state)) {
      if (state.screen === 'goodnight' && !isUp()) onOpen();
      return;
    }
    const limit = readPlayLimit();
    if (limit === null) return;
    const played = readPlayed(today());
    const more = tickTime(since, down ? 0 : t - touched);
    if (more > 0) {
      played.ms += Math.round(more);
      savePlayed(played);
    }
    if (!down && closes(state, limit, played)) onClose();
  }
  setInterval(tick, TICK_MS);
  return { isUp };
}
