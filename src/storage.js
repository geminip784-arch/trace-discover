// storage.js — settings and progress in localStorage. Every read and write is
// wrapped in try/catch: a full or blocked storage must never stop the game.

import { cleanLimit, cleanPlayed } from './play-limit.js';
import { addFind, cleanFinds, addNameCard, isNameCard, isPageSticker, addPageSticker, cleanPages, addPage } from './finds.js';
import { cleanReviews, cleanPracticeMore, recordPractice } from './review.js';
import { finishedEarlier } from './progress.js';
import { flipSaved } from './flip.js';
import { packDrawing, unpackDrawing, cleanPapers, placeDrawing } from './my-drawings.js';
import { skiesLevel } from './skies.js';
import { goneLevel } from './gone.js';
import { cleanRescues, addRescue } from './rescue.js';
import { cleanQuest, setLevel, QUEST_LEVELS } from './quest.js';
import { daysLevel } from './days.js';
import { seasonsLevel } from './seasons.js';
import { weatherLevel } from './weather.js';
import { ispySaved } from './ispy-levels.js';
import { isNumberGame, NUMBERS } from './numbers.js';
import { MATCH_GAMES, kindOf } from './game-list.js';
import { matchLevelOk } from './match-levels.js';
import { LEVEL_GAMES, gameLevelOk } from './game-levels.js';
import { casesSaved } from './cases.js';
import { tellingSaved } from './telling.js';
import { forChild } from './backup.js';
import { AGE_KEY, cleanAge, startLevel } from './ages.js';
import { cleanTries, addTry } from './last-tries.js';
import {
  CHILDREN_KEY, CURRENT_KEY, MIGRATION_KEY, WELCOMED_KEY, LEGACY_KEYS, childKey, childPrefix, isChildsKey,
  cleanChildren, childById, currentOf, addChild, updateChild, removeChild, firstChild, migratedValue,
} from './children.js';

// ---------------------------------------------------------------------------
// Test mode (?debug=1&today=...): her real progress must never change while a
// parent pretends it is another day. useStore(testStore(localStorage)) makes
// every read and write in this file go through a store that reads her real data
// but writes every change to a separate key (TEST_PREFIX + the real key). Reads
// see the test copy once one exists. Leaving test mode shows her real data,
// untouched. Every function below takes the active store by default.

export const TEST_PREFIX = 'test.';

export function testStore(real, prefix = TEST_PREFIX) {
  return {
    getItem(key) {
      const test = real.getItem(prefix + key);
      return test !== null && test !== undefined ? test : real.getItem(key);
    },
    setItem(key, value) {
      real.setItem(prefix + key, value);
    },
    // Only the test copy goes; her real data is never removed in test mode.
    removeItem(key) {
      real.removeItem?.(prefix + key);
    },
  };
}

let active = null;
// The store every function here uses by default; null: the tablet's own localStorage.
export function useStore(store) {
  active = store;
}

// ---------------------------------------------------------------------------
// Children's profiles (Slice 8A). childStore(real, id) is a store where every
// personal key is child `id`'s own copy (td.stars -> td.child.c1.stars, see
// src/children.js childKey) and device settings (SHARED_KEYS) stay shared.
// useChild(id) makes every function here use that child's copy; useChild(null)
// goes back to the keys as they were before Slice 8A (only while the migration
// has not finished, see openProfiles).

export function childStore(real, id) {
  return {
    child: id,
    getItem: (key) => real.getItem(childKey(id, key)),
    setItem: (key, value) => real.setItem(childKey(id, key), value),
    removeItem: (key) => real.removeItem?.(childKey(id, key)),
  };
}

let child = null;
export function useChild(id) {
  child = id;
}
export const currentChild = () => child;
// The store under the children: localStorage, or test mode's store.
const baseStore = () => active ?? globalThis.localStorage;
const activeStore = () => (child ? childStore(baseStore(), child) : baseStore());

export const ATTEMPTS_KEY = 'td.attempts';
export const MAX_ATTEMPTS = 2000;

// Pure: the log with `entry` added, keeping only the newest `max` entries.
export function appendAttempt(list, entry, max = MAX_ATTEMPTS) {
  const out = [...list, entry];
  return out.length > max ? out.slice(out.length - max) : out;
}

