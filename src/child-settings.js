// child-settings.js — one child's settings on the children page (src/setup.js), for a
// parent. Opened by the Settings button on the child's row:
//   - "Unlock all levels" (Slice 5R) and where the maze games start;
//   - the play time limit, in minutes a day (src/play-limit.js);
//   - Clear progress: this child starts again from the beginning. It offers a backup
//     first and asks twice. The child, these settings and the other children stay;
//     the saved drawings stay too unless the parent turns that off;
//   - Remove: the child goes, with everything saved for them (asked twice).
// A new setting is one more line here, and its key goes in CHILD_SETTINGS (src/storage.js),
// so that clearing the progress leaves it alone.

import {
  readChildUnlockAll, saveChildUnlockAll, readChildQuestStart, saveChildQuestStart,
  readBackupData, clearChildProgress, removeChildProfile,
  readChildPlayLimit, saveChildPlayLimit, readChildPlayed,
} from './storage.js';
import { progressLine, progressOf } from './backup.js';
import { QUEST_LEVELS } from './quest.js';
import { LIMITS, playedLine } from './play-limit.js';
import { localDay } from './session.js';

const QUEST_LEVEL_NAMES = ['Easy', 'Medium', 'Hard'];

export const SETTINGS_CSS = `
  .kids .settings { margin-top: 12px; padding-top: 12px; border-top: 1px solid #454b75; display: grid; gap: 18px; }
  .kids .settings[hidden] { display: none; }
  .kids .set { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px 14px; }
  .kids .set > span { flex: 1 1 280px; min-width: 0; overflow-wrap: anywhere; }
  .kids .set small, .kids .switch small { display: block; color: #b8bdd6; font-size: 15px; }
  .kids .set [role=group] { display: flex; flex-wrap: wrap; gap: 8px; }
  .kids .set.wide > span { flex-basis: 100%; }
  .kids .set [role=group] button { padding: 0 16px; }
  .kids .set button[aria-pressed=true] { background: #FFD43B; color: #1B1F3B; }
  .kids .switch { display: flex; align-items: center; gap: 14px; }
  .kids .switch label { margin: 0; cursor: pointer; }
  .kids .switch button { position: relative; width: 72px; min-height: 0; height: 40px; padding: 0; flex: none;
    border-radius: 20px; background: #5a6088; transition: background 0.15s; }
  .kids .switch button::after { content: ''; position: absolute; top: 4px; left: 4px; width: 32px; height: 32px;
    border-radius: 50%; background: #fff; transition: left 0.15s; }
  .kids .switch button[aria-checked=true] { background: #FFD43B; }
  .kids .switch button[aria-checked=true]::after { left: 36px; }
  .kids .confirm .switch { margin: 0 0 16px; }
  .kids .confirm p:empty { display: none; }
`;

