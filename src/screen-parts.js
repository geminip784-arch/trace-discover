// screen-parts.js — pure functions only. No DOM, no storage, no audio.
// Which corner buttons a screen shows, and its view's class names (moved out of
// src/screens.js render in PR K). state: a screen state (src/session.js).

import { NAME_BOOK } from './session.js';
import { EXPLORE_SCREENS } from './explore.js';
import { LESSON_SCREENS } from './lessons.js';
import { isFlip } from './flip.js';

const NO_HOME = ['door', 'shelf', 'children', 'goodnight'];
const NO_MUSIC = ['door', 'children', 'goodnight', 'lesson']; // a grown-up reads a lesson aloud, with no tune
// Back: one step up; from a room's screen, back to the room (Slice H2). In a room, home is the way out.
const HAS_BACK = ['board', 'games', 'play', 'drawing', 'drawings', 'dots', 'paper', NAME_BOOK, 'practice', 'detective', 'flip', 'shapes', 'words', 'numbers', 'everyday', 'toys', ...LESSON_SCREENS, ...EXPLORE_SCREENS];

// Which of the corner buttons show: { home, back, music, switch, showme }.
export function cornerButtons(state) {
  const { screen } = state;
  return {
    home: !NO_HOME.includes(screen),
    back: HAS_BACK.includes(screen),
    music: !NO_MUSIC.includes(screen) && !(screen === 'play' && isFlip(state.game)), // nor in a flip book, for the same reason
    switch: screen === 'shelf' || screen === 'goodnight', // at goodnight: another child's turn
    showme: screen === 'play',
  };
}

// The view's class names: the screen's own, and the game's or the room's.
export const viewClass = ({ screen, game, room }) =>
  `view view-${screen}${screen === 'play' ? ` view-play-${game}` : ''}${screen === 'room' ? ` view-room-${room}` : ''}`;
