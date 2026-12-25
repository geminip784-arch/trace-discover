// explore.js — pure functions only. No DOM, no storage, no audio.
// Explore by country (PR K; the world map and the globe: Explore slice 1): a continent, a country, one of its regions, one of the region's
// landmarks, and the landmark's three lines, one per tap. What there is to explore
// is data/explore/; the pictures and voice files that are there, data/explore/files.js.
//
// A landmark whose picture is missing is hidden, and so is a region or a country
// left with none: adding the picture is all it takes to show it.

import { COUNTRIES } from '../data/explore/countries.js';
import { TILE_FILES, VOICE_FILES } from '../data/explore/files.js';
import { isShort, leftRoom, rightRoom } from './render.js';
import { minTarget } from './rooms.js';

export const LINES = 3;
export const tileFile = (landmark) => `assets/art/landmarks/${landmark.tile}.webp`;
export const flagFile = (country) => `assets/flags/${country}.webp`;
export const voiceFile = (lineId) => `assets/voice/explore/${lineId}.mp3`;
const VOICES = new Set(VOICE_FILES);
export const hasVoice = (lineId, voices = VOICES) => voices.has(lineId);

// The countries as she can see them: only landmarks with a picture.
export function visibleCountries(countries = COUNTRIES, tiles = TILE_FILES) {
  const there = new Set(tiles);
  return countries.map((c) => ({
    ...c,
    regions: c.regions.map((r) => ({ ...r, landmarks: r.landmarks.filter((l) => there.has(l.tile)) })).filter((r) => r.landmarks.length),
  })).filter((c) => c.regions.length);
}
const SHOWN = visibleCountries();

export const countryOf = (id, shown = SHOWN) => shown.find((c) => c.id === id) ?? null;
export const regionOf = (country, id, shown = SHOWN) => countryOf(country, shown)?.regions.find((r) => r.id === id) ?? null;
export const landmarkOf = (country, region, id, shown = SHOWN) => regionOf(country, region, shown)?.landmarks.find((l) => l.id === id) ?? null;

// ---- the world map (the Explore room's board) ----
// A country stands on one continent of the clay map (`continent`: a WORLD_ART id,
// data/rooms.js). A continent is lit when it has a country to show; the others are quiet.
const countriesOn = (continent, shown) => shown.filter((c) => c.continent === continent);
export const litContinents = (shown = SHOWN) => [...new Set(shown.map((c) => c.continent))];

// ---- navigation (src/session.js navigate) ----
//   world      the world map (src/world-view.js): { screen: 'world' }
//   countries  a continent's countries: { screen: 'countries', continent }
//   regions    { screen: 'regions', country }
//   landmarks  { screen: 'landmarks', country, region }
//   landmark   { screen: 'landmark', country, region, landmark }, and surprise: true
//              when the globe opened it
// A picker with one thing on it is no choice: it is passed by, on the way in and
// on the way back. The map with one lit continent opens it by itself, so back
// passes the map too (it would only send her in again).
export const EXPLORE_SCREENS = ['world', 'countries', 'regions', 'landmarks', 'landmark'];

// The board: the world map. null: nothing to show.
export const exploreStart = (shown = SHOWN) => (shown.length ? { screen: 'world' } : null);

const intoCountry = (c) => (c.regions.length === 1 ? { screen: 'landmarks', country: c.id, region: c.regions[0].id } : { screen: 'regions', country: c.id });

// A tapped continent or tile: the screen it opens, or null (not one of this screen's, or a quiet continent).
export function exploreOpen(state, id, shown = SHOWN) {
  const { screen, country, region } = state;
  if (screen === 'world') {
    const there = countriesOn(id, shown);
    if (!there.length) return null;
    return there.length === 1 ? intoCountry(there[0]) : { screen: 'countries', continent: id };
  }
  if (screen === 'countries') {
    const c = countryOf(id, shown);
    return c?.continent === state.continent ? intoCountry(c) : null;
  }
  if (screen === 'regions') return regionOf(country, id, shown) ? { screen: 'landmarks', country, region: id } : null;
  if (screen === 'landmarks') return landmarkOf(country, region, id, shown) ? { screen: 'landmark', country, region, landmark: id } : null;
  return null;
}

// Back: one step up, past the pickers she never saw; null at the top (the Explore room).
export function exploreBack({ screen, country, region, surprise }, shown = SHOWN) {
  if (screen === 'landmark') return surprise ? null : { screen: 'landmarks', country, region };
  if (screen === 'world') return null;
  const c = countryOf(country, shown);
  if (screen === 'landmarks' && c?.regions.length > 1) return { screen: 'regions', country };
  if (screen !== 'countries' && c && countriesOn(c.continent, shown).length > 1) return { screen: 'countries', continent: c.continent };
  return litContinents(shown).length > 1 ? { screen: 'world' } : null;
}

