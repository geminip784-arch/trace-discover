// data/explore/eg.js — Explore: Egypt. Every line is copied word for word from
// docs/explore-facts-egypt.md: change it there first, then here (tests/explore.test.js
// compares them). Ids and pictures: data/explore/lines.js.

import { landmark } from './lines.js';

export const EGYPT = {
  id: 'eg',
  name: 'Egypt',
  continent: 'af', // where it stands on the world map (data/rooms.js WORLD_ART)
  regions: [
    {
      id: 'egypt',
      name: 'Egypt',
      landmarks: [
        landmark('eg-giza', 'Pyramids of Giza',
          'The pyramids of Giza were built about 4,500 years ago, as resting places for kings called pharaohs.',
          'The biggest one is made of about two million blocks of stone, and boats on the Nile helped bring them.',
          'The two biggest pyramids once had smooth stone on the outside. One still has some near the top. Can you find it?'),
        landmark('eg-nile', 'River Nile',
          'The Nile is one of the longest rivers in the world, and it runs right through Egypt’s desert.',
          'Every year the river used to flood and leave behind rich mud, which is very good for growing food.',
          'Wooden sailboats called feluccas sail here. The wind fills their big sails and pushes them along.'),
        landmark('eg-azhar', 'Al-Azhar Mosque, Cairo',
          'Al-Azhar Mosque in Cairo is more than a thousand years old.',
          'Mosques often have tall towers called minarets. One here has two tops instead of one!',
          'Students have come here to learn for hundreds and hundreds of years.'),
        landmark('eg-redsea', 'Red Sea reefs',
          'Beside Egypt’s dry desert is the Red Sea, with colorful coral reefs under the water.',
          'More than a thousand kinds of fish live in the Red Sea, and some of them live nowhere else.',
          'The Red Sea clownfish hides in a stinging animal called a sea anemone, but the stings do not hurt it.'),
      ],
    },
  ],
};
