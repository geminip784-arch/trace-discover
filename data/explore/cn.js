// data/explore/cn.js — Explore: China. Every line is copied word for word from
// docs/explore-facts-china.md: change it there first, then here (tests/explore.test.js
// compares them). Ids and pictures: data/explore/lines.js.

import { landmark } from './lines.js';

export const CHINA = {
  id: 'cn',
  name: 'China',
  continent: 'as', // where it stands on the world map (data/rooms.js WORLD_ART)
  regions: [
    {
      id: 'china',
      name: 'China',
      landmarks: [
        landmark('cn-wall', 'Great Wall of China',
          'The Great Wall of China is really many walls, built over hundreds and hundreds of years.',
          'It has tall watchtowers, and people sent messages along it with smoke and fire.',
          'In some parts of the Great Wall, builders mixed sticky rice into the paste that held the bricks together!'),
        landmark('cn-forbidden', 'Forbidden City, Beijing',
          'The Forbidden City is a huge palace in Beijing, where 24 emperors of China lived.',
          'Most of the roofs are yellow because yellow was a special color for the emperors of China.',
          'Forbidden means not allowed. Long ago most people could not go in, but today it is a museum.'),
        landmark('cn-li', 'Li River, Guilin',
          'The Li River winds between tall green hills near the city of Guilin.',
          'The hills are made of limestone. Over a very long time, rain wore some of the rock away and left these shapes.',
          'There is even a picture of this beautiful river on some of China’s paper money!'),
        landmark('cn-panda', 'Panda forests, Sichuan',
          'Wild giant pandas live in bamboo forests, high in the mountains of China.',
          'A panda spends at least 10 hours a day finding and eating bamboo.',
          'A newborn panda is tiny, about the size of a stick of butter.'),
      ],
    },
  ],
};
