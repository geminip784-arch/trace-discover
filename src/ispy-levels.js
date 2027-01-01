// ispy-levels.js — pure functions only. No DOM, no storage, no audio.
// I spy's levels. Level 1 is the game as it always was: one letter, six big tiles (src/finds.js
// letterScene, src/scene.js). Levels 2 and 3 happen in the whole painted place, among many more things:
//   2  one letter, up to three things to find
//   3  two letters at once, two things for each
// There the letter's card shows how many are left, never their shadows, so the shape gives nothing away.
// Every thing keeps its word, so the first letter can be seen: no letter's sound is needed.
// The level is each child's own, the same in all seven places (src/storage.js td.ispy), and she sees
// no level. Here: who is asked, what stands in the room and where. src/ispy-room.js puts it on screen.

import { OBJECTS, LOOKALIKES } from '../data/finds.js';
import { PAINTING, ISPY_ROOMS, AIR_THINGS, ANIMAL_PLACES } from '../data/ispy-rooms.js';
import { shuffle, objectsFor, inScenes, preferPlace, withoutLookalikes, WORD_TILES } from './finds.js';
import { sameSound } from './match-levels.js';
import { isShort } from './render.js';
import { shortColumn } from './rooms.js';

// things: how many stand in the place (fewer on a phone). letters, finds: what is asked.
// upAfter: good plays in a row that move her up. A good play has at most upAt slips; downAt or more move
// her down. A slip is a tap on a thing that is not asked for, or a tap on the "?".
export const ISPY = {
  levels: 3, upAfter: 2, upAt: 1, downAt: 4,
  things: 14, thingsShort: 10,
  ask: { 2: { letters: 1, finds: 3 }, 3: { letters: 2, finds: 2 } },
};

// ---- the level ----
// What is saved: { level, good: good plays in a row at it }. start: her first level (src/ages.js).
export function ispySaved(raw, start = 1) {
  const level = Number.isInteger(raw?.level) && raw.level >= 1 && raw.level <= ISPY.levels ? raw.level : start;
  const good = level === raw?.level && Number.isInteger(raw.good) && raw.good > 0 ? Math.min(raw.good, ISPY.upAfter - 1) : 0;
  return { level, good };
}
export function afterIspy({ level, good }, slips, I = ISPY) {
  if (slips >= I.downAt) return { level: Math.max(1, level - 1), good: 0 };
  if (slips > I.upAt) return { level, good: 0 };
  if (good + 1 < I.upAfter || level === I.levels) return { level, good: Math.min(good + 1, I.upAfter - 1) };
  return { level: level + 1, good: 0 };
}

// ---- who is asked ----
// The letters with two pictures or more (x has one, and only inside its word).
export const ISPY_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((l) => objectsFor(l, OBJECTS).length >= 2);
export const livesIn = (letter, place) => objectsFor(letter, OBJECTS).some((o) => o.places.includes(place));
const ENOUGH = 3; // with fewer of her own letters in a place, the others come too, or it would always be the same one

// n letters for a place: her starred ones with something that lives there, not those of her last play
// here (`last`) where there are others. Two together never sound alike (C, K and Q; G and J).
export function askLetters(place, n, stars = [], last = [], rand = Math.random) {
  const fits = ISPY_LETTERS.filter((l) => livesIn(l, place));
  const hers = new Set(stars.filter((s) => /^[A-Za-z]$/.test(s)).map((s) => s.toUpperCase()));
  const mine = fits.filter((l) => hers.has(l));
  const pool = mine.length >= ENOUGH ? mine : fits;
  const fresh = (list) => list.filter((l) => !last.includes(l));
  const out = [];
  for (const l of [...shuffle(fresh(pool), rand), ...shuffle(fresh(fits), rand), ...shuffle(fits, rand)]) {
    if (out.length < n && !out.includes(l) && !out.some((o) => sameSound(o.toLowerCase(), l.toLowerCase()))) out.push(l);
  }
  return out;
}

