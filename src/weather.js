// weather.js — pure functions only. No DOM, no storage, no audio.
// The weather, from the Explore room's everyday shelf. src/weather-game.js puts it on screen: a
// field where the sun shines, clouds come, it rains, it blows or it snows. First every weather goes by
// with its name; then there are questions, with never more than three cards. Four levels:
//   1  what is the weather now?
//   2  what goes with this weather? Something for Jugnu: an umbrella in the rain, a kite in the wind
//   3  three weathers go by, then the field is calm: which came first, and then?
//   4  the same with four
// The level is each child's own: up after a play with at most one slip, down after a play with many.
// A hint is the weather again (stronger, or the ones that went by), never which card is right.

import { shuffle } from './finds.js';
import { numbersFrame } from './numbers-layout.js';

export const WEATHER_GAME = 'weather';
export const WEATHERS = [
  { id: 'sunny', name: 'Sunny', art: 'sun' },
  { id: 'cloudy', name: 'Cloudy', art: 'weather-cloud' },
  { id: 'rainy', name: 'Rainy', art: 'weather-rain' },
  { id: 'windy', name: 'Windy', art: 'weather-wind' },
  { id: 'snowy', name: 'Snowy', art: 'weather-snow' },
];
const ALL = WEATHERS.map((_, i) => i);
const at = (id) => WEATHERS.findIndex((w) => w.id === id);
export const objectArt = (name) => `assets/art/objects/${name}.webp`;

// Level 2: the thing that goes with a weather, the line the grown-up reads, and the things that
// clearly do not go with it. One that a child could rightly argue for (an umbrella in the snow, a
// kite on a sunny day) is never beside it.
export const NEEDS = [
  { weather: at('sunny'), thing: 'hat', ask: 'The sun is out. What can Jugnu wear?', not: ['scarf', 'snowman'] },
  { weather: at('rainy'), thing: 'umbrella', ask: 'It is raining. What keeps Jugnu dry?', not: ['kite', 'ice-cream', 'glasses'] },
  { weather: at('windy'), thing: 'kite', ask: 'The wind blows. What can Jugnu fly?', not: ['snowman', 'ice-cream', 'glasses'] },
  { weather: at('snowy'), thing: 'scarf', ask: 'It is snowing. What keeps Jugnu warm?', not: ['kite', 'ice-cream', 'glasses'] },
  { weather: at('snowy'), thing: 'snowman', ask: 'So much snow! What can Jugnu build?', not: ['kite', 'ice-cream', 'glasses'] },
];
export const THING_NAMES = { hat: 'Sun hat', umbrella: 'Umbrella', kite: 'Kite', scarf: 'Scarf', snowman: 'Snowman', 'ice-cream': 'Ice cream', glasses: 'Glasses' };

// rounds: how many questions (levels 1 and 2) or rows of weather (3 and 4) make a play; row: how long a row is.
export const SKY = { levels: 4, choices: 3, rounds: { 1: 5, 2: 5, 3: 3, 4: 3 }, row: { 3: 3, 4: 4 }, upAt: 1, downAt: 5 };
export const weatherLevel = (raw) => (Number.isInteger(raw) && raw >= 1 && raw <= SKY.levels ? raw : 1);
export const nextWeatherLevel = (level, slips) => (slips >= SKY.downAt ? Math.max(1, level - 1) : slips <= SKY.upAt ? Math.min(SKY.levels, level + 1) : level);

// The cards for one place in a row: the right weather and others that are not in the row yet, so
// seeing what already stands there rules none out.
export const rowCards = (row, spot, rand = Math.random) => shuffle([row[spot], ...shuffle(ALL.filter((w) => !row.slice(0, spot + 1).includes(w)), rand).slice(0, SKY.choices - 1)], rand);

// A play: a list of rounds.
//   levels 1, 2: { level, weather, right, cards, ask? }: cards are weathers, or things' names (level 2)
//   levels 3, 4: { level, row: the weathers that go by }; its cards come from rowCards
export function weatherPlay(level, rand = Math.random) {
  if (level === 1) return shuffle(ALL, rand).map((w) => ({ level, weather: w, right: w, cards: shuffle([w, ...shuffle(ALL.filter((o) => o !== w), rand).slice(0, SKY.choices - 1)], rand) }));
  if (level === 2) {
    // The two in the snow never follow each other.
    let list = shuffle(NEEDS, rand);
    while (list.some((n, i) => i && n.weather === list[i - 1].weather)) list = [...list.slice(1), list[0]];
    return list.map((n) => ({ level, weather: n.weather, right: n.thing, ask: n.ask, cards: shuffle([n.thing, ...shuffle(n.not, rand).slice(0, SKY.choices - 1)], rand) }));
  }
  const rows = [];
  while (rows.length < SKY.rounds[level]) {
    const row = shuffle(ALL, rand).slice(0, SKY.row[level]);
    if (!rows.some((r) => r.row[0] === row[0])) rows.push({ level, row }); // each begins with another weather
  }
  return rows;
}

// The grown-up's line.
export const WEATHER_NOTE = 'All kinds of weather: say the names together';
export const WEATHER_DONE = 'Look outside together: what is the weather today?';
export const WATCH_NOTE = 'Watch what the weather does, and remember it';
export const weatherNote = ({ level, ask }) => (level === 1 ? 'What is the weather now?' : level === 2 ? ask : 'What came first, and what came then?');

// ---- where things stand, in CSS px ----
// stage: the strip between the dots and the cards, where the row's places or Jugnu stand.
export function weatherLayout(w, h, { rounds = 5, places = 0 } = {}) {
  const { short, room } = numbersFrame(w, h);
  const word = short ? { h: 20, size: 14 } : { h: 34, size: 22 };
  const top = short ? 54 : 126;
  const foot = short ? 6 : 24;
  const gap = short ? 8 : 24;
  const mid = room.x + room.w / 2;
  const box = (x, y, bw, bh = bw) => ({ x, y, w: bw, h: bh });
  const cardH = Math.min(short ? 150 : 250, (h - top - foot) * 0.56);
  const cardW = Math.min(Math.max(cardH * 0.95, short ? 92 : 140), room.w / 3 - gap);
  const cardY = h - foot - cardH;
  const cardGap = short ? 18 : 44;
  const stage = box(room.x, top, room.w, cardY - top - gap);
  const pad = short ? 5 : 12;
  const size = places ? Math.min(stage.h - 2 * pad, short ? 90 : 150, (room.w - 2 * pad) / places - pad) : 0;
  const pitch = size + pad * (short ? 2 : 1.5);
  const plank = box(mid - (places * pitch) / 2 - pad, stage.y + (stage.h - size) / 2 - pad, places * pitch + 2 * pad, size + 2 * pad);
  const r = short ? 6 : 11;
  const dot = short ? 20 : 36;
  const buddy = Math.min(stage.h, short ? 84 : 170);
  return {
    short, word, stage, plank,
    places: Array.from({ length: places }, (_, i) => box(mid + (i - (places - 1) / 2) * pitch - size / 2, plank.y + pad, size)),
    cards: [-1, 0, 1].map((k) => box(mid + k * (cardW + cardGap) - cardW / 2, cardY, cardW, cardH)),
    dots: Array.from({ length: rounds }, (_, i) => box(mid + (i - (rounds - 1) / 2) * dot - r, (short ? 43 : 102) - r, 2 * r)),
    jugnu: box(mid - buddy / 2, stage.y + (stage.h - buddy) / 2, buddy),
    gift: box(mid + buddy * 0.45, stage.y + (stage.h - buddy) / 2, buddy),
  };
}
