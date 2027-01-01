// install-guide.js — the install guide, for a parent, over the children page (src/setup.js):
// putting the app on the home screen, and keeping a child inside it, on an iPhone or iPad
// and on Android. It opens on the steps for the device in hand; the other device's are one
// tap away. It saves nothing and reads nothing that is saved.
//
// The steps follow the makers' own help pages, read on January 1, 2027 (CHECKED is shown on
// the page; change it when the steps are checked again):
//   Apple, Turn a website into an app in Safari: support.apple.com/guide/iphone/iphea86e5236/ios
//     and support.apple.com/guide/ipad/ipad8f1f7a29/ipados
//   Apple, Use Guided Access: support.apple.com/en-us/111795
//   Google, Use web apps (Chrome on Android): support.google.com/chrome/answer/9658361
//   Google, Pin and unpin screens: support.google.com/android/answer/9455138
//   Samsung, Cannot exit app (pinning): samsung.com/us/support/troubleshoot/TSG10004580

import { isAppleTouch } from './notes.js';

export const CHECKED = 'January 2027';

// Opened from its icon, not in a browser tab?
export const isInstalled = (win = window) => win.navigator?.standalone === true
  || ['standalone', 'fullscreen'].some((mode) => win.matchMedia?.(`(display-mode: ${mode})`).matches === true);

const icon = (name, body) => `<svg class="ico" viewBox="0 0 24 24" role="img" aria-label="${name}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const SHARE = icon('a square with an arrow up', '<path d="M8 10H5v11h14V10h-3M12 15V3M8 7l4-4 4 4"/>');
const DOTS = icon('three dots', '<path d="M12 5v.01M12 12v.01M12 19v.01" stroke-width="4"/>');

// What the guide says for each device. `address`: where the app is, safe for HTML.
export const GUIDES = {
  apple: {
    name: 'iPhone or iPad',
    warn: 'Do this before a child starts to play. Progress made in Safari stays in Safari: the app on the Home Screen starts empty.',
    install: (address) => [
      `Open Safari and go to <b class="address">${address}</b>`,
      `Tap <b>Share</b> ${SHARE}. On an iPhone it can be inside the menu button beside the address.`,
      'Scroll down and tap <b>Add to Home Screen</b>. If it is not there, tap <b>View More</b>, or <b>Edit Actions</b> at the end of the list.',
      'Turn on <b>Open as Web App</b>, then tap <b>Add</b>.',
      'Open Little Lanterns from its new icon, and keep it open for a few minutes with internet. After that it also works without.',
      'Add the children there, and always play from the icon.',
    ],
    played: {
      title: 'Already played in Safari?',
      steps: [
        'In Safari, open this children page and tap <b>Save a backup</b>. Choose <b>Save to Files</b>.',
        'Open the app from its icon and tap <b>Restore a backup</b>. Choose that file.',
        'Check that the stars are there, and play only from the icon from then on.',
      ],
    },
    after: 'Deleting the icon deletes the progress inside it. Save a backup first.',
    inside: {
      name: 'Guided Access',
      once: [
        'Open the device\'s <b>Settings</b>, then <b>Accessibility</b>, then <b>Guided Access</b>, and turn it on.',
        'Tap <b>Passcode Settings</b> and set a passcode the child does not know.',
      ],
      start: [
        'Open Little Lanterns and turn the device sideways.',
        'Press the side button (iPhone) or the top button (iPad) three times quickly. On a device with a Home button, press that one. If a list appears, tap <b>Guided Access</b>.',
        'Tap <b>Start</b>.',
      ],
      stop: ['Press the same button three times again. If nothing happens on iOS 18 or older, press it twice.', 'Enter the passcode, then tap <b>End</b>.'],
      note: 'The iPhone cannot call emergency services while Guided Access is on. End it first.',
    },
  },
  android: {
    name: 'Android',
    warn: '',
    install: (address) => [
      `Open Chrome and go to <b class="address">${address}</b>`,
      `Tap Chrome's menu, the three dots ${DOTS}`,
      'Tap <b>Install and create shortcut</b> (in some versions <b>Add to Home screen</b>), then <b>Install</b>. Do not pick Create shortcut: that only opens a browser tab.',
      'Open Little Lanterns from its new icon, and keep it open for a few minutes with internet. After that it also works without.',
    ],
    played: {
      title: 'Already played in Chrome?',
      steps: ['The progress is in the app too: nothing to move. Progress from another browser, such as Samsung Internet, stays there: save a backup in it, and restore it in the app.'],
    },
    after: 'Clearing Chrome\'s browsing data can delete the progress. Save a backup first.',
    inside: {
      name: 'app pinning',
      once: [
        'Give the device a screen lock (a PIN, pattern or password) the child does not know.',
        'On a Samsung, open <b>Settings</b>, then <b>Security and privacy</b>, then <b>Other security settings</b> (or <b>More security settings</b>), and turn on <b>Pin app</b> (or <b>Pin windows</b>). On another device, search Settings for <b>pin</b>.',
        'In the same place, turn on <b>Ask for PIN before unpinning</b> (it can also say pattern, password or screen lock).',
      ],
      start: [
        'Open Little Lanterns.',
        'Open the recent apps: swipe up from the bottom edge and hold, or tap the Recents button. In full screen, a first swipe up shows the buttons.',
        'Tap the app\'s round icon above its picture, then <b>Pin this app</b>.',
      ],
      stop: ['Swipe up from the bottom edge and hold. With buttons, hold <b>Back</b> and <b>Recents</b> together.', 'Enter the PIN if it asks.'],
      note: '',
    },
  },
};

