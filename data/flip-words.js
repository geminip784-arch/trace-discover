// data/flip-words.js — the flip books' words (src/flip.js), each with its picture under assets/art/.
// A word is a first, a middle and a last letter, each with its plain sound. The books, and every page that
// can flip, come from this list: a flip only ever makes a word that is here. So a new word is one line, in
// here and in the agreed list of tests/flip.test.js: real, child-safe, with a picture she can name.

export const FLIP_ART = {
  // a
  map: 'objects/map', tap: 'objects/tap', nap: 'jugnu/jugnu-sleep', cap: 'variants/cap-blue',
  pan: 'objects/pan', can: 'objects/can', man: 'objects/man', fan: 'objects/fan', van: 'objects/van',
  mat: 'objects/mat', cat: 'objects/cat', rat: 'objects/rat', hat: 'objects/hat', bat: 'objects/bat',
  bag: 'objects/bag',
  // e
  hen: 'objects/hen', net: 'objects/net', jet: 'objects/jet', bed: 'furniture/furniture-bed', pen: 'objects/pen', men: 'objects/men',
  // i
  pig: 'objects/pig', wig: 'objects/wig', pin: 'objects/pin', bin: 'objects/bin', zip: 'objects/zip', dig: 'objects/dig',
  // o
  pot: 'objects/pot', cot: 'objects/cot', dog: 'objects/dog', log: 'objects/log', box: 'objects/toybox-shut',
  fox: 'story/story-fox-1', dot: 'objects/dot', top: 'objects/top', mop: 'objects/mop',
  // u
  rug: 'objects/rug', bug: 'objects/insect', jug: 'objects/jug', sun: 'objects/sun', bun: 'objects/bun',
  nut: 'objects/nut', hut: 'objects/hut', bus: 'objects/bus', cup: 'objects/cup',
  run: 'objects/run', hug: 'objects/hug', cut: 'objects/cut',
};

// Letters that look or sound alike in each place of a word (first, middle, last): never two of them to
// choose between in one round.
export const FLIP_ALIKE = [['mn', 'fv', 'bp', 'bd'], ['ei'], ['mn', 'td', 'gk', 'bp', 'bd']];

// The first letters most phonics schemes teach first. While a child is new, her first rounds use them.
export const FLIP_EARLY = ['p', 't', 'n', 'm', 'c'];

// Step 5, sentences: "The cat is on the box". Who, and the places each can be in or on: every one of them
// has a scene (data/flip-scenes.js). Never an animal in the pot, the pan or the bin.
export const FLIP_WHO = ['cat', 'dog', 'pig', 'hen', 'rat'];
export const FLIP_PLACES = {
  in: ['box', 'bed', 'van', 'cot', 'hut'],
  on: ['box', 'bed', 'van', 'mat', 'rug', 'log'],
};
// Two places that look alike: never both to choose between.
export const FLIP_PLACES_ALIKE = [['mat', 'rug'], ['bed', 'cot']];
