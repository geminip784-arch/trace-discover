// Run: node --test tests/lessons.test.js
// The little lessons: the approved words, which books are on the shelf, and the way through one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LESSONS } from '../data/lessons.js';
import { LESSON_SCENES } from '../data/lesson-scenes.js';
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
