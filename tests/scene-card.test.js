// Run: node --test tests/scene-card.test.js
// Slice 5T: one letter-and-word activity. The find scene's card shows her
// letter, big, beside the grey shadows of the pictures to find; each picture
// she finds flies into its own shadow; when all are found the card comes to the
// middle with the letter and all its pictures, then back to the board. English
// and Urdu (Urdu right to left). The scene's rules (data/finds.js) are unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { glyphOf } from '../src/session.js';
import { letterScene } from '../src/finds.js';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('the card names her letter as she sees it: the Urdu letter for its id, the letter itself otherwise', () => {
  assert.equal(glyphOf('ur-be'), 'ب');
  assert.equal(glyphOf('ur-alif-madd'), 'آ');
  assert.equal(glyphOf('B'), 'B');
  assert.equal(glyphOf('a'), 'a');
});

test('the scene has a shadow on the card for every picture to find', () => {
  let seed = 3;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const id of ['A', 'B', 'S', 'ur-be', 'ur-alif']) {
    const scene = letterScene(id, rand);
    if (!scene) continue;
    assert.equal(scene.items.filter((o) => o.right).length, scene.targets, id);
  }
});

test('scene.js: the card, the shadows, each find flying into its own shadow, and the card in the middle at the end', () => {
  const src = read('src/scene.js');
  assert.match(src, /card\.className = `sc-card\$\{urdu \? ' ur' : ''\}`/);
  assert.match(src, /if \(urdu\) card\.dir = 'rtl';/);
  assert.match(src, /big\.textContent = glyphOf\(char\);/);
  assert.match(src, /<div class="sc-shadow">\$\{picture\(o\)\}<\/div>/); // PR D: its clay picture (or its drawing)
  assert.match(src, /const slot = slotOf\.get\(it\.id\);/);
  assert.match(src, /cardInto\(card, \{ char, items: targets, color, picture \}\);\s*fitCard\(\);\s*card\.classList\.add\('show'\);/);
  assert.doesNotMatch(src, /BASKET|sc-basket|flyToBasket/, 'the basket is gone');
  const html = read('index.html');
  assert.match(html, /\.sc-shadow \{ filter: brightness\(0\); opacity: 0\.16; \}/, 'shadows are grey, never a colour hint');
  assert.match(html, /\.sc-card \{[^}]*pointer-events: none;/, 'the card never takes a tap');
  assert.match(html, /\.sc-card \{ right: 132px;/, 'on a phone the card stays left of the music corner');
});
