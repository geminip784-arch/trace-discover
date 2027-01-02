// progress-report.js — pure functions only. No DOM, no storage, no audio.
// What the progress page tells a parent about one child (src/progress-view.js shows it),
// worked out from what the app has saved (src/storage.js readReport). Plain facts only: nothing
// is called good, bad or behind, and no child is compared with another.

import { BOARDS, glyphOf, localDay, DETECTIVE_LEVELS } from './session.js';
import { addDays, daysBetween, INTERVALS } from './review.js';
import { GAME_ROWS } from './game-list.js';
import { NUMBER_GAMES } from './numbers.js';
import { FLIP_LEVELS } from './flip.js';
import { TRACE_SHAPES } from './shapes.js';
import { NAME_ID } from './name.js';
import { LEVELS, levelPictures } from './drawing.js';
import { YEAR } from './seasons.js';
import { SKY } from './weather.js';
import { CASES } from './cases.js';
import { TELLING } from './telling.js';
import { WEEK } from './days.js';
import { DAY } from './skies.js';
import { GONE } from './gone.js';
import { QUEST_LEVELS } from './quest.js';

// ---- the letters ----

const SHAPE_SIGNS = { 'shape-circle': '○', 'shape-square': '□', 'shape-triangle': '△' };
const SECTIONS = [
  { id: 'upper', title: 'Capital letters', ids: BOARDS.abc.pages.upper.map((t) => t.id) },
  { id: 'lower', title: 'Small letters', ids: BOARDS.abc.pages.lower.map((t) => t.id) },
  { id: 'num', title: 'Numbers', ids: BOARDS.num.tiles.map((t) => t.id) },
  { id: 'urdu', title: 'Urdu letters', ids: BOARDS.urdu.tiles.map((t) => t.id) },
  { id: 'shapes', title: 'Shapes and name', ids: [...TRACE_SHAPES, NAME_ID] },
];
export const signOf = (id) => SHAPE_SIGNS[id] ?? (id === NAME_ID ? 'Name' : glyphOf(id));

// How far a letter is, in order.
export const STATES = ['none', 'started', 'star', 'kept'];
export const STATE_NAMES = { none: 'Not started', started: 'Started', star: 'Has the star', kept: 'Passed every check' };

// Which character an entry of the attempt log was about: the name's letters count for the name. null for a game's.
const GAME_TYPES = ['game', 'game-help', 'draw', 'find', 'undo', 'erase'];
export function writtenId(e) {
  if (!e || GAME_TYPES.includes(e.type)) return null;
  if (e.type === 'name' || e.in === NAME_ID) return NAME_ID;
  return e.in === 'practice' ? e.of : e.char ?? null;
}

export function stateOf(id, data) {
  if (data.reviews.graduated.includes(id)) return 'kept';
  if (data.stars.includes(id) || data.games.includes(id)) return 'star';
  return data.rounds[id] || data.tries[id] || data.reviews.letters[id] || data.attempts.some((e) => writtenId(e) === id) ? 'started' : 'none';
}

// Sections nobody has begun come last, so the page opens on what the child is doing.
export function letterSections(data) {
  const begun = new Set(data.attempts.map(writtenId));
  const again = new Set(data.practiceMore.map((e) => e.id));
  const all = SECTIONS.map(({ id, title, ids }) => {
    const letters = ids.map((c) => {
      const state = stateOf(c, { ...data, attempts: [] });
      return { id: c, sign: signOf(c), state: state === 'none' && begun.has(c) ? 'started' : state, again: again.has(c) };
    });
    return { id, title, letters, done: letters.filter((l) => l.state === 'star' || l.state === 'kept').length, total: letters.length };
  });
  const idle = (s) => s.letters.every((l) => l.state === 'none');
  return [...all.filter((s) => !idle(s)), ...all.filter(idle)];
}

// Why a letter is on the practice-more list (src/review.js), in a parent's words.
const REASONS = {
  help: 'Jugnu helped with it',
  copies: 'two or more tries did not count',
  starts: 'several strokes began in another place',
  mirrored: 'it was written facing the other way',
};
const why = (e) => e.reasons.map((r) => REASONS[r]).join(', and ');
const sentence = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
const KNOWN = new Set(SECTIONS.flatMap((s) => s.ids)); // anything else in a restored file is left out
export const practiceAgain = (data) => data.practiceMore.filter((e) => KNOWN.has(e.id)).map((e) => ({ id: e.id, sign: signOf(e.id), why: sentence(why(e)) }));

const dayText = (day, options) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', options);
export const shortDate = (day) => dayText(day, { month: 'short', day: 'numeric' });
const ago = (day, today) => {
  const n = daysBetween(day, today);
  return n === 0 ? 'today' : n === 1 ? 'yesterday' : `on ${shortDate(day)}`;
};
// The day of a saved time, on this device's calendar. null for a broken one.
const dayOf = (iso) => (typeof iso === 'string' && !Number.isNaN(Date.parse(iso)) ? localDay(new Date(iso)) : null);

