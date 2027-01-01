// backup-view.js — the Backup part of the children page (src/setup.js), for a parent:
// save a file with every child's progress, and bring children back from one, on this
// device or another. The file's rules: src/backup.js. Nothing is ever sent by the app
// itself: the parent picks where the file goes in the device's own share or save screen.

import { readBackupData, restoreBackup } from './storage.js';
import { packBackup, unpackBackup, backupName, planRestore, replaced, fits, progressLine, shortDay, MAX_FILE } from './backup.js';
import { isAppleTouch } from './notes.js';
import { ANIMAL_ART } from './art.js';
import { MAX_CHILDREN } from './children.js';

const WRONG = {
  'not-backup': 'That file is not a Little Lanterns backup, or it is damaged. Nothing was changed.',
  newer: 'That backup was made by a newer version of the app. Close the app fully, open it again with internet, and try once more. Nothing was changed.',
  empty: 'There are no children in that backup. Nothing was changed.',
  full: `There is only room for ${MAX_CHILDREN} children. Nothing was changed.`,
  missing: 'The children on this device have changed. Please choose the file again. Nothing was changed.',
  storage: 'Could not restore: this device\'s storage is full or blocked. Nothing was changed.',
};

const NO_FILE = { ok: false, text: 'Could not make a backup: this device\'s storage is blocked, or the app is in test mode.' };

