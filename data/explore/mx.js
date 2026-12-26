// data/explore/mx.js — Explore: Mexico. Every line is copied word for word from
// docs/explore-facts-mexico.md: change it there first, then here (tests/explore.test.js
// compares them). Ids and pictures: data/explore/lines.js.

import { landmark } from './lines.js';

export const MEXICO = {
  id: 'mx',
  name: 'Mexico',
  continent: 'na', // where it stands on the world map (data/rooms.js WORLD_ART)
  regions: [
    {
      id: 'mexico',
      name: 'Mexico',
      landmarks: [
        landmark('mx-chichen', 'Chichen Itza',
          'The Maya people built this pyramid at Chichen Itza about a thousand years ago.',
          'It has stairs on all four sides. Add the step at the very top, and you may get 365, like the days in a year.',
          'On some days in spring and fall, the shadows look like a snake crawling down the stairs!'),
        landmark('mx-cenote', 'Cenotes, Yucatán',
          'A cenote is a deep, natural pool. It is made when rock falls in and shows the water under the ground.',
          'Rainwater travels through the ground and fills these natural pools. Their water is often very clear.',
          'Much of the water here flows underground. Long ago, Maya people collected water from these natural pools.'),
        landmark('mx-tulum', 'Tulum',
          'Tulum is an old Maya city on a cliff above the sea.',
          'On the side away from the sea, a stone wall taller than a grown-up went around the city.',
          'One building here may have worked like a lighthouse, helping boats find a safe way to shore.'),
        landmark('mx-copper', 'Copper Canyon',
          'A canyon is a deep valley with steep sides. Copper Canyon is made up of many canyons joined together.',
          'It got its name from the green, coppery color of its walls.',
          'The Rarámuri people, who live here, are famous for running very, very far.'),
      ],
    },
  ],
};
