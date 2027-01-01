// match-art.js — pure functions only. No DOM, no storage, no audio.
// The picture on a card of Match's levels 2 and 3: a card's `show` (src/match-levels.js) as HTML.

import { clayArt, clayObject, clayShadowArt, colorThingArt, clayGroup, LETTER_INK } from '../data/games.js';
import {
  shadeBlob, shadeThing, mixArt, turnedShadow, closeShapeArt, closeShapeThing, joinedShapes, joinedThing,
} from '../data/match-levels.js';
import { groupArt } from './finds.js';
import { casesArt, casesRoom } from './cases.js';
import { matViewBoxes, CARD_GAP } from './match-rules.js';

// A group of things, all groups of one set at one scale; 11 to 20 stand in two ten-frames.
function groupCard({ group, count }, set) {
  const made = (c) => groupArt(group, c, -1, CARD_GAP);
  const all = set.pairs.map((p) => made(p.right.show.count));
  const i = set.pairs.findIndex((p) => p.right.show.count === count);
  return clayGroup(all[i].svg, group, { mat: count > 10 }).replace(`viewBox="0 0 ${all[i].W} ${all[i].H}"`, `viewBox="${matViewBoxes(all)[i]}"`);
}

// A letter or a word in her tracing letters, every card of the set at one size.
function written(text, set, chars) {
  const of = (w) => [...w].map((l) => chars[l]);
  return casesArt(of(text), casesRoom(set.pairs.map((p) => of(p.left.show.write))), LETTER_INK);
}

// colorOf(digit): the color of a number's tile. chars: the letter files the play needs.
export function cardArt(show, { set, chars, colorOf }) {
  if (show.digit) return `<span class="gm-digit" style="color:${colorOf(String(show.digit))}">${show.digit}</span>`;
  if (show.group) return groupCard(show, set);
  if (show.tone) return show.blob ? shadeBlob(show.blob, show.tone) : shadeThing(show.shaded, show.color, show.tone);
  if (show.mix) return mixArt(...show.mix);
  if (show.colorThing) return clayArt(show.colorThing, 60, { forColor: true }) ?? colorThingArt(show.colorThing);
  if (show.write) return written(show.write, set, chars);
  if (show.object) return clayObject(show.object);
  if (show.shadow) return show.turn ? turnedShadow(show.shadow, show.turn) : clayShadowArt(show.shadow);
  if (show.shape) return closeShapeArt(show.shape);
  if (show.shapeThing) return closeShapeThing(show.shapeThing);
  if (show.shapes) return joinedShapes(show.shapes);
  return joinedThing(show.joined);
}
