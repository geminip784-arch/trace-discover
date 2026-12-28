// data/lesson-covers.js — the little lessons' books: how each one looks on the bookcase.
// Dev only: `npm run lesson-books` reads it and draws the books; the app reads what that writes
// (data/lesson-books.js). In the order of data/lessons.js, which is their order on the shelves.
//   color   the book's clay (two neighbours never share one)
//   who     the friend on its back; thing: the thing from the story, so that two books about one friend
//           are never taken for each other. Pictures under assets/art/.
//   tall    the book's height, as a share of the tallest: a shelf of real books is never level

export const CLAYS = {
  navy: '#4169B0', orange: '#DE8B3C', teal: '#3E8F8C', green: '#6A9A58', yellow: '#E5B440',
  sky: '#6FAFD0', purple: '#8064A8', pink: '#D77F97',
};

export const LESSON_COVERS = {
  'wolf-pup': { color: 'navy', who: 'story/story-wolf-pup-1', thing: 'lessons/lesson-berry-ice', tall: 1 },
  snake: { color: 'orange', who: 'story/story-snake-1', thing: 'lessons/lesson-bush', tall: 0.93 },
  tortoise: { color: 'yellow', who: 'story/story-tortoise-shell-2', thing: 'lessons/lesson-lantern', tall: 0.97 },
  rabbit: { color: 'green', who: 'story/story-rabbit-no-scarf-3', thing: 'lessons/lesson-scarf', tall: 0.9 },
  elephant: { color: 'pink', who: 'story/story-elephant-2', thing: 'lessons/lesson-duckling', tall: 1 },
  dragon: { color: 'sky', who: 'story/story-dragon-2', thing: 'lessons/lesson-bag', tall: 0.94 },
  lion: { color: 'purple', who: 'story/story-lion-3', thing: 'lessons/lesson-tower', tall: 0.98 },
  'dino-seed': { color: 'orange', who: 'story/story-dino-2', thing: 'lessons/lesson-pot-sprout', tall: 0.96 },
  'duck-cart': { color: 'teal', who: 'story/story-duck-1', thing: 'lessons/lesson-cart', tall: 1 },
  kite: { color: 'yellow', who: 'story/story-rabbit-1', thing: 'lessons/lesson-kite-patched', tall: 0.92 },
  'dino-dance': { color: 'navy', who: 'story/story-dino-5', thing: 'lessons/lesson-moon', tall: 0.98 },
  'red-drum': { color: 'green', who: 'story/story-duck-5', thing: 'lessons/lesson-drum', tall: 0.94 },
  lamb: { color: 'pink', who: 'story/story-lamb-1', thing: 'lessons/lesson-yellow-flower', tall: 1 },
};
