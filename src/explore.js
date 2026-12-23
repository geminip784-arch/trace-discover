// explore.js — pure functions only. No DOM, no storage, no audio.
// Explore by country (PR K): a country, one of its regions, one of the region's
// landmarks, and the landmark's three lines, one per tap. What there is to explore
// is data/explore/; the pictures and voice files that are there, data/explore/files.js.
//
// A landmark whose picture is missing is hidden, and so is a region or a country
// left with none: adding the picture is all it takes to show it.

import { COUNTRIES } from '../data/explore/countries.js';
import { TILE_FILES, VOICE_FILES } from '../data/explore/files.js';
import { isShort, leftRoom, rightRoom } from './render.js';

export const LINES = 3;
export const tileFile = (landmark) => `assets/art/landmarks/${landmark.tile}.webp`;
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

// ---- navigation (src/session.js navigate) ----
//   world      the country picker: { screen: 'world' }, only with two countries or more
//   regions    { screen: 'regions', country }
//   landmarks  { screen: 'landmarks', country, region }
//   landmark   { screen: 'landmark', country, region, landmark }
export const EXPLORE_SCREENS = ['world', 'regions', 'landmarks', 'landmark'];

// The globe: the country picker, or with one country straight to its regions. null: nothing to show.
export function exploreStart(shown = SHOWN) {
  if (!shown.length) return null;
  return shown.length === 1 ? { screen: 'regions', country: shown[0].id } : { screen: 'world' };
}

// A tapped tile: the screen it opens, or null (not a tile of this screen).
export function exploreOpen(state, id, shown = SHOWN) {
  const { screen, country, region } = state;
  if (screen === 'world') return countryOf(id, shown) ? { screen: 'regions', country: id } : null;
  if (screen === 'regions') return regionOf(country, id, shown) ? { screen: 'landmarks', country, region: id } : null;
  if (screen === 'landmarks') return landmarkOf(country, region, id, shown) ? { screen: 'landmark', country, region, landmark: id } : null;
  return null;
}

// Back: one step up; null at the top (the Explore room).
export function exploreBack({ screen, country, region }, shown = SHOWN) {
  if (screen === 'landmark') return { screen: 'landmarks', country, region };
  if (screen === 'landmarks') return { screen: 'regions', country };
  if (screen === 'regions' && shown.length > 1) return { screen: 'world' };
  return null;
}

// The tiles of a picker screen: [{ id, name, file }]. A country and a region show
// their first landmark's picture.
export function exploreTiles({ screen, country, region }, shown = SHOWN) {
  const tile = (x, landmark) => ({ id: x.id, name: x.name, file: tileFile(landmark) });
  if (screen === 'world') return shown.map((c) => tile(c, c.regions[0].landmarks[0]));
  if (screen === 'regions') return (countryOf(country, shown)?.regions ?? []).map((r) => tile(r, r.landmarks[0]));
  if (screen === 'landmarks') return (regionOf(country, region, shown)?.landmarks ?? []).map((l) => tile(l, l));
  return [];
}

// The line after line `i` (0 to 2): 1, 2, 3, then 1 again.
export const nextLine = (i, n = LINES) => (i + 1) % n;

// ---- layout ----
// One even set of square clay cards, a picture with its name under it, as big as
// fits between the button columns: 3 across for up to 6, 2 x 2 for 4; on a short
// screen (a phone held sideways) 4 or fewer stand in one row.
// Returns { cols, rows, side, font, lines, name, gap }, px: `side` the picture's
// side, `lines` the most lines a name takes, `name` the height kept for the names.
const CHAR = 0.56;  // a letter's width, in font sizes (Fredoka 600), on the safe side
const nameLines = (names, font, w) => (names.some((n) => n.length * CHAR * font > w) ? 2 : 1);
export function tileGrid(names, w, h) {
  const short = isShort(h);
  const n = Math.max(1, names.length);
  const cols = n <= 4 ? (short || n < 4 ? n : 2) : 3;
  const rows = Math.ceil(n / cols);
  const gap = short ? 10 : 20, edge = short ? 8 : 20;
  const font = short ? 14 : 20, pad = short ? 6 : 10;
  const roomW = w - leftRoom(h) - Math.max(rightRoom(h), edge) - (cols - 1) * gap;
  const roomH = h - 2 * edge - (rows - 1) * gap;
  const fit = (lines) => Math.floor(Math.min(roomW / cols, roomH / rows - lines * font * 1.2 - pad));
  let lines = 1, side = fit(1);
  if (nameLines(names, font, side - 16) > 1) { lines = 2; side = fit(2); }
  return { cols, rows, side, font, lines, name: Math.ceil(lines * font * 1.2 + pad), gap };
}
