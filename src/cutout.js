// cutout.js — an iPhone's camera cutout (the notch or the Dynamic Island), held
// sideways: the buttons and boards stand past it, the paintings still fill the
// screen. iPhones only: every other screen keeps its layout (the width stays 0).
// Imported before src/screens.js, so its resize listener runs before any layout.

import { isAppleTouch } from './notes.js';
import { setCutout } from './rooms.js';

export function readCutout() {
  if (!isAppleTouch(navigator)) return;
  const px = parseFloat(getComputedStyle(document.documentElement).scrollPaddingLeft) || 0; // index.html, from the phone itself
  setCutout(px);
  document.documentElement.style.setProperty('--cut', `${Math.round(px)}px`);
}
readCutout();
addEventListener('resize', readCutout);
