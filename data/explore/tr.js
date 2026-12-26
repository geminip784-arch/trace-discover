// data/explore/tr.js — Explore: Türkiye. Every line is copied word for word from
// docs/explore-facts-turkiye.md: change it there first, then here (tests/explore.test.js
// compares them). Ids and pictures: data/explore/lines.js.

import { landmark } from './lines.js';

export const TURKIYE = {
  id: 'tr',
  name: 'Türkiye',
  continent: 'as', // where it stands on the world map (data/rooms.js WORLD_ART)
  regions: [
    {
      id: 'turkiye',
      name: 'Türkiye',
      landmarks: [
        landmark('tr-bluemosque', 'Blue Mosque, Istanbul',
          'The Blue Mosque in Istanbul was built for Sultan Ahmed, more than 400 years ago.',
          'People call it the Blue Mosque because there is so much blue inside.',
          'Inside are more than 20,000 tiles, and some have flowers, fruit and trees on them.'),
        landmark('tr-cappadocia', 'Cappadocia',
          'Cappadocia has tall, pointy rocks called fairy chimneys, and hot-air balloons often float over them at sunrise.',
          'Long ago, volcanoes covered this land with ash. The ash became soft rock, and wind and water carved it into shapes.',
          'The rock is so soft that people carved homes inside it, and some are still homes today.'),
        landmark('tr-pamukkale', 'Pamukkale',
          'The name Pamukkale means Cotton Castle, and its rocks are bright white, like cotton.',
          'Warm water flows down the hill and leaves white stone behind. Little by little, the stone makes steps and pools.',
          'Visitors may walk on only some of the white stone, and they take off their shoes to help protect it.'),
        landmark('tr-galata', 'Galata Tower, Istanbul',
          'Galata Tower in Istanbul was built more than 600 years ago, by people from Genoa, a city in Italy.',
          'Later, people kept watch from the tower to look out for fires.',
          'From the balcony near the top, you can see Istanbul all around you.'),
      ],
    },
  ],
};