// ---- what stands there ----
// { place, level, asks: [{ letter, targets }], items }: `count` things, the asked ones (right: true) and
// others. No other thing starts with an asked letter or one that sounds like it, and no two look alike.
export function roomScene(place, level, { stars = [], last = [], count = ISPY.things, rand = Math.random } = {}) {
  const { letters, finds } = ISPY.ask[level];
  const asks = [];
  const taken = [];
  for (const letter of askLetters(place, letters, stars, last, rand)) {
    const targets = withoutLookalikes(preferPlace(objectsFor(letter, OBJECTS), place, Infinity, rand), taken, (o) => o.id, LOOKALIKES).slice(0, finds);
    taken.push(...targets.map((o) => o.id));
    asks.push({ letter, targets });
  }
  const clear = (o) => inScenes(o) && asks.every(({ letter: l }) => o.letter !== l && !sameSound(o.letter.toLowerCase(), l.toLowerCase()));
  const rest = OBJECTS.filter(clear);
  const own = shuffle(rest.filter((o) => o.places.includes(place)), rand);
  const away = rest.filter((o) => !o.places.includes(place));
  const [animals, things] = [shuffle(away.filter((o) => o.animal), rand), shuffle(away.filter((o) => !o.animal), rand)];
  const others = withoutLookalikes([...own, ...(ANIMAL_PLACES.includes(place) ? [...animals, ...things] : [...things, ...animals])], taken, (o) => o.id, LOOKALIKES)
    .slice(0, count - taken.length);
  const items = [...asks.flatMap((a) => a.targets).map((o) => ({ ...o, right: true })), ...others.map((o) => ({ ...o, right: false }))];
  return { place, level, asks, items: shuffle(items, rand) };
}

// ---- where they stand (CSS px) ----
// A thing is a box: its picture, `size` square at most, standing on its ground, and its word hanging
// under it. All things on one screen have one size. tag: her letter's card, as above the tiles of level 1.
// A box is never narrower than `wide`, however small the picture: a thing she can tap, with room for
// its word on one line.
// zoomCost: the painting comes nearer only where that makes the things bigger by this much (px per 1x of zoom).
export const ROOM_FIT = { max: 132, wide: 88, step: 2, gap: 8, label: 32, zooms: [1, 1.15, 1.3, 1.45, 1.6, 1.8], zoomCost: 25, pans: 16, bottom: 58 };
export const ROOM_FIT_SHORT = { ...ROOM_FIT, max: 100, wide: 76, gap: 4, label: 19, bottom: 38 };
const AIR_MOST = 3;

// The screen's free part: between the button columns, under the card and over the grown-up's line.
export function roomArea(w, h, t = WORD_TILES) {
  const short = isShort(h);
  const f = short ? ROOM_FIT_SHORT : ROOM_FIT;
  const tag = { y: t.top, h: Math.round(Math.min(t.tagMax, Math.max(t.tagMin, h * t.tag))) };
  const side = short ? shortColumn(h) : t.left;
  return { f, tag, x0: side, x1: w - side, y0: tag.y + tag.h + f.gap, y1: h - f.bottom };
}

// The parts of [x0, x1] that no box of `rows` covers between top and bottom.
function free(x0, x1, top, bottom, rows, gap) {
  let parts = [[x0, x1]];
  for (const r of rows) {
    if (r.bottom + gap <= top || r.top - gap >= bottom) continue;
    parts = parts.flatMap(([a, b]) => [[a, Math.min(b, r.x0 - gap)], [Math.max(a, r.x1 + gap), b]].filter(([c, d]) => d > c));
  }
  return parts;
}

// The rows of things at one size, with the painting at one place on the screen.
function rowsAt(room, area, fit, size, wide) {
  const { f } = area;
  const { s, x, y } = fit;
  const rows = [];
  const add = (base, from, to, kind) => {
    const [top, bottom] = [base - size, base + f.label];
    if (top < area.y0 || bottom > area.y1) return;
    for (const [a, b] of free(Math.max(area.x0, x + from * s), Math.min(area.x1, x + to * s), top, bottom, rows, f.gap)) {
      const holds = Math.floor((b - a + f.gap) / (wide + f.gap));
      if (holds > 0) rows.push({ kind, base, top, bottom, x0: a, x1: b, holds });
    }
  };
  for (const l of room.ledges) add(y + l.y * s, l.x0, l.x1, 'ledge');
  const { floor } = room;
  const low = Math.min(y + floor.y1 * s, area.y1 - f.label);
  const high = Math.max(y + floor.y0 * s, area.y0 + size);
  const step = size + f.label + f.gap;
  const n = low < high ? 0 : 1 + Math.floor((low - high) / step);
  // The lowest row on the ground first; the rows share the ground's depth.
  const apart = n > 1 ? Math.min((low - high) / (n - 1), step * 1.35) : 0;
  for (let i = 0; i < n; i++) add(low - i * apart, floor.x0, floor.x1, room.float ? 'float' : 'floor');
  if (room.air) {
    const base = Math.max(y + room.air.y0 * s, area.y0 + size);
    if (base <= y + room.air.y1 * s) add(base, room.air.x0, room.air.x1, 'air');
  }
  return rows;
}
const holdsOf = (rows, air) => rows.filter((r) => (r.kind === 'air') === air).reduce((n, r) => n + r.holds, 0);

