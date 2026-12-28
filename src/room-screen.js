// room-screen.js — a room's screen for the shell (src/screens.js), moved out of it as it was.
// drawRoom(view, room, { manifest, due, isBusy, pick, sparkle, soon }): draws the room.
//   due: today's due letters; isBusy(): an opening animation is playing, so taps wait;
//   pick(el, event): the tapped object pops, then its event is played; sparkle(view, point): a tap on
//   decor; soon(view, box, el): Jugnu's gentle "coming soon".

import { DOORS } from '../data/lesson-books.js';
import { ROOMS_ART } from '../data/rooms.js';
import { childById } from './children.js';
import { nextSurprise } from './explore-screens.js';
import { loadChar } from './game.js';
import { avatarArt } from './home-layout.js';
import { NAME_ID, nameOf, spacedNameWidth, nameFits } from './name.js';
import { drawPicture } from './room-view.js';
import { LEARN_LABELS, NAME_PLATE, namePlate, ROOMS, BOARD_OBJECTS } from './rooms.js';
import { booksWithDue } from './session.js';
import { currentChild, readChildren, readProfile } from './storage.js';

// ---- a room (Slice H2): the objects in it are the buttons ----
// The room picture with each tappable object's cut-out laid over it (src/room-view.js).
// An object opens what src/rooms.js ROOMS says; one not built yet ('soon')
// brings Jugnu, thinking, with his glow and a soft chime (comingSoon). Decor
// answers a tap with a little sound and sparkle, and never moves. A letter
// board with a letter due today glows softly on its object (the blackboard,
// the takhti, the abacus; her name: the desk), until it is done.
export function drawRoom(view, room, { manifest, due, isBusy, pick, sparkle, soon }) {
  const art = ROOMS_ART[room];
  const name = nameOf(readProfile().name);
  const dueObjects = new Set(booksWithDue(due).map((b) => BOARD_OBJECTS[b]).filter(Boolean));
  if (name.ok && due.includes(NAME_ID)) dueObjects.add('desk');
  // Slice 5U: the desk opens her name to write in one tap once it can be
  // written (its letters' files are there and it fits, as on the name book);
  // until then, the name book.
  let nameReady = false;
  if (room === 'learn' && name.ok) {
    Promise.all(name.letters.map((id) => loadChar(id, manifest))).then((chars) => {
      nameReady = chars.every(Boolean) && nameFits(spacedNameWidth(chars));
    });
  }
  const targets = [
    // The little lessons' shelf (Learn) or bookcase (Play) stands behind the room's own things.
    ...(DOORS[room] ? [{ ...DOORS[room], id: 'books', kind: 'object' }] : []),
    ...art.objects.map((o) => ({ ...o, kind: 'object', due: dueObjects.has(o.id) })),
    ...art.decor.map((d) => ({ ...d, kind: 'decor' })),
  ];
  const pic = drawPicture(view, {
    backdrop: art.backdrop, size: art.size, cell: art.cell, targets,
    labels: room === 'learn' ? learnLabels(name) : '',
    onTap: (id, kind, point) => {
      if (isBusy()) return;
      if (kind === 'decor') return sparkle(view, point);
      const el = pic.el(id);
      if (ROOMS[room][id] === 'soon') return soon(view, pic.screenBox(id), el);
      pick(el, { type: 'openObject', object: id, ready: nameReady, review: due.includes(NAME_ID), place: ROOMS[room][id] === 'surprise' ? nextSurprise() : null });
    },
  });
}

// The Learn room's labels, drawn in code (PR B; where: src/rooms.js
// LEARN_LABELS): A on the blackboard in chalk, آ on the takhti, 123 on a cream
// tag hung on the abacus, c, a, t on the toy blocks, and her name on the desk's plate (the app font,
// dark honey-brown, fitted) with her avatar badge at its left end if it fits.
function learnLabels(name) {
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const FONT = { latin: 'Fredoka, system-ui, sans-serif', urdu: "'Noto Naskh Arabic', serif" };
  const text = (l, x, y) => `<text x="${x}" y="${y}" font-family="${FONT[l.font]}" font-weight="${l.font === 'urdu' ? 700 : 600}" font-size="${l.size}" fill="${l.color}" text-anchor="middle" dominant-baseline="central">${esc(l.text)}</text>`;
  const { blackboard: bb, takhti: tk, abacus: ab, blocks } = LEARN_LABELS;
  const mid = (l) => [l.box[0] + l.box[2] / 2, l.box[1] + l.box[3] / 2];
  const [ax, ay] = ab.box, t = ab.tag;
  let out = `<g class="lbl-chalk" opacity="0.92">${text(bb, ...mid(bb))}</g>`
    + text(tk, mid(tk)[0], mid(tk)[1] + 14)
    + `<g class="lbl-tag"><path d="M${ax + ab.hook.x} ${ay + ab.hook.y} L${ax + t.x + t.w / 2} ${ay + t.y + 6}" stroke="#8A6A44" stroke-width="3" fill="none"/>`
    + `<rect x="${ax + t.x}" y="${ay + t.y}" width="${t.w}" height="${t.h}" rx="10" fill="#FFF4DA" stroke="#D9B98A" stroke-width="3"/>`
    + `<circle cx="${ax + t.x + t.w / 2}" cy="${ay + t.y + 8}" r="3.5" fill="#B08A5A"/>`
    + text(ab, ax + t.x + t.w / 2, ay + t.y + t.h / 2 + 4) + '</g>'
    + `<g class="lbl-blocks">${blocks.map((l) => text(l, l.x, l.y)).join('')}</g>`;
  const word = name.ok ? name.word : readProfile().name;
  if (word) {
    const kid = childById(readChildren(), currentChild());
    const p = namePlate(word, { avatar: !!kid });
    const badge = p.badge;
    if (badge) out += `<circle cx="${badge.x + badge.w / 2}" cy="${badge.y + badge.h / 2}" r="${badge.w / 2}" fill="${kid.color}" opacity="0.9"/>`
      + `<image href="${avatarArt(kid.animal)}" x="${badge.x + 4}" y="${badge.y + 4}" width="${badge.w - 8}" height="${badge.h - 8}"/>`;
    out += `<text class="lbl-name" x="${p.text.x}" y="${p.text.y}" font-family="${FONT.latin}" font-weight="600" font-size="${p.size}" fill="${NAME_PLATE.color}" text-anchor="middle" dominant-baseline="central">${esc(word)}</text>`;
  }
  return out;
}
