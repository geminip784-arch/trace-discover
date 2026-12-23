// quest-game.js — the jungle adventure "Find the lost duck", on screen: a friend,
// a dark maze, a tortoise she may stop and help, one round of Sort it, the way
// home, and a happy end. The steps, the lines and the level are in src/quest.js,
// the mazes in src/maze.js and src/maze-view.js. Where she is saved after every
// step (td.quest): she may leave at any time and carry on there.
// Child-screen rules: no reading, at most two choices, nothing red, no failure
// sound; walking past the tortoise costs nothing, and the story comes back to her.

import { QUEST_ID, QUEST_WORD, QUEST_NOTES, FRIENDS, nextStep, pickFriend, packBoard } from './quest.js';
import { storyArt, POND, POWER_ART, WALK_ART, ARROW } from './quest-art.js';
import { createStage, addBackdrop, picture } from './quest-stage.js';
import { playMaze } from './maze-view.js';
import { playSort } from './sort.js';
import { replay } from './match.js';
import { labelItem, pointAt } from './howto-view.js';
import { shuffle } from './finds.js';
import { gameLogEntry } from './games.js';
import { avatarArt } from './home-layout.js';
import { markSeen, HOWTO_DELAY_MS } from './howto.js';
import { childById } from './children.js';
import { readQuest, saveQuest, readHowto, saveHowto, readChildren, currentChild, logAttempt } from './storage.js';
import { popSound, chime, letterChime } from './audio.js';

const PICK_MS = 260;
const TURN_MS = 3500;  // each part of a long line, on a small phone
const MAZE_SEEN = 'quest-maze'; // in td.howto: she has seen Jugnu fly the way in a maze
const ROCKS = [180, 130, 70, 0]; // Tortoise on her back, and after each tap

