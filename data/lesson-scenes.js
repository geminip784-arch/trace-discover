// The pictures of the little lessons: LESSON_SCENES[lesson id] is its ten pages, in order.
// A page: { scene, things: [{ art, x, w, floor, flip? }] }
//   scene, art   a picture file under assets/art/
//   x            the thing's middle, floor: where it stands, w: its width; all in % of the picture's
//                box (x and w of its width, floor of its height, from the top); flip: it faces the other way
// Keep things between 18 and 82 across, with their floor at 66 or higher: the screen's edges crop
// the picture, and the words cover its bottom.
// A lesson with no pages here is not on the shelf (src/lessons.js lessonsReady): its pictures are still to come.
export const LESSON_SCENES = {};