// ---- the globe: a surprise place ----
// Any landmark there is, one she has not seen since the app opened while there is
// one (`seen`: a Set of landmark ids), and never the one she is on (`now`).
// rand: 0 to 1. Returns { country, region, landmark }, or null with nothing to show.
export function surprisePlace(seen = new Set(), now = null, rand = Math.random, shown = SHOWN) {
  const all = shown.flatMap((c) => c.regions.flatMap((r) => r.landmarks.map((l) => ({ country: c.id, region: r.id, landmark: l.id }))));
  const fresh = all.filter((p) => !seen.has(p.landmark));
  const others = all.filter((p) => p.landmark !== now);
  const from = fresh.length ? fresh : others.length ? others : all;
  return from[Math.min(from.length - 1, Math.floor(rand() * from.length))] ?? null;
}
// The screen of a surprise place (session.js), or null when there is no such landmark.
export function surpriseScreen(place, shown = SHOWN) {
  const { country, region, landmark } = place ?? {};
  return landmarkOf(country, region, landmark, shown) ? { screen: 'landmark', country, region, landmark, surprise: true } : null;
}

// The continent a screen is on, for the map behind it; null for a surprise (the room is behind it).
export const continentOf = ({ continent, country, surprise }, shown = SHOWN) => (surprise ? null : continent ?? countryOf(country, shown)?.continent ?? null);

// The tiles of a picker screen: [{ id, name, file }]. A country shows its flag, a region
// its first landmark's picture.
export function exploreTiles({ screen, continent, country, region }, shown = SHOWN) {
  const tile = (x, landmark) => ({ id: x.id, name: x.name, file: tileFile(landmark) });
  if (screen === 'countries') return countriesOn(continent, shown).map((c) => ({ id: c.id, name: c.name, file: flagFile(c.id) }));
  if (screen === 'regions') return (countryOf(country, shown)?.regions ?? []).map((r) => tile(r, r.landmarks[0]));
  if (screen === 'landmarks') return (regionOf(country, region, shown)?.landmarks ?? []).map((l) => tile(l, l));
  return [];
}

// The line after line `i` (0 to 2): 1, 2, 3, then 1 again.
export const nextLine = (i, n = LINES) => (i + 1) % n;

// ---- layout ----
// One even set of clay cards, a square picture with its name under it, as big as fits
// between the button columns, in the number of columns that makes them biggest (the
// fewest empty places when two are equal; a last row that is not full stands in the
// middle). Up to 3 stand in one row, 4 in two by two (on a short screen, a phone held
// sideways, in one row).
// The card (`card`, its width) is as wide as its picture, or wider when there is room and
// the picture is smaller than a tap target or than the longest word of a name.
// `flags`: the countries' cards. A flag is 3 wide to 2 high, with a larger name.
// Returns { cols, rows, side, tall, card, font, lines, name, gap }, px: `side` the picture's
// width and `tall` its height (the same but for a flag), `lines` the most lines a name takes, `name` the height kept for the names.
const CHAR = 0.56;  // a letter's width, in font sizes (Fredoka 600), on the safe side
function nameLines(names, font, w) {
  const most = Math.max(1, w / (CHAR * font)); // letters on a line
  return Math.max(...names.map((name) => {
    let lines = 1, at = 0;
    for (const word of name.split(' ')) {
      if (at && at + 1 + word.length > most) { lines++; at = word.length; } else at += (at ? 1 : 0) + word.length;
    }
    return lines;
  }));
}
export function tileGrid(names, w, h, { flags = false } = {}) {
  const short = isShort(h);
  const n = Math.max(1, names.length);
  const gap = short ? 10 : 20, edge = short ? 8 : 20;
  const font = flags ? (short ? (n > 8 ? 13 : 16) : 28) : short ? 14 : 20, shape = flags ? 2 / 3 : 1, pad = short ? 6 : 10;
  const min = minTarget(h), sides = short ? 12 : 16; // sides: a name's padding, index.html .ex-name
  const word = Math.ceil(Math.max(0, ...names.flatMap((name) => name.split(/[ -]/).map((x) => x.length))) * CHAR * font) + sides;
  const across = w - leftRoom(h) - Math.max(rightRoom(h), edge), down = h - 2 * edge;
  const layout = (cols) => {
    const rows = Math.ceil(n / cols);
    const place = Math.floor((across - (cols - 1) * gap) / cols); // the widest a card can be
    const roomH = (down - (rows - 1) * gap) / rows;
    const fit = (lines) => Math.floor(Math.min(place, (roomH - lines * font * 1.2 - pad) / shape));
    const cardOf = (side) => Math.max(side, Math.min(place, Math.max(min, word)));
    let lines = 1, side = fit(1);
    for (let need; (need = nameLines(names, font, cardOf(side) - sides)) > lines && lines < 3;) { lines = Math.min(3, need); side = fit(lines); }
    return { cols, rows, side, tall: Math.floor(side * shape), card: cardOf(side), font, lines, name: Math.ceil(lines * font * 1.2 + pad), gap };
  };
  if (n <= 4) return layout(short || n < 4 ? n : 2);
  // What must hold comes before size: a picture at all, a card big enough to tap, whole words.
  const faults = (g) => (g.side < min / 3 ? 4 : 0) + (g.card < min || g.tall + g.name < min ? 2 : 0) + (g.card < word ? 1 : 0);
  const better = (a, b) => faults(a) - faults(b) || b.side - a.side || a.cols * a.rows - b.cols * b.rows;
  return Array.from({ length: n }, (_, i) => layout(i + 1)).sort(better)[0];
}