export const INSTALL_CSS = `
  .kids .guide .top { display: flex; align-items: center; gap: 16px; margin-bottom: 16px; }
  .kids .guide h1 { margin: 0; min-width: 0; }
  .kids .guide h2 { margin: 36px 0 12px; }
  .kids .guide h3 { font-size: 20px; margin: 20px 0 8px; }
  .kids .guide .device button[aria-pressed=true] { background: #FFD43B; font-weight: 700; }
  .kids .guide ol { margin: 0 0 16px; padding: 0; list-style: none; counter-reset: step; display: grid; gap: 8px; }
  .kids .guide ol li { counter-increment: step; position: relative; padding: 12px 14px 12px 58px; min-height: 32px; }
  .kids .guide ol li::before { content: counter(step); position: absolute; left: 14px; top: 11px; width: 30px; height: 30px; border-radius: 50%;
    background: #FFD43B; color: #1b1f3a; font-weight: 700; font-size: 17px; line-height: 30px; text-align: center; }
  .kids .guide b { color: #fff; }
  .kids .guide .address { overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
  .kids .guide .ico { width: 24px; height: 24px; vertical-align: -5px; color: #FFD43B; }
  .kids .guide .warn, .kids .install.first { padding: 14px 16px; border-radius: 12px; background: #3a2f5c; }
  .kids .guide .warn { color: #fff; }
  .kids .install.first { margin: 0 0 24px; }
  .kids .install.first p { color: #fff; margin-bottom: 12px; }
  .kids .done ~ .install { margin-top: 40px; }
`;

// The children page's own part: a line and the button. first: the first run, where it
// stands at the top, and only in a browser tab (an installed app has nothing to install).
export function installPart({ first = false, apple = isAppleTouch(navigator), installed = isInstalled() } = {}) {
  const button = (text) => `<div class="row"><button type="button" class="open-guide">${text}</button></div>`;
  if (!first) {
    return `<section class="install"><h2>Install guide</h2>
      <p>How to put the app on the home screen, and how to keep a child from leaving it.</p>${button('Open the guide')}</section>`;
  }
  if (installed) return '';
  return `<section class="install first"><p>${apple
    ? 'On an iPhone or iPad, put the app on the Home Screen before you add a child. Progress made in Safari does not move there.'
    : 'The app works best from the home screen: full screen, and without internet.'}</p>${button('How to install it')}</section>`;
}

const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const list = (steps) => `<ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol>`;

// One device's steps, as HTML. installed: this device already runs the installed app.
export function guideHTML(device, { address, installed = false }) {
  const g = GUIDES[device];
  const { inside } = g;
  return `
    <h2>Put it on the home screen</h2>
    ${installed ? '<p class="installed">This device is done: you opened the app from its icon.</p>' : g.warn ? `<p class="warn">${g.warn}</p>` : ''}
    ${list(g.install(esc(address)))}
    <h3>${g.played.title}</h3>
    ${g.played.steps.length > 1 ? list(g.played.steps) : `<p>${g.played.steps[0]}</p>`}
    <p>${g.after}</p>
    <h2>Keep a child inside the app</h2>
    <p>This uses the device's own ${inside.name}. The child cannot leave the app until you end it.</p>
    <h3>Set it up once</h3>${list(inside.once)}
    <h3>Each time, before you hand it over</h3>${list(inside.start)}
    <h3>To end it</h3>${list(inside.stop)}
    ${inside.note ? `<p class="warn">${inside.note}</p>` : ''}`;
}

// The guide in place of the children page's own content (`page`). onBack(): that page shows again.
export function showInstallGuide(page, { onBack = () => {} } = {}) {
  const doc = page.ownerDocument;
  const main = page.querySelector('main');
  const scrolled = page.scrollTop;
  const mine = isAppleTouch(navigator) ? 'apple' : 'android';
  const address = location.host + location.pathname.replace(/index\.html$/, '');

  const view = doc.createElement('main');
  view.className = 'guide';
  view.innerHTML = `
    <div class="top"><button type="button" class="back">Back</button><h1 tabindex="-1">Install guide</h1></div>
    <div class="row device" role="group" aria-label="Your device">${Object.entries(GUIDES).map(([id, g]) => `<button type="button" data-device="${id}">${g.name}</button>`).join('')}</div>
    <div class="steps"></div>
    <p>Names in the menus can differ a little from one version to the next. Checked in ${CHECKED}.</p>
    <div class="row done"><button type="button" class="main back">Back to the children</button></div>`;
  const show = (device) => {
    view.querySelector('.steps').innerHTML = guideHTML(device, { address, installed: device === mine && isInstalled() });
    for (const b of view.querySelectorAll('[data-device]')) b.setAttribute('aria-pressed', String(b.dataset.device === device));
  };
  for (const b of view.querySelectorAll('[data-device]')) b.addEventListener('click', () => show(b.dataset.device));
  for (const b of view.querySelectorAll('.back')) b.addEventListener('click', () => {
    view.remove();
    main.hidden = false;
    page.scrollTop = scrolled;
    onBack();
  });
  show(mine);
  main.hidden = true;
  page.appendChild(view);
  page.scrollTop = 0;
  view.querySelector('h1').focus({ preventScroll: true });
}
