// Run: node --test tests/lessons.test.js
// The little lessons: the approved words, which books are on the shelf, and the way through one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LESSONS } from '../data/lessons.js';
import { LESSON_SCENES } from '../data/lesson-scenes.js';
import { BOOKS, DOORS } from '../data/lesson-books.js';
import { ROOMS_ART } from '../data/rooms.js';
import { CASE, SHELVES, shelfPlaces, shelfZoom } from '../src/bookshelf.js';
import { ROOMS, fitPicture, minTarget } from '../src/rooms.js';
import { navigate, tuneFor } from '../src/session.js';
import { PAGES, TALK_PAGE, lessonBefore, lessonNext, lessonOf, lessonStart, lessonsReady, wordSize, wordsBeside } from '../src/lessons.js';

const doc = fs.readFileSync(new URL('../docs/little-lessons.md', import.meta.url), 'utf8');
const PAGE = { scene: 'x.webp', things: [] };
const scenes = { snake: Array(PAGES).fill(PAGE), lion: Array(PAGES - 1).fill(PAGE) };

test('all 13 lessons are docs/little-lessons.md, word for word and in its order', () => {
  const parts = doc.split(/^## /m).slice(1).map((part) => {
    const [head, ...body] = part.split('\n');
    const [, title, id] = head.match(/^\d+\. (.*) \(`(.*)`\)$/);
    const all = (re) => body.map((l) => l.match(re)?.[1]).filter(Boolean);
    return { id, title, pages: all(/^\d+\. (.*)$/), talk: all(/^- (.*)$/), tryIt: all(/^\*\*Try it:\*\* (.*)$/)[0], forYou: all(/^\*\*For you:\*\* (.*)$/)[0] };
  });
  assert.equal(parts.length, 13);
  assert.deepEqual(LESSONS, parts);
});

test('ten pages and three questions each, ids of their own', () => {
  for (const l of LESSONS) {
    assert.equal(l.pages.length, PAGES, l.id);
    assert.equal(l.talk.length, 3, l.id);
  }
  assert.equal(new Set(LESSONS.map((l) => l.id)).size, LESSONS.length);
});

test('a lesson is on the shelf only when every page has its picture', () => {
  assert.deepEqual(lessonsReady(scenes).map((l) => l.id), ['snake']);
  assert.deepEqual(lessonStart('snake', scenes), { screen: 'lesson', lesson: 'snake', page: 1 });
  assert.equal(lessonStart('lion', scenes), null);
  assert.equal(lessonStart('nobody', scenes), null);
});

test('every picture a lesson names is in the repository', () => {
  for (const [id, pages] of Object.entries(LESSON_SCENES)) {
    assert.ok(lessonOf(id), id);
    for (const p of pages) for (const f of [p.scene, ...p.things.map((t) => t.art)]) assert.ok(fs.existsSync(new URL(`../assets/art/${f}`, import.meta.url)), f);
  }
});

test('things stand where every screen shows them: not past the edges, not under the words', () => {
  for (const [id, pages] of Object.entries(LESSON_SCENES)) pages.forEach((p, i) => {
    const at = `${id} ${i + 1}`;
    assert.ok(p.things.length, at);
    for (const t of p.things) {
      assert.ok(t.x >= 18 && t.x <= 86 && t.w > 0, `${at}: ${t.art} at ${t.x}`);
      if (!t.turn) assert.ok(t.floor <= 66 + (p.up ?? 0) && t.floor > 10, `${at}: ${t.art} stands at ${t.floor}`);
    }
  });
});

test('the pages go 1 to 10, then the grown-up page, then the shelf; and back the same way', () => {
  let state = lessonStart('snake', scenes);
  const seen = [];
  while (state) { seen.push(state.page); state = lessonNext(state); }
  assert.deepEqual(seen, Array.from({ length: TALK_PAGE }, (_, i) => i + 1));
  assert.equal(lessonBefore({ screen: 'lesson', lesson: 'snake', page: 1 }), null);
  assert.equal(lessonBefore({ screen: 'lesson', lesson: 'snake', page: 5 }).page, 4);
});