// The lines under one letter.
export function letterLines(id, data, today) {
  const state = stateOf(id, data);
  const lines = [{
    none: 'Not started yet.',
    started: 'Started, with no star yet. The star comes when it is finished without Jugnu\'s help.',
    star: 'Has the star.',
    kept: `Has passed every check, after ${INTERVALS.slice(0, -1).join(', ')} and ${INTERVALS.at(-1)} days.`,
  }[state]];
  const more = data.practiceMore.find((e) => e.id === id);
  if (more) lines.push(`Worth practicing again: ${why(more)}.`);
  const due = data.reviews.letters[id]?.due;
  if (due) lines.push(due <= today ? 'The app will ask for it again soon, as a check.' : `The app asks for it again on ${shortDate(due)}, as a check.`);
  const pages = data.pages[id] ?? 0;
  if (pages) lines.push(`${pages} practice ${pages === 1 ? 'page' : 'pages'} finished.`);
  const last = data.attempts.filter((e) => writtenId(e) === id).map((e) => dayOf(e.time)).filter(Boolean).sort().at(-1);
  if (last) lines.push(`Last written ${ago(last, today)}.`);
  return lines;
}

// A saved writing (src/last-tries.js), in words.
export function tryLine(t, today) {
  const day = dayOf(t.at);
  return `${t.how === 'free' ? 'Written' : 'Traced'} ${ago(day, today)}. ${t.ok ? 'It counted.' : 'It did not count yet.'}`;
}

// ---- the days ----

// The last seven days, oldest first: [{ day, name, played }], from the attempt log.
export function weekDays(data, today) {
  const played = new Set(data.attempts.map((e) => dayOf(e?.time)));
  return Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
    .map((day) => ({ day, name: dayText(day, { weekday: 'short' }), played: played.has(day) }));
}
export const lastDay = (data) => data.attempts.map((e) => dayOf(e?.time)).filter(Boolean).sort().at(-1) ?? null;

// Where the strokes began, for each of the last four weeks (seven days each, the newest first):
// [{ from, to, strokes, wrong, known }]. known: false for a week the log no longer holds whole
// (it keeps the newest `max` entries).
export function startWeeks(data, today, max) {
  const weeks = Array.from({ length: 4 }, (_, i) => ({ from: addDays(today, -7 * i - 6), to: addDays(today, -7 * i), strokes: 0, wrong: 0, known: true }));
  for (const e of data.attempts) {
    const day = dayOf(e?.time);
    const week = day && weeks.find((w) => day >= w.from && day <= w.to);
    if (!week) continue;
    if (e.type === 'copy' && Array.isArray(e.strokes)) {
      const hers = e.strokes.filter((s) => s.reason !== 'extra-stroke' && typeof s.startOk === 'boolean');
      week.strokes += hers.length;
      week.wrong += hers.filter((s) => !s.startOk).length;
    } else if (e.type === undefined && e.stage !== undefined && e.counted) {
      week.strokes += 1;
      if (e.reason === 'wrong-start') week.wrong += 1;
    }
  }
  const oldest = data.attempts.length >= max ? dayOf(data.attempts[0]?.time) : null;
  if (oldest) for (const w of weeks) w.known = w.from > oldest;
  return weeks;
}

// ---- the games ----

export const KIND_NAMES = {
  match: 'Match', path: 'Follow the path', sort: 'Sort it', odd: 'Odd one out', missing: 'Missing piece',
  memory: 'Memory', ispy: 'I spy', pattern: 'Finish the pattern', quest: 'Maze adventures',
  gone: 'What\'s missing?',
};
const WORD = 'word-'; // the whole words' stars

// [{ id, name, done, total, level }]: the sets finished at least once; level: 'Level 2 of 4', for a
// game begun whose level moves with the child's play. Every game is listed, the begun ones first.
export function gameRows(data) {
  const of = (id, name, ids, level = null) => ({ id, name, done: ids.filter((g) => data.games.includes(g)).length, total: ids.length, level });
  const at = (n, top) => `Level ${n} of ${top}`;
  const rows = [
    ...GAME_ROWS.map((r) => of(r.kind, KIND_NAMES[r.kind] ?? r.kind, r.games, r.kind === 'quest' ? at(data.levels.quest, QUEST_LEVELS.length) : r.kind === 'gone' ? at(data.levels.gone, GONE.levels) : null)),
    of('numbers', 'Number games', NUMBER_GAMES),
    of('cases', 'Big and small letters', ['cases'], at(data.levels.cases, CASES.levels)),
    of('telling', 'Telling the time', ['telling'], at(data.levels.telling, TELLING.levels)),
    of('days', 'Days of the week', ['days'], at(data.levels.days, WEEK.levels)),
    of('skies', 'Day and night', ['skies'], at(data.levels.skies, DAY.levels)),
    of('weather', 'The weather', ['weather'], at(data.topics?.weather, SKY.levels)),
    of('seasons', 'The seasons', ['seasons'], at(data.topics?.seasons, YEAR.levels)),
    of('flip', 'Flip books', FLIP_LEVELS),
    of('detective', 'Dot Detective', DETECTIVE_LEVELS),
    { id: 'drawing', name: 'Dot to dot', done: data.drawings.length, total: LEVELS.reduce((n, l) => n + levelPictures(l).length, 0), level: null },
  ];
  const words = data.games.filter((g) => g.startsWith(WORD)).length;
  if (words) rows.push({ id: 'words', name: 'Words traced', done: words, total: null, level: null });
  for (const r of rows) if (r.done === 0) r.level = null;
  return [...rows.filter((r) => r.done > 0), ...rows.filter((r) => r.done === 0)];
}
