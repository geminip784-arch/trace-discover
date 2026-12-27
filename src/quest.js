// quest.js — pure functions only. No DOM, no storage, no audio.
// The maze adventures ("Find the lost duck" and its sisters): their steps, their
// friends and how the level follows the child. Each one's place, animals and lines
// are in src/quest-worlds.js; src/quest-game.js plays them.

import { SORT } from './games.js';
import { shuffle } from './finds.js';
import { PACK_KINDS } from '../data/games.js';
import { WORLDS, QUEST_IDS, helpersOf } from './quest-worlds.js';

// The friends she can take along, and what each does in the maze (src/maze.js).
export const FRIENDS = ['dragon', 'rabbit'];

// The steps, in order. She can leave at any of them and carry on there later.
//   friend  who comes along?       lost    someone is lost (a picture)
//   search  the dark maze          found   they are found (a picture)
//   pack    one round of Sort it (only where the world packs)
//   home    the way home, letter by letter
//   back    going back to help the stuck animal (only if she walked past)
//   cheer   everyone is home (a picture)
export const STEPS = ['friend', 'lost', 'search', 'found', 'pack', 'home', 'back', 'cheer'];

export const QUEST_LEVELS = [1, 2, 3];
const EASY_PLAYS = 2; // plays in a row with no hint, then the level goes up

// A child's adventure, from anything saved. game: which maze (a save from before
// there were four is the duck's). stuck: who needs help in it. helped: true she
// helped them, false she walked past, null she has not met them (yet).
// level: her level now; easy: plays in a row with no hint; hints: this play's.
export function cleanQuest(v) {
  const q = v && typeof v === 'object' ? v : {};
  const game = QUEST_IDS.includes(q.game) ? q.game : QUEST_IDS[0];
  return {
    game,
    stuck: helpersOf(game).includes(q.stuck) ? q.stuck : helpersOf(game)[0],
    step: STEPS.includes(q.step) && (q.step === 'friend' || FRIENDS.includes(q.friend)) ? q.step : 'friend',
    friend: FRIENDS.includes(q.friend) ? q.friend : null,
    helped: typeof q.helped === 'boolean' ? q.helped : null,
    level: QUEST_LEVELS.includes(q.level) ? q.level : 1,
    easy: q.easy === 1 ? 1 : 0,
    hints: Number.isInteger(q.hints) && q.hints > 0 ? q.hints : 0,
  };
}

// The next step. Going back to help comes only if she did not help on the way.
export function nextStep(q) {
  if (q.step === 'cheer') return finishPlay(q);
  let step = STEPS[STEPS.indexOf(q.step) + 1];
  if (step === 'pack' && !WORLDS[q.game].pack) step = 'home';
  if (step === 'back' && q.helped === true) step = 'cheer';
  return { ...q, step };
}
// Someone else needs help than in the play before.
export function pickFriend(q, friend, rand = Math.random) {
  if (!FRIENDS.includes(friend)) return q;
  const others = helpersOf(q.game).filter((who) => who !== q.stuck);
  return { ...q, friend, stuck: others[Math.floor(rand() * others.length)], helped: null, hints: 0, step: 'lost' };
}

// She tapped a maze's picture: it always leads to a maze. She carries on in the
// maze she left, past any picture or packing in between; a story whose mazes are
// done, or another maze's story, starts from the top (her level and friend stay).
export function openQuest(q, game) {
  if (q.game !== game) return cleanQuest({ friend: q.friend, level: q.level, easy: q.easy, game });
  if (mazesDone(q)) return finishPlay(q);
  return { ...q, step: { lost: 'search', found: 'home', pack: 'home' }[q.step] ?? q.step };
}
export const mazesDone = (q) => q.step === 'back' || q.step === 'cheer';

// A finished play: harder after two plays with no hint, easier after one that
// needed a hint. The friend is remembered; the next play starts from the top.
export function finishPlay(q) {
  const easy = q.hints ? 0 : q.easy + 1;
  const up = easy >= EASY_PLAYS;
  const level = q.hints ? Math.max(1, q.level - 1) : up ? Math.min(3, q.level + 1) : q.level;
  return { game: q.game, stuck: q.stuck, step: 'friend', friend: q.friend, helped: null, hints: 0, level, easy: up ? 0 : easy };
}
// A grown-up sets where she starts (the children page): the level counts from there.
export const setLevel = (q, level) => (QUEST_LEVELS.includes(level) ? { ...q, level, easy: 0 } : q);

// ---- packing: one round of Sort it, two of the four kinds of things ----
export function packBoard(game, rand = Math.random) {
  const kinds = shuffle(PACK_KINDS, rand).slice(0, 2);
  const picked = kinds.flatMap((k, i) => {
    const things = shuffle(k.things, rand);
    return things.slice(0, SORT.perBasket).map((id) => ({ id, basket: i }));
  });
  return {
    game,
    baskets: kinds.map((k) => ({ id: k.id, sample: k.sample })),
    things: shuffle(picked, rand).map((t, spot) => ({ ...t, spot })),
  };
}