test('the words stand beside the picture only on a short screen, at the largest size that fits', () => {
  assert.equal(wordsBeside(1280, 800), false);
  assert.equal(wordsBeside(915, 412), true);
  assert.equal(wordsBeside(412, 915), false);
  assert.equal(wordSize((px) => px <= 24), 24);
  assert.equal(wordSize(() => true), 30);
  assert.equal(wordSize(() => false), 13);
});

test('all 13 lessons are ready, each with its own book on the bookcase', () => {
  const ids = lessonsReady().map((l) => l.id);
  assert.deepEqual(ids, LESSONS.map((l) => l.id));
  assert.deepEqual(Object.keys(BOOKS), ids);
  for (const id of ids) assert.ok(fs.existsSync(new URL(`../assets/lesson-books/${id}.webp`, import.meta.url)), id);
});

test('every book stands on a shelf, inside the bookcase, clear of its neighbours and of the cushion', () => {
  const places = shelfPlaces(LESSONS.map((l) => l.id), BOOKS);
  assert.equal(places.length, 13);
  for (const { id, box: [x, y, w, h], place } of places) {
    const shelf = SHELVES.find((s) => s.floor === y + h);
    assert.ok(shelf, `${id} floats`);
    assert.ok(h < shelf.h, `${id} is taller than its shelf`);
    assert.ok(x >= shelf.x0 && x + w <= shelf.free, id);
    assert.ok(w < place[2], `${id} touches its neighbour`);
  }
  assert.deepEqual(shelfPlaces(['snake'], BOOKS).map((p) => p.id), ['snake']);
});

test('a book is a big enough target on every screen, and wholly on it', () => {
  const places = shelfPlaces(LESSONS.map((l) => l.id), BOOKS).map((p) => p.place);
  for (const [w, h] of [[1280, 800], [1280, 626], [1024, 768], [1024, 600], [1024, 530], [915, 412], [844, 390], [667, 375], [592, 280]]) {
    const least = w < 600 ? 60 : minTarget(h); // the smallest phone's browser, where every button is a little smaller
    const { s, x, y } = fitPicture(w, h, CASE.size, places, { back: true, zoom: shelfZoom(w, h) });
    for (const [px, py, pw, ph] of places) {
      assert.ok(pw * s >= least && ph * s >= least, `${w}x${h}: ${Math.round(pw * s)} x ${Math.round(ph * s)}`);
      assert.ok(x + px * s >= 0 && x + (px + pw) * s <= w && y + py * s >= 0 && y + (py + ph) * s <= h, `${w}x${h}: off the screen`);
    }
  }
});

test('two doors, one bookcase: back leads to the room she came from', () => {
  for (const room of ['learn', 'play']) {
    assert.equal(ROOMS[room].books, 'lessons');
    assert.ok(DOORS[room].shape.bits);
    const [W, H] = ROOMS_ART[room].size;
    const [x, y, w, h] = DOORS[room].box;
    assert.ok(x > 0 && y > 0 && x + w < W && y + h < H, room);
    const shelf = navigate({ screen: 'room', room }, { type: 'openObject', object: 'books' });
    assert.deepEqual(shelf, { screen: 'lessons', from: room });
    const page = navigate(shelf, { type: 'openLesson', id: 'lamb' });
    assert.deepEqual(page, { screen: 'lesson', lesson: 'lamb', page: 1, from: room });
    assert.equal(navigate(page, { type: 'lessonPage', to: 'next' }).page, 2);
    assert.deepEqual(navigate(page, { type: 'lessonPage', to: 'before' }), shelf);
    assert.deepEqual(navigate({ ...page, page: TALK_PAGE }, { type: 'lessonPage', to: 'next' }), shelf);
    assert.deepEqual(navigate({ ...page, page: 7 }, { type: 'back' }), shelf);
    assert.deepEqual(navigate(shelf, { type: 'back' }), { screen: 'room', room });
    assert.deepEqual(navigate(page, { type: 'home' }), { screen: 'shelf' });
    assert.equal(navigate(shelf, { type: 'openLesson', id: 'nobody' }), shelf);
  }
  assert.equal(tuneFor('lesson'), null);
  assert.equal(tuneFor('lessons'), 'shelf');
  const board = { screen: 'board', book: 'abc' };
  assert.equal(navigate(board, { type: 'openLesson', id: 'lamb' }), board);
});
