// data/explore/au.js — Explore: Australia. Every line is copied word for word from
// docs/explore-facts-australia.md: change it there first, then here (tests/explore.test.js
// compares them). Ids and pictures: data/explore/lines.js.

import { landmark } from './lines.js';

export const AUSTRALIA = {
  id: 'au',
  name: 'Australia',
  continent: 'oc', // where it stands on the world map (data/rooms.js WORLD_ART)
  regions: [
    {
      id: 'australia-famous',
      name: 'Famous places',
      landmarks: [
        landmark('au-opera', 'Sydney Opera House',
          'The Sydney Opera House stands right beside the water, and people go there to see shows.',
          'Its big white roofs are covered with more than a million tiles!',
          'Each roof is shaped like a piece of one giant ball, like pieces of peel from the same orange.'),
        landmark('au-uluru', 'Uluru',
          'Uluru is one huge rock in the dry middle of Australia, and most of it is hidden under the ground.',
          'It looks red because there is iron in the rock, and the iron has rusted.',
          'Uluru is a very special place for the Anangu people, so visitors look at it but do not climb it.'),
        landmark('au-reef', 'Great Barrier Reef',
          'The Great Barrier Reef is the biggest group of coral reefs in the world, under the sea beside Australia.',
          'It was built by billions of tiny living things called coral polyps.',
          'The reef is so big that it can be seen from space!'),
        landmark('au-bridge', 'Sydney Harbour Bridge',
          'The Sydney Harbour Bridge is a giant steel arch, and trains, cars, bikes and people all cross it.',
          'People call it the Coathanger. Can you see why?',
          'On hot days the metal gets a little bigger, and the top of the arch can rise by about the length of a pencil.'),
      ],
    },
    {
      id: 'australia-wild',
      name: 'Wild places',
      landmarks: [
        landmark('au-apostles', 'Twelve Apostles',
          'The Twelve Apostles are tall towers of rock that stand in the sea.',
          'The sea made caves in the cliffs, the caves became arches, and when the arches fell, the towers were left.',
          'They are called twelve, but if you go there and count, you will find fewer than twelve!'),
        landmark('au-daintree', 'Daintree Rainforest',
          'The Daintree is a rainforest that is much, much older than the Amazon.',
          'Here you can find rainforest, white sandy beaches and coral reefs, all close together.',
          'A big bird called the cassowary lives here. It cannot fly, and the father looks after the chicks all by himself.'),
        landmark('au-sisters', 'Three Sisters, Blue Mountains',
          'The Three Sisters are three tall rocks that stand side by side in the Blue Mountains.',
          'Over a very, very long time, the rock was slowly worn away and left these shapes.',
          'These mountains look blue from far away. The gum trees help make the air look blue.'),
        landmark('au-outback', 'The outback',
          'The outback is a huge, wild part of Australia where very few people live.',
          'Red kangaroos live here, and a big one can jump more than 7 meters in one leap!',
          'A new baby kangaroo is only a few centimeters long. It drinks milk and grows in its mother’s pouch.'),
      ],
    },
  ],
};
