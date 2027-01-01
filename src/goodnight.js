// goodnight.js — the play time limit's last screen: the home hills at night with Jugnu
// asleep under the moon. It stays until tomorrow (src/play-clock.js). Nothing here looks
// like a mistake or a punishment. For a grown-up: the gear (press and hold), then a sum,
// then more time. The small button top left goes to the front door, for another child.

import { HOME_ART } from './home-layout.js';
import { gearHTML, holdGear } from './gear-hold.js';
import { grownUpSum, MORE_MIN } from './play-limit.js';

const SHEET_MS = 30000; // the grown-up's card closes by itself: she may find the tablet next

// onMore(), onFree(): a grown-up gave 15 more minutes, or lifted the limit for today.
export function drawGoodnight(view, { isBusy = () => false, onMore, onFree }) {
  view.innerHTML = `<img class="gn-pic" src="${HOME_ART.scene}" alt="" draggable="false"><div class="gn-sky"></div><div class="gn-moon"></div>
    <div class="gn-jugnu"><span class="home-glow"></span><img src="${HOME_ART.jugnuSleep}" alt="" draggable="false"></div>
    ${gearHTML('More time (press and hold)')}
    <div class="gn-sheet" hidden></div>`;
  const sheet = view.querySelector('.gn-sheet');
  let timer = 0;
  const close = () => { clearTimeout(timer); sheet.hidden = true; sheet.replaceChildren(); };
  const show = (html) => {
    clearTimeout(timer);
    timer = setTimeout(close, SHEET_MS);
    sheet.hidden = false;
    sheet.innerHTML = html;
  };
  const on = (sel, fn) => sheet.querySelector(sel).addEventListener('click', fn);

  function ask() {
    const sum = grownUpSum();
    show(`<p>For a grown-up: ${sum.a} + ${sum.b} = ?</p>
      <div class="gn-row">${sum.choices.map((n) => `<button type="button" data-n="${n}">${n}</button>`).join('')}</div>`);
    // A wrong number only closes the card: the gear is there to try again.
    for (const b of sheet.querySelectorAll('[data-n]')) b.addEventListener('click', () => (Number(b.dataset.n) === sum.answer ? offer() : close()));
  }
  function offer() {
    show(`<p>Play time is over for today.</p>
      <div class="gn-row"><button type="button" class="more">${MORE_MIN} more minutes</button><button type="button" class="free">No limit today</button><button type="button" class="no">Close</button></div>`);
    on('.more', () => { close(); onMore(); });
    on('.free', () => { close(); onFree(); });
    on('.no', close);
  }
  holdGear(view.querySelector('.gear'), { isBusy, onDone: ask });
}
