// data/explore/jo.js — Explore: Jordan. Every line is copied word for word from
// docs/explore-facts-jordan.md: change it there first, then here (tests/explore.test.js
// compares them). Ids and pictures: data/explore/lines.js.

import { landmark } from './lines.js';

export const JORDAN = {
  id: 'jo',
  name: 'Jordan',
  continent: 'as', // where it stands on the world map (data/rooms.js WORLD_ART)
  regions: [
    {
      id: 'jordan',
      name: 'Jordan',
      landmarks: [
        landmark('jo-petra', 'Petra',
          'Petra is a very old city, and many of its buildings are carved right into rose-colored rock.',
          'The Nabataean people lived here. They made channels to catch and save water in the dry desert.',
          'This is called the Treasury. People once thought treasure was hidden in the stone pot at the top, but that is just a story!'),
        landmark('jo-rum', 'Wadi Rum',
          'Wadi Rum is a desert valley with tall rocky mountains. It is also called the Valley of the Moon.',
          'Long ago, people scratched pictures of people and camels into the rocks here.',
          'It looks so much like another planet that movies about Mars are filmed here.'),
        landmark('jo-deadsea', 'Dead Sea',
          'The Dead Sea is really a salty lake, and its shore is the lowest land on Earth.',
          'It is much saltier than the ocean, so fish cannot live in it.',
          'The salty water holds people up, so they float very easily!'),
        landmark('jo-jerash', 'Jerash',
          'Jerash is a very old city that grew rich when the Romans ruled here.',
          'This long street, with columns on both sides, ran right through the city.',
          'There are so many columns that people call it the City of a Thousand Columns.'),
      ],
    },
  ],
};
