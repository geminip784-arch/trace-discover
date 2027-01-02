// play-limit.js — pure functions only. No DOM, no storage, no audio.
// The play time limit: how many minutes a day one child may use the app, set by a parent
// on the children page (off until then). It counts all of the app, study too: it is about
// time at the screen. The day's count is saved per child (td.played); a new day starts at
// nothing. When the time is up the day ends with Jugnu's goodnight (src/goodnight.js),
// never in the middle of something: a menu ends at once, a letter, a game, a picture or a
// lesson may be finished first, for at most GRACE_MS. There is no warning beforehand.

export const MINUTE = 60000;
export const LIMITS = [15, 30, 45, 60, 90]; // minutes a day a parent can pick; null is off
export const MORE_MIN = 15;                 // what "15 more minutes" gives
export const GRACE_MS = 5 * MINUTE;         // how long she may go on to finish what she is doing
export const TICK_MS = 5000;                // how often the time is counted and saved
export const IDLE_MS = 2 * MINUTE;          // with no touch for this long, nobody is playing

export const cleanLimit = (raw) => (LIMITS.includes(Number(raw)) ? Number(raw) : null);

// The day's count, clean: { day, ms: played today, extra: ms a parent added today,
// free: true when a parent lifted the limit for today }. Another day's count is over.
export function cleanPlayed(raw, today) {
  const ok = raw && typeof raw === 'object' && raw.day === today;
  const ms = (v) => (ok && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);
  return { day: today, ms: ms(raw?.ms), extra: ms(raw?.extra), free: ok === true && raw.free === true };
}

// What today allows, in ms.
export const allowed = (limit, played) => (limit === null || played.free ? Infinity : limit * MINUTE + played.extra);
export const timeUp = (limit, played) => played.ms >= allowed(limit, played);
export const graceOver = (limit, played) => played.ms >= allowed(limit, played) + GRACE_MS;

// A parent gives more: MORE_MIN from now, also when she went on a little past the limit.
export const withMore = (limit, played) => (limit === null ? played
  : { ...played, extra: Math.max(allowed(limit, { ...played, free: false }), played.ms) + MORE_MIN * MINUTE - limit * MINUTE });
export const withNoLimit = (played) => ({ ...played, free: true });

// One tick's playing time: the time since the last one, but never the hours a sleeping
// tablet skipped, and nothing once the screen has not been touched for IDLE_MS.
export const tickTime = (sinceLast, sinceTouch) => (sinceTouch >= IDLE_MS ? 0 : Math.max(0, Math.min(sinceLast, 2 * TICK_MS)));

// ---- where it ends ----
export const GOODNIGHT = 'goodnight';
const GROWN_UPS = ['door', 'children', GOODNIGHT]; // nobody plays here: not counted, and never closed
const MIDWAY = ['write', 'find', 'practice', 'play', 'dots', 'paper', 'lesson', 'landmark']; // she is in the middle of something
export const counts = ({ screen }) => !GROWN_UPS.includes(screen);
export const isMidway = ({ screen }) => MIDWAY.includes(screen);
// With the time up, may she still go from one screen to another? Only to a grown-up's
// screen, or on with the same thing: the pictures after a letter, a lesson's next page.
export const mayGoOn = (from, to) => !counts(to)
  || (from.screen === 'write' && to.screen === 'find')
  || (from.screen === 'lesson' && to.screen === 'lesson');
// Does the screen she is on close now?
export const closes = (state, limit, played) => counts(state) && (isMidway(state) ? graceOver(limit, played) : timeUp(limit, played));

// ---- a grown-up's words ----
export const GOODNIGHT_NOTE = 'Play time is over for today. See you tomorrow!';
export const playedLine = (played) => {
  const min = Math.floor(played.ms / MINUTE);
  return `Played today: ${min} minute${min === 1 ? '' : 's'}${played.free ? '. No limit today' : played.extra ? '. More time was given today' : ''}.`;
};

// The sum that opens the grown-up's choices: { a, b, answer, choices: six numbers in order }.
export function grownUpSum(rand = Math.random) {
  const pick = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
  const a = pick(13, 19), b = pick(7, 9);
  const first = a + b - pick(0, 5);
  return { a, b, answer: a + b, choices: Array.from({ length: 6 }, (_, i) => first + i) };
}
