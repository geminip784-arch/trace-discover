// howto.js — pure functions only. No DOM, no storage, no audio.
// PR F (F2): every game shows how to play.
//   - The first time she opens a kind of game, Jugnu shows the action once
//     (the game's own showMe(), which never makes her move for her), while the
//     game's line (src/notes.js setNote) stays at the top for a grown-up to
//     read aloud. What each demo shows is HOWTO below.
//   - Every game screen has the round "?" button in the same place (index.html
//     #showme, its "?" picture on game screens): a tap shows the demo again.
//   - Every thing she has to recognize has its picture and a short word under
//     it (itemWord; the word shows on a cream clay label, at least 22 px).
// Which kinds she has seen is saved per child (td.howto, src/storage.js).

import { OBJECTS } from '../data/finds.js';
import { kindOf } from './games.js';
import { isNumberGame } from './numbers.js';

// The kinds of game that show how to play, and what Jugnu's demo shows in each.
export const HOWTO = {
  match: 'Jugnu draws a line from one card to its partner',
  path: 'Jugnu flies one animal along its road to its home',
  road: 'Jugnu flies along the road to its end (What does it eat: to the fork, and each food glows)',
  river: 'Jugnu flies over the lit stones to the next right one, and it glows',
  sort: 'Jugnu flies along the baskets as each shows what it takes, then lifts a thing in front of them all (never into the right one)',
  odd: 'Jugnu hops along all four cards as they show what to look at, and all four lift (never the odd one alone)',
  missing: 'Jugnu carries the right piece into its gap',
  'missing-turn': 'Jugnu turns the first piece that waits all the way round and lifts it in front of the shapes (never into a gap)',
  memory: 'Jugnu turns two cards that are the same, then turns them back',
  'memory-letters': 'Jugnu turns a letter and a picture that starts with it, then turns them back',
  ispy: 'Jugnu flies to one picture that starts with the letter, and it glows',
  flip: 'Jugnu flips each page that turns once and turns it back, then points at the tick (step 2: at the book, then along the pictures)',
  pattern: 'Jugnu hops along the row while each group lights up, stops at the empty spot, and all three cards lift (never the right one alone)',
  quest: 'Jugnu points at the two friends; in the maze he flies the first squares of the way',
  gone: 'Jugnu flies along the whole row before the cloth comes down; from the "?" the row comes back and he does it again (no card is pointed at)',
  days: 'The whole week rolls by once more, and Jugnu flies along the wagons (no card is pointed at)',
  skies: 'The whole day goes by once more, and Jugnu flies along the windows (no card is pointed at)',
  seasons: 'The whole year goes by once more, and Jugnu flies along the trees (no card is pointed at)',
  weather: 'The weather comes once more, stronger, or the whole row of it goes by again, and Jugnu watches (no card is pointed at)',
  detective: 'Jugnu points at the tile whose dots finish the letter (level 3: the right dots glow)',
  cases: 'Jugnu flies along the cards as each turns over and shows its own partner (never the right one alone)',
  telling: 'The short hand moves, then Jugnu flies round the clock from 1 to 12 as each number lights up (never the right one alone)',
  // The school's Numbers page: each activity its own. None of them shows the answer.
  'num-feed': 'One thing goes onto the plate and back, then the tick glows',
  'num-train': 'The numbers hop in order, past the empty place',
  'num-more': 'The things on the two plates hop in pairs, one from each',
  'num-ducks': 'The ducks hop one by one',
  'num-look': 'The fireflies light up again',
  'num-ten': 'The empty places glow one by one',
};
export const HOWTO_KINDS = Object.keys(HOWTO);

// The kind whose demo a game shows: 'detective-2' -> 'detective'; a Numbers activity is its own.
export function howtoKind(game) {
  if (isNumberGame(game)) return game;
  if (game === 'cases' || game === 'telling') return game;
  if (game === 'missing-5' || game === 'missing-6') return 'missing-turn'; // its pieces are turned first
  if (String(game).startsWith('detective')) return 'detective';
  if (String(game).startsWith('flip')) return 'flip';
  if (['days', 'skies', 'seasons', 'weather'].includes(game)) return game;
  const family = String(game).split('-')[0]; // on the path page, two more ways to play
  if (family === 'road' || family === 'river') return family;
  if (game === 'memory-5') return 'memory-letters'; // another rule than levels 1 to 4
  return kindOf(game);
}

// The demo plays by itself the first time she opens a kind: seen is the list of kinds she has seen.
export const firstTime = (seen, kind) => HOWTO_KINDS.includes(kind) && !seen.includes(kind);
export const markSeen = (seen, kind) => (seen.includes(kind) ? seen : [...seen, kind]);
// After the board has settled, the demo starts (ms).
export const HOWTO_DELAY_MS = 900;

// ---- the words under the pictures ----
const OBJECT_WORDS = new Map(OBJECTS.map((o) => [o.id, o.word]));
// Game things that are not find objects, and words that read better than their id.
export const GAME_WORDS = {
  tshirt: 'T-shirt', 'car-blue': 'blue car', 'party-hat': 'party hat', 'pink-heart': 'heart', living: 'living room',
  socks: 'socks', jeans: 'jeans', scarf: 'scarf', cap: 'cap', book: 'book', crayon: 'crayon', balloon: 'balloon',
  strawberry: 'strawberry', car: 'car', bee: 'bee', chick: 'chick', frog: 'frog', bird: 'bird', cow: 'cow',
  spider: 'spider', hive: 'hive', pond: 'pond', kennel: 'kennel', bowl: 'bowl', hutch: 'hutch', barn: 'barn',
  web: 'web', bed: 'bed', stove: 'stove', bathtub: 'bathtub', sofa: 'sofa', bedroom: 'bedroom', kitchen: 'kitchen',
  bathroom: 'bathroom', tree: 'tree', carrot: 'carrot', plum: 'plum', aubergine: 'aubergine', pig: 'pig',
  clock: 'clock', cookie: 'cookie', button: 'button', block: 'block', window: 'window', dice: 'dice', roof: 'roof',
  'quest-help': 'help', 'quest-walk': 'walk on',
  slice: 'slice', tent: 'tent', door: 'door', phone: 'phone', fridge: 'fridge',
  // The baskets of Sort it, by what they take.
  fruit: 'fruit', toys: 'toys', clothes: 'clothes', animals: 'animals', school: 'school',
  sky: 'they fly', water: 'they swim', land: 'they walk',
  // Colors and shapes.
  red: 'red', blue: 'blue', yellow: 'yellow', green: 'green', purple: 'purple', pink: 'pink', orange: 'orange',
  circle: 'circle', square: 'square', triangle: 'triangle', rectangle: 'rectangle',
};
const COLOR_WORDS = ['red', 'blue', 'yellow', 'green', 'purple', 'pink', 'orange'];

// A thing's short word: 'apple', 'red ball' (Odd one out's painted things), 'T-shirt'.
export function itemWord(id) {
  const key = String(id);
  if (GAME_WORDS[key]) return GAME_WORDS[key];
  if (OBJECT_WORDS.has(key)) return OBJECT_WORDS.get(key);
  const cut = key.lastIndexOf('-');
  if (cut > 0 && COLOR_WORDS.includes(key.slice(cut + 1))) return `${key.slice(cut + 1)} ${itemWord(key.slice(0, cut))}`;
  return key.replaceAll('-', ' ');
}

// The labels' type size (px): never smaller than this on any screen.
export const LABEL_MIN_PX = 22;

// Memory's demo: src/memory-rules.js.
export { memoryDemoPair } from './memory-rules.js';
