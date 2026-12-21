// board-view.js — a clay board on screen, under a writing page (PR E: E3 and E4).
// The practice pages, the tracing rounds and her name's rounds are written on
// the clay blackboard or the takhti (src/board.js), standing in the soft Learn
// room as the letter boards do: the room blurred behind, the board's picture
// cut to its own outline (src/board.js boardOutline) with a soft shadow under
// it. On a small screen the board fills the screen as before (Slice A2) and its
// picture's edges fade into the classroom wall. The board never takes a touch:
// the whole screen stays writable.
//
// mountBoard(area, kind) -> { img, place(board, inRoom), remove() }
//   board: a placement from src/board.js (placeBoard, fitBoard).
//   inRoom: whether it stands in the room (src/board.js boardRoom gave edges).

import { boardOutline, WALL, noteTop, tallNotePlace } from './board.js';
import { isShort } from './render.js';

// PR G: on a short screen the grown-up's line (#note) sits inside the board's
// writing surface, in the room kept above the top line (src/board.js NOTE_ROOM),
// never on the frame. PR H: on a taller screen it sits inside the surface too,
// between its top and the top writing line (`lineTop`, px; src/board.js tallNotePlace).
export function placeNote(note, board, h, lineTop = null) {
  if (!note) return;
  const tall = isShort(h) || lineTop === null ? null : tallNotePlace(board, lineTop);
  note.style.top = isShort(h) ? `${noteTop(board)}px` : tall ? `${tall.top}px` : '';
  note.classList.toggle('tight', !!tall?.tight);
}

export function mountBoard(area, kind) {
  const room = document.createElement('div');
  room.className = 'board-room';
  room.setAttribute('aria-hidden', 'true');
  const hold = document.createElement('div');
  hold.className = 'board-hold';
  const img = document.createElement('img');
  img.id = 'board-art';
  img.alt = '';
  img.draggable = false;
  hold.append(img);
  area.prepend(room, hold);
  const wallWas = area.style.background;
  area.style.background = WALL;
  area.dataset.board = kind;
  const mask = `url("data:image/svg+xml,${encodeURIComponent(boardOutline(kind))}")`;
  return {
    img,
    hold,
    place(b, inRoom) {
      if (img.getAttribute('src') !== b.file) img.src = b.file;
      Object.assign(img.style, { left: `${b.image.x}px`, top: `${b.image.y}px`, width: `${b.image.w}px`, height: `${b.image.h}px` });
      room.hidden = !inRoom;
      area.classList.toggle('in-room', !!inRoom);
      // In the room: cut to the board's outline. Full screen: the edges fade into the wall (index.html).
      for (const k of ['maskImage', 'webkitMaskImage']) img.style[k] = inRoom ? mask : '';
      for (const k of ['maskSize', 'webkitMaskSize']) img.style[k] = inRoom ? '100% 100%' : '';
    },
    remove() {
      room.remove();
      hold.remove();
      area.style.background = wallWas;
      area.classList.remove('in-room');
      delete area.dataset.board;
      // PR H: the grown-up's line goes back to its own place (the games use it too).
      const note = document.getElementById('note');
      if (note) { note.style.top = ''; note.classList.remove('tight'); }
    },
  };
}
