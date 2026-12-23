// quest.js — pure functions only. No DOM, no storage, no audio.
// The jungle adventure "Find the lost duck": its steps, its friends, its lines
// and how the level follows the child. src/quest-game.js plays it.

import { SORT } from './games.js';
import { shuffle } from './finds.js';
import { PACK_KINDS } from '../data/games.js';

export const QUEST_ID = 'quest-duck';
export const QUEST_WORD = 'DUCK';

// The friends she can take along, and what each does in the maze (src/maze.js).
export const FRIENDS = ['dragon', 'rabbit'];

// The steps, in order. She can leave at any of them and carry on there later.
//   friend  who comes along?       lost    the duck is lost (a picture)
//   search  the dark jungle        found   the duck is found (a picture)
//   pack    one round of Sort it   home    the way home, D U C K
//   back    going back to help the tortoise (only if she walked past)
//   cheer   everyone is home (a picture)
export const STEPS = ['friend', 'lost', 'search', 'found', 'pack', 'home', 'back', 'cheer'];

export const QUEST_LEVELS = [1, 2, 3];
const EASY_PLAYS = 2; // plays in a row with no hint, then the level goes up

// A child's adventure, from anything saved. helped: true she helped the
// tortoise, false she walked past, null she has not met her (yet).
// level: her level now; easy: plays in a row with no hint; hints: this play's.
export function cleanQuest(v) {
  const q = v && typeof v === 'object' ? v : {};
  return {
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
  if (step === 'back' && q.helped === true) step = 'cheer';
  return { ...q, step };
}
export const pickFriend = (q, friend) => (FRIENDS.includes(friend) ? { ...q, friend, helped: null, hints: 0, step: 'lost' } : q);

// A finished play: harder after two plays with no hint, easier after one that
// needed a hint. The friend is remembered; the next play starts from the top.
export function finishPlay(q) {
  const easy = q.hints ? 0 : q.easy + 1;
  const up = easy >= EASY_PLAYS;
  const level = q.hints ? Math.max(1, q.level - 1) : up ? Math.min(3, q.level + 1) : q.level;
  return { step: 'friend', friend: q.friend, helped: null, hints: 0, level, easy: up ? 0 : easy };
}
// A grown-up sets where she starts (the children page): the level counts from there.
export const setLevel = (q, level) => (QUEST_LEVELS.includes(level) ? { ...q, level, easy: 0 } : q);

// ---- packing: one round of Sort it, two of the four kinds of things ----
export function packBoard(rand = Math.random) {
  const kinds = shuffle(PACK_KINDS, rand).slice(0, 2);
  const picked = kinds.flatMap((k, i) => {
    const things = shuffle(k.things, rand);
    return things.slice(0, SORT.perBasket).map((id) => ({ id, basket: i }));
  });
  return {
    game: QUEST_ID,
    baskets: kinds.map((k) => ({ id: k.id, sample: k.sample })),
    things: shuffle(picked, rand).map((t, spot) => ({ ...t, spot })),
  };
}

// ---- the lines, one at a time, for a grown-up to read aloud ----
// A list is one line in parts: a small phone, where it does not fit, shows them in turn.
export const QUEST_NOTES = {
  friend: 'Who comes with you?',
  lost: ['Little Duck is lost in the dark jungle.', 'Can you find her?'],
  dragon: ['Dragon puffs out a warm little light.', 'Slide your finger to find Duck.'],
  rabbit: ['Slide your finger to find Duck.', 'Tap Rabbit to hop over one hedge.'],
  meet: ['Tortoise is stuck on her back.', 'Will you stop and help?'],
  rock: 'Tap Tortoise to rock her back up.',
  thanks: ['“Thank you!” says Tortoise.', 'Now, where is Duck?'],
  found: ['“Quack! You found me!” says Duck.', '“Let’s pack and go home.”'],
  pack: ['Pack for the trip.', 'Drag each thing into its basket.'],
  home: ['Take Duck home.', 'Find D, U, C and K on the way.'],
  gate: ['Tortoise holds the gate open.', '“You helped me, so I came to help you.”'],
  back: ['You are home! Look, Tortoise is still stuck.', 'Let’s go and help her together.'],
  cheer: ['You are home!', 'Thank you for finding Little Duck.'],
  cheerToo: ['You are home! Tortoise came too!', 'Thank you for finding Little Duck.'],
};
