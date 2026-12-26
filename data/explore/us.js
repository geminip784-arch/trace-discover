// data/explore/us.js — Explore: USA. Every line is copied word for word from
// docs/explore-facts-usa.md: change it there first, then here (tests/explore.test.js
// compares them). Ids and pictures: data/explore/lines.js.

import { landmark } from './lines.js';

export const USA = {
  id: 'us',
  name: 'USA',
  continent: 'na', // where it stands on the world map (data/rooms.js WORLD_ART)
  regions: [
    {
      id: 'usa',
      name: 'USA',
      landmarks: [
        landmark('us-golden', 'Golden Gate Bridge, San Francisco',
          'The Golden Gate Bridge is not gold at all. Its color is called International Orange!',
          'The bright color looks good with the land around it, and it helps people see the bridge in fog.',
          'The bridge hangs from two giant cables, and each one is made of more than 27,000 wires.'),
        landmark('us-grand', 'Grand Canyon',
          'The Grand Canyon is a giant valley with steep sides. In some places, it is more than a kilometer and a half deep!',
          'The Colorado River carved it out of the rock, little by little, over millions of years.',
          'The stripes are layers of rock, and some of the rock is nearly two billion years old!'),
        landmark('us-niagara', 'Niagara Falls',
          'Niagara Falls is three big waterfalls that the USA shares with Canada.',
          'The biggest one is called Horseshoe Falls. Can you see the curve, like a horse’s shoe?',
          'The falling water slowly wears the rock away, so the falls move back a tiny bit each year.'),
        landmark('us-faithful', 'Old Faithful, Yellowstone',
          'Old Faithful is a geyser. That is a place where hot water shoots up out of the ground.',
          'Deep down, hot rocks heat the water until it boils and bursts out.',
          'Old Faithful usually shoots hot water into the air every hour or two. People sit nearby and wait to see it!'),
      ],
    },
  ],
};