// onDone(): the end of the story. onNote(text): writes the grown-up's line, note: its element.
export function playQuest(view, { onDone = () => {}, onNote = () => {}, note = null, rand = Math.random }) {
  const child = childById(readChildren(), currentChild());
  const hero = avatarArt(child?.animal ?? 'cat');
  let quest = readQuest();
  let part = null;     // the step on screen: { showMe, pause, resume, stop }
  let alive = true;
  let paused = false;
  let opened = performance.now();

  const save = (q) => { quest = q; saveQuest(q); };
  const log = (set) => logAttempt(gameLogEntry({ game: QUEST_ID, set, ok: true, ms: performance.now() - opened }));

  // The grown-up's line; where it does not fit (a small phone), its parts in turn.
  let turns = null;
  function say(line) {
    clearInterval(turns);
    const parts = [line].flat();
    onNote(parts.join(' '));
    if (parts.length < 2 || !note || note.scrollWidth <= note.clientWidth) return;
    let i = 0;
    onNote(parts[0]);
    turns = setInterval(() => { if (!paused) onNote(parts[(i += 1) % parts.length]); }, TURN_MS);
  }

  function show() {
    part?.stop();
    opened = performance.now();
    part = { friend: friendStep, lost: () => scene('lost'), search: searchStep, found: () => scene('found'), pack: packStep, home: homeStep, back: backStep, cheer: () => scene('cheer') }[quest.step]();
    if (paused) part.pause();
  }
  const next = () => {
    if (!alive) return;
    if (quest.step === 'cheer') { save(nextStep(quest)); return onDone(); }
    save(nextStep(quest));
    show();
  };

  // A step that is one still board: pauses its clock, stops its board.
  const still = (stage, showMe) => ({
    showMe, stage,
    pause() { stage.paused = true; },
    resume() { stage.paused = false; },
    stop() { stage.stop(); },
  });

  // "?": Jugnu points at each thing she can tap.
  async function pointEach(stage, els) {
    for (const el of els) if (stage.alive && el.isConnected) await pointAt(stage.el, el, { ms: 900 });
    return true;
  }

  // Two clay tiles, one tap. items: [{ id, html }]. Resolves the id; each side at random.
  function choose(stage, parent, items, y, side) {
    const gap = Math.min(60, stage.w * 0.05);
    const tiles = [];
    let done = false;
    const chosen = new Promise((resolve) => items.forEach(({ id, html }, i) => {
      const el = stage.add('qs-tile', html, [stage.w / 2 + (i - 0.5) * (side + gap), y], side, side, parent);
      el.setAttribute('role', 'button');
      el.dataset.id = id;
      labelItem(el, id);
      el.addEventListener('click', async () => {
        if (done || stage.paused) return;
        done = true;
        popSound();
        el.classList.add('picked');
        if (await stage.wait(PICK_MS)) resolve(id);
      });
      tiles.push(el);
    }));
    return { tiles, chosen };
  }

  // ---- who comes along? ----
  function friendStep() {
    say(QUEST_NOTES.friend);
    const stage = createStage(view, { night: true });
    const side = Math.min(360, stage.h * 0.72, stage.w * 0.36);
    const { tiles, chosen } = choose(stage, stage.el, FRIENDS.map((id) => ({
      id, html: `${picture(storyArt(id, 1))}<span class="qs-power">${POWER_ART[id]}</span>`,
    })), stage.h * 0.5, side);
    tiles[FRIENDS.indexOf(quest.friend)]?.classList.add('last'); // the friend of her last adventure
    chosen.then((id) => { save(pickFriend(quest, id)); show(); });
    return still(stage, () => pointEach(stage, tiles));
  }

  // ---- the pictures between the games: everyone stands there, a green arrow goes on ----
  function scene(step) {
    const night = step === 'lost';
    const stage = createStage(view, { night });
    say(QUEST_NOTES[step === 'cheer' && quest.helped && !wentBack ? 'cheerToo' : step]);
    const cast = {
      lost: [['duck', 2, 0.62]],
      found: [['hero', 0, 0.36], ['duck', 5, 0.56], [quest.friend, 5, 0.66]],
      cheer: [['hero', 0, 0.36], ['duck', 5, 0.5], [quest.friend, 5, 0.66], ['tortoise', 5, 0.46]],
    }[step];
    const btn = Math.max(Math.min(128, Math.max(72, stage.h * 0.2)), stage.corner ? 0 : 90 / stage.s); // never under 88 px
    const W = stage.w - btn - 40;
    if (step === 'cheer') stage.add('qs-pond', picture(POND), [W * 0.5, stage.h * 0.76], W * 0.8, stage.h * 0.44);
    cast.forEach(([who, pose, tall], i) => {
      const h = stage.h * tall;
      const el = stage.add(`qs-figure${who === 'duck' && pose === 2 ? ' sad' : ''}`, picture(who === 'hero' ? hero : storyArt(who, pose)), [(W * (i + 0.5)) / cast.length + 20, stage.h * 0.94 - h / 2], Math.min(h, (W / cast.length) * 0.96), h);
      el.style.setProperty('--d', `${i * 0.18}s`);
      el.addEventListener('pointerdown', () => replay(el, 'wig'));
    });
    if (step !== 'lost') letterChime();
    const go = goButton(stage, btn, next);
    return still(stage, () => pointEach(stage, [go]));
  }
  function goButton(stage, size, then) {
    const el = stage.add('qs-go', ARROW, [stage.w - size / 2 - 14, stage.h - size / 2 - 14], size);
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', 'Next');
    let done = false;
    el.addEventListener('click', async () => {
      if (done || stage.paused) return;
      done = true;
      popSound();
      if (await stage.wait(PICK_MS)) then();
    });
    return el;
  }

  // ---- the mazes ----
  function maze(options) {
    const m = playMaze(view, {
      level: quest.level, friend: quest.friend, hero, rand,
      onHint: () => save({ ...quest, hints: quest.hints + 1 }),
      ...options,
      onDone: () => { log(quest.step); next(); },
    });
    // The first maze ever: Jugnu flies the first squares of the way, once.
    if (!readHowto().includes(MAZE_SEEN)) {
      m.stage.wait(HOWTO_DELAY_MS).then((ok) => ok && m.demo().then((shown) => shown && saveHowto(markSeen(readHowto(), MAZE_SEEN))));
    }
    return m;
  }
  function searchStep() {
    say(QUEST_NOTES[quest.friend]);
    let asking = null; // the card over the maze: what "?" points at
    const m = maze({
      kind: 'search', helped: quest.helped,
      onMeet: (resume) => meetTortoise(m.stage, (els) => { asking = els; }, (helped) => {
        asking = null;
        save({ ...quest, helped });
        say(helped ? QUEST_NOTES.thanks : QUEST_NOTES[quest.friend]);
        resume(helped);
      }),
    });
    return { ...m, showMe: () => (asking ? pointEach(m.stage, asking) : m.showMe()) };
  }
  function homeStep() {
    say(QUEST_NOTES.home);
    return maze({ kind: 'home', helped: quest.helped, word: QUEST_WORD, onGate: () => say(QUEST_NOTES.gate) });
  }

  // ---- the tortoise ----
  // A clay card over the maze: Tortoise on her back, and two pictures: help, or walk on.
  async function meetTortoise(stage, ask, then) {
    say(QUEST_NOTES.meet);
    const over = stage.add('qs-over', '', [stage.w / 2, stage.h / 2], stage.w, stage.h);
    over.addEventListener('pointerdown', (e) => e.stopPropagation()); // her taps are the card's, not the maze's
    const tall = stage.h * 0.36;
    const tortoise = stage.add('qs-tortoise', picture(storyArt('tortoise', 2)), [stage.w / 2, stage.h * 0.23], tall, tall, over);
    tortoise.style.setProperty('--r', `${ROCKS[0]}deg`);
    const side = Math.min(270, stage.h * 0.46);
    const { tiles, chosen } = choose(stage, over, shuffle([
      { id: 'quest-help', html: `${picture(storyArt('tortoise', 5))}<span class="qs-power qs-me">${picture(hero)}</span>` },
      { id: 'quest-walk', html: WALK_ART },
    ], rand), stage.h * 0.7, side);
    ask(tiles);
    const id = await chosen;
    if (!stage.alive) return;
    if (id === 'quest-help') {
      for (const el of tiles) el.remove();
      Object.assign(tortoise.style, { top: `${stage.h * 0.2}px`, left: `${stage.w / 2 - stage.h * 0.3}px`, width: `${stage.h * 0.6}px`, height: `${stage.h * 0.6}px` });
      ask([tortoise]);
      say(QUEST_NOTES.rock);
      if (!await rock(stage, tortoise)) return;
    }
    over.remove();
    then(id === 'quest-help');
  }

  // She taps Tortoise: each tap rocks her further, until she stands. Resolves true then.
  function rock(stage, el) {
    el.classList.add('rock');
    return new Promise((resolve) => {
      let taps = 0;
      el.addEventListener('click', async () => {
        if (stage.paused || taps >= ROCKS.length - 1) return;
        taps += 1;
        popSound();
        el.style.setProperty('--r', `${ROCKS[taps]}deg`);
        if (taps < ROCKS.length - 1) return;
        el.classList.remove('rock');
        if (!await stage.wait(420)) return resolve(false);
        el.innerHTML = picture(storyArt('tortoise', 5));
        el.classList.add('happy');
        chime();
        resolve(await stage.wait(1300));
      });
    });
  }

  let wentBack = false;
  function backStep() {
    const stage = createStage(view);
    say(QUEST_NOTES.back);
    const h = stage.h * 0.6;
    const tortoise = stage.add('qs-tortoise', picture(storyArt('tortoise', 2)), [stage.w / 2, stage.h * 0.62], h);
    tortoise.style.setProperty('--r', `${ROCKS[0]}deg`);
    const side = stage.h * 0.36;
    stage.add('qs-figure', picture(hero), [stage.w * 0.16, stage.h * 0.94 - side / 2], side);
    stage.add('qs-figure', picture(storyArt('duck', 1)), [stage.w * 0.84, stage.h * 0.94 - side * 0.7], side * 1.4);
    wentBack = true;
    rock(stage, tortoise).then((ok) => ok && next());
    return still(stage, () => pointEach(stage, [tortoise]));
  }

  // ---- packing: one round of Sort it ----
  function packStep() {
    say(QUEST_NOTES.pack);
    const game = playSort(view, { game: QUEST_ID, boards: [packBoard(rand)], onDone: next, rand });
    addBackdrop(view, false);
    return game;
  }

  show();
  return {
    showMe: () => part.showMe(),
    pause() { paused = true; part.pause(); },
    resume() { paused = false; part.resume(); },
    stop() { alive = false; clearInterval(turns); part.stop(); },
  };
}
