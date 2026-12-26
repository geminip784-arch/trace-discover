// data/explore/fr.js — Explore: France. Every line is copied word for word from
// docs/explore-facts-france.md: change it there first, then here (tests/explore.test.js
// compares them). Ids and pictures: data/explore/lines.js.

import { landmark } from './lines.js';

export const FRANCE = {
  id: 'fr',
  name: 'France',
  continent: 'eu', // where it stands on the world map (data/rooms.js WORLD_ART)
  regions: [
    {
      id: 'france',
      name: 'France',
      landmarks: [
        landmark('fr-eiffel', 'Eiffel Tower, Paris',
          'The Eiffel Tower in Paris is made of iron. It was built for a big fair, more than 130 years ago.',
          'It gets a new coat of paint about every seven years, so that it does not rust.',
          'When the sun warms one side, the metal there swells a little, and the top leans away from the sun!'),
        landmark('fr-msm', 'Mont-Saint-Michel',
          'Mont-Saint-Michel is a small island with an old abbey, a home for monks, at the very top.',
          'The sea rises and falls around this island. Sometimes the water surrounds the whole island!',
          'Lots of people visit this island, but very few people live here.'),
        landmark('fr-lavender', 'Lavender fields, Provence',
          'In summer, fields in Provence turn purple with lavender flowers.',
          'Lavender smells lovely, so people use it to make perfume and soap.',
          'Bees visit the flowers and turn the sweet nectar into honey.'),
        landmark('fr-montblanc', 'Mont Blanc',
          'Mont Blanc is the highest mountain in the Alps, and its name means White Mountain.',
          'Its top is covered with ice and snow all year, even in summer.',
          'A glacier is a huge river of ice that moves very, very slowly. One here is called the Sea of Ice.'),
      ],
    },
  ],
};