// The section into `root`. first: the first run (nothing to save yet, only to restore).
// onRestored(): children came back. Returns { refresh({ busy }), save() }: the children may have
// changed (busy: a child's form is open, so nothing here can be tapped); save a backup, from
// a tap elsewhere on the page (a promise of { ok, text }, text for the parent to read there).
export function createBackup(root, { first = false, onRestored = () => {} } = {}, doc = document) {
  const apple = isAppleTouch(navigator);
  const canSend = (() => {
    try { return navigator.canShare?.({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] }) === true; } catch { return false; }
  })();
  // An iPhone's Home Screen app cannot download a file well: it opens it, with no way back. It shares it instead.
  const canDownload = !(apple && canSend);
  root.innerHTML = first
    ? `<p>Played before, here or on another device? Bring the progress back from a backup file.</p>
       <div class="row"><button type="button" class="restore">Restore a backup</button></div>`
    : `<h2>Backup</h2>
       <p>All progress is saved on this device only. A backup file keeps a copy of every child's stars, levels and saved drawings, in case the device is lost, reset or replaced. The children's names are in it too, so keep it somewhere private.</p>
       <div class="row">
         ${canSend ? `<button type="button" class="main send">${apple ? 'Save a backup' : 'Send a backup'}</button>` : ''}
         ${canDownload ? `<button type="button" class="save${canSend ? '' : ' main'}">${canSend ? 'Save to this device' : 'Save a backup'}</button>` : ''}
         <button type="button" class="restore">Restore a backup</button>
       </div>
       ${apple && canSend ? '<p class="tip">Choose Save to Files and pick iCloud Drive, or mail it to yourself.</p>'
    : canSend ? '<p class="tip">Send it to Google Drive or mail it to yourself: a copy kept only on this device is lost with it.</p>' : ''}`;
  root.insertAdjacentHTML('beforeend', '<input type="file" hidden aria-label="Backup file"><p class="said" role="status"></p><div class="review" hidden></div>');
  const $ = (sel) => root.querySelector(sel);
  const say = (text) => { $('.said').textContent = text; };
  const review = $('.review');
  let file = null; // the opened backup, while the parent chooses

  // ---- save ----

  function makeFile() {
    const kids = readBackupData();
    if (!kids) return null;
    const now = new Date();
    return new File([packBackup(kids, now)], backupName(now), { type: 'text/plain' });
  }

  // Each answers { ok, text }: text is for the parent.
  async function send() {
    const f = makeFile(); // nothing may be waited for before share(): the tap would no longer count
    if (!f) return NO_FILE;
    try {
      await navigator.share({ files: [f] });
      return { ok: true, text: `${f.name} was handed over. Please check that it arrived where you sent it.` };
    } catch (e) {
      return { ok: false, text: e?.name === 'AbortError' ? 'No backup was saved.' : `Could not send the backup.${canDownload ? ' Try Save to this device.' : ''}` };
    }
  }

  function download() {
    const f = makeFile();
    if (!f) return NO_FILE;
    const a = doc.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    root.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    return { ok: true, text: `${f.name} goes to this device's Downloads. Copy it to another place too.` };
  }

  $('.send')?.addEventListener('click', async () => say((await send()).text));
  $('.save')?.addEventListener('click', () => say(download().text));

  // ---- restore ----

  function close() {
    file = null;
    review.hidden = true;
    review.replaceChildren();
  }

  $('.restore').addEventListener('click', () => $('input').click());
  $('input').addEventListener('change', async () => {
    const f = $('input').files[0];
    if (!f) return;
    close();
    say('');
    let out = { ok: false, reason: 'not-backup' };
    try { if (f.size <= MAX_FILE) out = unpackBackup(await f.text()); } catch { /* unreadable: not a backup */ }
    $('input').value = ''; // so the same file can be chosen again
    if (!out.ok) { say(WRONG[out.reason]); return; }
    file = out;
    drawReview();
    review.scrollIntoView?.({ block: 'nearest' });
  });

  // Each child in the file beside the same child here, with a choice. Nothing is
  // changed before Restore, and replacing progress asks once more.
  function drawReview() {
    const device = readBackupData();
    if (!device) { close(); say(WRONG.storage); return; }
    const plan = planRestore(file.kids, device);
    review.hidden = false;
    const day = Number.isNaN(Date.parse(file.made)) ? '' : ` from ${shortDay(file.made)}`;
    review.innerHTML = '<h2></h2><ul></ul><div class="ask"></div>';
    review.querySelector('h2').textContent = `Backup${day}`;
    review.querySelector('ul').replaceChildren(...plan.map(row));
    const ask = review.querySelector('.ask');
    ready();

    function row(p) {
      const li = doc.createElement('li');
      li.innerHTML = `<div class="row"><div class="pic" style="background:${p.kid.child.color}">${ANIMAL_ART[p.kid.child.animal]}</div><div class="who"><b></b></div></div>
        <p class="there"></p><p class="here"></p><div class="row choice" role="group"></div>`;
      li.querySelector('b').textContent = p.kid.child.name;
      li.querySelector('.there').textContent = `In the backup: ${progressLine(p.kid.data)}.`;
      li.querySelector('.here').textContent = p.kind === 'new' ? 'Not on this device yet.'
        : p.kind === 'same' ? 'Already the same on this device.' : `On this device: ${progressLine(p.here.data)}.`;
      const choice = li.querySelector('.choice');
      if (p.kind === 'same') { choice.remove(); return li; }
      const options = p.kind === 'new' ? [['Add', true], ['Leave out', false]] : [['Keep this device\'s', false], ['Use the backup\'s', true]];
      choice.setAttribute('aria-label', p.kid.child.name);
      choice.append(...options.map(([label, use]) => {
        const b = doc.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.setAttribute('aria-pressed', String(p.use === use));
        b.addEventListener('click', () => {
          p.use = use;
          for (const o of choice.children) o.setAttribute('aria-pressed', String(o === b));
          ready();
        });
        return b;
      }));
      return li;
    }

    function buttons(text, yes, onYes, no, onNo, danger = false) {
      ask.className = danger ? 'ask confirm' : 'ask';
      ask.innerHTML = `<p></p><div class="row"><button type="button" class="${danger ? 'danger' : 'main'} yes"></button><button type="button" class="no"></button></div>`;
      ask.querySelector('p').textContent = text;
      ask.querySelector('.yes').textContent = yes;
      ask.querySelector('.no').textContent = no;
      ask.querySelector('.yes').addEventListener('click', onYes);
      ask.querySelector('.no').addEventListener('click', onNo);
    }

    function ready() {
      const some = plan.some((p) => p.use);
      const room = fits(plan, device);
      buttons(!room ? `There is only room for ${MAX_CHILDREN} children: leave someone out.` : some ? '' : 'Nothing to restore.',
        'Restore', () => (replaced(plan).length ? sure() : restore()), 'Cancel', () => { close(); say('Nothing was changed.'); });
      ask.querySelector('p').hidden = room && some;
      ask.querySelector('.yes').disabled = !some || !room;
    }

    function sure() {
      const lost = replaced(plan).map((p) => `${p.here.child.name} (${progressLine(p.here.data)})`).join(' and ');
      buttons(`This deletes the progress now on this device for ${lost} and puts the backup's in its place. It cannot be undone.`,
        'Yes, replace it', restore, 'Go back', ready, true);
      ask.scrollIntoView?.({ block: 'nearest' });
    }

    function restore() {
      const chosen = plan.filter((p) => p.use);
      const out = restoreBackup(chosen.map((p) => ({ kid: p.kid, into: p.here?.child.id ?? null })));
      close();
      if (!out.ok) { say(WRONG[out.reason] ?? WRONG.storage); return; }
      onRestored();
      say(`Restored ${chosen.map((p) => p.kid.child.name).join(', ')}.`);
    }
  }

  return {
    save: async () => (canDownload ? download() : send()),
    refresh({ busy = false } = {}) {
      for (const b of root.querySelectorAll('.send, .save, .restore')) b.disabled = busy;
      if (busy) close(); else if (file) drawReview();
    },
  };
}
