// data/explore/br.js — Explore: Brazil. Every line is copied word for word from
// docs/explore-facts-brazil.md: change it there first, then here (tests/explore.test.js
// compares them). Ids and pictures: data/explore/lines.js.

import { landmark } from './lines.js';

export const BRAZIL = {
  id: 'br',
  name: 'Brazil',
  continent: 'sa', // where it stands on the world map (data/rooms.js WORLD_ART)
  regions: [
    {
      id: 'brazil',
      name: 'Brazil',
      landmarks: [
        landmark('br-amazon', 'Amazon Rainforest',
          'The Amazon is the biggest rainforest in the world, and more than half of it is in Brazil.',
          'About one in every ten kinds of living things we know lives here.',
          'Some dolphins in the Amazon River turn pink when they grow up!'),
        landmark('br-iguazu', 'Iguazu Falls',
          'Iguazu Falls is a giant group of waterfalls that Brazil shares with Argentina.',
          'There are so many waterfalls here! The number changes when the river rises and falls.',
          'The falling water makes clouds of spray, which help the green plants around it grow.'),
        landmark('br-sugarloaf', 'Sugarloaf Mountain, Rio de Janeiro',
          'Sugarloaf is a tall mountain of rock that rises beside the sea in the city of Rio de Janeiro.',
          'Long ago, sugar was sold in tall lumps called sugarloaves, and this mountain has the same shape.',
          'You can ride up in a cable car. It looks like a bubble with see-through sides, hanging high in the air!'),
        landmark('br-copacabana', 'Copacabana Beach, Rio de Janeiro',
          'Copacabana is a long, sandy beach in the city of Rio de Janeiro.',
          'The path beside it is made of black and white stones, in a pattern like waves.',
          'Teams from many countries have played in the Beach Soccer World Cup, right here on the sand!'),
      ],
    },
  ],
};
