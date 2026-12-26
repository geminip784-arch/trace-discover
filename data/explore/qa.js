// data/explore/qa.js — Explore: Qatar. Every line is copied word for word from
// docs/explore-facts-qatar.md: change it there first, then here (tests/explore.test.js
// compares them). Ids and pictures: data/explore/lines.js.

import { landmark } from './lines.js';

export const QATAR = {
  id: 'qa',
  name: 'Qatar',
  continent: 'as', // where it stands on the world map (data/rooms.js WORLD_ART)
  regions: [
    {
      id: 'qatar',
      name: 'Qatar',
      landmarks: [
        landmark('qa-mia', 'Museum of Islamic Art, Doha',
          'The Museum of Islamic Art in Doha is full of beautiful things made in many different lands.',
          'It stands in the sea, on an island that people built just for the museum.',
          'The man who designed it got his big idea from a fountain at a very old mosque in Cairo, Egypt.'),
        landmark('qa-nmoq', 'National Museum of Qatar, Doha',
          'The National Museum of Qatar tells the story of Qatar, and it is shaped like a giant desert rose.',
          'A desert rose is not a flower. It is a bunch of crystals that looks like a rose, and it grows in salty, sandy places.',
          'At the heart of the museum is an old palace, where a ruler of Qatar once lived.'),
        landmark('qa-souq', 'Souq Waqif, Doha',
          'Souq Waqif is a busy market in the middle of Doha. It began more than a hundred years ago.',
          'Its roofs were rebuilt the old way, with wood, bamboo, clay and straw.',
          'There is even a special hospital here, where doctors take care of sick falcons!'),
        landmark('qa-aspire', 'Aspire Tower, Doha',
          'Aspire Tower in Doha is shaped like a giant torch, and it is also called The Torch.',
          'In 2006, it held a flame for a big sports event called the Asian Games.',
          'High up on the tower, a swimming pool sticks right out from the side!'),
      ],
    },
  ],
};
