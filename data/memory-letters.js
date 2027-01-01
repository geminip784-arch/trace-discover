// data/memory-letters.js — for Memory's letters level (src/memory-rules.js lettersClash).
// Letters whose words can start with one sound: never two of a group on one board.
export const SAME_SOUND = ['CKQ', 'GJ'];

// Another word a child may well use for a picture, as the letters those words start with: that
// picture is never on a board with a card of one of those letters, so no right idea is a miss.

export const ALSO_CALLED = {
  alligator: 'C',        // crocodile
  ant: 'IB',             // insect, bug
  cup: 'MT',             // mug, teacup
  drum: 'T',             // tabla
  duck: 'B',             // bird
  flag: 'P',             // Pakistan
  frock: 'D',            // dress
  gift: 'PB',            // present, box
  hat: 'C',              // cap
  honey: 'JPB',          // jar, pot, bee
  horse: 'P',            // pony
  igloo: 'HS',           // house, snow
  ink: 'BP',             // bottle, pot
  insect: 'BL',          // bug, beetle, ladybug
  jellyfish: 'F',        // fish
  jug: 'PW',             // pitcher, water
  juice: 'GOD',          // glass, orange, drink
  kettle: 'TP',          // teapot, pot
  lamp: 'T',             // table lamp
  lunchbox: 'BT',        // box, tiffin
  milk: 'BG',            // bottle, glass
  nest: 'BE',            // bird, eggs
  net: 'B',              // butterfly net
  olive: 'G',            // grape
  parrot: 'B',           // bird
  queen: 'PL',           // princess, lady
  quilt: 'B',            // blanket
  rabbit: 'B',           // bunny
  teddy: 'B',            // bear
  tiger: 'C',            // cat
  tomato: 'A',           // apple
  umpire: 'MC',          // man, cricket
  van: 'CBT',            // car, bus, truck
  vase: 'FP',            // flowers, pot
  violin: 'G',           // guitar
  watch: 'CT',           // clock, time
  whale: 'F',            // fish
  worm: 'SC',            // snake, caterpillar
  yak: 'BCGO',           // bull, buffalo, cow, goat, ox
  yogurt: 'BC',          // bowl, cup
};
