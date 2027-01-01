// detective-menu.js — Dot Detective's tile on the Urdu board and its three levels
// (Slice 10F; moved out of src/screens.js). screens.js says where a tap leads.

import { DETECTIVE_LEVELS } from './session.js';
import { readGameStars, readDetectivePlays, readUnlockAll, firstLevel } from './storage.js';
import { REWARD_STAR, DETECTIVE_TILE, detectiveLevelArt, pipsArt } from './art.js';
import { openTo } from './ages.js';
import { DETECTIVE, detectiveLevel, detectiveLock, detectiveGlow } from './detective.js';
import { JUGNU_IMG } from './match.js';

// The board's tile: a magnifying glass over a letter body. onTap(tile).
export function detectiveTile(onTap) {
  const el = document.createElement('div');
  el.className = 'tile bright detective-tile';
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', 'dot detective');
  el.innerHTML = DETECTIVE_TILE;
  el.addEventListener('click', () => onTap(el));
  return el;
}

// Three tiles, marked with 1, 2 or 3 pips. A level opens after 3 finished
// plays of the one before (td.detective); a locked tile is faint and wiggles.
// A finished level wears its star.
// pick(tile, event): an open level was tapped; onLocked(tile, glowTile): a locked one.
export function drawDetective(view, { newGameStar, pick, onLocked }) {
  view.innerHTML = `${JUGNU_IMG}<div class="gm-menu dd-menu"></div>`;
  const menu = view.querySelector('.gm-menu');
  menu.style.setProperty('--n', DETECTIVE_LEVELS.length);
  const stars = readGameStars();
  const plays = openTo(readDetectivePlays(), firstLevel('detective'), DETECTIVE.opensAfter); // her age opens the first ones
  const all = readUnlockAll(); // Slice 5R: the parent's switch
  for (const id of DETECTIVE_LEVELS) {
    const level = detectiveLevel(id);
    const lock = detectiveLock(level, plays, all);
    const open = lock === null;
    const el = document.createElement('div');
    el.className = `gm-tile${open ? '' : ' locked'}`;
    el.style.setProperty('--c', '#43A047');
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', id);
    el.dataset.game = id;
    el.innerHTML = detectiveLevelArt(level) + (open ? '' : pipsArt(lock));
    if (stars.includes(id)) {
      const st = document.createElement('span');
      st.className = `star${id === newGameStar ? ' new' : ''}`;
      st.innerHTML = REWARD_STAR;
      el.appendChild(st);
    }
    el.addEventListener('click', () => {
      if (!open) return onLocked(el, menu.querySelector(`[data-game="detective-${detectiveGlow(level, plays, all)}"]`));
      pick(el, { type: 'openDetectiveLevel', game: id, open });
    });
    menu.appendChild(el);
  }
}
