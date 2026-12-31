// backup.js — pure functions only. No DOM, no storage, no audio.
// The backup file a parent saves on the children page (src/backup-view.js shows it,
// src/storage.js readBackupData and restoreBackup read and write the device).
//
// The file holds every child on the device: the child's look (name, how to say it,
// animal, color) and all of their own keys, as saved (td.child.<id>.stars is 'stars').
// Every personal key is taken, not a list of them, so a new game's progress is in the
// backup by itself. Device settings (SHARED_KEYS) and voice clips are not in it.
//
// Its name ends in .txt, not .json: Chrome on Android shares .txt files and refuses .json.

import { cleanChild, MAX_CHILDREN } from './children.js';
import { nameOf } from './name.js';
import { cleanPapers } from './my-drawings.js';

export const BACKUP_APP = 'little-lanterns';
export const BACKUP_VERSION = 1;
export const MAX_FILE = 30e6; // bytes; localStorage holds far less

const pad = (n) => String(n).padStart(2, '0');
export const backupName = (now) => `little-lanterns-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.txt`;

// kids: [{ child, data: { [key without td.child.<id>.]: text } }], from readBackupData.
export function packBackup(kids, now) {
  return JSON.stringify({
    about: 'Little Lanterns backup. To use it: open the app, go to the children page, tap Restore a backup and choose this file. Do not change it.',
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    made: now.toISOString(),
    children: kids.map(({ child: { id, ...look }, data }) => ({ child: look, data })),
  });
}

// The file's text, checked: { ok, made, kids: [{ child, data }] }, or { ok: false, reason }:
// 'not-backup', 'newer' (saved by a later version of the app) or 'empty'.
export function unpackBackup(text) {
  let raw;
  try { raw = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { return { ok: false, reason: 'not-backup' }; }
  if (raw?.app !== BACKUP_APP || !Array.isArray(raw.children)) return { ok: false, reason: 'not-backup' };
  if (!(raw.version <= BACKUP_VERSION)) return { ok: false, reason: 'newer' };
  const kids = [];
  for (const k of raw.children.slice(0, MAX_CHILDREN)) {
    const child = cleanChild({ ...k?.child, id: 'c1' }); // the real id is the device's to give
    if (!child.name || !k.data || typeof k.data !== 'object') continue;
    const data = Object.fromEntries(Object.entries(k.data).filter(([key, v]) => /^[\w.-]+$/.test(key) && typeof v === 'string'));
    kids.push({ child, data });
  }
  return kids.length ? { ok: true, made: raw.made, kids } : { ok: false, reason: 'empty' };
}

// The attempt log carries the child's id in each entry: it becomes the id on this device.
export function forChild(data, id) {
  if (data.attempts === undefined) return data;
  try {
    const log = JSON.parse(data.attempts);
    if (!Array.isArray(log)) return data;
    return { ...data, attempts: JSON.stringify(log.map((e) => (e && typeof e === 'object' && !Array.isArray(e) ? { ...e, child: id } : e))) };
  } catch {
    return data;
  }
}

const list = (data, key) => {
  try { const l = JSON.parse(data[key]); return Array.isArray(l) ? l : []; } catch { return []; }
};

// What a parent compares: { stars, drawings, last } (last: the newest thing done, ISO text or null).
export function progressOf(data) {
  return {
    stars: ['stars', 'games', 'drawings'].reduce((n, k) => n + list(data, k).length, 0),
    drawings: cleanPapers(list(data, 'papers')).length,
    last: list(data, 'attempts').reduce((best, e) => (typeof e?.time === 'string' && !Number.isNaN(Date.parse(e.time)) && (!best || e.time > best) ? e.time : best), null),
  };
}

export const shortDay = (iso) => new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

const some = (n, thing) => (n === 0 ? `no ${thing}s` : `${n} ${thing}${n === 1 ? '' : 's'}`);
export function progressLine(data) {
  if (Object.keys(data).length === 0) return 'no progress yet';
  const p = progressOf(data);
  return [some(p.stars, 'star'), some(p.drawings, 'saved drawing'), ...(p.last ? [`last played ${shortDay(p.last)}`] : [])].join(', ');
}

const lower = (name) => name.trim().toLowerCase();
const sameName = (a, b) => lower(a) === lower(b) || (nameOf(a).ok && nameOf(b).ok && lower(nameOf(a).word) === lower(nameOf(b).word));
const sameData = (a, b) => {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k]);
};

// What a restore could do for each child in the file, against the children on the
// device (readBackupData): [{ kid, here, kind, use }]. kind: 'new' (nobody here has the
// name), 'same' (nothing to do) or 'clash' (both have progress under this name).
// use: the choice before the parent touches it. It never starts on losing progress.
export function planRestore(kids, device) {
  return kids.map((kid) => {
    const here = device.find((d) => sameName(d.child.name, kid.child.name)) ?? null;
    if (!here) return { kid, here, kind: 'new', use: true };
    if (sameData(forChild(kid.data, here.child.id), here.data)) return { kid, here, kind: 'same', use: false };
    return { kid, here, kind: 'clash', use: Object.keys(here.data).length === 0 };
  });
}

// The children whose progress on this device a restore of this plan would replace.
export const replaced = (plan) => plan.filter((p) => p.use && p.here && Object.keys(p.here.data).length > 0);
// Does everyone still fit? unused: children on the device with no name and no progress (they make room).
export const fits = (plan, device) =>
  device.filter((d) => d.child.name || Object.keys(d.data).length).length + plan.filter((p) => p.use && !p.here).length <= MAX_CHILDREN;
