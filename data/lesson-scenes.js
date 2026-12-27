// The pictures of the little lessons: LESSON_SCENES[lesson id] is its ten pages, in order.
// A page: { scene, up?, night?, rain?, things: [{ art, x, w, floor, flip?, turn?, air?, glow?, behind? }] }
//   scene, art   a picture file under assets/art/
//   x            the thing's middle, floor: where it stands, w: its width; all in % of the picture's
//                box (x and w of its width, floor of its height, from the top)
//   up           a place whose ground is low (the river, the shop) moves up by this % of its height
//   night        the place is dark; the things keep their colours
//   rain         it is raining
//   flip         it faces the other way; turn: tipped over, in degrees round its middle
//   air          nothing under it: no shadow (a moon, a kite, a thing on a shelf); glow: it shines
//   behind       it stands behind what FRONTS has for the place
// Things are drawn in order, the last in front. Keep them between 18 and 82 across, with their floor at
// 66 or less (on a page that moves up, 66 + up at most): the screen's edges crop the picture, and the words cover its bottom.
// A lesson with no pages here is not on the shelf (src/lessons.js lessonsReady).

// What stands in front of a thing marked `behind`, traced on the place's own picture (a CSS polygon): the farm's gate.
export const FRONTS = {
  'backdrops/scene-farm-gate.webp': 'polygon(68.40% 53.55%, 68.66% 53.02%, 70.49% 53.02%, 70.73% 53.70%, 70.73% 56.48%, 70.92% 56.64%, 71.53% 55.25%, 72.57% 53.95%, 74.31% 52.31%, 75.87% 51.70%, 77.26% 51.79%, 78.30% 52.31%, 79.86% 53.95%, 80.90% 55.56%, 81.42% 57.10%, 81.56% 53.70%, 81.86% 53.15%, 83.68% 53.33%, 83.96% 53.86%, 83.85% 72.53%, 68.32% 72.38%)',
};

