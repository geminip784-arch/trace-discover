// sort-things.js — what the newer Sort it sets are made of (src/sort-rules.js):
// Three baskets, Sort it again and Find the rule. Data only.
//
// Every thing is a clay picture, assets/art/objects/<id>.webp. For each: `color`,
// what it is at a glance (null: white, grey or many colors), and `kind`. An
// animal also has its home (where it moves: sky, water or land) and, where it is
// plain to a child, its size (big or small). `eat` and `shape` (round, or with
// corners) are for Find the rule. A thing is left out of a rule it could be
// argued about (the frog: water or land; the duck too; and no animal is
// ever "food" or "not food").

const animal = (color, home = null, size = null) => ({ kind: 'animals', color, home, size });
const food = (color, shape = null) => ({ kind: 'food', color, shape, eat: 'yes' });
const fruit = (color, shape = null) => ({ ...food(color, shape), kind: 'fruit' });
const thing = (kind, color, shape = null) => ({ kind, color, shape, eat: 'no' });

export const SORT_THINGS = {
  // animals
  elephant: animal(null, 'land', 'big'), giraffe: animal('yellow', 'land', 'big'), horse: animal('brown', 'land', 'big'),
  cow: animal(null, 'land', 'big'), lion: animal('orange', 'land', 'big'), tiger: animal('orange', 'land', 'big'),
  bear: animal('brown', 'land', 'big'), zebra: animal(null, 'land', 'big'), whale: animal('blue', 'water', 'big'),
  ant: animal('brown', 'land', 'small'), spider: animal('brown', 'land', 'small'), worm: animal('pink', null, 'small'),
  chick: animal('yellow', null, 'small'), bee: animal('yellow', 'sky', 'small'), butterfly: animal('purple', 'sky', 'small'),
  bird: animal('red', 'sky', 'small'), parrot: animal('green', 'sky'),
  fish: animal('orange', 'water'), octopus: animal('purple', 'water'), jellyfish: animal('pink', 'water'),
  dog: animal('brown', 'land'), cat: animal('orange', 'land'), rabbit: animal(null, 'land'), pig: animal('pink', 'land'),
  // food
  apple: fruit('red'), strawberry: fruit('red'), banana: fruit('yellow'), lemon: fruit('yellow'), mango: fruit('yellow'),
  grapes: fruit('purple'), plum: fruit('purple', 'round'), orange: fruit('orange', 'round'), pear: fruit('green'),
  cookie: food('brown', 'round'), cake: food(null), carrot: food('orange'), slice: food('yellow'), 'ice-cream': food('pink'),
  // things
  teddy: thing('toys', 'brown'), ball: thing('toys', null, 'round'), kite: thing('toys', null), yoyo: thing('toys', 'red'), balloon: thing('toys', 'red'),
  hat: thing('clothes', 'yellow'), scarf: thing('clothes', 'red'), jeans: thing('clothes', 'blue'), socks: thing('clothes', 'green'),
  frock: thing('clothes', 'pink'), tshirt: thing('clothes', 'yellow'),
  kettle: thing('kitchen', 'red'), jug: thing('kitchen', 'blue'), cup: thing('kitchen', 'blue'), spoon: thing('kitchen', null), fork: thing('kitchen', null),
  book: thing('school', 'blue', 'corners'), crayon: thing('school', 'red'), pencil: thing('school', 'yellow'), eraser: thing('school', 'pink'), scissors: thing('school', 'orange'),
  button: thing('other', 'purple', 'round'), clock: thing('other', 'red', 'round'),
  door: thing('other', 'brown', 'corners'), envelope: thing('other', null, 'corners'), gift: thing('other', 'orange', 'corners'),
  dice: thing('other', null, 'corners'), window: thing('other', null, 'corners'), fridge: thing('other', null, 'corners'),
  chair: thing('other', 'brown'), key: thing('other', 'yellow'), umbrella: thing('other', null), lamp: thing('other', null),
};

// Three baskets: the kinds of its first two boards, and what the third asks: how
// each animal gets about. Kinds in `apart` never meet (a crayon could be a toy).
export const SORT_KINDS = ['fruit', 'toys', 'clothes', 'animals', 'kitchen', 'school'];
export const SORT_APART = ['toys', 'school'];
export const SORT_HOMES = ['sky', 'water', 'land'];

// Find the rule: each rule is what tells its two baskets apart, a field above
// and two of its values. seeds: how many things each front shows (3 if not said). The first board's rule is one of the easy ones.
export const SORT_RULES = {
  easy: [
    { by: 'color', of: 'painted' }, // one color and another, on the same eight things
    { by: 'eat', values: ['yes', 'no'] },
    { by: 'kind', values: ['animals', 'clothes'] },
    { by: 'kind', values: ['fruit', 'kitchen'] },
  ],
  harder: [
    { by: 'size', values: ['big', 'small'] },
    { by: 'home', values: ['water', 'land'], seeds: 2 },
    { by: 'home', values: ['sky', 'land'], seeds: 2 },
    { by: 'shape', values: ['round', 'corners'] },
  ],
};
// The things made in four colors (assets/art/variants/<thing>-<color>.webp).
export const SORT_PAINTED = ['ball', 'balloon', 'cap', 'car', 'crayon', 'cup', 'sock', 'tshirt'];
export const SORT_COLORS = ['red', 'blue', 'yellow', 'green'];

// ---- levels 2 and 3 (src/sort-levels.js, src/odd-levels.js) ----
// Things whose clay is plainly one color (looked at on a sheet of them all): no stripes, no second
// color that is as big, and nothing between two colors, such as the lion or the mango.
export const PLAIN_COLORS = {
  red: ['apple', 'strawberry', 'yoyo', 'balloon', 'scarf', 'kettle', 'crayon', 'bird'],
  orange: ['orange', 'carrot', 'fish'],
  yellow: ['banana', 'lemon', 'chick', 'tshirt'],
  pink: ['pig', 'worm', 'jellyfish', 'frock', 'eraser'],
  purple: ['grapes', 'octopus', 'button'],
};
// Two colors that are near each other: the three's, then the odd one's.
export const NEAR_COLORS = [['red', 'pink'], ['pink', 'red'], ['red', 'orange'], ['orange', 'red'], ['orange', 'yellow'], ['yellow', 'orange'], ['pink', 'purple'], ['purple', 'pink']];
// What goes in a basket that shows two paints (data/match-levels.js MIXES); green also takes the painted things.
export const MIXED_THINGS = { orange: [...PLAIN_COLORS.orange, 'scissors'], purple: PLAIN_COLORS.purple, pink: PLAIN_COLORS.pink, green: ['pear', 'parrot', 'socks'] };
// Kinds that live close together. Never toys beside school things (SORT_APART).
export const CLOSE_TWO = [['kitchen', 'school'], ['clothes', 'kitchen'], ['clothes', 'school'], ['toys', 'clothes'], ['toys', 'kitchen']];
export const CLOSE_THREE = [['fruit', 'food', 'kitchen'], ['clothes', 'kitchen', 'school'], ['toys', 'clothes', 'kitchen']];
