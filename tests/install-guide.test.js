// The install guide (src/install-guide.js): which device it opens on, when the first run
// offers it, and the things it must never leave out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GUIDES, guideHTML, installPart, isInstalled } from '../src/install-guide.js';

const win = (mode, standalone) => ({ navigator: { standalone }, matchMedia: (q) => ({ matches: q === `(display-mode: ${mode})` }) });

test('installed: from the icon on any device, never in a browser tab', () => {
  assert.equal(isInstalled(win('browser', undefined)), false);
  assert.equal(isInstalled(win('browser', false)), false); // Safari
  assert.equal(isInstalled(win('browser', true)), true);   // an iPhone's Home Screen app
  assert.equal(isInstalled(win('fullscreen', undefined)), true); // Android, as the manifest asks
  assert.equal(isInstalled(win('standalone', undefined)), true);
  assert.equal(isInstalled({}), false);
});

test('the first run offers it in a browser tab only, and warns on an iPhone or iPad', () => {
  assert.equal(installPart({ first: true, apple: true, installed: true }), '');
  assert.match(installPart({ first: true, apple: true, installed: false }), /before you add a child/);
  assert.doesNotMatch(installPart({ first: true, apple: false, installed: false }), /Safari/);
  assert.match(installPart({ apple: false, installed: true }), /open-guide/, 'the children page always has it');
});

test('both devices: every part has steps, and the address is safe', () => {
  for (const id of Object.keys(GUIDES)) {
    const html = guideHTML(id, { address: 'a.b/<i>' });
    assert.match(html, /a\.b\/&#60;i&#62;/);
    for (const part of ['once', 'start', 'stop']) assert.ok(GUIDES[id].inside[part].length >= 2, `${id} ${part}`);
    assert.doesNotMatch(html, /undefined/);
  }
});

test('an iPhone or iPad: install first, unless it is done; a backup moves progress from Safari', () => {
  assert.match(guideHTML('apple', { address: 'x' }), /before a child starts to play/);
  const done = guideHTML('apple', { address: 'x', installed: true });
  assert.doesNotMatch(done, /before a child starts to play/);
  assert.match(done, /This device is done/);
  assert.match(done, /Restore a backup/);
  assert.match(done, /emergency/);
});
