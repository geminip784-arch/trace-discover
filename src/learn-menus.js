// learn-menus.js — the Learn room's pages of tiles (moved out of src/screens.js): the shape sorter's
// page and the flip books' five steps.

import { drawFlipMenu } from './flip-menu.js';
import { drawShapesMenu } from './shapes-menu.js';

const MENUS = { shapes: drawShapesMenu, flip: drawFlipMenu };
export const LEARN_MENUS = Object.keys(MENUS);

// state: the screen's (src/session.js). tools: { newGameStar, pick(tile, event) }.
export const drawLearnMenu = (view, state, tools) => MENUS[state.screen](view, tools);
