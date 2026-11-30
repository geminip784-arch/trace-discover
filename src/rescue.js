// rescue.js — the stuck-screen safety net (Slice 5P).
//
// When a letter, a round, a practice space or a page has just finished, the
// next start dot (or the next step) must follow. If nothing follows within
// RESCUE_MS, something went wrong in the app (never in her writing): the
// screen moves her on to the next letter, round or space, so she is never
// left looking at a frozen screen. A step that fails with an error is rescued
// at once.
//
// A rescue must never hide a bug: each one is recorded (screen, character,
// plan, date) in td.rescues, a device key, and the children page shows a grey
// count ("Rescued 2 times") with the list. The tests fail if a rescue ever fires.
//
// The top half is pure (the entries and the count line); createRescue is the
// timer, with storage and the clock handed in.

export const RESCUE_MS = 8000;
export const MAX_RESCUES = 50;

// One log entry. screen: 'trace' | 'name' | 'practice' | 'name-practice';
// char: the character id (her name: 'name' and the letter); plan: the shown plan.
export function rescueEntry({ screen, char, plan = 0, step = '', error = null, now = new Date() }) {
  return {
    time: now.toISOString(),
    screen: String(screen),
    char: String(char ?? ''),
    plan: Number.isInteger(plan) ? plan : 0,
    step: String(step ?? ''),
    error: error ? String(error.message ?? error).slice(0, 160) : null,
  };
}

// The saved list, cleaned: entries with a time and a screen, the newest last, at most MAX_RESCUES.
export function cleanRescues(raw, max = MAX_RESCUES) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((e) => e && typeof e.time === 'string' && typeof e.screen === 'string').slice(-max);
}
export const addRescue = (list, entry, max = MAX_RESCUES) => [...cleanRescues(list, max), entry].slice(-max);

// The children page's grey line: '' when there were none.
export const rescueCountLine = (n) => (n > 0 ? `Rescued ${n} time${n === 1 ? '' : 's'}` : '');
// One entry for the parent: "Practice page · M · plan 3 · 2026-11-30 14:05".
const SCREEN_NAMES = { trace: 'Tracing', name: 'Name tracing', practice: 'Practice page', 'name-practice': 'Name practice page' };
// `offset`: the tablet's minutes behind UTC (Date getTimezoneOffset), so the time is its own clock's.
export function rescueLine(e, offset = new Date(e.time).getTimezoneOffset()) {
  const local = new Date(Date.parse(e.time) - (Number.isFinite(offset) ? offset : 0) * 60000);
  const when = Number.isNaN(local.getTime()) ? '' : local.toISOString().slice(0, 16).replace('T', ' ');
  return [SCREEN_NAMES[e.screen] ?? e.screen, e.char, `plan ${e.plan + 1}`, when].filter(Boolean).join(' · ');
}

// ---------------------------------------------------------------------------
// The timer. One per screen. arm(step, recover) after a step finishes;
// disarm() when the next start dot (or next step) is shown. pause()/resume()
// while her finger holds the screen or the tablet is upright, so a rescue
// never fires while she is the one holding things up. kick() restarts the wait
// when a long but healthy step moves on (Jugnu showing several strokes).
// fail(step, error, recover) rescues at once (a step that threw).
//   about(): { screen, char, plan } for the log, read when it fires.
//   record(entry): saves it. onRescue(entry): for the debug panel and checks.
export function createRescue({ about, record = () => {}, onRescue = () => {}, ms = RESCUE_MS, timers = globalThis } = {}) {
  let armed = null; // { step, recover, left, due, handle }
  let paused = false;
  let stopped = false;
  const now = () => (globalThis.performance?.now?.() ?? Date.now());

  function fire(step, recover, error = null) {
    armed = null;
    if (stopped) return;
    const entry = rescueEntry({ ...about(), step, error });
    try { record(entry); } catch { /* storage full: still rescue */ }
    try { onRescue(entry); } catch { /* ignore */ }
    try { recover(); } catch (e) { globalThis.console?.error?.('rescue failed', e); }
  }
  function start() {
    if (!armed || paused || stopped) return;
    armed.due = now() + armed.left;
    const a = armed;
    a.handle = timers.setTimeout(() => { if (armed === a) fire(a.step, a.recover); }, a.left);
  }
  function clear() {
    if (armed?.handle) timers.clearTimeout(armed.handle);
  }
  return {
    arm(step, recover) {
      clear();
      armed = { step, recover, left: ms, due: 0, handle: 0 };
      start();
    },
    disarm() {
      clear();
      armed = null;
    },
    kick() {
      if (!armed) return;
      clear();
      armed.left = ms;
      start();
    },
    pause() {
      if (paused) return;
      paused = true;
      if (armed) {
        clear();
        armed.left = Math.max(0, armed.due - now());
      }
    },
    resume() {
      if (!paused) return;
      paused = false;
      start();
    },
    fail(step, error, recover) {
      clear();
      fire(step, recover, error);
    },
    armed: () => armed !== null,
    stop() {
      stopped = true;
      clear();
      armed = null;
    },
  };
}
