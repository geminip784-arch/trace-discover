// data/lesson-books.js — written by `npm run lesson-books` (tools/lesson-books.js). Do not edit by hand.
// BOOKS: each lesson's book, its size [w, h] in px of the 1920-wide reading corner (assets/lesson-books/<id>.webp).
// DOORS: the shelf in the Learn room and the bookcase in the Play room, as data/rooms.js has a room's objects.
export const BOOKS = {"wolf-pup":[120,168],"snake":[120,156],"tortoise":[120,163],"rabbit":[120,151],"elephant":[120,168],"dragon":[120,158],"lion":[120,164.5],"dino-seed":[120,161.5],"duck-cart":[120,168],"kite":[120,154.5],"dino-dance":[120,164.5],"red-drum":[120,158],"lamb":[120,168]};
export const DOORS = {
 "learn": {
  "file": "assets/lesson-books/door-learn.webp",
  "box": [
   1090,
   158,
   585,
   154
  ],
  "shape": {
   "cols": 74,
   "rows": 20,
   "bits": "AAAAAAAAAAAAAD/gA/wAf8AAAA/////////8AAf/////////AAH/////////wAB/////////8AAf/////////AAH/////////wAB/////////8AAf/////////AAH/////////wAB/////////8AAf/////////AA//////////+A///////////4f//////////+D///////////gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
  }
 },
 "play": {
  "file": "assets/lesson-books/door-play.webp",
  "box": [
   1118,
   356,
   445,
   233
  ],
  "shape": {
   "cols": 56,
   "rows": 30,
   "bits": "D///////4D////////g////////8H///////8B////////Af///////wH///////8B////////Af///////wH///////8B////////Af///////wH///////8B////////Af///////wH///////8B////////Af///////wH///////8B////////Af///////wH///////8B////////gf///////4B8AAAAAH4AeAAAAAA+AHgAAAAAHAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
  }
 }
};