// A number from 0 to 1 that is always the same for a place in the row, so turning the screen moves nothing about.
const wobble = (i) => { const v = Math.sin((i + 1) * 78.233) * 43758.5453; return v - Math.floor(v); };

// { fit: { s, x, y } (the painting), tag, size, label, slots }: n places to stand, `airs` of them (at most)
// in the sky. slot: { kind, x, y, w, h } (the box). null only when nothing fits at all.
export function roomLayout(place, w, h, n, airs = 0) {
  const room = ISPY_ROOMS[place];
  const area = roomArea(w, h);
  const { f, tag } = area;
  const wideAt = (size) => Math.max(size, f.wide);
  let best = null;
  for (const zoom of f.zooms) {
    const s = Math.max(w / PAINTING.w, h / PAINTING.h) * zoom;
    const over = PAINTING.h * s - h;
    for (let p = 0; p <= f.pans; p++) {
      const fit = { s, x: (w - PAINTING.w * s) / 2, y: -(over * p) / f.pans };
      for (let size = f.max; size >= 24; size -= f.step) {
        const score = size - (zoom - 1) * f.zoomCost;
        if (best && score <= best.score) break;
        const rows = rowsAt(room, area, fit, size, wideAt(size));
        const up = Math.min(airs, AIR_MOST, holdsOf(rows, true));
        if (holdsOf(rows, false) < n - up) continue;
        best = { score, fit, size, rows, up };
        break;
      }
      if (over < 1) break;
    }
  }
  if (!best) return null;
  const { fit, size, rows, up } = best;
  const wide = wideAt(size);
  // Each thing goes to the row that is the emptiest for its length.
  const counts = rows.map(() => 0);
  const fill = (air, many) => {
    for (let k = 0; k < many; k++) {
      let to = -1;
      rows.forEach((r, i) => {
        if ((r.kind === 'air') !== air || counts[i] >= r.holds) return;
        if (to < 0 || (counts[i] + 0.5) / r.holds < (counts[to] + 0.5) / rows[to].holds) to = i;
      });
      counts[to] += 1;
    }
  };
  fill(true, up);
  fill(false, n - up);
  const slots = [];
  rows.forEach((r, i) => {
    const cell = (r.x1 - r.x0) / counts[i];
    for (let k = 0; k < counts[i]; k++) {
      const spare = Math.max(0, cell - wide - f.gap);
      const cx = r.x0 + cell * (k + 0.5) + (wobble(slots.length) - 0.5) * spare * 0.7;
      slots.push({ kind: r.kind, x: cx - wide / 2, y: r.top, w: wide, h: size + f.label });
    }
  });
  return { fit, tag, size, label: f.label, slots };
}

// Which thing stands in which slot: sky things in the sky, as many as it has places for.
export const isAir = (o) => AIR_THINGS.includes(o.id);
export function seatThings(items, slots) {
  const sky = slots.map((s, i) => i).filter((i) => slots[i].kind === 'air');
  const ground = slots.map((s, i) => i).filter((i) => slots[i].kind !== 'air');
  return items.map((o) => slots[(isAir(o) && sky.length ? sky : ground).shift()]);
}

// A hint shows the idea, never a thing she is asked for: every word's first letter lights up in turn,
// left to right, the asked ones and the others alike. Returns the order, as indexes.
export const hintOrder = (slots, left) => [...left].sort((a, b) => slots[a].x - slots[b].x || slots[a].y - slots[b].y);
