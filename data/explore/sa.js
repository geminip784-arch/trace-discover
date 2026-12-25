// data/explore/sa.js — Explore: Saudi Arabia. Every line is copied word for word from
// docs/explore-facts-saudi-arabia.md: change it there first, then here (tests/explore.test.js
// compares them). Ids and pictures: data/explore/lines.js.

import { landmark } from './lines.js';

export const SAUDI_ARABIA = {
  id: 'sa',
  name: 'Saudi Arabia',
  continent: 'as', // where it stands on the world map (data/rooms.js WORLD_ART)
  regions: [
    {
      id: 'saudi-arabia',
      name: 'Saudi Arabia',
      landmarks: [
        landmark('sa-elephant', 'Elephant Rock, AlUla',
          'This giant rock in AlUla looks like an elephant with its trunk touching the ground.',
          'Nobody carved this elephant. Wind, sand and rain slowly shaped the rock over millions of years.',
          'In Arabic it is called Jabal AlFil, which means Elephant Mountain.'),
        landmark('sa-edge', 'Edge of the World, near Riyadh',
          'From the top of these cliffs outside Riyadh, you can see so far that people call it the Edge of the World.',
          'Millions of years ago, this dry land was covered by a shallow sea.',
          'You can still find fossils here: the stony shapes of corals and clams that lived in that old sea.'),
        landmark('sa-masmak', 'Masmak Fort, Riyadh',
          'Masmak is an old fort in Riyadh, made of clay and mud bricks. Today it is a museum.',
          'It has thick walls, and a round watchtower at each of its four corners.',
          'The big wooden gate has a tiny door in the middle, just big enough for one person at a time.'),
        landmark('sa-balad', 'Al-Balad, Jeddah',
          'Long ago, many Muslims arrived by ship in Jeddah, on their way to the holy city of Makkah.',
          'Many old houses here have walls made of coral stone, which came from the Red Sea.',
          'These wooden windows are called roshan. They let the breeze in, and people inside can look out without being seen.'),
      ],
    },
  ],
};