export function readAttempts(store = activeStore()) {
  try {
    const list = JSON.parse(store.getItem(ATTEMPTS_KEY) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function logAttempt(entry, store = activeStore()) {
  try {
    const stamped = store.child ? { ...entry, child: store.child } : entry; // Slice 8A: whose attempt
    store.setItem(ATTEMPTS_KEY, JSON.stringify(appendAttempt(readAttempts(store), stamped)));
  } catch {
    // Storage full or blocked: carry on without logging.
  }
}

// ---------------------------------------------------------------------------
// Slice 5P: the stuck-screen safety net's log (src/rescue.js), a device key
// (children.js SHARED_KEYS): each time the app had to move her on by itself.
export const RESCUES_KEY = 'td.rescues';

export function readRescues(store = activeStore()) {
  try {
    return cleanRescues(JSON.parse(store.getItem(RESCUES_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

export function logRescue(entry, store = activeStore()) {
  try {
    const stamped = store.child ? { ...entry, child: store.child } : entry;
    store.setItem(RESCUES_KEY, JSON.stringify(addRescue(readRescues(store), stamped)));
  } catch {
    // Storage full or blocked: the rescue still happens.
  }
}

// The child's name, set by a parent on the setup page: { name, sayAs }: the
// name, and (optional) how the voice should say it. Since Slice 8A it is the
// playing child's (td.children). Before the migration has finished (no child
// chosen) it is the old td.profile, as before.
export const PROFILE_KEY = 'td.profile';
const MAX_NAME = 40;

// Pure: a clean profile from anything (missing fields become '').
export function cleanProfile(p) {
  const field = (v) => (typeof v === 'string' ? v.trim().slice(0, MAX_NAME) : '');
  return { name: field(p?.name), sayAs: field(p?.sayAs) };
}

export function readProfile(store = activeStore()) {
  try {
    if (store.child) return cleanProfile(childById(readChildren(store), store.child));
    return cleanProfile(JSON.parse(store.getItem(PROFILE_KEY) ?? '{}'));
  } catch {
    return cleanProfile(null);
  }
}

// Returns true when saved, false when storage is full or blocked. Only the name
// and how to say it change; renaming never resets anything here (setup.js does).
export function saveProfile(profile, store = activeStore()) {
  try {
    const clean = cleanProfile(profile);
    if (!store.child) {
      store.setItem(PROFILE_KEY, JSON.stringify(clean));
      return true;
    }
    const out = updateChild(readChildren(store), store.child, clean, { checkNames: false });
    return out.ok && saveChildren(out.state, store);
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// The children list (Slice 8A), shared by the whole device.

export function readChildren(store = activeStore()) {
  try {
    return cleanChildren(JSON.parse(store.getItem(CHILDREN_KEY) ?? 'null'));
  } catch {
    return cleanChildren(null);
  }
}

export function saveChildren(state, store = activeStore()) {
  try {
    store.setItem(CHILDREN_KEY, JSON.stringify(cleanChildren(state)));
    return true;
  } catch {
    return false;
  }
}

// The saved id of the child playing now (it may no longer be on the list).
export function readCurrent(store = activeStore()) {
  try {
    return store.getItem(CURRENT_KEY);
  } catch {
    return null;
  }
}

export function saveCurrent(id, store = activeStore()) {
  try {
    store.setItem(CURRENT_KEY, id);
    return true;
  } catch {
    return false;
  }
}

// Has a parent seen the children page since Slice 8A part 2? (Shared by the device.)
export function readWelcomed(store = activeStore()) {
  try {
    return store.getItem(WELCOMED_KEY) === 'yes';
  } catch {
    return true; // blocked storage: never trap the app on the children page
  }
}

export function saveWelcomed(store = activeStore()) {
  try {
    store.setItem(WELCOMED_KEY, 'yes');
    return true;
  } catch {
    return false;
  }
}

// A parent adds a child: { ok, child } or { ok: false, reason } (children.js addChild).
export function addChildProfile(fields, store = baseStore()) {
  const out = addChild(readChildren(store), fields);
  if (!out.ok) return out;
  return saveChildren(out.state, store) ? out : { ok: false, reason: 'storage' };
}

// A parent changes a child's name, picture or color. A changed name is a new
// word, so only that child's name book starts again (resetName).
// { ok, child, renamed } or { ok: false, reason }.
export function updateChildProfile(id, changes, { nameId = 'name', store = baseStore() } = {}) {
  const out = updateChild(readChildren(store), id, changes);
  if (!out.ok) return out;
  if (!saveChildren(out.state, store)) return { ok: false, reason: 'storage' };
  if (out.renamed) resetName(nameId, childStore(store, id));
  return out;
}

// Every key in a store, when it can list them (localStorage can); null otherwise.
function keysOf(store) {
  try {
    if (typeof store.key !== 'function' || !Number.isInteger(store.length)) return null;
    const keys = [];
    for (let i = 0; i < store.length; i++) keys.push(store.key(i));
    return keys.filter((k) => typeof k === 'string');
  } catch {
    return null;
  }
}

// A parent removes a child: off the list, and every one of that child's own
// keys (test-mode copies too) is deleted. Nobody else's progress is touched.
// Returns true when done.
export function removeChildProfile(id, store = baseStore()) {
  try {
    const state = readChildren(store);
    if (!childById(state, id)) return false;
    const keys = keysOf(store) ?? LEGACY_KEYS.map((k) => childKey(id, k));
    for (const key of keys) if (isChildsKey(key, id)) store.removeItem(key);
    const left = removeChild(state, id);
    saveChildren(left, store);
    if (readCurrent(store) === id) {
      const next = currentOf(left, null);
      if (next) saveCurrent(next, store); else store.removeItem(CURRENT_KEY);
    }
    return true;
  } catch {
    return false;
  }
}

// A parent clears one child's progress: every one of that child's own keys goes
// (test-mode copies too), so a new game's progress goes by itself. What stays: the child,
// what the parent set for them (CHILD_SETTINGS) and, unless keepDrawings is false, the
// saved drawings. Nobody else is touched. false when nothing could be cleared (test mode,
// where her real progress is never removed, or storage is blocked).
export function clearChildProgress(id, { keepDrawings = true, store = baseStore() } = {}) {
  try {
    const keys = keysOf(store);
    if (!keys || !childById(readChildren(store), id)) return false;
    const stays = (key) => CHILD_SETTINGS.some((k) => key.endsWith(childKey(id, k)))
      || (keepDrawings && /\.(papers|paper\.\d+)$/.test(key));
    const start = childStore(store, id).getItem(QUEST_START_KEY);
    for (const key of keys) if (isChildsKey(key, id) && !stays(key)) store.removeItem(key);
    // The mazes start again from the level the parent chose, not from Easy.
    if (start !== null) saveChildQuestStart(id, readChildQuestStart(id, store), store);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Backup and restore (src/backup.js, src/backup-view.js)

// Child `id`'s own keys and their text, without the td.child.<id>. in front.
function dataOf(id, store, keys) {
  const start = childPrefix(id);
  return Object.fromEntries(keys.filter((k) => k.startsWith(start)).map((k) => [k.slice(start.length), store.getItem(k)]));
}

// Every child on the device with all of their progress: [{ child, data }]. null when
// the store cannot list its keys (test mode) or is blocked: then there is no backup.
export function readBackupData(store = baseStore()) {
  try {
    const keys = keysOf(store);
    return keys && readChildren(store).list.map((c) => ({ child: c, data: dataOf(c.id, store, keys) }));
  } catch {
    return null;
  }
}

// Put children from a backup on this device. choices: [{ kid: { child, data }, into }]:
// into null adds the child under a new id; a child's id replaces that child's progress
// and look. Nobody else is touched, except that a child with no name and no progress (a
// new device's first run) makes room. All or nothing: when anything fails (storage
// full), everything is put back as it was. { ok } or { ok: false, reason: 'full' | 'missing' | 'storage' }.
export function restoreBackup(choices, store = baseStore()) {
  const keys = keysOf(store);
  if (!keys) return { ok: false, reason: 'storage' };
  const before = new Map([...keys.filter((k) => k.startsWith('td.child.')), CHILDREN_KEY, CURRENT_KEY].map((k) => [k, store.getItem(k)]));
  const written = new Set();
  const put = (key, value) => { written.add(key); store.setItem(key, value); };
  try {
    let state = readChildren(store);
    state = { ...state, list: state.list.filter((c) => c.name || keys.some((k) => k.startsWith(childPrefix(c.id)))) };
    const work = [];
    for (const { kid, into } of choices) {
      const { id: _, ...look } = kid.child;
      const out = into ? updateChild(state, into, look, { checkNames: false }) : addChild(state, look, { checkNames: false });
      if (!out.ok) return { ok: false, reason: out.reason };
      state = out.state;
      work.push([out.child.id, kid.data]);
    }
    // Old progress goes first, so there is room for the new.
    for (const [id] of work) for (const k of keys) if (k.startsWith(childPrefix(id))) store.removeItem(k);
    for (const [id, data] of work) {
      for (const [k, v] of Object.entries(forChild(data, id))) {
        put(childPrefix(id) + k, v);
        if (store.getItem(childPrefix(id) + k) !== v) throw new Error('not saved');
      }
    }
    put(CHILDREN_KEY, JSON.stringify(state));
    const now = currentOf(state, before.get(CURRENT_KEY));
    if (now) put(CURRENT_KEY, now);
    return { ok: true };
  } catch {
    try {
      for (const k of written) store.removeItem(k);
      for (const [k, v] of before) if (v !== null) store.setItem(k, v);
    } catch { /* it all fitted before, so it fits again */ }
    return { ok: false, reason: 'storage' };
  }
}

// ---------------------------------------------------------------------------
// The migration (Slice 8A part 1; src/children.js). Before Slice 8A every
// personal key was saved once, for one child. migrateProfiles copies each to
// the first child (named from td.profile), leaving the old keys untouched as a
// backup. Each copy is read back and compared with what it should hold, and
// only then is td.migration set to 'done'. If anything fails part way (the app
// closed, storage full), nothing is marked done and the next open runs it again
// from the old keys, which were never changed. Children added since are kept.
// Returns { ok, child }: ok true once done (now or before).

export function migrateProfiles(store = baseStore()) {
  try {
    if (store.getItem(MIGRATION_KEY) === 'done') return { ok: true, child: null };
    // An earlier run that stopped part way may have saved the list already.
    let state = readChildren(store);
    if (state.list.length === 0) {
      let old = null;
      try { old = JSON.parse(store.getItem(PROFILE_KEY) ?? 'null'); } catch { old = null; }
      state = firstChild(cleanProfile(old)).state;
    }
    const first = state.list[0].id;
    const copies = LEGACY_KEYS.map((key) => [childKey(first, key), migratedValue(key, store.getItem(key), first)]);
    for (const [key, value] of copies) if (value !== null) store.setItem(key, value);
    if (!saveChildren(state, store)) return { ok: false, child: null };
    if (readCurrent(store) === null) saveCurrent(first, store);
    // Check: every copy holds exactly what it should, and the list is saved.
    const same = copies.every(([key, value]) => value === null || store.getItem(key) === value);
    if (!same || !childById(readChildren(store), first)) return { ok: false, child: null };
    store.setItem(MIGRATION_KEY, 'done');
    return store.getItem(MIGRATION_KEY) === 'done' ? { ok: true, child: first } : { ok: false, child: null };
  } catch {
    return { ok: false, child: null };
  }
}

// At every start: run the migration if it is still due, then play as the saved
// child (or the first). If the migration could not finish, the app plays on
// the old keys as before, and tries again next time. Returns the child's id, or null.
export function openProfiles(store = baseStore()) {
  const { ok } = migrateProfiles(store);
  const id = ok ? currentOf(readChildren(store), readCurrent(store)) : null;
  if (id && readCurrent(store) !== id) saveCurrent(id, store);
  useChild(id);
  return id;
}

// A child chooses their tile: from now on everything is theirs.
export function chooseChild(id, store = baseStore()) {
  if (!childById(readChildren(store), id)) return false;
  saveCurrent(id, store);
  useChild(id);
  return true;
}

// ---------------------------------------------------------------------------
// The app shell (Slice 5A): the day of the last visit, the gold stars, the music.

export const LAST_VISIT_KEY = 'td.lastVisit'; // 'YYYY-MM-DD', set when she opens the door
export const STARS_KEY = 'td.stars';          // ids of the characters she completed
export const MUSIC_KEY = 'td.music';          // 'on' or 'off'
export const ROUNDS_KEY = 'td.rounds';        // { [character id]: { round, helped } }: practice she left mid-way

export function readLastVisit(store = activeStore()) {
  try {
    const day = store.getItem(LAST_VISIT_KEY);
    return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
  } catch {
    return null;
  }
}

export function saveLastVisit(day, store = activeStore()) {
  try {
    store.setItem(LAST_VISIT_KEY, day);
    return true;
  } catch {
    return false;
  }
}

export function readStars(store = activeStore()) {
  try {
    const list = JSON.parse(store.getItem(STARS_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

// Pure: the star list with `id` added once.
export const addStar = (list, id) => (list.includes(id) ? list : [...list, id]);

export function saveStar(id, store = activeStore()) {
  try {
    store.setItem(STARS_KEY, JSON.stringify(addStar(readStars(store), id)));
    return true;
  } catch {
    return false;
  }
}

// Slice 5Q: the "Add to Home Screen" line has shown on this device (shared, not per child).
export const HOME_NOTE_KEY = 'td.a2hsSeen';
export function readHomeNoteSeen(store = activeStore()) {
  try {
    return store.getItem(HOME_NOTE_KEY) === 'yes';
  } catch {
    return true; // storage unreadable: never nag
  }
}
export function saveHomeNoteSeen(store = activeStore()) {
  try {
    store.setItem(HOME_NOTE_KEY, 'yes');
    return true;
  } catch {
    return false;
  }
}

// Music is off until she (or a parent) turns it on.
export function readMusic(store = activeStore()) {
  try {
    return store.getItem(MUSIC_KEY) === 'on';
  } catch {
    return false;
  }
}

export function saveMusic(on, store = activeStore()) {
  try {
    store.setItem(MUSIC_KEY, on ? 'on' : 'off');
    return true;
  } catch {
    return false;
  }
}

// Practice rounds, per character. A character with no entry starts at round 1.
function readAllRounds(store) {
  try {
    const all = JSON.parse(store.getItem(ROUNDS_KEY) ?? '{}');
    return all && typeof all === 'object' && !Array.isArray(all) ? all : {};
  } catch {
    return {};
  }
}

export function readRounds(id, store = activeStore()) {
  const entry = readAllRounds(store)[id];
  return entry && typeof entry === 'object' ? entry : null;
}

export function saveRounds(id, { round, helped }, store = activeStore()) {
  try {
    const all = readAllRounds(store);
    all[id] = { round, helped: helped === true };
    store.setItem(ROUNDS_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

// The practice is finished: next time she starts again at round 1.
export function clearRounds(id, store = activeStore()) {
  try {
    const all = readAllRounds(store);
    delete all[id];
    store.setItem(ROUNDS_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

// The copy-it round's fading helper (Slice 5J part 2), per character:
// { [character id]: { level, passes, fails } } (src/progress.js startHelper).
export const HELPER_KEY = 'td.helper';

function readAllHelper(store) {
  try {
    const all = JSON.parse(store.getItem(HELPER_KEY) ?? '{}');
    return all && typeof all === 'object' && !Array.isArray(all) ? all : {};
  } catch {
    return {};
  }
}

// What was saved for one character, or null (startHelper cleans it).
export function readHelper(id, store = activeStore()) {
  const entry = readAllHelper(store)[id];
  return entry && typeof entry === 'object' ? entry : null;
}

export function saveHelper(id, { level, passes, fails }, store = activeStore()) {
  try {
    const all = readAllHelper(store);
    all[id] = { level, passes, fails };
    store.setItem(HELPER_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Her collection (Slice 5C): every find, newest last. { o } or { g, n, gold }.

export const FINDS_KEY = 'td.finds';

export function readFinds(store = activeStore()) {
  try {
    return cleanFinds(JSON.parse(store.getItem(FINDS_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

export function saveFind(entry, store = activeStore()) {
  try {
    store.setItem(FINDS_KEY, JSON.stringify(addFind(readFinds(store), entry)));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// The games book (Slice 5D): the games she has finished at least once (a gold
// star on their tile).

export const GAME_STARS_KEY = 'td.games';

export function readGameStars(store = activeStore()) {
  try {
    const list = JSON.parse(store.getItem(GAME_STARS_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveGameStar(id, store = activeStore()) {
  try {
    store.setItem(GAME_STARS_KEY, JSON.stringify(addStar(readGameStars(store), id)));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// The Drawing book (Slice 5E): the pictures she has finished ('L1:house',
// 'L3:castle-dragon', ...), each a gold star on its tile.

export const DRAW_STARS_KEY = 'td.drawings';

export function readDrawStars(store = activeStore()) {
  try {
    const list = JSON.parse(store.getItem(DRAW_STARS_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveDrawStar(id, store = activeStore()) {
  try {
    store.setItem(DRAW_STARS_KEY, JSON.stringify(addStar(readDrawStars(store), id)));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Her free drawings (src/my-drawings.js), per child: the list, oldest first, and
// each drawing under a key of its own, so a stroke rewrites only the one she is on.

export const PAPERS_KEY = 'td.papers';
export const paperKey = (id) => `td.paper.${id}`;

export function readPapers(store = activeStore()) {
  try { return cleanPapers(JSON.parse(store.getItem(PAPERS_KEY) ?? '[]')); } catch { return []; }
}

// One drawing, { h, strokes }; null when it is not there or cannot be read.
export function readPaper(id, store = activeStore()) {
  try { return unpackDrawing(store.getItem(paperKey(id)) ?? 'null'); } catch { return null; }
}

// Saves a drawing over number `id` (null: as a new one). Returns its number, or `id`
// when it could not be saved: then what was saved before is still there, and no older
// drawing was given up for it.
export function savePaper(id, drawing, store = activeStore()) {
  const text = packDrawing(drawing);
  if (text === null) return id;
  const put = placeDrawing(readPapers(store), id, text.length);
  try {
    store.setItem(paperKey(put.id), text);
    store.setItem(PAPERS_KEY, JSON.stringify(put.list));
    for (const old of put.gone) store.removeItem(paperKey(old));
    return put.id;
  } catch {
    return id;
  }
}

// ---------------------------------------------------------------------------
// The games book (Slice 5H): what the last play of each game showed, so the
// next play of that game never repeats it. { [game id]: [set keys] }, where a
// key names what one set (or board, or row) held (src/games.js setKey and friends).

export const LAST_PLAY_KEY = 'td.lastPlay';

export function readLastPlay(game, store = activeStore()) {
  try {
    const all = JSON.parse(store.getItem(LAST_PLAY_KEY) ?? '{}');
    const keys = all && typeof all === 'object' ? all[game] : null;
    return Array.isArray(keys) ? keys.filter((k) => typeof k === 'string') : [];
  } catch {
    return [];
  }
}

export function saveLastPlay(game, keys, store = activeStore()) {
  try {
    let all;
    try { all = JSON.parse(store.getItem(LAST_PLAY_KEY) ?? '{}'); } catch { all = null; }
    if (!all || typeof all !== 'object' || Array.isArray(all)) all = {};
    all[game] = keys.filter((k) => typeof k === 'string');
    store.setItem(LAST_PLAY_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Missing piece (Slice 5H): finished rounds per level, { [level]: count }. A
// level opens after 3 finished rounds of the one before (src/games.js missingLevelOpen).

export const MISSING_KEY = 'td.missing';

export function readMissingRounds(store = activeStore()) {
  try {
    const all = JSON.parse(store.getItem(MISSING_KEY) ?? '{}');
    if (!all || typeof all !== 'object' || Array.isArray(all)) return {};
    return Object.fromEntries(Object.entries(all).filter(([, n]) => Number.isInteger(n) && n >= 0));
  } catch {
    return {};
  }
}

export function addMissingRound(level, store = activeStore()) {
  try {
    const all = readMissingRounds(store);
    all[level] = (all[level] ?? 0) + 1;
    store.setItem(MISSING_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Memory (Slice 5N): finished boards per level, { [level]: count }, per child.
// A level opens after 2 finished boards (Slice 5R; was 3) of the one before (src/games.js memoryLevelOpen).

export const MEMORY_KEY = 'td.memory';

export function readMemoryBoards(store = activeStore()) {
  try {
    const all = JSON.parse(store.getItem(MEMORY_KEY) ?? '{}');
    if (!all || typeof all !== 'object' || Array.isArray(all)) return {};
    return Object.fromEntries(Object.entries(all).filter(([, n]) => Number.isInteger(n) && n >= 0));
  } catch {
    return {};
  }
}

export function addMemoryBoard(level, store = activeStore()) {
  try {
    const all = readMemoryBoards(store);
    all[level] = (all[level] ?? 0) + 1;
    store.setItem(MEMORY_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Finish the pattern: finished plays per level, { [level]: count }, per child.
// A level opens after 2 finished plays of the one before (src/pattern.js patternLevelOpen).

export const PATTERN_KEY = 'td.pattern';

export function readPatternPlays(store = activeStore()) {
  try {
    const all = JSON.parse(store.getItem(PATTERN_KEY) ?? '{}');
    if (!all || typeof all !== 'object' || Array.isArray(all)) return {};
    return Object.fromEntries(Object.entries(all).filter(([, n]) => Number.isInteger(n) && n >= 0));
  } catch {
    return {};
  }
}

export function addPatternPlay(level, store = activeStore()) {
  try {
    const all = readPatternPlays(store);
    all[level] = (all[level] ?? 0) + 1;
    store.setItem(PATTERN_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// A child's age, picked on the children page (src/ages.js): null until it is. It is only
// where her games start: a game with something saved never looks at it.

export function readAge(store = activeStore()) {
  try { return cleanAge(store.getItem(AGE_KEY)); } catch { return null; }
}
export const firstLevel = (game, store = activeStore()) => startLevel(game, readAge(store));

export const readChildAge = (id, store = baseStore()) => readAge(childStore(store, id));
// age: one of src/ages.js AGES, or null for none.
export function saveChildAge(id, age, store = baseStore()) {
  const mine = childStore(store, id);
  try {
    if (cleanAge(age) === null) mine.removeItem(AGE_KEY); else mine.setItem(AGE_KEY, String(age));
    return true;
  } catch {
    return false;
  }
}

// I spy: her level, the same in all seven places, and her good plays in a row at it, { level, good },
// per child (src/ispy-levels.js afterIspy says when it changes).
export const ISPY_KEY = 'td.ispy';

export function readIspy(store = activeStore()) {
  const start = firstLevel('ispy', store);
  try {
    return ispySaved(JSON.parse(store.getItem(ISPY_KEY) ?? 'null'), start);
  } catch {
    return ispySaved(null, start);
  }
}

export function saveIspy(saved, store = activeStore()) {
  try {
    store.setItem(ISPY_KEY, JSON.stringify(ispySaved(saved)));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// The seasons: her level, per child (src/seasons.js nextSeasonsLevel says when it changes).

export const SEASONS_KEY = 'td.seasons';

export function readSeasonsLevel(store = activeStore()) {
  try {
    return seasonsLevel(JSON.parse(store.getItem(SEASONS_KEY) ?? String(firstLevel('seasons', store))));
  } catch {
    return 1;
  }
}

export function saveSeasonsLevel(level, store = activeStore()) {
  try {
    store.setItem(SEASONS_KEY, JSON.stringify(seasonsLevel(level)));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// The weather: her level, per child (src/weather.js nextWeatherLevel says when it changes).

export const WEATHER_KEY = 'td.weather';

export function readWeatherLevel(store = activeStore()) {
  try {
    return weatherLevel(JSON.parse(store.getItem(WEATHER_KEY) ?? String(firstLevel('weather', store))));
  } catch {
    return 1;
  }
}

export function saveWeatherLevel(level, store = activeStore()) {
  try {
    store.setItem(WEATHER_KEY, JSON.stringify(weatherLevel(level)));
    return true;
  } catch {
    return false;
  }
}

// The days of the week: her level, per child (src/days.js nextDaysLevel says when it changes).

export const DAYS_KEY = 'td.days';

export function readDaysLevel(store = activeStore()) {
  try {
    return daysLevel(JSON.parse(store.getItem(DAYS_KEY) ?? String(firstLevel('days', store))));
  } catch {
    return 1;
  }
}

export function saveDaysLevel(level, store = activeStore()) {
  try {
    store.setItem(DAYS_KEY, JSON.stringify(daysLevel(level)));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Day and night: her level, per child (src/skies.js nextSkiesLevel says when it changes).

export const SKIES_KEY = 'td.skies';

export function readSkiesLevel(store = activeStore()) {
  try {
    return skiesLevel(JSON.parse(store.getItem(SKIES_KEY) ?? String(firstLevel('skies', store))));
  } catch {
    return 1;
  }
}

export function saveSkiesLevel(level, store = activeStore()) {
  try {
    store.setItem(SKIES_KEY, JSON.stringify(skiesLevel(level)));
    return true;
  } catch {
    return false;
  }
}

// What's missing?: her level, per child (src/gone.js nextGoneLevel says when it changes).

export const GONE_KEY = 'td.gone';

export function readGoneLevel(store = activeStore()) {
  try {
    return goneLevel(JSON.parse(store.getItem(GONE_KEY) ?? String(firstLevel('gone', store))));
  } catch {
    return 1;
  }
}

export function saveGoneLevel(level, store = activeStore()) {
  try {
    store.setItem(GONE_KEY, JSON.stringify(goneLevel(level)));
    return true;
  } catch {
    return false;
  }
}

// The flip books: the step that suits her now and the days she did well at it,
// { step, days }, per child (src/flip.js flipSaved, flipAfterPlay).

export const FLIP_KEY = 'td.flip';

export function readFlip(store = activeStore()) {
  try {
    return flipSaved(JSON.parse(store.getItem(FLIP_KEY) ?? 'null'));
  } catch {
    return flipSaved(null);
  }
}

export function saveFlip(saved, store = activeStore()) {
  try {
    store.setItem(FLIP_KEY, JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
}

// Big and small letters: her level, the letters she knows and those she missed last time,
// per child (src/cases.js casesSaved).

export const CASES_KEY = 'td.cases';

export function readCases(store = activeStore()) {
  try {
    return casesSaved(JSON.parse(store.getItem(CASES_KEY) ?? 'null') ?? { level: firstLevel('cases', store) });
  } catch {
    return casesSaved(null);
  }
}

export function saveCases(saved, store = activeStore()) {
  try {
    store.setItem(CASES_KEY, JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
}

// Telling the time: her level and the hours she missed last time, per child (src/telling.js tellingSaved).

export const TELLING_KEY = 'td.telling';

export function readTelling(store = activeStore()) {
  try {
    return tellingSaved(JSON.parse(store.getItem(TELLING_KEY) ?? 'null') ?? { level: firstLevel('telling', store) });
  } catch {
    return tellingSaved(null);
  }
}

export function saveTelling(saved, store = activeStore()) {
  try {
    store.setItem(TELLING_KEY, JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
}

// The Numbers page: her level in each activity, { [game]: 1..3 }, per child
// (src/numbers.js nextLevel says when it changes). One she has not played is not in it.

export const NUMBER_LEVELS_KEY = 'td.numbers';

export function readNumberLevels(store = activeStore()) {
  try {
    const all = JSON.parse(store.getItem(NUMBER_LEVELS_KEY) ?? '{}');
    if (!all || typeof all !== 'object' || Array.isArray(all)) return {};
    return Object.fromEntries(Object.entries(all).filter(([g, n]) => isNumberGame(g) && Number.isInteger(n) && n >= 1 && n <= NUMBERS.levels));
  } catch {
    return {};
  }
}

// Her level in one activity: one she has not played is at her first level (src/ages.js).
export const readNumberLevel = (game, store = activeStore()) => readNumberLevels(store)[game] ?? firstLevel(game, store);

export function saveNumberLevel(game, level, store = activeStore()) {
  try {
    store.setItem(NUMBER_LEVELS_KEY, JSON.stringify({ ...readNumberLevels(store), [game]: level }));
    return true;
  } catch {
    return false;
  }
}

// Match: her level in each of its five sets, { [game]: 1..3 }, per child (src/match-levels.js
// nextMatchLevel says when it changes). One she has not played is at her first level (src/ages.js).
export const MATCH_KEY = 'td.match';

export function readMatchLevels(store = activeStore()) {
  try {
    const all = JSON.parse(store.getItem(MATCH_KEY) ?? '{}');
    return Object.fromEntries(Object.entries(all ?? {}).filter(([g, n]) => MATCH_GAMES.includes(g) && matchLevelOk(n)));
  } catch {
    return {};
  }
}
export const readMatchLevel = (game, store = activeStore()) => readMatchLevels(store)[game] ?? firstLevel('match', store);

export function saveMatchLevel(game, level, store = activeStore()) {
  try {
    store.setItem(MATCH_KEY, JSON.stringify({ ...readMatchLevels(store), [game]: level }));
    return true;
  } catch {
    return false;
  }
}

// Sort it, Odd one out and the path page: her level in each of their sets, { [game]: 1..3 }, per child
// (src/game-levels.js nextGameLevel says when it changes). One she has not played is at her first level.
export const GAME_LEVELS_KEY = 'td.levels';

export function readGameLevels(store = activeStore()) {
  try {
    const all = JSON.parse(store.getItem(GAME_LEVELS_KEY) ?? '{}');
    return Object.fromEntries(Object.entries(all ?? {}).filter(([g, n]) => LEVEL_GAMES.includes(g) && gameLevelOk(n)));
  } catch {
    return {};
  }
}
export const readGameLevel = (game, store = activeStore()) => readGameLevels(store)[game] ?? firstLevel(kindOf(game), store);

export function saveGameLevel(game, level, store = activeStore()) {
  try {
    store.setItem(GAME_LEVELS_KEY, JSON.stringify({ ...readGameLevels(store), [game]: level }));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Reviews (Slice 5I): each letter's place in the 1, 3, 7, 21-day schedule and
// today's due letters (src/review.js), and the practice-more list that Slice 8's
// parent zone will show. A damaged or blocked storage reads as empty.

export const REVIEWS_KEY = 'td.reviews';
export const PRACTICE_MORE_KEY = 'td.practiceMore';

export function readReviews(store = activeStore()) {
  try {
    return cleanReviews(JSON.parse(store.getItem(REVIEWS_KEY) ?? 'null'));
  } catch {
    return cleanReviews(null);
  }
}

export function saveReviews(reviews, store = activeStore()) {
  try {
    store.setItem(REVIEWS_KEY, JSON.stringify(cleanReviews(reviews)));
    return true;
  } catch {
    return false;
  }
}

export function readPracticeMore(store = activeStore()) {
  try {
    return cleanPracticeMore(JSON.parse(store.getItem(PRACTICE_MORE_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

export function savePracticeMore(list, store = activeStore()) {
  try {
    store.setItem(PRACTICE_MORE_KEY, JSON.stringify(cleanPracticeMore(list)));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Her name (Slice 9C). Its practice is saved under one id (src/name.js NAME_ID)
// like any character's: rounds, helper, star, review and the practice-more list.
// Her name card on her shelf of finds (Slice 9C part 2): added, or moved to the
// newest place, each time she finishes her name. Returns true when saved.
export function saveNameCard(store = activeStore()) {
  try {
    store.setItem(FINDS_KEY, JSON.stringify(addNameCard(readFinds(store))));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Page stickers (Slice 5L part 2). td.pages: { [character id]: full practice
// pages done }. Practice pages never touch stars, reviews or helper levels.

export const PAGES_KEY = 'td.pages';

export function readPages(store = activeStore()) {
  try {
    return cleanPages(JSON.parse(store.getItem(PAGES_KEY) ?? '{}'));
  } catch {
    return {};
  }
}

// A full practice page for `id`: one more in td.pages, and its sticker moves to
// the newest place on her shelf of finds. Returns the new count (0 if not saved).
export function savePracticePage(id, store = activeStore()) {
  try {
    const pages = addPage(readPages(store), id);
    store.setItem(PAGES_KEY, JSON.stringify(pages));
    store.setItem(FINDS_KEY, JSON.stringify(addPageSticker(readFinds(store), id)));
    return pages[id];
  } catch {
    return 0;
  }
}

// A changed name is a new word: resetName clears all of that, so she starts it
// fresh. Returns true when everything was cleared.
export function resetName(id, store = activeStore()) {
  try {
    const stars = readStars(store);
    if (stars.includes(id)) store.setItem(STARS_KEY, JSON.stringify(stars.filter((s) => s !== id)));
    clearRounds(id, store);
    const helper = readAllHelper(store);
    if (Object.hasOwn(helper, id)) {
      delete helper[id];
      store.setItem(HELPER_KEY, JSON.stringify(helper));
    }
    const reviews = readReviews(store);
    const letters = { ...reviews.letters };
    delete letters[id];
    saveReviews({
      ...reviews,
      letters,
      graduated: reviews.graduated.filter((g) => g !== id),
      today: reviews.today ? { ...reviews.today, ids: reviews.today.ids.filter((x) => x !== id) } : null,
    }, store);
    savePracticeMore(readPracticeMore(store).filter((e) => e.id !== id), store);
    // The name card on her shelf of finds was for the old name, and so were
    // the name's practice pages (Slice 5L part 3): its page count and sticker.
    const finds = readFinds(store);
    const oldName = (e) => isNameCard(e) || (isPageSticker(e) && e.pg === id);
    if (finds.some(oldName)) store.setItem(FINDS_KEY, JSON.stringify(finds.filter((e) => !oldName(e))));
    const pages = readPages(store);
    if (Object.hasOwn(pages, id)) {
      delete pages[id];
      store.setItem(PAGES_KEY, JSON.stringify(pages));
    }
    const tries = readTries(store);
    if (tries[id]) {
      delete tries[id];
      store.setItem(TRIES_KEY, JSON.stringify(tries));
    }
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Slice 5K: round 3 moved to reviews. A practice saved part way through the
// old round 3 had already finished rounds 1 and 2, so it counts as finished:
// its gold star when no help was used, its review schedule (as any finished
// practice: due tomorrow), and for her name (nameId) the name card. Its saved
// round is then cleared, so this happens once; it runs at every start and finds
// nothing the next time. Stars, helper levels, reviews and the practice-more
// list she already has are kept. Returns the ids it finished.
export function finishOldPractices(today, { nameId = 'name', store = activeStore() } = {}) {
  const done = finishedEarlier(readAllRounds(store));
  for (const { id, helped } of done) {
    if (!helped) saveStar(id, store);
    if (id === nameId) saveNameCard(store);
    const out = recordPractice({ reviews: readReviews(store), list: readPracticeMore(store) }, id, { helped }, today);
    saveReviews(out.reviews, store);
    savePracticeMore(out.list, store);
    clearRounds(id, store);
  }
  return done.map((d) => d.id);
}

// ---------------------------------------------------------------------------
// Dot Detective (Slice 10F): finished plays per level, { [level]: count }, per
// child. A level opens after 3 finished plays of the one before (src/detective.js).

export const DETECTIVE_KEY = 'td.detective';

export function readDetectivePlays(store = activeStore()) {
  try {
    const all = JSON.parse(store.getItem(DETECTIVE_KEY) ?? '{}');
    if (!all || typeof all !== 'object' || Array.isArray(all)) return {};
    return Object.fromEntries(Object.entries(all).filter(([, n]) => Number.isInteger(n) && n >= 0));
  } catch {
    return {};
  }
}

export function addDetectivePlay(level, store = activeStore()) {
  try {
    const all = readDetectivePlays(store);
    all[level] = (all[level] ?? 0) + 1;
    store.setItem(DETECTIVE_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// "Unlock all levels" (Slice 5R): a parent's switch on the children page, per
// child (for an older cousin). Off unless saved as 'on'. When on, every level of
// every game is open for that child only (src/unlocks.js); her progress still counts.

export const UNLOCK_ALL_KEY = 'td.unlockAll';

export function readUnlockAll(store = activeStore()) {
  try {
    return store.getItem(UNLOCK_ALL_KEY) === 'on';
  } catch {
    return false;
  }
}

export function saveUnlockAll(on, store = activeStore()) {
  try {
    store.setItem(UNLOCK_ALL_KEY, on ? 'on' : 'off');
    return true;
  } catch {
    return false;
  }
}

// The children page sets the switch for one child, whoever is playing.
export const readChildUnlockAll = (id, store = baseStore()) => readUnlockAll(childStore(store, id));
export const saveChildUnlockAll = (id, on, store = baseStore()) => saveUnlockAll(on, childStore(store, id));

// ---------------------------------------------------------------------------
// PR F (F2): the kinds of game whose how-to-play demo she has seen (src/howto.js),
// per child: ['sort', 'match', ...]. The demo plays by itself only the first time.
export const HOWTO_KEY = 'td.howto';

export function readHowto(store = activeStore()) {
  try {
    const v = JSON.parse(store.getItem(HOWTO_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((k) => typeof k === 'string') : [];
  } catch {
    return [];
  }
}

export function saveHowto(kinds, store = activeStore()) {
  try {
    store.setItem(HOWTO_KEY, JSON.stringify(kinds.filter((k) => typeof k === 'string')));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// PR I: whether she has opened free drawing before, per child ('yes'): the first
// time, the crayon box starts open (src/paper.js).
export const DRAW_BOX_KEY = 'td.drawBox';
export function readDrawBoxSeen(store = activeStore()) {
  try { return store.getItem(DRAW_BOX_KEY) === 'yes'; } catch { return false; }
}
export function saveDrawBoxSeen(store = activeStore()) {
  try { store.setItem(DRAW_BOX_KEY, 'yes'); return true; } catch { return false; }
}

// ---------------------------------------------------------------------------
// The jungle adventure (src/quest.js cleanQuest), per child: where she is in it,
// so she can stop and carry on later, her friend, and her maze level.
export const QUEST_KEY = 'td.quest';
export function readQuest(store = activeStore()) {
  try { return cleanQuest(JSON.parse(store.getItem(QUEST_KEY) ?? 'null') ?? { level: firstLevel('quest', store) }); } catch { return cleanQuest(null); }
}
export function saveQuest(quest, store = activeStore()) {
  try { store.setItem(QUEST_KEY, JSON.stringify(cleanQuest(quest))); return true; } catch { return false; }
}
// The children page: the level one child starts from; her level now moves with her play.
// None chosen: her level now, which before her first maze is the one for her age.
export const QUEST_START_KEY = 'td.questStart';
export function readChildQuestStart(id, store = baseStore()) {
  const mine = childStore(store, id);
  try { const n = Number(mine.getItem(QUEST_START_KEY)); return QUEST_LEVELS.includes(n) ? n : readQuest(mine).level; } catch { return 1; }
}
export function saveChildQuestStart(id, level, store = baseStore()) {
  const mine = childStore(store, id);
  try { mine.setItem(QUEST_START_KEY, String(level)); } catch { return false; }
  return saveQuest(setLevel(readQuest(mine), level), mine);
}

// ---------------------------------------------------------------------------
// The play time limit (src/play-limit.js), per child: the minutes a day a parent allows
// (null: no limit, the start), and the time played today. `today`: the day now.
export const PLAY_LIMIT_KEY = 'td.playLimit';
export const PLAYED_KEY = 'td.played';
export function readPlayLimit(store = activeStore()) {
  try { return cleanLimit(store.getItem(PLAY_LIMIT_KEY)); } catch { return null; }
}
export function readPlayed(today, store = activeStore()) {
  try { return cleanPlayed(JSON.parse(store.getItem(PLAYED_KEY) ?? 'null'), today); } catch { return cleanPlayed(null, today); }
}
export function savePlayed(played, store = activeStore()) {
  try { store.setItem(PLAYED_KEY, JSON.stringify(played)); return true; } catch { return false; }
}
export const readChildPlayLimit = (id, store = baseStore()) => readPlayLimit(childStore(store, id));
export const readChildPlayed = (id, today, store = baseStore()) => readPlayed(today, childStore(store, id));
export function saveChildPlayLimit(id, minutes, store = baseStore()) {
  const mine = childStore(store, id);
  try {
    if (cleanLimit(minutes) === null) mine.removeItem(PLAY_LIMIT_KEY); else mine.setItem(PLAY_LIMIT_KEY, String(minutes));
    return true;
  } catch {
    return false;
  }
}

// What a parent sets for a child on the children page (src/child-settings.js):
// clearing that child's progress (clearChildProgress) leaves these alone.
// The play time limit and the time played today are among them: clearing gives no extra time.
export const CHILD_SETTINGS = [UNLOCK_ALL_KEY, QUEST_START_KEY, AGE_KEY, PLAY_LIMIT_KEY, PLAYED_KEY];

// ---------------------------------------------------------------------------
// The progress page (src/progress-report.js, src/progress-view.js), for a parent.
// How she last wrote each letter, per child (src/last-tries.js).
export const TRIES_KEY = 'td.tries';
export function readTries(store = activeStore()) {
  try { return cleanTries(JSON.parse(store.getItem(TRIES_KEY) ?? '{}')); } catch { return {}; }
}
// writing: { strokes, how, ok, why }. A full storage only means it cannot be watched again.
export function saveTry(id, writing, store = activeStore(), now = new Date()) {
  try {
    const tries = readTries(store);
    const next = addTry(tries, id, writing, now);
    if (next !== tries) store.setItem(TRIES_KEY, JSON.stringify(next));
    return next !== tries;
  } catch {
    return false;
  }
}

// Everything the progress page needs about child `id`. It only reads.
export function readReport(id, store = baseStore()) {
  const mine = childStore(store, id);
  return {
    stars: readStars(mine),
    games: readGameStars(mine),
    topics: { seasons: readSeasonsLevel(mine), weather: readWeatherLevel(mine) }, // more levels
    drawings: readDrawStars(mine),
    rounds: readAllRounds(mine),
    reviews: readReviews(mine),
    practiceMore: readPracticeMore(mine),
    pages: readPages(mine),
    attempts: readAttempts(mine),
    tries: readTries(mine),
    levels: { quest: readQuest(mine).level, cases: readCases(mine).level, telling: readTelling(mine).level, days: readDaysLevel(mine), skies: readSkiesLevel(mine), gone: readGoneLevel(mine) },
  };
}
