// last-tries.js — pure functions only. No DOM, no storage, no audio.
// How a child last wrote each letter, number, shape and the name, so that a parent can watch it
// again on the progress page (src/progress-view.js). Saved per child (td.tries; src/storage.js saveTry):
//   { [id]: { last, miss } }   each one { at, how, ok, why, s }
//   how: 'traced' (on the track or over a faint letter) or 'free' (the copy-it round, or practice page 3)
//   ok: it counted; why: the line the app showed then, or null; at: the time (ISO)
//   s: the strokes, each [x, y, then the step to each next point], in hundredths of a line unit
// last: the newest writing. A tracing never takes the place of free writing, which tells more.
// miss: the newest free writing before it that did not count, or null.

import { thin } from './my-drawings.js';

// chars: the most one writing takes; slack: how far (line units) a kept line may run from the child's.
export const TRY = { chars: 4000, slack: [0.01, 0.03, 0.08], why: 120 };

// The strokes as saved, or null when there are none or they are too long (a page of scribbles).
export function packTry(strokes, t = TRY) {
  const lines = strokes.filter((pts) => pts.length > 0);
  if (lines.length === 0) return null;
  for (const slack of t.slack) {
    const s = lines.map((pts) => {
      let last = [0, 0];
      return thin(pts, slack).flatMap((p) => {
        const q = [Math.round(p[0] * 100), Math.round(p[1] * 100)];
        const step = [q[0] - last[0], q[1] - last[1]];
        last = q;
        return step;
      });
    });
    if (JSON.stringify(s).length <= t.chars) return s;
  }
  return null;
}

export function unpackTry(s) {
  return s.map((steps) => {
    const pts = [];
    let x = 0, y = 0;
    for (let i = 0; i < steps.length; i += 2) pts.push([(x += steps[i]) / 100, (y += steps[i + 1]) / 100]);
    return pts;
  });
}

const isTry = (e) => Boolean(e) && typeof e.at === 'string' && !Number.isNaN(Date.parse(e.at)) && (e.how === 'traced' || e.how === 'free')
  && Array.isArray(e.s) && e.s.length > 0 && e.s.every((l) => Array.isArray(l) && l.length >= 2 && l.length % 2 === 0 && l.every(Number.isFinite));
const cleanTry = (e) => (isTry(e) ? { at: e.at, how: e.how, ok: e.ok === true, why: typeof e.why === 'string' ? e.why.slice(0, TRY.why) : null, s: e.s } : null);

export function cleanTries(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw)
    .map(([id, v]) => [id, { last: cleanTry(v?.last), miss: cleanTry(v?.miss) }])
    .filter(([, v]) => v.last));
}

// `tries` with one more writing of `id`. The same object when there is nothing to keep.
export function addTry(tries, id, { strokes, how, ok, why = null }, now) {
  const old = tries[id] ?? null;
  if (how === 'traced' && old?.last.how === 'free') return tries;
  const s = packTry(strokes);
  if (!s) return tries;
  const last = cleanTry({ at: now.toISOString(), how, ok, why, s });
  const missed = old && old.last.how === 'free' && !old.last.ok ? old.last : old?.miss ?? null;
  return { ...tries, [id]: { last, miss: last.ok ? missed : null } };
}
