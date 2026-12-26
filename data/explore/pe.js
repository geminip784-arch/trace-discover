// data/explore/pe.js — Explore: Peru. Every line is copied word for word from
// docs/explore-facts-peru.md: change it there first, then here (tests/explore.test.js
// compares them). Ids and pictures: data/explore/lines.js.

import { landmark } from './lines.js';

export const PERU = {
  id: 'pe',
  name: 'Peru',
  continent: 'sa', // where it stands on the world map (data/rooms.js WORLD_ART)
  regions: [
    {
      id: 'peru',
      name: 'Peru',
      landmarks: [
        landmark('pe-machu', 'Machu Picchu',
          'The Inca people built Machu Picchu high in the mountains, more than 500 years ago.',
          'In its finest walls, the stones fit so well that nothing was needed to stick them together.',
          'People grew their food on giant steps cut into the mountain.'),
        landmark('pe-rainbow', 'Rainbow Mountain',
          'Rainbow Mountain has stripes of many colors. Its other name is Vinicunca.',
          'The colors come from different kinds of rock and clay. Red clay helps to make the pink stripes.',
          'Nobody painted this mountain! Its colorful stripes formed naturally over a very, very long time.'),
        landmark('pe-titicaca', 'Floating islands, Lake Titicaca',
          'On Lake Titicaca, the Uru people live on floating islands that they make themselves.',
          'The islands are made of tall water plants called reeds, and people keep adding new ones on top.',
          'They make boats and houses from the reeds too!'),
        landmark('pe-huacachina', 'Huacachina',
          'Huacachina is a little village around a small lake in the desert.',
          'A green place in a dry desert, where plants can grow, is called an oasis.',
          'The hills of sand around it are so big that people slide down them on boards!'),
      ],
    },
  ],
};