export const LESSON_SCENES = {
  'wolf-pup': [
    { scene: 'backdrops/scene-snow-evening.webp', things: [
      { art: 'story/story-wolf-mama-1.webp', x: 36, w: 16.5, floor: 64 },
      { art: 'story/story-wolf-pup-1.webp', x: 56, w: 13.2, floor: 66 },
    ] },
    { scene: 'backdrops/scene-snow-evening.webp', things: [
      { art: 'lessons/lesson-berry-ice.webp', x: 64, w: 10.4, floor: 64 },
      { art: 'story/story-wolf-pup-2.webp', x: 45, w: 15.8, floor: 66 },
    ] },
    { scene: 'backdrops/scene-snow-evening.webp', things: [
      { art: 'story/story-wolf-friend-2.webp', x: 25, w: 10.9, floor: 65 },
      { art: 'story/story-wolf-friend-1.webp', x: 37, w: 10.8, floor: 63, flip: true },
      { art: 'lessons/lesson-berry-ice.webp', x: 76, w: 10.4, floor: 64 },
      { art: 'story/story-wolf-pup-2.webp', x: 58, w: 15.8, floor: 66 },
    ] },
    { scene: 'backdrops/scene-snow-evening.webp', things: [
      { art: 'lessons/lesson-berry-ice.webp', x: 66, w: 13.1, floor: 65 },
      { art: 'story/story-wolf-pup-3.webp', x: 43, w: 20.5, floor: 66 },
    ] },
    { scene: 'backdrops/scene-snow-evening.webp', things: [
      { art: 'story/story-wolf-mama-1.webp', x: 34, w: 16.5, floor: 63 },
      { art: 'story/story-wolf-friend-1.webp', x: 74, w: 10.8, floor: 63 },
      { art: 'story/story-wolf-pup-4.webp', x: 52, w: 12.6, floor: 66 },
      { art: 'lessons/lesson-stew.webp', x: 64, w: 8.7, floor: 66 },
    ] },
    { scene: 'backdrops/scene-snow-evening.webp', things: [
      { art: 'lessons/lesson-moon.webp', x: 66, w: 12.4, floor: 30, air: true },
      { art: 'story/story-wolf-mama-1.webp', x: 30, w: 16.5, floor: 63 },
      { art: 'story/story-wolf-friend-1.webp', x: 73, w: 10.8, floor: 63 },
      { art: 'story/story-wolf-pup-4.webp', x: 52, w: 12.6, floor: 66 },
    ] },
    { scene: 'backdrops/scene-snow-evening.webp', things: [
      { art: 'lessons/lesson-moon.webp', x: 50, w: 12.4, floor: 30, air: true },
      { art: 'story/story-wolf-friend-1.webp', x: 74, w: 10.8, floor: 62 },
      { art: 'story/story-wolf-friend-2.webp', x: 60, w: 10.9, floor: 63 },
      { art: 'story/story-wolf-pup-5.webp', x: 34, w: 14.5, floor: 66 },
    ] },
    { scene: 'backdrops/scene-snow-evening.webp', things: [
      { art: 'story/story-wolf-mama-2.webp', x: 56, w: 21.6, floor: 63 },
      { art: 'story/story-wolf-pup-5.webp', x: 42, w: 14.5, floor: 66 },
    ] },
    { scene: 'backdrops/scene-snow-evening.webp', things: [
      { art: 'story/story-wolf-friend-1.webp', x: 29, w: 10.8, floor: 65, flip: true },
      { art: 'lessons/lesson-berry-ice.webp', x: 70, w: 10.4, floor: 64 },
      { art: 'story/story-wolf-pup-6.webp', x: 48, w: 17.3, floor: 66, flip: true },
    ] },
    { scene: 'backdrops/scene-snow-evening.webp', things: [
      { art: 'lessons/lesson-moon.webp', x: 66, w: 12.4, floor: 30, air: true },
      { art: 'story/story-wolf-mama-1.webp', x: 31, w: 16.5, floor: 63 },
      { art: 'story/story-wolf-friend-1.webp', x: 74, w: 10.8, floor: 63 },
      { art: 'story/story-wolf-pup-1.webp', x: 52, w: 13.2, floor: 66 },
    ] },
  ],
  'snake': [
    { scene: 'backdrops/scene-slide-hill.webp', up: 5, things: [
      { art: 'story/story-snake-1.webp', x: 40, w: 23.8, floor: 68 },
    ] },
    { scene: 'backdrops/scene-slide-hill.webp', up: 5, things: [
      { art: 'lessons/lesson-bush.webp', x: 28, w: 13.2, floor: 67 },
      { art: 'story/story-snake-2.webp', x: 46, w: 18.1, floor: 69 },
    ] },
    { scene: 'backdrops/scene-slide-hill.webp', up: 5, things: [
      { art: 'story/story-duck-1.webp', x: 61, w: 6.8, floor: 57 },
      { art: 'story/story-snake-3.webp', x: 38, w: 23.4, floor: 69 },
    ] },
    { scene: 'backdrops/scene-slide-hill.webp', up: 5, things: [
      { art: 'story/story-duck-1.webp', x: 61, w: 6.8, floor: 57 },
      { art: 'story/story-snake-4.webp', x: 38, w: 13.5, floor: 69 },
    ] },
    { scene: 'backdrops/scene-slide-hill.webp', up: 5, things: [
      { art: 'story/story-rabbit-5.webp', x: 82, w: 4.7, floor: 44, air: true },
      { art: 'story/story-snake-4.webp', x: 40, w: 16, floor: 70 },
    ] },
    { scene: 'backdrops/scene-slide-hill.webp', up: 5, things: [
      { art: 'lessons/lesson-bush.webp', x: 26, w: 13.2, floor: 64 },
      { art: 'story/story-snake-5.webp', x: 44, w: 27.1, floor: 69 },
    ] },
    { scene: 'backdrops/scene-slide-hill.webp', up: 5, things: [
      { art: 'story/story-rabbit-5.webp', x: 82, w: 4.7, floor: 44, air: true },
      { art: 'story/story-snake-5.webp', x: 34, w: 25.4, floor: 68 },
      { art: 'lessons/lesson-melon.webp', x: 56, w: 9.6, floor: 71 },
    ] },
    { scene: 'backdrops/scene-slide-hill.webp', up: 5, things: [
      { art: 'lessons/lesson-bush.webp', x: 21, w: 10.5, floor: 58 },
      { art: 'story/story-snake-5.webp', x: 36, w: 25.4, floor: 69 },
      { art: 'story/story-duck-2.webp', x: 54, w: 7.9, floor: 70 },
    ] },
    { scene: 'backdrops/scene-slide-hill.webp', up: 5, things: [
      { art: 'lessons/lesson-bush.webp', x: 27, w: 13.2, floor: 66 },
      { art: 'story/story-snake-6.webp', x: 46, w: 13.5, floor: 69 },
    ] },
    { scene: 'backdrops/scene-slide-hill.webp', up: 5, things: [
      { art: 'story/story-duck-5.webp', x: 42, w: 10.6, floor: 66 },
      { art: 'story/story-snake-1.webp', x: 64, w: 22.2, floor: 69 },
      { art: 'lessons/lesson-melon.webp', x: 28, w: 9.6, floor: 71 },
    ] },
  ],
  'tortoise': [
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-tortoise-5.webp', x: 44, w: 17.7, floor: 66 },
      { art: 'lessons/lesson-lantern.webp', x: 62, w: 7.4, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden.webp', things: [
      { art: 'story/story-dino-5.webp', x: 63, w: 10.5, floor: 57 },
      { art: 'story/story-lion-5.webp', x: 48, w: 11, floor: 57 },
      { art: 'story/story-rabbit-5.webp', x: 56, w: 6.9, floor: 58 },
      { art: 'story/story-tortoise-shell-1.webp', x: 34, w: 15.4, floor: 66 },
      { art: 'lessons/lesson-lantern.webp', x: 45, w: 5, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden.webp', things: [
      { art: 'story/story-rabbit-4.webp', x: 50, w: 9, floor: 52, air: true },
      { art: 'story/story-lion-5.webp', x: 62, w: 12, floor: 58 },
      { art: 'story/story-tortoise-shell-1.webp', x: 36, w: 18.4, floor: 66 },
      { art: 'lessons/lesson-lantern.webp', x: 50, w: 5.8, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden.webp', things: [
      { art: 'story/story-elephant-5.webp', x: 62, w: 17.6, floor: 58 },
      { art: 'story/story-duck-5.webp', x: 46, w: 8.1, floor: 56 },
      { art: 'story/story-rabbit-5.webp', x: 53, w: 6.9, floor: 57 },
      { art: 'story/story-tortoise-shell-2.webp', x: 34, w: 16.8, floor: 66 },
      { art: 'lessons/lesson-lantern.webp', x: 46, w: 5.4, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden.webp', things: [
      { art: 'lessons/lesson-honey-cake.webp', x: 77, w: 8.9, floor: 58, air: true },
      { art: 'story/story-duck-1.webp', x: 61, w: 7.9, floor: 60 },
      { art: 'story/story-tortoise-shell-2.webp', x: 36, w: 19, floor: 66 },
      { art: 'lessons/lesson-lantern.webp', x: 51, w: 5.8, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden-after.webp', things: [
      { art: 'story/story-tortoise-2.webp', x: 44, w: 14.3, floor: 66 },
      { art: 'lessons/lesson-lantern.webp', x: 62, w: 6.6, floor: 66, glow: true },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-tortoise-1.webp', x: 36, w: 17.3, floor: 66 },
      { art: 'lessons/lesson-lantern.webp', x: 50, w: 6.6, floor: 66 },
      { art: 'story/story-duck-5.webp', x: 62, w: 10.6, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden.webp', things: [
      { art: 'story/story-monkey-parade-1.webp', x: 62, w: 11.4, floor: 58 },
      { art: 'story/story-lion-5.webp', x: 47, w: 11, floor: 57 },
      { art: 'story/story-rabbit-5.webp', x: 55, w: 7.3, floor: 58 },
      { art: 'story/story-tortoise-shell-1.webp', x: 34, w: 16.9, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden.webp', things: [
      { art: 'story/story-dino-5.webp', x: 60, w: 9.7, floor: 57 },
      { art: 'story/story-tortoise-shell-2.webp', x: 34, w: 17.5, floor: 66 },
      { art: 'story/story-duck-1.webp', x: 49, w: 9.4, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden.webp', things: [
      { art: 'story/story-dino-5.webp', x: 63, w: 10.1, floor: 57 },
      { art: 'story/story-rabbit-5.webp', x: 54, w: 6.6, floor: 57 },
      { art: 'story/story-tortoise-5.webp', x: 33, w: 15.6, floor: 66 },
      { art: 'lessons/lesson-honey-cake.webp', x: 45, w: 8.1, floor: 66 },
      { art: 'story/story-duck-5.webp', x: 55, w: 10.6, floor: 66 },
    ] },
  ],
  'rabbit': [
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'lessons/lesson-scarf.webp', x: 64, w: 16.2, floor: 34, air: true },
      { art: 'story/story-rabbit-no-scarf-1.webp', x: 42, w: 10.2, floor: 66, flip: true },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-lion-1.webp', x: 68, w: 17.6, floor: 64 },
      { art: 'lessons/lesson-scarf.webp', x: 56, w: 9.3, floor: 66 },
      { art: 'story/story-rabbit-no-scarf-3.webp', x: 38, w: 9, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-duck-1.webp', x: 42, w: 5.6, floor: 54 },
      { art: 'lessons/lesson-picnic.webp', x: 52, w: 9.7, floor: 57 },
      { art: 'story/story-lion-4.webp', x: 72, w: 18.8, floor: 65, flip: true },
      { art: 'story/story-rabbit-no-scarf-4.webp', x: 32, w: 15.7, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-lion-4.webp', x: 62, w: 18.8, floor: 65, flip: true },
      { art: 'story/story-rabbit-no-scarf-4.webp', x: 30, w: 15.7, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-rabbit-no-scarf-2.webp', x: 30, w: 11.5, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-tortoise-5.webp', x: 74, w: 9.1, floor: 56 },
      { art: 'story/story-duck-5.webp', x: 52, w: 6.4, floor: 55 },
      { art: 'lessons/lesson-picnic.webp', x: 62, w: 9.7, floor: 59 },
      { art: 'story/story-rabbit-no-scarf-2.webp', x: 28, w: 9.5, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-tortoise-1.webp', x: 58, w: 15.1, floor: 66, flip: true },
      { art: 'story/story-rabbit-no-scarf-3.webp', x: 34, w: 9, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-lion-1.webp', x: 62, w: 17.6, floor: 65 },
      { art: 'story/story-rabbit-no-scarf-3.webp', x: 36, w: 9, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-lion-5.webp', x: 62, w: 16.4, floor: 65, flip: true },
      { art: 'lessons/lesson-scarf.webp', x: 48, w: 9.3, floor: 66 },
      { art: 'story/story-rabbit-no-scarf-1.webp', x: 34, w: 10.2, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-lion-4.webp', x: 62, w: 18.8, floor: 64 },
      { art: 'story/story-rabbit-5.webp', x: 42, w: 10, floor: 66 },
    ] },
  ],
  'elephant': [
    { scene: 'backdrops/scene-river.webp', up: 18, things: [
      { art: 'story/story-elephant-2.webp', x: 60, w: 10.9, floor: 66, air: true },
    ] },
    { scene: 'backdrops/scene-river.webp', up: 18, things: [
      { art: 'story/story-rabbit-1.webp', x: 38, w: 4.8, floor: 44 },
      { art: 'story/story-duck-1.webp', x: 47, w: 4.5, floor: 44 },
      { art: 'story/story-dino-1.webp', x: 57, w: 6.3, floor: 44 },
      { art: 'story/story-elephant-2.webp', x: 62, w: 13.6, floor: 82 },
    ] },
    { scene: 'backdrops/scene-river.webp', up: 18, things: [
      { art: 'objects/ball.webp', x: 42, w: 5.1, floor: 82 },
      { art: 'story/story-elephant-2.webp', x: 62, w: 16.3, floor: 82 },
    ] },
    { scene: 'backdrops/scene-river.webp', up: 18, things: [
      { art: 'story/story-duck-1.webp', x: 38, w: 5.3, floor: 44 },
      { art: 'story/story-elephant-3.webp', x: 62, w: 17.9, floor: 82 },
    ] },
    { scene: 'backdrops/scene-river.webp', up: 18, things: [
      { art: 'story/story-rabbit-1.webp', x: 34, w: 4.8, floor: 44 },
      { art: 'lessons/lesson-ducklings.webp', x: 43, w: 6.7, floor: 43.5 },
      { art: 'story/story-dino-1.webp', x: 52, w: 6.3, floor: 44 },
      { art: 'story/story-tortoise-1.webp', x: 61, w: 7, floor: 44 },
      { art: 'story/story-elephant-3.webp', x: 66, w: 17.9, floor: 82 },
    ] },
    { scene: 'backdrops/scene-river.webp', up: 18, things: [
      { art: 'story/story-duck-2.webp', x: 38, w: 4.7, floor: 44 },
      { art: 'story/story-elephant-2.webp', x: 62, w: 17.4, floor: 82 },
    ] },
    { scene: 'backdrops/scene-river.webp', up: 18, things: [
      { art: 'story/story-tortoise-1.webp', x: 38, w: 13.6, floor: 82 },
      { art: 'story/story-elephant-2.webp', x: 62, w: 17.4, floor: 82 },
    ] },
    { scene: 'backdrops/scene-river.webp', up: 18, things: [
      { art: 'story/story-elephant-1.webp', x: 76.5, w: 17.6, floor: 64.5, air: true },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-rabbit-5.webp', x: 24, w: 10, floor: 64 },
      { art: 'story/story-elephant-5.webp', x: 48, w: 22.3, floor: 66 },
      { art: 'story/story-tortoise-5.webp', x: 75, w: 14.2, floor: 64, flip: true },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-duck-1.webp', x: 74, w: 9.4, floor: 63 },
      { art: 'story/story-elephant-5.webp', x: 44, w: 25.7, floor: 66 },
      { art: 'lessons/lesson-duckling.webp', x: 62, w: 10.1, floor: 66 },
    ] },
  ],
  'dragon': [
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-dragon-3.webp', x: 44, w: 15.1, floor: 65 },
      { art: 'lessons/lesson-bag.webp', x: 61, w: 7.9, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-rabbit-3.webp', x: 27, w: 9, floor: 64 },
      { art: 'story/story-dragon-3.webp', x: 50, w: 15.1, floor: 65 },
      { art: 'lessons/lesson-bag.webp', x: 67, w: 10.3, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-tortoise-3.webp', x: 28, w: 12.6, floor: 64 },
      { art: 'story/story-dragon-2.webp', x: 52, w: 18.3, floor: 65 },
      { art: 'lessons/lesson-bag.webp', x: 70, w: 14.5, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', night: true, things: [
      { art: 'lessons/lesson-bag.webp', x: 34, w: 14.5, floor: 66 },
      { art: 'story/story-dragon-2.webp', x: 52, w: 18.3, floor: 65 },
      { art: 'lessons/lesson-moon.webp', x: 74, w: 12.4, floor: 30, air: true },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-rabbit-5.webp', x: 26, w: 10, floor: 63 },
      { art: 'objects/ball.webp', x: 35, w: 5.1, floor: 65 },
      { art: 'story/story-tortoise-5.webp', x: 80, w: 14.2, floor: 62, flip: true },
      { art: 'lessons/lesson-honey-cake.webp', x: 70, w: 7.3, floor: 66 },
      { art: 'story/story-dragon-1.webp', x: 47, w: 18.9, floor: 65 },
      { art: 'lessons/lesson-bag.webp', x: 59, w: 12.1, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-rabbit-2.webp', x: 27, w: 9.6, floor: 63 },
      { art: 'story/story-tortoise-2.webp', x: 76, w: 11.4, floor: 63 },
      { art: 'story/story-dragon-2.webp', x: 48, w: 18.3, floor: 65 },
      { art: 'lessons/lesson-bag.webp', x: 61, w: 14.5, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-nana-tortoise-1.webp', x: 34, w: 16.4, floor: 65 },
      { art: 'story/story-dragon-2.webp', x: 56, w: 18.3, floor: 65 },
      { art: 'lessons/lesson-bag.webp', x: 72, w: 14.5, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-rabbit-1.webp', x: 27, w: 10.2, floor: 64 },
      { art: 'story/story-duck-1.webp', x: 38, w: 8.3, floor: 65 },
      { art: 'story/story-tortoise-1.webp', x: 77, w: 15.1, floor: 64, flip: true },
      { art: 'story/story-dragon-1.webp', x: 52, w: 18.9, floor: 65 },
      { art: 'lessons/lesson-bag.webp', x: 65, w: 9.7, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-duck-2.webp', x: 66, w: 7.9, floor: 65 },
      { art: 'story/story-dragon-2.webp', x: 46, w: 18.3, floor: 65 },
      { art: 'lessons/lesson-bag.webp', x: 30, w: 7.3, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-dragon-4.webp', x: 50, w: 23.7, floor: 46, air: true },
      { art: 'story/story-duck-5.webp', x: 49, w: 5.6, floor: 20, air: true },
    ] },
  ],
  'lion': [
    { scene: 'backdrops/scene-party-garden.webp', things: [
      { art: 'lessons/lesson-lantern.webp', x: 80, w: 6.6, floor: 57, air: true },
      { art: 'story/story-lion-1.webp', x: 48, w: 17.6, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden.webp', things: [
      { art: 'story/story-lion-3.webp', x: 40, w: 16, floor: 66 },
      { art: 'lessons/lesson-tower-leaning.webp', x: 57, w: 7.1, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden.webp', things: [
      { art: 'story/story-tortoise-3.webp', x: 27, w: 12.6, floor: 65 },
      { art: 'story/story-lion-1.webp', x: 44, w: 17.6, floor: 66 },
      { art: 'lessons/lesson-tower-leaning.webp', x: 61, w: 10.6, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden.webp', things: [
      { art: 'story/story-tortoise-3.webp', x: 27, w: 12.6, floor: 65 },
      { art: 'lessons/lesson-tower-leaning.webp', x: 60, w: 12.9, floor: 66, flip: true },
      { art: 'story/story-lion-3.webp', x: 45, w: 16, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden.webp', things: [
      { art: 'story/story-duck-1.webp', x: 26, w: 9.4, floor: 64 },
      { art: 'lessons/lesson-tower-leaning.webp', x: 60, w: 13.5, floor: 66, flip: true },
      { art: 'story/story-lion-3.webp', x: 51, w: 16, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden-after.webp', things: [
      { art: 'story/story-duck-3.webp', x: 26, w: 7.3, floor: 64 },
      { art: 'lessons/lesson-tower-leaning.webp', x: 64, w: 12.9, floor: 78, air: true, turn: 80 },
      { art: 'objects/block.webp', x: 50, w: 3.4, floor: 66 },
      { art: 'objects/block.webp', x: 76, w: 3.4, floor: 66 },
      { art: 'story/story-lion-3.webp', x: 42, w: 16, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden-after.webp', things: [
      { art: 'story/story-duck-4.webp', x: 26, w: 9.4, floor: 62 },
      { art: 'story/story-lion-2.webp', x: 46, w: 17.5, floor: 66 },
      { art: 'lessons/lesson-lantern.webp', x: 61, w: 7, floor: 66, glow: true },
    ] },
    { scene: 'backdrops/scene-party-garden-after.webp', things: [
      { art: 'lessons/lesson-tower-leaning.webp', x: 67, w: 12.9, floor: 78, air: true, turn: 80 },
      { art: 'story/story-tortoise-1.webp', x: 26, w: 15.1, floor: 66 },
      { art: 'story/story-lion-2.webp', x: 46, w: 17.5, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden.webp', things: [
      { art: 'lessons/lesson-tower.webp', x: 58, w: 13, floor: 66 },
      { art: 'story/story-lion-5.webp', x: 40, w: 16.4, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden-after.webp', things: [
      { art: 'story/story-rabbit-5.webp', x: 24, w: 10, floor: 64 },
      { art: 'story/story-duck-5.webp', x: 74, w: 10.6, floor: 66 },
      { art: 'lessons/lesson-tower.webp', x: 55, w: 10.5, floor: 66 },
      { art: 'lessons/lesson-lantern.webp', x: 55, w: 6.2, floor: 30.5, air: true, glow: true },
      { art: 'story/story-lion-5.webp', x: 38, w: 16.4, floor: 66 },
    ] },
  ],
  'dino-seed': [
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-nana-tortoise-1.webp', x: 50, w: 13.6, floor: 59 },
      { art: 'story/story-dino-1.webp', x: 28, w: 15.1, floor: 65 },
      { art: 'story/story-rabbit-1.webp', x: 73, w: 10.2, floor: 65 },
      { art: 'lessons/lesson-pot.webp', x: 43, w: 8, floor: 66 },
      { art: 'lessons/lesson-pot.webp', x: 58, w: 8, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-dino-2.webp', x: 36, w: 17.3, floor: 65 },
      { art: 'lessons/lesson-pot.webp', x: 54, w: 9.5, floor: 66 },
      { art: 'lessons/lesson-pot-sprout.webp', x: 67, w: 9.5, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-nana-tortoise-1.webp', x: 74, w: 16.4, floor: 63, flip: true },
      { art: 'story/story-dino-2.webp', x: 36, w: 17.3, floor: 65 },
      { art: 'lessons/lesson-seed.webp', x: 53, w: 4.3, floor: 66 },
      { art: 'lessons/lesson-pot.webp', x: 61, w: 9, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-rabbit-5.webp', x: 74, w: 10, floor: 64 },
      { art: 'story/story-dino-2.webp', x: 34, w: 17.3, floor: 65 },
      { art: 'lessons/lesson-seed.webp', x: 47, w: 3.4, floor: 66 },
      { art: 'lessons/lesson-pot.webp', x: 54, w: 9, floor: 66 },
      { art: 'lessons/lesson-pot-sprout.webp', x: 64, w: 9, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-dino-2.webp', x: 40, w: 19, floor: 65 },
      { art: 'lessons/lesson-pot.webp', x: 61, w: 11, floor: 66 },
    ] },
    { scene: 'backdrops/scene-party-garden.webp', things: [
      { art: 'lessons/lesson-red-flower.webp', x: 72, w: 6, floor: 57, air: true },
      { art: 'lessons/lesson-yellow-flower.webp', x: 79, w: 6, floor: 57, air: true },
      { art: 'lessons/lesson-blue-flower.webp', x: 86, w: 6, floor: 57, air: true },
      { art: 'story/story-rabbit-5.webp', x: 30, w: 10, floor: 64 },
      { art: 'story/story-dino-2.webp', x: 54, w: 17.3, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-nana-tortoise-1.webp', x: 64, w: 16.4, floor: 65, flip: true },
      { art: 'story/story-dino-2.webp', x: 40, w: 17.3, floor: 65 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-dino-3.webp', x: 40, w: 13.9, floor: 65 },
      { art: 'lessons/lesson-pot.webp', x: 60, w: 11, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-dino-5.webp', x: 40, w: 15.2, floor: 65 },
      { art: 'lessons/lesson-pot-sprout.webp', x: 60, w: 11, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-rabbit-5.webp', x: 74, w: 10, floor: 64 },
      { art: 'story/story-dino-5.webp', x: 36, w: 15.2, floor: 65 },
      { art: 'lessons/lesson-orange-flower.webp', x: 57, w: 12, floor: 66 },
      { art: 'objects/bee.webp', x: 67, w: 4.5, floor: 30, air: true },
      { art: 'objects/bee.webp', x: 47, w: 3.9, floor: 24, air: true },
    ] },
  ],
  'duck-cart': [
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-duck-1.webp', x: 30, w: 9.4, floor: 66 },
      { art: 'lessons/lesson-wheel.webp', x: 42, w: 5.6, floor: 66 },
      { art: 'lessons/lesson-wheel.webp', x: 48.5, w: 5.6, floor: 66 },
      { art: 'lessons/lesson-wheel.webp', x: 55, w: 5.6, floor: 66 },
      { art: 'lessons/lesson-wheel.webp', x: 61.5, w: 5.6, floor: 66 },
      { art: 'story/story-rabbit-5.webp', x: 73, w: 10, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'lessons/lesson-cart-broken.webp', x: 50, w: 16.4, floor: 66 },
      { art: 'story/story-duck-5.webp', x: 33, w: 10.6, floor: 66 },
      { art: 'story/story-rabbit-3.webp', x: 68, w: 9, floor: 66 },
      { art: 'lessons/lesson-wheel.webp', x: 78, w: 5.6, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'lessons/lesson-wheel.webp', x: 24, w: 5.6, floor: 66 },
      { art: 'story/story-duck-4.webp', x: 36, w: 9.4, floor: 66 },
      { art: 'lessons/lesson-cart-broken.webp', x: 57, w: 15.7, floor: 65 },
      { art: 'story/story-rabbit-2.webp', x: 74, w: 9.6, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-lion-1.webp', x: 68, w: 9.8, floor: 54 },
      { art: 'story/story-elephant-1.webp', x: 79, w: 11.7, floor: 54 },
      { art: 'lessons/lesson-cart-broken.webp', x: 62, w: 14.3, floor: 66 },
      { art: 'story/story-duck-3.webp', x: 47, w: 7.3, floor: 66 },
      { art: 'story/story-rabbit-2.webp', x: 28, w: 9.6, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'lessons/lesson-cart-broken.webp', x: 56, w: 17.1, floor: 65, turn: -8 },
      { art: 'story/story-duck-2.webp', x: 38, w: 7.9, floor: 66 },
      { art: 'lessons/lesson-wheel.webp', x: 72, w: 6.2, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-lion-5.webp', x: 72, w: 8, floor: 51 },
      { art: 'story/story-elephant-5.webp', x: 80, w: 12, floor: 51 },
      { art: 'lessons/lesson-cart-broken.webp', x: 54, w: 17.8, floor: 66 },
      { art: 'story/story-duck-2.webp', x: 36, w: 7.9, floor: 66 },
      { art: 'lessons/lesson-wheel.webp', x: 70, w: 6.2, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-duck-3.webp', x: 38, w: 7.3, floor: 66 },
      { art: 'story/story-rabbit-2.webp', x: 60, w: 11, floor: 66 },
      { art: 'lessons/lesson-leaf.webp', x: 60.5, w: 4.8, floor: 62, air: true },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', night: true, things: [
      { art: 'story/story-duck-2.webp', x: 42, w: 7.9, floor: 66 },
      { art: 'story/story-rabbit-2.webp', x: 58, w: 11, floor: 66 },
      { art: 'lessons/lesson-leaf.webp', x: 58.5, w: 4.8, floor: 62, air: true },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'lessons/lesson-cart.webp', x: 52, w: 18.6, floor: 65 },
      { art: 'story/story-duck-1.webp', x: 34, w: 9.4, floor: 66 },
      { art: 'story/story-tortoise-3.webp', x: 72, w: 13.8, floor: 66, flip: true },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-rabbit-5.webp', x: 45.5, w: 9.5, floor: 54, air: true },
      { art: 'story/story-duck-5.webp', x: 55, w: 10.7, floor: 54, air: true },
      { art: 'lessons/lesson-cart.webp', x: 50, w: 21.2, floor: 66 },
      { art: 'objects/sun.webp', x: 47, w: 5.1, floor: 62.5, air: true },
      { art: 'story/story-tortoise-5.webp', x: 72, w: 14.2, floor: 66, flip: true },
    ] },
  ],
  'kite': [
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'lessons/lesson-kite-sun.webp', x: 62, w: 14, floor: 62 },
      { art: 'story/story-rabbit-1.webp', x: 42, w: 10.2, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'story/story-nana-tortoise-1.webp', x: 74, w: 16.4, floor: 65, flip: true },
      { art: 'lessons/lesson-kite-patched.webp', x: 56, w: 14, floor: 62 },
      { art: 'story/story-rabbit-1.webp', x: 36, w: 10.2, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'lessons/lesson-kite-patched.webp', x: 27, w: 12.4, floor: 60 },
      { art: 'story/story-rabbit-3.webp', x: 40, w: 9, floor: 66 },
      { art: 'story/story-lion-1.webp', x: 60, w: 17.6, floor: 65 },
      { art: 'lessons/lesson-kite-shiny.webp', x: 76, w: 11.9, floor: 60 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'lessons/lesson-kite-shiny.webp', x: 30, w: 12.6, floor: 38, air: true },
      { art: 'lessons/lesson-kite-patched.webp', x: 68, w: 13.2, floor: 38, air: true },
      { art: 'story/story-rabbit-3.webp', x: 40, w: 9, floor: 66 },
      { art: 'story/story-lion-1.webp', x: 60, w: 17.6, floor: 65 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'lessons/lesson-kite-patched.webp', x: 68, w: 13.2, floor: 38, air: true },
      { art: 'story/story-rabbit-2.webp', x: 38, w: 9.6, floor: 66 },
      { art: 'story/story-duck-1.webp', x: 58, w: 9.4, floor: 65 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'lessons/lesson-kite-patched.webp', x: 50, w: 14, floor: 38, air: true },
      { art: 'story/story-rabbit-2.webp', x: 34, w: 9.6, floor: 66 },
      { art: 'story/story-tortoise-5.webp', x: 56, w: 14.2, floor: 65 },
      { art: 'story/story-lion-5.webp', x: 74, w: 16.4, floor: 64 },
    ] },
    { scene: 'scenes/scene-bedroom.webp', night: true, things: [
      { art: 'story/story-rabbit-2.webp', x: 40, w: 9.6, floor: 66 },
      { art: 'lessons/lesson-kite-shiny.webp', x: 58, w: 13.4, floor: 66 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'lessons/lesson-kite-shiny.webp', x: 28, w: 11.9, floor: 60 },
      { art: 'story/story-rabbit-1.webp', x: 42, w: 10.2, floor: 66 },
      { art: 'story/story-lion-5.webp', x: 61, w: 16.4, floor: 65, flip: true },
      { art: 'lessons/lesson-kite-patched.webp', x: 77, w: 12.4, floor: 60 },
    ] },
    { scene: 'backdrops/scene-nana-shop.webp', up: 15, things: [
      { art: 'story/story-rabbit-5.webp', x: 30, w: 10, floor: 79 },
      { art: 'lessons/lesson-kite-fish.webp', x: 45, w: 12.8, floor: 79 },
      { art: 'story/story-lion-3.webp', x: 59, w: 16, floor: 79 },
    ] },
    { scene: 'backdrops/scene-windy-hill.webp', things: [
      { art: 'lessons/lesson-kite-patched.webp', x: 36, w: 13.2, floor: 34, air: true },
      { art: 'lessons/lesson-kite-fish.webp', x: 62, w: 12.8, floor: 34, air: true },
      { art: 'story/story-tortoise-1.webp', x: 24, w: 12.8, floor: 64 },
      { art: 'story/story-rabbit-5.webp', x: 42, w: 10, floor: 66 },
      { art: 'story/story-lion-5.webp', x: 60, w: 16.4, floor: 65 },
    ] },
  ],
  'dino-dance': [
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-duck-5.webp', x: 64, w: 10.6, floor: 65 },
      { art: 'story/story-dino-5.webp', x: 42, w: 15.2, floor: 65 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-duck-3.webp', x: 22, w: 7.3, floor: 64 },
      { art: 'story/story-dino-2.webp', x: 38, w: 17.3, floor: 65 },
      { art: 'story/story-monkey-parade-1.webp', x: 66, w: 14.4, floor: 65 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-duck-1.webp', x: 27, w: 9.4, floor: 64 },
      { art: 'story/story-monkey-parade-1.webp', x: 76, w: 11.9, floor: 60 },
      { art: 'story/story-dino-3.webp', x: 48, w: 13.9, floor: 65 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-duck-2.webp', x: 27, w: 7.9, floor: 64 },
      { art: 'story/story-monkey-parade-1.webp', x: 66, w: 14.4, floor: 65 },
      { art: 'story/story-dino-2.webp', x: 44, w: 17.3, floor: 65 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-duck-1.webp', x: 76, w: 9.4, floor: 64 },
      { art: 'story/story-nana-tortoise-3.webp', x: 36, w: 13.7, floor: 65 },
      { art: 'story/story-dino-2.webp', x: 58, w: 17.3, floor: 65, flip: true },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-monkey-parade-2.webp', x: 76, w: 9.9, floor: 57 },
      { art: 'story/story-rabbit-5.webp', x: 24, w: 10, floor: 64 },
      { art: 'story/story-elephant-5.webp', x: 62, w: 20.1, floor: 64 },
      { art: 'story/story-dino-5.webp', x: 42, w: 15.2, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'story/story-monkey-parade-2.webp', x: 26, w: 11.9, floor: 58 },
      { art: 'story/story-elephant-5.webp', x: 44, w: 19, floor: 64 },
      { art: 'story/story-rabbit-5.webp', x: 58, w: 10, floor: 65 },
      { art: 'story/story-dino-5.webp', x: 72, w: 15.2, floor: 65 },
    ] },
    { scene: 'backdrops/scene-field.webp', night: true, things: [
      { art: 'story/story-monkey-parade-3.webp', x: 60, w: 11.9, floor: 65 },
      { art: 'story/story-dino-3.webp', x: 38, w: 13.9, floor: 65 },
    ] },
    { scene: 'backdrops/scene-field.webp', night: true, things: [
      { art: 'story/story-monkey-parade-6.webp', x: 62, w: 15.8, floor: 65 },
      { art: 'story/story-dino-5.webp', x: 38, w: 15.2, floor: 65 },
    ] },
    { scene: 'backdrops/scene-field.webp', night: true, things: [
      { art: 'lessons/lesson-moon.webp', x: 66, w: 12.4, floor: 28, air: true },
      { art: 'story/story-dino-1.webp', x: 32, w: 15.1, floor: 65 },
      { art: 'story/story-duck-1.webp', x: 68, w: 9.4, floor: 65, flip: true },
      { art: 'story/story-monkey-parade-5.webp', x: 50, w: 14.6, floor: 66 },
    ] },
  ],
  'red-drum': [
    { scene: 'backdrops/scene-nana-shop.webp', up: 15, things: [
      { art: 'lessons/lesson-drum.webp', x: 50, w: 10.1, floor: 52, air: true },
      { art: 'story/story-nana-tortoise-1.webp', x: 62, w: 16.4, floor: 79, flip: true },
      { art: 'story/story-duck-1.webp', x: 34, w: 9.4, floor: 79 },
      { art: 'lessons/lesson-jar-one-coin.webp', x: 45, w: 6.1, floor: 79 },
    ] },
    { scene: 'backdrops/scene-nana-shop.webp', up: 15, things: [
      { art: 'lessons/lesson-drum.webp', x: 50, w: 10.1, floor: 52, air: true },
      { art: 'story/story-duck-5.webp', x: 38, w: 10.6, floor: 79 },
      { art: 'lessons/lesson-jar-coins.webp', x: 54, w: 8.5, floor: 79 },
    ] },
    { scene: 'backdrops/scene-nana-shop.webp', up: 15, things: [
      { art: 'lessons/lesson-drum.webp', x: 50, w: 10.1, floor: 52, air: true },
      { art: 'story/story-duck-1.webp', x: 42, w: 11.3, floor: 79 },
      { art: 'objects/star.webp', x: 42.4, w: 4.7, floor: 75, air: true },
      { art: 'lessons/lesson-jar-coins.webp', x: 56, w: 8.1, floor: 79 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'variants/balloon-yellow.webp', x: 54, w: 6.6, floor: 48, air: true },
      { art: 'story/story-duck-4.webp', x: 46, w: 9.4, floor: 65 },
    ] },
    { scene: 'scenes/scene-living.webp', things: [
      { art: 'story/story-duck-2.webp', x: 42, w: 7.9, floor: 66 },
      { art: 'lessons/lesson-jar-one-coin.webp', x: 57, w: 7.9, floor: 66 },
    ] },
    { scene: 'backdrops/scene-field.webp', things: [
      { art: 'objects/violin.webp', x: 34, w: 8.1, floor: 62 },
      { art: 'story/story-lion-1.webp', x: 24, w: 15.8, floor: 62 },
      { art: 'lessons/lesson-bell.webp', x: 52, w: 3.3, floor: 62 },
      { art: 'story/story-rabbit-5.webp', x: 43, w: 9, floor: 62 },
      { art: 'story/story-elephant-5.webp', x: 65, w: 19, floor: 62 },
      { art: 'lessons/lesson-drum.webp', x: 79, w: 10.1, floor: 64 },
      { art: 'story/story-duck-2.webp', x: 51, w: 6.6, floor: 66 },
    ] },
    { scene: 'backdrops/scene-nana-shop.webp', up: 15, things: [
      { art: 'story/story-nana-tortoise-1.webp', x: 34, w: 16.4, floor: 79 },
      { art: 'story/story-duck-2.webp', x: 54, w: 7.9, floor: 79 },
    ] },
    { scene: 'backdrops/scene-nana-shop.webp', up: 15, things: [
      { art: 'lessons/lesson-whistle.webp', x: 52, w: 6.6, floor: 52, air: true },
      { art: 'story/story-duck-3.webp', x: 40, w: 7.3, floor: 79 },
      { art: 'lessons/lesson-jar-coins.webp', x: 55, w: 8.5, floor: 79 },
      { art: 'lessons/lesson-drum.webp', x: 55, w: 5.1, floor: 78, air: true },
    ] },
    { scene: 'backdrops/scene-nana-shop.webp', up: 15, things: [
      { art: 'lessons/lesson-drum.webp', x: 46, w: 10.1, floor: 52, air: true },
      { art: 'lessons/lesson-whistle.webp', x: 60, w: 6.6, floor: 52, air: true },
      { art: 'lessons/lesson-jar-coins.webp', x: 72, w: 6.6, floor: 60, air: true },
      { art: 'story/story-duck-5.webp', x: 48, w: 10.6, floor: 79 },
    ] },
    { scene: 'scenes/scene-living.webp', things: [
      { art: 'story/story-duck-5.webp', x: 36, w: 10.6, floor: 66 },
      { art: 'lessons/lesson-drum.webp', x: 52, w: 12.3, floor: 66 },
      { art: 'lessons/lesson-three-jars.webp', x: 70, w: 15.1, floor: 66 },
    ] },
  ],
  'lamb': [
    { scene: 'backdrops/scene-farm-gate.webp', up: 12, things: [
      { art: 'story/story-lamb-mama-2.webp', x: 34, w: 20.1, floor: 77 },
      { art: 'story/story-lamb-1.webp', x: 50, w: 13.3, floor: 77 },
      { art: 'story/story-dog-1.webp', x: 66, w: 12.2, floor: 77 },
    ] },
    { scene: 'backdrops/scene-farm-gate.webp', up: 12, things: [
      { art: 'story/story-dog-1.webp', x: 36, w: 12.2, floor: 77 },
      { art: 'story/story-lamb-2.webp', x: 58, w: 13.8, floor: 77 },
    ] },
    { scene: 'backdrops/scene-farm-gate.webp', up: 12, things: [
      { art: 'story/story-fox-1.webp', x: 75.6, w: 18, floor: 69, behind: true },
      { art: 'story/story-lamb-1.webp', x: 52, w: 15.3, floor: 77 },
    ] },
    { scene: 'backdrops/scene-farm-gate.webp', up: 12, things: [
      { art: 'story/story-fox-1.webp', x: 75.6, w: 18, floor: 69, behind: true },
      { art: 'story/story-lamb-3.webp', x: 58, w: 13, floor: 77, flip: true },
    ] },
    { scene: 'backdrops/scene-farm-gate.webp', up: 12, things: [
      { art: 'story/story-fox-1.webp', x: 75.6, w: 18, floor: 69, behind: true },
      { art: 'story/story-lamb-4.webp', x: 62, w: 14.2, floor: 77 },
    ] },
    { scene: 'backdrops/scene-farm-gate.webp', up: 12, things: [
      { art: 'story/story-fox-2.webp', x: 75.6, w: 13.4, floor: 69, behind: true },
      { art: 'story/story-lamb-5.webp', x: 44, w: 16.4, floor: 75 },
    ] },
    { scene: 'backdrops/scene-farm-gate.webp', up: 12, things: [
      { art: 'story/story-lamb-4.webp', x: 34, w: 11.8, floor: 77 },
      { art: 'story/story-lamb-mama-1.webp', x: 49, w: 18.3, floor: 77, flip: true },
      { art: 'story/story-dog-2.webp', x: 69, w: 17.2, floor: 76 },
    ] },
    { scene: 'backdrops/scene-farm-gate.webp', up: 12, rain: true, things: [
      { art: 'story/story-lamb-3.webp', x: 34, w: 11.3, floor: 77 },
      { art: 'story/story-lamb-mama-1.webp', x: 47, w: 18.3, floor: 77 },
      { art: 'story/story-dog-1.webp', x: 74, w: 9.8, floor: 75 },
    ] },
    { scene: 'backdrops/scene-farm-gate.webp', up: 12, things: [
      { art: 'story/story-lamb-mama-2.webp', x: 34, w: 20.1, floor: 77 },
      { art: 'story/story-lamb-1.webp', x: 50, w: 13.3, floor: 77 },
      { art: 'story/story-dog-1.webp', x: 72, w: 12.2, floor: 76 },
    ] },
    { scene: 'backdrops/scene-flower-field.webp', things: [
      { art: 'story/story-lamb-mama-1.webp', x: 32, w: 18.3, floor: 64 },
      { art: 'story/story-dog-1.webp', x: 68, w: 12.2, floor: 65 },
      { art: 'story/story-lamb-6.webp', x: 51, w: 13.5, floor: 66 },
    ] },
  ],
};
