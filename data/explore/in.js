// data/explore/in.js — Explore: India. Every line is copied word for word from
// docs/explore-facts-india.md: change it there first, then here (tests/explore.test.js
// compares them). Ids and pictures: data/explore/lines.js.

import { landmark } from './lines.js';

export const INDIA = {
  id: 'in',
  name: 'India',
  continent: 'as', // where it stands on the world map (data/rooms.js WORLD_ART)
  regions: [
    {
      id: 'india',
      name: 'India',
      landmarks: [
        landmark('in-taj', 'Taj Mahal, Agra',
          'The emperor Shah Jahan had the Taj Mahal built to remember his wife, Mumtaz Mahal.',
          'It is made of white marble, with colorful stones set into it like puzzle pieces.',
          'People think elephants helped to carry the heavy stone to build it!'),
        landmark('in-redfort', 'Red Fort, Delhi',
          'The Red Fort in Delhi was a home of the Mughal emperors. Shah Jahan had this one built too.',
          'It is called the Red Fort because its long walls are made of red sandstone.',
          'Long ago, water flowed through the palace along a little channel called the Stream of Paradise.'),
        landmark('in-kerala', 'Kerala backwaters',
          'The Kerala backwaters are lakes, rivers and canals that join together beside the sea.',
          'Boats like this once carried rice. Now some of them are floating houses for visitors.',
          'The wooden boards of the boat are tied together with rope made from coconuts!'),
        landmark('in-darjeeling', 'Darjeeling tea gardens',
          'In Darjeeling, tea grows on the green hillsides of the Himalaya mountains.',
          'People pick the tea by hand, mostly just the top two leaves and a bud.',
          'A little train called the Toy Train climbs up to Darjeeling with loops and zigzags.'),
      ],
    },
  ],
};
