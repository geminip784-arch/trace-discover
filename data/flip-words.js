// data/flip-words.js — the flip books (src/flip.js): each has one ending and a page for each first letter.
// Every page of a book must make a real, child-safe word with a picture she can name (tests/flip.test.js).
// A new page is one line here: its letter, and its picture under assets/.

const CLAY = 'assets/art/';

export const FLIP_BOOKS = [
  { end: 'ap', pages: { m: `${CLAY}objects/map.webp`, t: `${CLAY}objects/tap.webp`, n: `${CLAY}jugnu/jugnu-sleep.webp`, c: `${CLAY}variants/cap-blue.webp` } },
  { end: 'an', pages: { p: `${CLAY}objects/pan.webp`, c: `${CLAY}objects/can.webp`, m: `${CLAY}objects/man.webp`, f: `${CLAY}objects/fan.webp`, v: `${CLAY}objects/van.webp` } },
  { end: 'at', pages: { m: `${CLAY}objects/mat.webp`, c: `${CLAY}objects/cat.webp`, r: `${CLAY}objects/rat.webp`, h: `${CLAY}objects/hat.webp`, b: `${CLAY}objects/bat.webp` } },
  { end: 'ug', pages: { r: `${CLAY}objects/rug.webp`, b: `${CLAY}objects/insect.webp`, j: `${CLAY}objects/jug.webp` } },
];

// Letters that look or sound alike: never two of them to choose between in one round.
export const FLIP_ALIKE = ['mn', 'fv', 'bp', 'bd'];

// The first letters most phonics schemes teach first. While a child is new, her first rounds use them.
export const FLIP_EARLY = ['p', 't', 'n', 'm', 'c'];