// Child `c`'s settings into `root`. name: the child's name, safe for HTML (setup.js esc).
// only: the only child on the device, who cannot be removed. backup: the page's Backup part
// (src/backup-view.js). onDone(text): progress was cleared or the child was removed.
export function createChildSettings(root, c, { name, only = false, backup, onDone = () => {} } = {}) {
  root.innerHTML = `
    <div class="switch"><button type="button" role="switch" id="unlock-${c.id}" aria-checked="${readChildUnlockAll(c.id)}"></button>
      <label for="unlock-${c.id}">Unlock all levels<small>For an older child: every game level is open, for this child only.</small></label></div>
    <div class="set"><span id="start-${c.id}">Adventure maze level<small>Where the maze games start for this child. It then gets harder or easier by itself.</small></span>
      <div role="group" aria-labelledby="start-${c.id}">${QUEST_LEVELS.map((n) => `<button type="button" data-level="${n}" aria-pressed="${readChildQuestStart(c.id) === n}">${QUEST_LEVEL_NAMES[n - 1]}</button>`).join('')}</div></div>
    <div class="set wide"><span id="limit-${c.id}">Play time limit<small>Minutes a day, for everything in the app. Then Jugnu goes to sleep until tomorrow; a game or a letter may be finished first. The World Health Organization advises at most an hour of screen time a day at ages 3 and 4.</small><small class="played"></small></span>
      <div role="group" aria-labelledby="limit-${c.id}">${[null, ...LIMITS].map((n) => `<button type="button" data-limit="${n ?? 'off'}" aria-pressed="${readChildPlayLimit(c.id) === n}">${n ?? 'Off'}</button>`).join('')}</div></div>
    <div class="set"><span>Progress<small class="so-far"></small></span><button type="button" class="danger clear">Clear progress</button></div>
    <div class="set"><span>Remove ${name}<small>${only ? 'At least one child is needed, so the only one cannot be removed.' : 'Takes this child off the device, with everything saved for them.'}</small></span>
      <button type="button" class="danger remove"${only ? ' disabled' : ''}>Remove</button></div>
    <div class="confirm" hidden></div>`;
  const $ = (sel) => root.querySelector(sel);
  const box = $('.confirm');
  const saved = () => readBackupData()?.find((k) => k.child.id === c.id)?.data ?? null; // null: test mode, or blocked
  const data = saved();
  $('.so-far').textContent = data ? `So far: ${progressLine(data)}.` : '';

  const levels = root.querySelectorAll('[data-level]');
  for (const b of levels) b.addEventListener('click', () => {
    if (!saveChildQuestStart(c.id, Number(b.dataset.level))) return;
    for (const o of levels) o.setAttribute('aria-pressed', String(o === b));
  });
  const limits = root.querySelectorAll('[data-limit]');
  const showPlayed = () => { $('.played').textContent = readChildPlayLimit(c.id) === null ? '' : playedLine(readChildPlayed(c.id, localDay(new Date()))); };
  showPlayed();
  for (const b of limits) b.addEventListener('click', () => {
    if (!saveChildPlayLimit(c.id, Number(b.dataset.limit))) return; // 'off' is no number: no limit
    for (const o of limits) o.setAttribute('aria-pressed', String(o === b));
    showPlayed();
  });
  const flip = (sw) => {
    const on = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', String(on));
    return on;
  };
  const unlockAll = $(`#unlock-${c.id}`);
  unlockAll.addEventListener('click', () => { if (!saveChildUnlockAll(c.id, flip(unlockAll))) flip(unlockAll); });

  // ---- the two things that cannot be undone ----

  function ask(html) {
    box.hidden = false;
    box.innerHTML = html;
    box.querySelector('.no').addEventListener('click', () => { box.hidden = true; box.replaceChildren(); });
    box.scrollIntoView?.({ block: 'nearest' });
  }

  function askClear() {
    const now = saved() ?? {};
    const { drawings } = progressOf(now);
    let keep = true;
    let backedUp = false;
    ask(`<p>Clear ${name}'s progress? ${name}'s stars, finds, name book, game levels and practice history on this device will be deleted, and ${name} starts again from the beginning. The name, picture and settings stay, and so does the other children's progress.</p>
      ${drawings ? `<div class="switch"><button type="button" role="switch" id="keep-${c.id}" aria-checked="true"></button><label for="keep-${c.id}">Keep the saved drawings (${drawings})</label></div>` : ''}
      <p class="backed" role="status"></p>
      <div class="row"><button type="button" class="main first">Save a backup first</button><button type="button" class="danger yes">Clear progress</button><button type="button" class="no">Cancel</button></div>`);
    const sw = box.querySelector('[role=switch]');
    sw?.addEventListener('click', () => { keep = flip(sw); });
    box.querySelector('.first').addEventListener('click', async () => {
      const out = await backup.save();
      backedUp ||= out.ok;
      const line = box.querySelector('.backed');
      if (line) line.textContent = out.text;
    });
    box.querySelector('.yes').addEventListener('click', () => {
      ask(`<p>Are you sure? This cannot be undone${backedUp ? ', except by restoring the backup you just saved' : ', and no backup was saved just now'}.${drawings && !keep ? ' The saved drawings are deleted too.' : ''}</p>
        <div class="row"><button type="button" class="danger yes">Yes, clear ${name}'s progress</button><button type="button" class="no">Keep it</button></div>`);
      box.querySelector('.yes').addEventListener('click', () => {
        onDone(clearChildProgress(c.id, { keepDrawings: keep })
          ? `${c.name || 'The child'}'s progress was cleared.`
          : 'Could not clear the progress: this device\'s storage is blocked, or the app is in test mode.');
      });
    });
  }

  // Only that child's own progress is deleted.
  function askRemove() {
    ask(`<p>Remove ${name}? ${name}'s stars, finds, name book and all their progress on this tablet will be deleted. The other children's progress stays.</p>
      <div class="row"><button type="button" class="danger yes">Yes, remove</button><button type="button" class="no">Keep ${name}</button></div>`);
    box.querySelector('.yes').addEventListener('click', () => {
      ask(`<p>Are you sure? This cannot be undone.</p>
        <div class="row"><button type="button" class="danger yes">Remove ${name} for good</button><button type="button" class="no">Keep ${name}</button></div>`);
      box.querySelector('.yes').addEventListener('click', () => {
        onDone(removeChildProfile(c.id) ? `${c.name || 'The child'} was removed.` : 'Could not remove: storage is full or blocked.');
      });
    });
  }

  $('.clear').addEventListener('click', askClear);
  $('.remove').addEventListener('click', askRemove);
}
