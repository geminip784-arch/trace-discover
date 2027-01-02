// gear-hold.js — the clay gear for a grown-up, bottom left: press and hold it for LOCK_MS
// (a ring fills round it) and it opens; a shorter press only wiggles it.
// The front door's gear (src/screens.js drawDoor) leads to the children page.

import { LOCK_MS } from './children.js';
import { createHold } from './hold.js';
import { GEAR } from './art.js';

export const gearHTML = (label) => `<div class="gear" role="button" aria-label="${label}">${GEAR}<svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" pathLength="100"/></svg></div>`;

// gear: the element gearHTML made. onDone(): held long enough.
export function holdGear(gear, { isBusy = () => false, onDone }) {
  const ring = gear.querySelector('.ring circle');
  let holdId = null;
  const hold = createHold({
    ms: LOCK_MS,
    onProgress: (f) => {
      ring.style.strokeDashoffset = String(100 * (1 - f));
      gear.classList.toggle('holding', f > 0 && f < 1);
    },
    onDone: () => { holdId = null; if (!isBusy()) onDone(); },
    onShort: () => {
      gear.classList.remove('wiggle');
      void gear.offsetWidth; // start the animation again
      gear.classList.add('wiggle');
    },
  });
  const step = (now) => {
    if (!hold.holding()) return;
    hold.tick(now);
    requestAnimationFrame(step);
  };
  gear.addEventListener('click', (e) => e.stopPropagation()); // the hold is the gear's only answer
  gear.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (isBusy() || holdId !== null) return;
    holdId = e.pointerId;
    try { gear.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    hold.press(performance.now());
    requestAnimationFrame(step);
  });
  const letGo = (e) => {
    if (e.pointerId !== holdId) return;
    holdId = null;
    hold.release(performance.now());
  };
  gear.addEventListener('pointerup', letGo);
  gear.addEventListener('lostpointercapture', letGo);
  gear.addEventListener('pointercancel', (e) => {
    if (e.pointerId !== holdId) return;
    holdId = null;
    hold.cancel();
  });
}
