// lessons.js — pure functions only. No DOM, no storage, no audio.
// The little lessons (words: data/lessons.js; pictures: data/lesson-scenes.js): which are
// ready, and how she goes through one. A lesson's state is { screen: 'lesson', lesson, page }:
// page 1 to 10 are its pages, TALK_PAGE is the grown-up's page after them.

import { isShort } from './render.js';
import { LESSONS } from '../data/lessons.js';
import { LESSON_SCENES } from '../data/lesson-scenes.js';

export const PAGES = 10;
export const TALK_PAGE = PAGES + 1;

export const lessonOf = (id) => LESSONS.find((l) => l.id === id) ?? null;
// Only a lesson with a picture for every page is on the shelf, so every book she taps opens.
export const lessonsReady = (scenes = LESSON_SCENES) => LESSONS.filter((l) => scenes[l.id]?.length === PAGES);

export function lessonStart(id, scenes = LESSON_SCENES) {
  return lessonsReady(scenes).some((l) => l.id === id) ? { screen: 'lesson', lesson: id, page: 1 } : null;
}
// The page after or before this one; null past either end: back to the shelf.
export const lessonNext = (state) => (state.page < TALK_PAGE ? { ...state, page: state.page + 1 } : null);
export const lessonBefore = (state) => (state.page > 1 ? { ...state, page: state.page - 1 } : null);

// Where the words are: under the picture, or beside it on a short screen, where a panel
// under it would leave no room for the picture.
export const wordsBeside = (w, h) => isShort(h) && w > h;

// The words' size: one for all of a lesson's pages, so it never jumps when the page turns.
// fits(px): whether every page fits its panel at that size. The largest that does, or `min`.
export const WORDS = { max: 30, min: 13 };
export function wordSize(fits, { max, min } = WORDS) {
  for (let px = max; px > min; px--) if (fits(px)) return px;
  return min;
}
