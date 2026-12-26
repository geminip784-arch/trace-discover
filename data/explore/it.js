// data/explore/it.js — Explore: Italy. Every line is copied word for word from
// docs/explore-facts-italy.md: change it there first, then here (tests/explore.test.js
// compares them). Ids and pictures: data/explore/lines.js.

import { landmark } from './lines.js';

export const ITALY = {
  id: 'it',
  name: 'Italy',
  continent: 'eu', // where it stands on the world map (data/rooms.js WORLD_ART)
  regions: [
    {
      id: 'italy',
      name: 'Italy',
      landmarks: [
        landmark('it-colosseum', 'Colosseum, Rome',
          'The Colosseum in Rome is almost 2,000 years old, and huge crowds came here to watch shows.',
          'The Colosseum had 80 entrances. Most had numbers to help people find their way inside.',
          'Sailors used ropes to stretch huge pieces of cloth above the seats to give people shade.'),
        landmark('it-pisa', 'Leaning Tower of Pisa',
          'This tower in the city of Pisa is a bell tower, and it really does lean to one side!',
          'The ground under it was too soft, so it began to lean while people were still building it.',
          'It has seven bells, and each one has its own musical note.'),
        landmark('it-venice', 'Venice',
          'Venice is a city built on more than a hundred little islands.',
          'In the old city there are no cars. People walk or go by boat, and even the buses are boats!',
          'Many old buildings in Venice stand on wooden posts pushed deep into the ground.'),
        landmark('it-trecime', 'Tre Cime, Dolomites',
          'Tre Cime means Three Peaks. They stand side by side in mountains called the Dolomites.',
          'Long, long ago there was a warm sea here. Corals and other sea creatures helped to make these rocks.',
          'When the sun rises or sets, the pale Dolomites can glow warm red.'),
      ],
    },
  ],
};
