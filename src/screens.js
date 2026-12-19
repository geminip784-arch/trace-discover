// screens.js — the app shell: front door, home meadow (Slice H1), letter boards, the games
// book and its games (match.js, path.js), the Drawing book (dots.js, paper.js),
// the writing screen around game.js,
// the find and count scene after it (scene.js) and her shelf of finds. session.js decides where each
// tap leads; this file draws the screens and plays the little animations.
// Child-screen rules: no text but the characters themselves, nothing red as
// feedback, every child target at least 88 CSS px, only Jugnu and the buttons
// float on the left.

import {
  BOARDS, todayLetter, BOARD_BOX, boardTiles, boardSpace, boardGrid, localDay,
  startScreen, navigate, tuneFor, bookOf, tileColorOf, REVIEW_ORDER, booksWithDue, pageNow, pageSwitch, NAME_BOOK,
  hasPencil, nameTile, hasDetective, DETECTIVE_LEVELS, glyphOf,
} from './session.js';
import {
  readLastVisit, saveLastVisit, readStars, saveStar, readMusic, saveMusic, readHomeNoteSeen, saveHomeNoteSeen, readFinds,
  readGameStars, saveGameStar, readDrawStars, saveDrawStar, readMissingRounds, readMemoryBoards, readDetectivePlays,
  readCountPlays, readUnlockAll,
  readReviews, saveReviews, readPracticeMore, savePracticeMore, logAttempt, useStore, testStore, openProfiles, readProfile, saveNameCard, readPages,
  finishOldPractices, readChildren, chooseChild, currentChild, readWelcomed,
  readHowto, saveHowto,
} from './storage.js';
import { needsSetup, tileFontSize, childById, LOCK_MS } from './children.js';
import { drawChildrenPage } from './setup.js';
import { createHold } from './hold.js';
import {
  enrolStars, pickToday, dueToday, recordPractice, recordReview, reviewLogEntry, isDay,
} from './review.js';
import { unlock, doorSound, popSound, chime, twinkleSound } from './audio.js';
import { homeLayout, zoomInto as homeZoom, HOME_ART, SCENE_ART, OBJECT_IDS, avatarArt, usAvatars, ZOOM_MS, doorLayout, DOOR_ART } from './home-layout.js';
import { hitTest, decodeShape, LEARN_LABELS, NAME_PLATE, namePlate, ROOMS, BOARD_OBJECTS, SHELF_ART, CUBBIES, GALLERY_ART, FRAMES, GALLERY_PLACES } from './rooms.js';
import { ROOMS_ART } from '../data/rooms.js';
import { BOARD_ART } from '../data/boards.js';
import { letterBoard, pieceStyle, boardFor } from './board.js';
import { PLACES as FIND_PLACES } from '../data/finds.js';
import { drawPicture } from './room-view.js';
import { setMusicOn, setTune, resumeMusic } from './music.js';
import { startGame, loadChar } from './game.js';
import { startNameGame } from './name-game.js';
import { howtoKind, firstTime, markSeen, HOWTO_DELAY_MS } from './howto.js';
import { startPractice, startFreeWriting } from './practice-pages.js';
import { NAME_ID, nameOf, spacedNameWidth, nameFits } from './name.js';
import { ICONS, ANIMAL_ART, GEAR, STAR, REWARD_STAR, TURN, DUE_MARK, PAGE_CURL, NAME_LINES, SPARKLE, nameCardArt, PENCIL_TILE, PENCIL_BADGE, pageStickerArt, namePageStickerArt, DETECTIVE_TILE, detectiveLevelArt, pipsArt, NEXT_PAGE } from './art.js';
import { isUpright } from './render.js';
import { boardPageGrid, boardPages, nextPageOf } from './phone-layout.js';
import { startScene } from './scene.js';
import { afterWriting, lastGroupKind, galleryLetter, findArt, SHELF_SHOWS, isNameCard, isPageSticker, isNamePageSticker } from './finds.js';
import { kindStars, gameTile, gameGlow, kindOf, gamesOf, COUNT_GAMES, ispyPlace, menuRows } from './games.js';
import { setNote, nameNote, SOON_NOTE, HOME_SCREEN_NOTE, needsHomeScreenNote, isAppleTouch } from './notes.js';
import { MENU, CLAY_MENU, ISPY_SHELF_ART } from '../data/games.js';
import { playMatch } from './match.js';
import { playPath } from './path.js';
import { playSort } from './sort.js';
import { playOdd } from './odd.js';
import { playMissing } from './missing.js';
import { playMemory } from './memory.js';
import { playCount } from './count.js';
import { playDetective } from './detective-game.js';
import { isDetective, detectiveLevel, detectiveLock, detectiveGlow } from './detective.js';
import { playDots } from './dots.js';
import { playPaper } from './paper.js';
import { LEVELS, levelPictures, levelLockOf, levelGlow, pictureId } from './drawing.js';
import { pictureSVG, previewSVG, LEVEL_MARK, PAPER_TILE } from '../data/drawings.js';

// The games menu's tiles: each game's frame color.
const GAME_COLORS = {
  numbers: '#1E88E5', colors: '#FB8C00', letters: '#3949AB', shadows: '#546E7A', shapes: '#8E24AA',
  'count-1': '#2E7D32', 'count-2': '#00695C',
  path: '#43A047', 'path-rooms': '#00897B', 'sort-colors': '#E8590C', 'sort-kinds': '#6D4C41',
  'odd-kinds': '#C2185B', 'odd-colors': '#5E35B1',
  'missing-1': '#D81B60', 'missing-2': '#1E88E5', 'missing-3': '#F9A825', 'missing-4': '#00897B',
  'memory-1': '#3949AB', 'memory-2': '#7B1FA2', 'memory-3': '#00838F',
  // PR E (E5): I spy's places.
  'ispy-kitchen': '#E8590C', 'ispy-living': '#6D4C41', 'ispy-bedroom': '#7B1FA2', 'ispy-study': '#3949AB',
  'ispy-garden': '#43A047', 'ispy-zoo': '#F9A825', 'ispy-sea': '#1E88E5',
};

const DOOR_OPEN_MS = 300;  // PR B: the painting crossfades to the open door
const DOOR_ZOOM_MS = 700;  // then a gentle zoom into the doorway, then home
const TILES_AWAY_MS = 450; // Slice 8A: the other children's tiles fade, then the door opens
const CHEER_MS = 1500;     // Slice H1: Jugnu's cheer pose on the meadow, then his wave again
const TILE_PICK_MS = 220;  // a bright character pops, then writing starts

const JUGNU_IMG = '<img class="buddy" src="assets/jugnu.svg" alt="" draggable="false">';

// els: { shell, area, lines, ink, fx, jugnu, rounds, home, back, music, turn, switch, homeNote }
// options: { manifest, params (URLSearchParams), now (Date) }
// Slice 5Q: how long the "Add to Home Screen" line stays before it fades (ms).
const HOME_NOTE_MS = 12000;

export function startShell(els, { manifest, params, now = new Date() }) {
  const debugOn = params.get('debug') === '1';
  // ?debug=1&today=2026-11-08 pretends the tablet's date is that day, to check
  // reviews. Everything saved then goes to separate test keys (storage.js
  // testStore), so her real progress is never touched.
  const debugToday = debugOn && isDay(params.get('today')) ? params.get('today') : null;
  // ?debug=1&char=A&review=1 opens A as a review, for checks (Slice 10E part 2).
  // Like ?today=, it is test-only: without ?debug=1 it does nothing, and with it
  // everything saved goes to the test keys, so her stars, rounds, helper levels
  // and review schedule are never touched.
  const debugReview = debugOn && params.get('review') === '1';
  if (debugToday || debugReview) useStore(testStore(globalThis.localStorage));
  // Slice 8A: copy old progress to the first child once, then play as the saved child.
  openProfiles();
  const kids = readChildren();
  let state = startScreen({
    setup: needsSetup(kids),
    welcomed: readWelcomed(),
    children: kids.list.length,
    lastVisit: readLastVisit(),
    today: localDay(now),
    forceDoor: params.get('door') === '1',
    char: params.get('char'),
    practice: params.get('practice'), // ?practice=A opens A's practice page (for checks)
    review: debugReview, // ?debug=1&char=A&review=1 opens A as a review (for checks; test keys only)
  });
  // index.html?scene=E opens the find (or count) scene of E straight away (for checks).
  const sceneChar = params.get('scene');
  if (sceneChar && bookOf(sceneChar)) state = navigate({ screen: 'write', char: sceneChar, book: bookOf(sceneChar) }, { type: 'openScene' });
  let busy = false;   // an opening animation is playing: taps wait
  let game = null;    // the running tracing game, while she writes
  let musicOn = readMusic();
  let upright = false; // the tablet is upright: the turn picture covers everything

  // ---- reviews (Slice 5I) ----
  // The tablet's calendar day, read afresh each time (the app may stay open past
  // midnight), or the pretend day of ?debug=1&today= (see the top of startShell).
  const todayNow = () => debugToday ?? localDay(new Date());

  // Today's due letters (at most 2): picked the first time a shelf or board is
  // drawn each day, then fixed for the day. Stars from before reviews existed
  // are added to the schedule once, first.
  function dueNow() {
    const today = todayNow();
    const before = readReviews();
    const reviews = pickToday(enrolStars(before, readStars(), today), today, REVIEW_ORDER); // her name first (Slice 9C)
    if (reviews !== before) saveReviews(reviews);
    return dueToday(reviews, today);
  }

  // A practice or a review has finished: move the letter along its schedule,
  // update the practice-more list and, for a review, log it. Stars are never touched here.
  function recordSitting({ id, helped, failedCopies, wrongStarts, mirrored = 0 }, isReview) {
    const today = todayNow();
    const saved = { reviews: readReviews(), list: readPracticeMore() };
    const outcome = { helped, failedCopies, wrongStarts, mirrored };
    const out = isReview
      ? recordReview(saved, id, { ok: !helped, ...outcome }, today)
      : recordPractice(saved, id, outcome, today);
    saveReviews(out.reviews);
    savePracticeMore(out.list);
    if (isReview) logAttempt(reviewLogEntry(out.entry));
  }

  // Slice 5K: practices saved part way through the old round 3 count as
  // finished (storage.js finishOldPractices). Once each; nothing earned is lost.
  finishOldPractices(todayNow(), { nameId: NAME_ID });

  // ---- buttons ----
  els.home.innerHTML = ICONS.home;
  els.back.innerHTML = ICONS.back;
  if (els.showme) els.showme.innerHTML = ICONS.showMe;
  if (els.undo) els.undo.innerHTML = ICONS.undo;
  if (els.erase) els.erase.innerHTML = ICONS.eraser;
  const showMusicIcon = () => {
    els.music.innerHTML = musicOn ? ICONS.musicOn : ICONS.musicOff;
    els.music.classList.toggle('off', !musicOn);
  };
  showMusicIcon();
  setMusicOn(musicOn);
  // The home's art is fetched once, now, so home appears whole
  // (and Jugnu's cheer pose is ready the moment he cheers).
  for (const src of [...Object.values(HOME_ART), ...SCENE_ART.objects.map((o) => o.file)]) Object.assign(new Image(), { src });

  els.home.addEventListener('click', () => go(navigate(state, { type: 'home' })));
  // Slice 8A: home's switch-child button (the child's own picture) goes back to the tiles.
  els.switch?.addEventListener('click', () => {
    if (busy) return;
    popSound();
    go(navigate(state, { type: 'switchChild' }));
  });
  els.back.addEventListener('click', () => go(navigate(state, { type: 'back' })));
  // Slice 5J part 2: Jugnu shows the current set again; the game decides what, and never moves for her.
  // The practice pages (pages 1 and 2): he shows the page's letter or name, only when she taps it.
  els.showme?.addEventListener('click', () => { if (state.screen === 'play' || state.screen === 'practice') game?.showMe?.(); });
  // Slice 5O: undo one stroke on the writing screens; the game decides whether it may.
  els.undo?.addEventListener('click', () => {
    if (isWriting() && game?.undo?.()) popSound();
  });
  // PR C (C5): the eraser or the cloth wipes her ink for this attempt (practice pages).
  els.erase?.addEventListener('click', () => {
    if (state.screen === 'practice' && game?.erase?.()) popSound();
  });
  els.music.addEventListener('click', () => {
    musicOn = !musicOn;
    saveMusic(musicOn);
    showMusicIcon();
    setMusicOn(musicOn && !upright);
  });

  // Sound may only start after a touch: every touch unlocks it.
  document.addEventListener('pointerdown', () => {
    unlock();
    resumeMusic();
  }, { capture: true });

  // The game's instruction line (Slice 5J part 2): small and grey at the top,
  // for a grown-up, the whole time she plays. null clears it.
  function showGameNote(text) {
    if (!els.note) return;
    els.note.classList.toggle('game', !!text);
    els.note.classList.toggle('on', !!text);
    if (text) els.note.textContent = text;
    els.note.hidden = !text;
  }

  // Slice 10F: Dot Detective's level 3 (she taps the dots on herself) has undo too.
  const isWriting = () => state.screen === 'write' || state.screen === 'practice' || (state.screen === 'play' && state.game === 'detective-3');

  // Slice 5O: the undo button shows on every writing screen, faint and still
  // when there is nothing to undo (the game's canUndo(): nothing on the list,
  // her finger down, Jugnu demonstrating, a reason or a reward showing, the
  // tablet upright). Checked once a frame; the button changes only when that
  // answer does. On a practice page that is done, the next-page tile takes its place.
  let undoFrame = 0;
  function watchUndo() {
    if (!els.undo) return;
    cancelAnimationFrame(undoFrame);
    const tick = () => {
      if (els.erase && (state.screen !== 'practice' || !game?.canErase)) {
        els.erase.hidden = true;
        els.erase.disabled = true;
      }
      if (!isWriting()) {
        els.undo.hidden = true;
        els.undo.disabled = true;
        return;
      }
      const hide = els.next ? !els.next.hidden : false;
      if (els.undo.hidden !== hide) els.undo.hidden = hide;
      const off = !(game?.canUndo?.() ?? false);
      if (els.undo.disabled !== off) els.undo.disabled = off;
      // PR C (C5): the wipe button: the eraser on the blackboard, the cloth on the takhti.
      if (els.erase && state.screen === 'practice' && game?.canErase) {
        if (els.erase.hidden !== hide) els.erase.hidden = hide;
        const wipeOff = !game.canErase();
        if (els.erase.disabled !== wipeOff) els.erase.disabled = wipeOff;
        const kind = game.wipeKind ?? 'eraser';
        if (els.erase.dataset.kind !== kind) {
          els.erase.dataset.kind = kind;
          els.erase.innerHTML = ICONS[kind];
          els.erase.setAttribute('aria-label', kind === 'cloth' ? 'Cloth' : 'Eraser');
        }
      }
      undoFrame = requestAnimationFrame(tick);
    };
    tick();
  }

  // ---- moving between screens ----
  function go(next, extra = {}) {
    if (busy || next === state) return;
    if (game) {
      game.stop();
      game = null;
    }
    state = next;
    render(extra);
  }

  function render(extra = {}) {
    const { screen } = state;
    document.body.dataset.screen = screen;
    document.body.dataset.game = screen === 'play' ? state.game : ''; // Slice 10F: level 3's undo sits under show me
    els.home.hidden = ['door', 'shelf', 'children'].includes(screen);
    if (els.switch) {
      // Slice H1: on the meadow, always (a grown-up's way to the door and its gear).
      // Two or more children: their clay animals, small and overlapping ("us");
      // one child: a small code-drawn front door.
      els.switch.hidden = screen !== 'shelf';
      const us = usAvatars(readChildren().list);
      els.switch.classList.toggle('one', !us);
      els.switch.innerHTML = us ? `<span class="us us-${us.length}">${us.map((c) => `<img src="${avatarArt(c.animal)}" alt="" draggable="false">`).join('')}</span>` : ICONS.door;
    }
    // Back: one step up; from a room's screen, back to the room (Slice H2). In a room, home is the way out.
    els.back.hidden = !(screen === 'find' && state.from === 'gallery') && !['board', 'games', 'play', 'drawing', 'dots', 'paper', NAME_BOOK, 'practice', 'detective', 'toys', 'gallery'].includes(screen);
    els.music.hidden = screen === 'door' || screen === 'children';
    if (els.showme) {
      els.showme.hidden = screen !== 'play';
      // PR F (F2): on every game screen it is the round "?" (how to play); on the practice pages, "show me".
      els.showme.innerHTML = screen === 'play' ? ICONS.help : ICONS.showMe;
      els.showme.setAttribute('aria-label', screen === 'play' ? 'How to play' : 'Show me');
    }
    showGameNote(screen === 'play' ? setNote(state.game, kindOf(state.game)) : null); // Slice 5N: a set may have its own line
    setTune(tuneFor(screen));

    const writing = screen === 'write' || screen === 'practice';
    watchUndo();
    els.area.hidden = !writing;
    els.shell.hidden = writing;
    if (screen === 'practice') return startPracticePage();
    if (writing) return startWriting();

    els.shell.replaceChildren();
    const view = document.createElement('div');
    view.className = `view view-${screen}${screen === 'play' ? ` view-play-${state.game}` : ''}${screen === 'room' ? ` view-room-${state.room}` : ''}`;
    els.shell.appendChild(view);
    if (screen === 'door') drawDoor(view);
    else if (screen === 'children') drawChildren(view);
    else if (screen === 'shelf') drawHome(view);
    else if (screen === 'room') drawRoom(view);
    else if (screen === 'gallery') drawGallery(view);
    else if (screen === 'board') drawBoard(view, extra.newStar, extra.practised);
    else if (screen === NAME_BOOK) drawNameBook(view, extra.newStar ?? extra.practised);
    else if (screen === 'games') drawGames(view, extra.newGameStar);
    else if (screen === 'detective') drawDetective(view, extra.newGameStar); // Slice 10F
    else if (screen === 'play') drawPlay(view);
    else if (screen === 'drawing') drawDrawingMenu(view, extra.newDrawStar);
    else if (screen === 'dots') drawDots(view);
    else if (screen === 'paper') drawPaper(view);
    else if (screen === 'find') drawFind(view, extra.newStar);
    else if (screen === 'toys') drawToys(view);
  }

  // ---- the front door (Slice 8A: one tile per child; the gear for a grown-up) ----
  // PR B: the clay painting front-door, full-bleed. The children's tiles sit on
  // the path in the bottom third, Jugnu stands left of the step, and the gear
  // (press and hold) stays bottom left. Where each goes: src/home-layout.js doorLayout.
  function drawDoor(view) {
    const kids = readChildren().list;
    view.innerHTML = `<div class="door-scene"><img class="door-pic" src="${DOOR_ART.closed}" alt="" draggable="false"><img class="door-pic door-open" src="${DOOR_ART.open}" alt="" draggable="false"></div>
      <img class="door-jugnu" src="${HOME_ART.jugnu}" alt="" draggable="false">
      <div class="kid-tiles"></div>
      <div class="gear" role="button" aria-label="Children (press and hold)">${GEAR}<svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" pathLength="100"/></svg></div>`;
    const scene = view.querySelector('.door-scene');
    const buddy = view.querySelector('.door-jugnu');
    const tiles = view.querySelector('.kid-tiles');
    const made = kids.map((kid) => {
      const el = document.createElement('div');
      el.className = 'kid-tile';
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', kid.name);
      // PR C (C2): a clay tile: honey-wood rim, cream clay face, her clay animal
      // badge on top and her name in honey-brown (the colour stays a thin ring on the badge).
      el.style.setProperty('--kid', kid.color);
      el.innerHTML = `<div class="kid-face"><div class="kid-pic"><img src="${avatarArt(kid.animal)}" alt="" draggable="false"></div><div class="kid-name"></div></div>`;
      el.querySelector('.kid-name').textContent = kid.name;
      el.addEventListener('click', (e) => { e.stopPropagation(); enter(kid, el); });
      tiles.appendChild(el);
      return { kid, el };
    });
    let layout = null;
    const px = (b) => ({ left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
    function place() {
      layout = doorLayout(kids.length, innerWidth, innerHeight);
      const { fit, tiles: g } = layout;
      const [W, H] = DOOR_ART.size;
      Object.assign(scene.style, px({ x: fit.x, y: fit.y, w: W * fit.s, h: H * fit.s }));
      Object.assign(tiles.style, px(g));
      tiles.style.setProperty('--size', `${g.size}px`);
      tiles.style.setProperty('--gap', `${g.gap}px`);
      tiles.style.gridTemplateColumns = `repeat(${g.cols}, ${g.size}px)`;
      for (const { kid, el } of made) el.querySelector('.kid-name').style.fontSize = `${tileFontSize(kid.name, g.size)}px`;
      buddy.hidden = !layout.jugnu;
      if (layout.jugnu) Object.assign(buddy.style, px(layout.jugnu));
    }
    place();
    const onResize = () => {
      if (!view.isConnected) return window.removeEventListener('resize', onResize);
      if (!busy) place();
    };
    window.addEventListener('resize', onResize);

    // A child taps their tile: the other tiles fade, the door opens (a
    // crossfade to the open painting), home comes closer through the doorway,
    // and home opens as that child.
    function enter(kid, el) {
      if (busy) return;
      busy = true;
      chooseChild(kid.id);
      finishOldPractices(todayNow(), { nameId: NAME_ID }); // as at the start, for this child
      el.classList.add('chosen');
      tiles.classList.add('going');
      popSound();
      setTimeout(() => {
        view.classList.add('opening');
        doorSound();
        saveLastVisit(localDay(new Date()));
        setTimeout(() => {
          const d = layout.doorway;
          scene.style.transformOrigin = `${d.x - layout.fit.x}px ${d.y - layout.fit.y}px`;
          view.classList.add('entering');
          setTimeout(() => {
            busy = false;
            go(navigate(state, { type: 'openDoor' }));
          }, DOOR_ZOOM_MS);
        }, DOOR_OPEN_MS);
      }, TILES_AWAY_MS);
    }
    // The painting is not a button: a tap anywhere else wiggles the tiles, to show where to tap.
    view.addEventListener('click', () => { if (!busy) wiggle(tiles); });

    // The gear: press and hold for LOCK_MS (a ring fills round it) to open the children page.
    const gear = view.querySelector('.gear');
    const ring = gear.querySelector('.ring circle');
    let holdId = null;
    const hold = createHold({
      ms: LOCK_MS,
      onProgress: (f) => {
        ring.style.strokeDashoffset = String(100 * (1 - f));
        gear.classList.toggle('holding', f > 0 && f < 1);
      },
      onDone: () => { holdId = null; if (!busy) go(navigate(state, { type: 'openParents' })); },
      onShort: () => wiggle(gear),
    });
    const step = (now) => {
      if (!hold.holding()) return;
      hold.tick(now);
      requestAnimationFrame(step);
    };
    gear.addEventListener('click', (e) => e.stopPropagation()); // the hold is the gear's only answer
    gear.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (busy || holdId !== null) return;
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

  // ---- the children page (Slice 8A part 2), for a grown-up ----
  function drawChildren(view) {
    drawChildrenPage(view, {
      first: state.first === true,
      onDone: () => {
        go(navigate(state, { type: 'closeParents', ready: !needsSetup(readChildren()) }));
      },
    });
  }

  // ---- the clay home (PR B: one painting; the screen keeps its name 'shelf') ----
  // home-scene full-bleed, its five objects cut out of it and laid over the
  // same pixels (data/rooms.js HOME_ART): the school, the swings, the globe,
  // the mosque (each opens its room) and the lantern (Today). An object is
  // taken by its own shape (src/rooms.js hitTest), pops with the rooms' press
  // glow, then home zooms into it. Where everything sits: src/home-layout.js
  // (a small phone gets the cut-outs in a row over the painting, blurred).
  // A letter due today: the school and the lantern glow slowly and softly
  // (never a flash), and today's letter is drawn in code on a cream disc over
  // the lantern's glass. Jugnu on the grass bottom left; the logo in the sky.
  function drawHome(view) {
    const due = dueNow();
    const name = nameOf(readProfile().name);
    const todayId = todayLetter(due, manifest, name.ok);
    const learnDue = booksWithDue(due).some((b) => BOARD_OBJECTS[b]) || (name.ok && due.includes(NAME_ID));
    const fill = Object.assign(document.createElement('img'), { className: 'pic-fill', src: HOME_ART.scene, alt: '', draggable: false });
    const pic = document.createElement('div');
    pic.className = 'pic';
    pic.appendChild(Object.assign(document.createElement('img'), { className: 'pic-bg', src: HOME_ART.scene, alt: '', draggable: false }));
    view.append(fill, pic);
    const objects = {};
    SCENE_ART.objects.forEach((o, i) => {
      const el = Object.assign(document.createElement('img'), { className: `hp-obj obj-${o.id}`, src: o.file, alt: '', draggable: false });
      el.dataset.place = o.id;
      el.style.setProperty('--d', `${(i * 2.3 + 1.5) % 9}s`);
      if ((o.id === 'learn' && learnDue) || (o.id === 'today' && todayId)) el.classList.add('due');
      objects[o.id] = el;
      view.appendChild(el);
    });
    // Today's letter, drawn in code on a soft glowing cream disc (only when something is due).
    let disc = null;
    if (todayId) {
      disc = document.createElement('div');
      disc.className = 'today-disc';
      const urdu = bookOf(todayId) === 'urdu';
      disc.classList.toggle('ur', urdu);
      disc.innerHTML = '<span></span>';
      disc.firstChild.textContent = todayId === NAME_ID ? name.word[0] : glyphOf(todayId);
      view.appendChild(disc);
    }
    const logo = Object.assign(document.createElement('img'), { className: 'hp-logo', src: HOME_ART.logo, alt: '', draggable: false });
    const glow = document.createElement('div');
    glow.className = 'home-glow'; // Jugnu's light, drawn in code, behind him
    const jugnu = document.createElement('div');
    jugnu.className = 'hp-jugnu';
    jugnu.setAttribute('role', 'button');
    jugnu.setAttribute('aria-label', 'Jugnu');
    jugnu.innerHTML = `<img src="${HOME_ART.jugnu}" alt="" draggable="false">`;
    jugnu.addEventListener('click', (e) => { e.stopPropagation(); if (!busy) cheer(jugnu); });
    view.append(logo, glow, jugnu);

    let layout = null;
    const shaped = SCENE_ART.objects.map((o) => ({ ...o, shape: decodeShape(o.shape) }));
    const px = (b) => ({ left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
    function place() {
      layout = homeLayout(innerWidth, innerHeight);
      view.classList.toggle('home-row', layout.mode === 'row');
      pic.hidden = layout.mode === 'row';
      if (layout.fit) {
        const [W, H] = SCENE_ART.size;
        Object.assign(pic.style, { left: `${layout.fit.x}px`, top: `${layout.fit.y}px`, width: `${W * layout.fit.s}px`, height: `${H * layout.fit.s}px` });
      }
      for (const [id, el] of Object.entries(objects)) Object.assign(el.style, px(layout.objects[id]));
      logo.hidden = !layout.logo;
      if (layout.logo) Object.assign(logo.style, px(layout.logo));
      Object.assign(jugnu.style, px(layout.jugnu));
      const j = layout.jugnu, r = Math.max(j.w, j.h) * 0.75;
      Object.assign(glow.style, px({ x: j.x + j.w / 2 - r, y: j.y + j.h / 2 - r, w: 2 * r, h: 2 * r }));
      if (disc) {
        const d = layout.disc;
        Object.assign(disc.style, px({ x: d.x - d.r, y: d.y - d.r, w: 2 * d.r, h: 2 * d.r }));
        disc.style.fontSize = `${d.r * (disc.classList.contains('ur') ? 1.25 : 1.3)}px`;
      }
    }
    place();
    const onResize = () => {
      if (!view.isConnected) return window.removeEventListener('resize', onResize);
      if (!busy) place();
    };
    window.addEventListener('resize', onResize);

    // A tap: on an object's own shape (the painting), or in its square (the phone row).
    view.addEventListener('click', (e) => {
      if (busy) return;
      const x = e.clientX, y = e.clientY;
      const id = layout.mode === 'scene'
        ? hitTest(shaped, layout.fit, x, y, { cell: SCENE_ART.cell })
        : OBJECT_IDS.find((k) => { const b = layout.objects[k]; return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; });
      if (!id) return;
      if (id === 'today' && !todayId) {
        objects.today.classList.add('picked');
        setTimeout(() => objects.today.classList.remove('picked'), 300);
        return cheer(jugnu); // nothing due today: Jugnu cheers, nothing else
      }
      const next = id === 'today' ? { type: 'openToday', due, manifest, nameOk: name.ok } : { type: 'openRoom', room: id };
      busy = true;
      popSound();
      objects[id].classList.add('picked');
      zoomInto(view, layout.objects[id], objects[id]);
      setTimeout(() => {
        busy = false;
        go(navigate(state, next));
      }, ZOOM_MS);
    });
  }

  // Home grows from the tapped object's centre and the rest of the overlay fades; then the room opens.
  function zoomInto(view, box, el) {
    const z = homeZoom(box, innerWidth, innerHeight);
    view.style.transformOrigin = `${z.ox}px ${z.oy}px`;
    el.classList.add('zoom-target');
    view.classList.add('zooming');
    void view.offsetWidth; // start the transition from scale 1
    view.style.transform = `scale(${z.scale})`;
  }

  // Jugnu cheers for a moment (a tap on him, or Today with nothing due): his
  // cheer pose with a hop and a soft chime, then his wave again. Nothing else.
  function cheer(el) {
    if (!el) return;
    const img = el.querySelector('img');
    clearTimeout(el._cheer);
    img.src = HOME_ART.jugnuCheer;
    wiggle(el, 'cheering');
    chime();
    el._cheer = setTimeout(() => {
      img.src = HOME_ART.jugnu;
      el.classList.remove('cheering');
    }, CHEER_MS);
  }

  // ---- a room (Slice H2): the objects in it are the buttons ----
  // The room picture with each tappable object's cut-out laid over it (src/room-view.js).
  // An object opens what src/rooms.js ROOMS says; one not built yet ('soon')
  // brings Jugnu, thinking, with his glow and a soft chime (comingSoon). Decor
  // answers a tap with a little sound and sparkle, and never moves. A letter
  // board with a letter due today glows softly on its object (the blackboard,
  // the takhti, the abacus; her name: the desk), until it is done.
  function drawRoom(view) {
    const room = state.room;
    const art = ROOMS_ART[room];
    const due = dueNow();
    const name = nameOf(readProfile().name);
    const dueObjects = new Set(booksWithDue(due).map((b) => BOARD_OBJECTS[b]).filter(Boolean));
    if (name.ok && due.includes(NAME_ID)) dueObjects.add('desk');
    // Slice 5U: the desk opens her name to write in one tap once it can be
    // written (its letters' files are there and it fits, as on the name book);
    // until then, the name book.
    let nameReady = false;
    if (room === 'learn' && name.ok) {
      Promise.all(name.letters.map((id) => loadChar(id, manifest))).then((chars) => {
        nameReady = chars.every(Boolean) && nameFits(spacedNameWidth(chars));
      });
    }
    const targets = [
      ...art.objects.map((o) => ({ ...o, kind: 'object', due: dueObjects.has(o.id) })),
      ...art.decor.map((d) => ({ ...d, kind: 'decor' })),
    ];
    const pic = drawPicture(view, {
      backdrop: art.backdrop, size: art.size, cell: art.cell, targets,
      labels: room === 'learn' ? learnLabels(name) : '',
      onTap: (id, kind, point) => {
        if (busy) return;
        if (kind === 'decor') return sparkle(view, point);
        const el = pic.el(id);
        if (ROOMS[room][id] === 'soon') return comingSoon(view, pic.screenBox(id), el);
        pick(el, { type: 'openObject', object: id, ready: nameReady, review: due.includes(NAME_ID) });
      },
    });
  }

  // The Learn room's labels, drawn in code (PR B; where: src/rooms.js
  // LEARN_LABELS): A on the blackboard in chalk, آ on the takhti, 123 on a cream
  // tag hung on the abacus, and her name on the desk's plate (the app font,
  // dark honey-brown, fitted) with her avatar badge at its left end if it fits.
  function learnLabels(name) {
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    const FONT = { latin: 'Fredoka, system-ui, sans-serif', urdu: "'Noto Naskh Arabic', serif" };
    const text = (l, x, y) => `<text x="${x}" y="${y}" font-family="${FONT[l.font]}" font-weight="${l.font === 'urdu' ? 700 : 600}" font-size="${l.size}" fill="${l.color}" text-anchor="middle" dominant-baseline="central">${esc(l.text)}</text>`;
    const { blackboard: bb, takhti: tk, abacus: ab } = LEARN_LABELS;
    const mid = (l) => [l.box[0] + l.box[2] / 2, l.box[1] + l.box[3] / 2];
    const [ax, ay] = ab.box, t = ab.tag;
    let out = `<g class="lbl-chalk" opacity="0.92">${text(bb, ...mid(bb))}</g>`
      + text(tk, mid(tk)[0], mid(tk)[1] + 14)
      + `<g class="lbl-tag"><path d="M${ax + ab.hook.x} ${ay + ab.hook.y} L${ax + t.x + t.w / 2} ${ay + t.y + 6}" stroke="#8A6A44" stroke-width="3" fill="none"/>`
      + `<rect x="${ax + t.x}" y="${ay + t.y}" width="${t.w}" height="${t.h}" rx="10" fill="#FFF4DA" stroke="#D9B98A" stroke-width="3"/>`
      + `<circle cx="${ax + t.x + t.w / 2}" cy="${ay + t.y + 8}" r="3.5" fill="#B08A5A"/>`
      + text(ab, ax + t.x + t.w / 2, ay + t.y + t.h / 2 + 4) + '</g>';
    const word = name.ok ? name.word : readProfile().name;
    if (word) {
      const kid = childById(readChildren(), currentChild());
      const p = namePlate(word, { avatar: !!kid });
      const badge = p.badge;
      if (badge) out += `<circle cx="${badge.x + badge.w / 2}" cy="${badge.y + badge.h / 2}" r="${badge.w / 2}" fill="${kid.color}" opacity="0.9"/>`
        + `<image href="${avatarArt(kid.animal)}" x="${badge.x + 4}" y="${badge.y + 4}" width="${badge.w - 8}" height="${badge.h - 8}"/>`;
      out += `<text class="lbl-name" x="${p.text.x}" y="${p.text.y}" font-family="${FONT.latin}" font-weight="600" font-size="${p.size}" fill="${NAME_PLATE.color}" text-anchor="middle" dominant-baseline="central">${esc(word)}</text>`;
    }
    return out;
  }

  // A tap pops what she tapped, then opens what it holds.
  function pick(el, event) {
    if (busy) return;
    busy = true;
    popSound();
    el?.classList.add('picked');
    setTimeout(() => {
      busy = false;
      go(navigate(state, event));
    }, TILE_PICK_MS);
  }

  // Not built yet: Jugnu flies in beside the object in his thinking pose, with
  // his glow and a soft chime; the object glows too, and a short grey line at
  // the top tells a grown-up it is coming. Then he flies off. Nothing else
  // changes: it never looks like an error.
  const SOON_MS = 3200;
  function comingSoon(view, box, el) {
    view.querySelector('.soon')?.remove();
    const mine = state;
    const size = Math.max(TARGET_PX, Math.min(150, box.h * 0.6));
    const right = box.x + box.w + size + 8 <= view.clientWidth - 8;
    const soon = document.createElement('div');
    soon.className = 'soon';
    soon.innerHTML = `<span class="soon-glow"></span><img src="${HOME_ART.jugnuThink}" alt="" draggable="false">`;
    Object.assign(soon.style, {
      left: `${right ? box.x + box.w + 4 : Math.max(TARGET_PX + 40, box.x - size - 4)}px`,
      top: `${Math.max(8, Math.min(view.clientHeight - size - 8, box.y + box.h / 2 - size / 2))}px`,
      width: `${size}px`, height: `${size}px`,
    });
    view.appendChild(soon);
    if (el) wiggle(el, 'thinking');
    chime();
    showGameNote(SOON_NOTE);
    clearTimeout(soonTimer);
    soonTimer = setTimeout(() => {
      soon.classList.add('away');
      setTimeout(() => soon.remove(), 500);
      if (state === mine) showGameNote(null);
    }, SOON_MS);
  }
  let soonTimer = 0;
  const TARGET_PX = 88;

  // A tap on decor: a little sparkle where she tapped and three tiny notes. Nothing moves.
  function sparkle(view, { x, y }) {
    const s = document.createElement('div');
    s.className = 'sparkle';
    s.innerHTML = SPARKLE;
    Object.assign(s.style, { left: `${x - 40}px`, top: `${y - 40}px` });
    view.appendChild(s);
    twinkleSound();
    setTimeout(() => s.remove(), 900);
  }

  // ---- the games shelf (Slice H2): the toy chest's first step, a cubby per kind of game ----
  // A cubby glows now and then and wears her stars for that kind; a tap opens its sets.
  function drawGamesShelf(view) {
    const stars = readGameStars();
    drawPicture(view, {
      backdrop: SHELF_ART.backdrop, size: SHELF_ART.size, back: true,
      targets: CUBBIES.map((c) => {
        const n = kindStars(c.kind, stars);
        const art = c.art ? ISPY_SHELF_ART : ''; // PR E (E5): I spy's spot on top of the shelf
        return { id: c.kind, kind: 'spot', box: c.box, html: art + (n ? `<span class="gm-stars">${REWARD_STAR.repeat(n)}</span>` : '') };
      }),
      onTap: (id) => pick(view.querySelector(`[data-target="${id}"]`), { type: 'openKind', kind: id }),
    });
  }

  // ---- her gallery (Slice H2): the picture frame in the Explore room ----
  // Seven frames, each showing one find place (drawn by code from the scene's
  // own backdrop). A frame opens a find scene in that place, for one of her
  // starred letters whose pictures live there (any letter that fits, before she has one).
  function drawGallery(view) {
    const pct = (v, of) => `${(100 * v) / of}%`;
    drawPicture(view, {
      backdrop: GALLERY_ART.backdrop, size: GALLERY_ART.size, back: true,
      targets: FRAMES.map((f, i) => {
        const [bx, by, bw, bh] = f.box;
        const [ix, iy, iw, ih] = f.inner;
        const style = `left:${pct(ix - bx, bw)};top:${pct(iy - by, bh)};width:${pct(iw, bw)};height:${pct(ih, bh)}`;
        return { id: GALLERY_PLACES[i], kind: 'spot', box: f.box, html: `<div class="thumb" style="${style}">${FIND_PLACES[GALLERY_PLACES[i]].backdrop.replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ')}</div>` };
      }),
      onTap: (place) => {
        const el = view.querySelector(`[data-target="${place}"]`);
        const char = galleryLetter(place, readStars());
        if (!char) return wiggle(el, 'wig');
        pick(el, { type: 'openFrame', place, char });
      },
    });
  }

  // A locked book or a faint character: a little wiggle, nothing else.
  function wiggle(el, cls = 'wiggle') {
    el.classList.remove(cls);
    void el.offsetWidth; // restart the animation
    el.classList.add(cls);
  }

  // Slice 5R: a tap on a locked level tile is never a dead tap: its pips hop
  // and the open level before it (one tile, or a Drawing row's tiles) glows
  // gold for a moment, so she sees where to play to get closer. No text.
  function lockedTap(el, glowEls) {
    const pips = el.querySelector('.pips');
    if (pips) wiggle(pips, 'hop');
    else wiggle(el, 'wig');
    for (const g of [glowEls].flat()) if (g) wiggle(g, 'hint-glow');
  }

  // ---- a letter board ----
  // practised: the letter whose practice pages she has just finished (PR A): its star pops and the tile glows once.
  function drawBoard(view, newStar, practised = null) {
    const board = BOARDS[state.book];
    // PR C (C3): the board is the clay blackboard (ABC, 123) or the takhti (Urdu),
    // in nine pieces (src/board.js letterBoard), in the Learn room (soft behind
    // it); Jugnu waits at the bottom right. The tiles sit on the board.
    const kind = boardFor(board.script);
    view.classList.add(`lb-${kind}`);
    view.innerHTML = `<div class="lb-room" aria-hidden="true"></div><div class="lb" aria-hidden="true"></div>
      <img class="lb-jugnu" src="${HOME_ART.jugnu}" alt="" draggable="false">
      <div class="board"><div class="tiles" dir="${board.dir}"></div></div>`;
    const grid = view.querySelector('.tiles');
    grid.classList.add(`script-${board.script}`);
    const page = pageNow(state);
    // Slice 5L: practice mode (the pencil tile is on): only starred tiles open, each to its practice page.
    const practice = state.practice === true;
    grid.classList.toggle('practice-mode', practice);
    const tiles = boardTiles(state.book, manifest, readStars(), dueNow(), page, practice);
    const items = []; // every tile, in board order (Slice 5S: then cut into pages on a phone)
    for (const t of tiles) {
      const el = document.createElement('div');
      el.className = `tile${t.open ? ' bright' : ' faint'}`;
      el.style.setProperty('--c', t.color);
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', t.id);
      el.innerHTML = `<span class="glyph">${t.glyph}</span>`;
      // Due for review: the tile glows gently and carries a small firefly light.
      if (t.due) {
        el.classList.add('due');
        const mark = document.createElement('span');
        mark.className = 'due-mark';
        mark.innerHTML = DUE_MARK;
        el.appendChild(mark);
      }
      if (t.id === practised) el.classList.add('practised');
      if (t.star) {
        const star = document.createElement('span');
        star.className = `star${t.id === newStar || t.id === practised ? ' new' : ''}`;
        star.innerHTML = STAR;
        el.appendChild(star);
      }
      if (t.pencil) {
        const badge = document.createElement('span');
        badge.className = 'pencil-badge';
        badge.innerHTML = PENCIL_BADGE;
        el.appendChild(badge);
      }
      el.addEventListener('click', () => {
        if (busy) return;
        if (!t.open) return wiggle(el, 'shake');
        busy = true;
        popSound();
        el.classList.add('picked');
        setTimeout(() => {
          busy = false;
          if (practice) go(navigate(state, { type: 'openPractice', id: t.id, manifest, stars: readStars() }));
          else go(navigate(state, { type: 'openChar', id: t.id, manifest, review: t.due }));
        }, TILE_PICK_MS);
      });
      items.push(el);
    }
    // Slice 9A: the ABC book's switch tile, last in the grid. A picture of "A a":
    // the page it turns to big and bright, the page she is on small and faint.
    const sw = pageSwitch(state.book, page, manifest, dueNow());
    if (sw) items.push(switchTile(sw));
    // Slice 5L: the pencil tile, last (in the ABC book, just after the switch).
    if (hasPencil(state.book)) items.push(pencilTile(practice));
    // Slice 10F: the Urdu board's magnifying-glass tile, after the pencil tile, opens Dot Detective.
    if (hasDetective(state.book)) items.push(detectiveTile());
    // Slice 5S: on a phone the tiles come in pages of 88 px tiles (src/phone-layout.js);
    // the tablet keeps one page with everything, as before.
    const phoneGrid = boardPageGrid(window.innerWidth, window.innerHeight);
    const pages = boardPages(items, phoneGrid);
    const key = `${state.book}|${page}`;
    if (key !== boardPartKey) { boardPart = 0; boardPartKey = key; }
    boardPart = Math.min(boardPart, pages.length - 1);
    if (phoneGrid) {
      view.querySelector('.board').classList.add('phone-board');
      // The top row stops short of the music corner (top right): empty places
      // there. Urdu fills its rows right to left, so they come first.
      const gaps = Array.from({ length: phoneGrid.cols - phoneGrid.topCols }, () => Object.assign(document.createElement('div'), { className: 'tile-gap' }));
      const shown = [...pages[boardPart]];
      if (pages.length > 1) shown.push(nextPageTile(boardPart, pages.length, board.dir === 'rtl'));
      if (board.dir === 'rtl') grid.append(...gaps, ...shown);
      else grid.append(...shown.slice(0, phoneGrid.topCols), ...gaps, ...shown.slice(phoneGrid.topCols));
    } else grid.append(...pages[0]);
    if (turning) grid.classList.add(`turn-${turning}`);
    turning = null;
    sizeBoard();
  }

  // Slice 5S: a phone's next-page tile: a page turning, with one small pip per
  // page (hers gold), as on a locked level tile. The last page turns back to the first.
  function nextPageTile(part, count, rtl) {
    const el = document.createElement('div');
    el.className = `tile bright next-page${rtl ? ' rtl' : ''}`;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', 'next page');
    el.innerHTML = `${NEXT_PAGE}<span class="pips page-pips" aria-hidden="true">${Array.from({ length: count }, (_, i) => `<i class="pip${i === part ? ' on' : ''}"></i>`).join('')}</span>`;
    el.addEventListener('click', () => {
      if (busy) return;
      busy = true;
      popSound();
      el.classList.add('picked');
      setTimeout(() => {
        busy = false;
        boardPart = nextPageOf(part, count);
        turning = 'next';
        render(); // the same board, its next page
      }, TILE_PICK_MS);
    });
    return el;
  }

  // Slice 5L: the pencil tile turns the board's practice mode on or off. The
  // board is drawn again at once; leaving the board ends practice mode.
  // `tap` (Slice 5U, her name's finish screen): what the tile does instead of
  // turning practice mode on; it returns false when it does nothing (then the toggle).
  function pencilTile(on, tap = null) {
    const el = document.createElement('div');
    el.className = `tile bright pencil-tile${on ? ' on' : ''}`;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', 'practice');
    el.innerHTML = PENCIL_TILE;
    el.addEventListener('click', () => {
      if (busy) return;
      popSound();
      if (tap && tap() !== false) return;
      go(navigate(state, { type: 'togglePractice' }));
    });
    return el;
  }

  // Slice 10F: Dot Detective's tile on the Urdu board: a magnifying glass over a letter body.
  function detectiveTile() {
    const el = document.createElement('div');
    el.className = 'tile bright detective-tile';
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', 'dot detective');
    el.innerHTML = DETECTIVE_TILE;
    el.addEventListener('click', () => {
      if (busy) return;
      busy = true;
      popSound();
      el.classList.add('picked');
      setTimeout(() => {
        busy = false;
        go(navigate(state, { type: 'openDetective' }));
      }, TILE_PICK_MS);
    });
    return el;
  }

  // The direction the page turns in (for the slide), or null.
  let turning = null;
  // Slice 5S: which of a phone's board pages is showing, for the board and page in boardPartKey.
  let boardPart = 0;
  let boardPartKey = '';
  function switchTile({ to, due }) {
    const el = document.createElement('div');
    el.className = `tile bright page-switch to-${to}`;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', to === 'lower' ? 'a b c' : 'A B C');
    el.innerHTML = `<span class="sw-cap">A</span><span class="sw-low">a</span><span class="curl">${PAGE_CURL}</span>`;
    if (due) {
      // A letter on the other page is due today: the switch glows and carries the firefly light too.
      el.classList.add('due');
      const mark = document.createElement('span');
      mark.className = 'due-mark';
      mark.innerHTML = DUE_MARK;
      el.appendChild(mark);
    }
    el.addEventListener('click', () => {
      if (busy) return;
      busy = true;
      popSound();
      el.classList.add('picked');
      setTimeout(() => {
        busy = false;
        turning = to === 'lower' ? 'next' : 'back';
        go(navigate(state, { type: 'turnPage' }));
      }, TILE_PICK_MS);
    });
    return el;
  }

  // The tile grid fills the board: as big as fits, never under 88 px on her tablet.
  function sizeBoard() {
    const grid = els.shell.querySelector('.tiles');
    if (!grid) return;
    // Slice 5S: a phone's paged board has its own fixed grid (src/phone-layout.js boardPageGrid).
    const phoneGrid = grid.closest('.phone-board') ? boardPageGrid(window.innerWidth, window.innerHeight) : null;
    if (phoneGrid) {
      grid.style.setProperty('--cols', phoneGrid.cols);
      grid.style.setProperty('--size', `${phoneGrid.size}px`);
      grid.style.setProperty('--gap', `${phoneGrid.gap}px`);
      return;
    }
    const n = grid.children.length;
    const w = window.innerWidth, h = window.innerHeight;
    const lb = letterBoard(boardFor(BOARDS[state.book].script), w, h);
    placeLetterBoard(lb);
    const box = grid.closest('.board');
    Object.assign(box.style, { left: `${lb.inner.x}px`, top: `${lb.inner.y}px`, width: `${lb.inner.w}px`, height: `${lb.inner.h}px` });
    const space = boardSpace(w, h, state.book);
    const { cols, size } = boardGrid(state.book, n, space.w, space.h, BOARD_BOX.gap); // 123: rows of ten where they fit (Slice 9B, PR C)
    grid.style.setProperty('--cols', cols);
    grid.style.setProperty('--size', `${size}px`);
    grid.style.setProperty('--gap', `${BOARD_BOX.gap}px`);
  }
  // PR C (C3): the board's nine pieces and its props, each a part of the board picture.
  function placeLetterBoard(lb) {
    const holder = els.shell.querySelector('.lb');
    if (!holder) return;
    const art = BOARD_ART[lb.kind];
    holder.innerHTML = lb.pieces.map((p) => `<i class="lb-piece lb-${p.id}"></i>`).join('');
    lb.pieces.forEach((p, i) => {
      const el = holder.children[i];
      el.style.backgroundImage = `url(${art.file})`;
      Object.assign(el.style, pieceStyle(p, art));
    });
  }
  window.addEventListener('resize', sizeBoard);

  // ---- her name's book (Slice 9C) ----
  // One big tile with her name, written as she will write it ("Sara"). With no
  // name she can write (none set, a character other than a to z, or too long for
  // one line), the tile is faint and wiggles, and one grey line at the top tells
  // a grown-up what to do on the setup page.
  function drawNameBook(view, newStar) {
    const mine = state;
    const n = nameOf(readProfile().name);
    // Slice 5L part 3: practice mode (the pencil tile is on): her name opens its
    // practice page only once it has its gold star; without it the tile is faint and wiggles.
    const practice = state.practice === true;
    const starred = readStars().includes(NAME_ID);
    view.innerHTML = `${JUGNU_IMG.replace('buddy', 'buddy at-left')}
      <div class="board name-board${practice ? ' practice-mode' : ''}"><div class="name-tile tile faint" role="button" aria-label="name"></div></div>`;
    const tile = view.querySelector('.name-tile');
    let ready = false;
    // Slice 5U: after writing her name from her badge, the pencil tile opens her
    // name's practice page in one tap (once it has its star), and beckons.
    const finish = state.finish === true && starred;
    const pencil = pencilTile(practice, finish ? () => {
      if (!ready) return false;
      go(navigate(state, { type: 'openPractice', id: NAME_ID, stars: readStars(), ready: true }));
      return true;
    } : null);
    view.querySelector('.name-board').appendChild(pencil);
    tile.style.setProperty('--c', '#B87A00');
    if (n.ok) {
      tile.style.setProperty('--len', n.word.length);
      const glyph = document.createElement('span');
      glyph.className = 'glyph';
      glyph.textContent = n.word; // a to z only (nameOf)
      tile.appendChild(glyph);
    } else tile.innerHTML = NAME_LINES;
    if (starred) {
      const star = document.createElement('span');
      star.className = `star${newStar === NAME_ID ? ' new' : ''}`;
      star.innerHTML = STAR;
      tile.appendChild(star);
    }
    // Due for review today (Slice 9C part 2): the tile glows and carries the firefly light.
    const due = n.ok && !practice && dueNow().includes(NAME_ID);
    if (due) {
      tile.classList.add('due');
      const mark = document.createElement('span');
      mark.className = 'due-mark';
      mark.innerHTML = DUE_MARK;
      tile.appendChild(mark);
    }
    const say = (reason) => showGameNote(nameNote(reason));
    if (!n.ok) say(n.reason);
    else {
      // The name fits on one line? Its letters' own files give their widths.
      Promise.all(n.letters.map((id) => loadChar(id, manifest))).then((chars) => {
        if (state !== mine) return;
        if (chars.some((c) => !c)) return; // a letter file is missing: stays faint
        if (!nameFits(spacedNameWidth(chars))) return say('too-long'); // as the copy screens write it (Slice 5O follow-up)
        ready = true;
        const t = nameTile({ ready, star: starred, practice });
        if (t.open) tile.classList.replace('faint', 'bright');
        if (finish) pencil.classList.add('beckon');
        if (t.pencil) {
          const badge = document.createElement('span');
          badge.className = 'pencil-badge';
          badge.innerHTML = PENCIL_BADGE;
          tile.appendChild(badge);
        }
      });
    }
    tile.addEventListener('click', () => {
      if (busy) return;
      const t = nameTile({ ready, star: starred, practice });
      if (!t.open) return wiggle(tile, 'shake');
      busy = true;
      popSound();
      tile.classList.add('picked');
      setTimeout(() => {
        busy = false;
        if (practice) go(navigate(state, { type: 'openPractice', id: NAME_ID, stars: readStars(), ready: true }));
        else go(navigate(state, { type: 'openName', ready: true, review: due }));
      }, TILE_PICK_MS);
    });
  }

  // ---- the games book (Slices 5D, 5F and 5H; the two-step menu) ----
  // Step 1: the games shelf, a cubby per kind of game (drawGamesShelf, Slice H2),
  // with a tiny gold star for each of its sets she has finished. Step 2: that kind's
  // sets, one tile each, with a gold star on each she has finished. Missing
  // piece has a tile per level: a level opens after 3 finished rounds of the
  // one before; Memory (Slice 5N) too, after 2 finished boards, and Count's
  // level 2 after 2 finished plays (Slice 5R). A locked tile is faint and wears
  // progress pips (Slice 5R): tapped, its pips hop and the open level before it
  // glows. The parent's "Unlock all levels" switch opens them all. Back goes up one step.
  function drawGames(view, newGameStar) {
    const { kind } = state;
    if (!kind) return drawGamesShelf(view);
    view.innerHTML = `${JUGNU_IMG.replace('buddy', 'buddy at-left')}<div class="gm-menu"></div>`;
    const menu = view.querySelector('.gm-menu');
    const stars = readGameStars();
    const rounds = readMissingRounds();
    const boards = readMemoryBoards(); // Slice 5N: Memory's levels open like Missing piece's
    const levelOpts = { counts: readCountPlays(), all: readUnlockAll() }; // Slice 5R
    const ids = gamesOf(kind);
    // PR E (E5): more than five sets take two rows (src/games.js menuRows): a break after the first row.
    const { rows, perRow } = menuRows(innerWidth, innerHeight, ids.length);
    menu.style.setProperty('--n', perRow);
    menu.style.setProperty('--rows', rows);
    ids.forEach((id, i) => {
      if (rows > 1 && i === perRow) menu.insertAdjacentHTML('beforeend', '<div class="gm-break"></div>');
      addSet(gameTile(id, stars, rounds, boards, levelOpts), () => gameGlow(id, rounds, boards, levelOpts));
    });

    function tile(color, art, label) {
      const el = document.createElement('div');
      el.className = 'gm-tile';
      el.style.setProperty('--c', color);
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', label);
      el.innerHTML = art;
      menu.appendChild(el);
      return el;
    }
    function addSet({ id, locked, star, pips }, glow) {
      const el = tile(GAME_COLORS[id], CLAY_MENU[id] ?? MENU[id], id); // PR E (E2): the tile's clay picture
      el.dataset.game = id;
      if (locked) {
        el.classList.add('locked');
        el.insertAdjacentHTML('beforeend', pipsArt(pips));
      }
      if (star) {
        const s = document.createElement('span');
        s.className = `star${id === newGameStar ? ' new' : ''}`;
        s.innerHTML = REWARD_STAR;
        el.appendChild(s);
      }
      el.addEventListener('click', () => {
        if (locked) return busy || lockedTap(el, menu.querySelector(`[data-game="${glow()}"]`));
        pick(el, { type: 'openGame', game: id });
      });
    }
  }

  // ---- Dot Detective's levels (Slice 10F) ----
  // Three tiles, marked with 1, 2 or 3 pips. A level opens after 3 finished
  // plays of the one before (td.detective); a locked tile is faint and wiggles.
  // A finished level wears its star.
  function drawDetective(view, newGameStar) {
    view.innerHTML = `${JUGNU_IMG.replace('buddy', 'buddy at-left')}<div class="gm-menu dd-menu"></div>`;
    const menu = view.querySelector('.gm-menu');
    menu.style.setProperty('--n', DETECTIVE_LEVELS.length);
    const stars = readGameStars();
    const plays = readDetectivePlays();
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
        if (busy) return;
        if (!open) return lockedTap(el, menu.querySelector(`[data-game="detective-${detectiveGlow(level, plays, all)}"]`));
        busy = true;
        popSound();
        el.classList.add('picked');
        setTimeout(() => {
          busy = false;
          go(navigate(state, { type: 'openDetectiveLevel', game: id, open }));
        }, TILE_PICK_MS);
      });
      menu.appendChild(el);
    }
  }

  // ---- the Drawing book ----
  // The menu: free drawing (always open), then a row per level, marked with
  // 1, 2 or 3 dots. A level opens after 3 pictures of the one before it;
  // locked tiles are faint and wiggle. A finished picture shows in color with a star.
  function drawDrawingMenu(view, newDrawStar) {
    view.innerHTML = `${JUGNU_IMG.replace('buddy', 'buddy at-left')}
      <div class="dw-menu"><div class="dw-free" role="button" aria-label="paper">${PAPER_TILE}</div><div class="dw-levels"></div></div>`;
    const stars = readDrawStars();
    const pick = (el, event) => {
      if (busy) return;
      busy = true;
      popSound();
      el.classList.add('picked');
      setTimeout(() => {
        busy = false;
        go(navigate(state, event));
      }, TILE_PICK_MS);
    };
    const free = view.querySelector('.dw-free');
    free.addEventListener('click', () => pick(free, { type: 'openPaper' }));
    const levels = view.querySelector('.dw-levels');
    const all = readUnlockAll(); // Slice 5R: the parent's switch
    for (const level of LEVELS) {
      const lock = levelLockOf(level, stars, all);
      const open = lock === null;
      const row = document.createElement('div');
      row.className = `dw-level${open ? '' : ' locked'}`;
      row.dataset.level = level;
      row.innerHTML = `<span class="dw-mark">${LEVEL_MARK(level)}</span><div class="dw-row"></div>`;
      for (const p of levelPictures(level)) {
        const id = pictureId(level, p.id);
        const done = stars.includes(id);
        const el = document.createElement('div');
        el.className = `dw-tile${p.things.length > 1 ? ' wide' : ''}`;
        el.setAttribute('role', 'button');
        el.setAttribute('aria-label', id);
        el.innerHTML = p.things.map((t) => `<span>${done ? pictureSVG(t) : previewSVG(t, level)}</span>`).join('');
        if (done) {
          const star = document.createElement('span');
          star.className = `star${id === newDrawStar ? ' new' : ''}`;
          star.innerHTML = STAR;
          el.appendChild(star);
        }
        if (!open) el.insertAdjacentHTML('beforeend', pipsArt(lock));
        el.addEventListener('click', () => {
          if (!open) return busy || lockedTap(el, [...levels.querySelectorAll(`.dw-level[data-level="${levelGlow(level, stars, all)}"] .dw-tile`)]);
          pick(el, { type: 'openPicture', level, picture: p.id });
        });
        row.querySelector('.dw-row').appendChild(el);
      }
      levels.appendChild(row);
    }
  }

  // A dot-to-dot picture. The tick earns its star; back to the menu.
  function drawDots(view) {
    const mine = state;
    const { level, picture } = state;
    game = playDots(view, {
      level,
      picture,
      onDone: () => {
        if (state !== mine) return;
        const id = pictureId(level, picture);
        const fresh = !readDrawStars().includes(id);
        saveDrawStar(id);
        go(navigate(state, { type: 'pictureDone' }), { newDrawStar: fresh ? id : null });
      },
    });
    if (upright) game.pause();
  }

  // The free-drawing page.
  function drawPaper(view) {
    game = playPaper(view);
    if (upright) game.pause();
  }

  // One game. Finishing it once earns its tile's star; back to the menu.
  function drawPlay(view) {
    const mine = state;
    const id = state.game;
    const onDone = () => {
      if (state !== mine) return;
      const fresh = !readGameStars().includes(id);
      saveGameStar(id);
      go(navigate(state, { type: 'gameDone' }), { newGameStar: fresh ? id : null });
    };
    const play = COUNT_GAMES.includes(id) ? playCount // Slice 5N: in Match, but its own screen
      : isDetective(id) ? playDetective // Slice 10F: from the Urdu board
        : { path: playPath, sort: playSort, odd: playOdd, match: playMatch, missing: playMissing, memory: playMemory, ispy: playIspy }[kindOf(id)];
    // onNote: Odd one out's line per row (Slice 5M); Dot Detective's reason, then its own line again (noteLine).
    game = play(view, { game: id, onDone, onNote: showGameNote, noteLine: setNote(id, kindOf(id)) });
    if (upright) game.pause();
    // PR F (F2): the first time she opens this kind of game, Jugnu shows how to
    // play once (the "?" button shows it again), under the game's line.
    const kind = howtoKind(id);
    const seen = readHowto();
    if (firstTime(seen, kind)) {
      const started = game;
      const tryDemo = (left) => {
        if (state !== mine || game !== started) return;
        const again = () => { if (left > 0) setTimeout(() => tryDemo(left - 1), HOWTO_DELAY_MS); };
        if (upright) return again();
        // A game that is busy (a board still coming in) says no: try again a little later.
        Promise.resolve(game.showMe?.()).then((shown) => (shown === false ? again() : saveHowto(markSeen(readHowto(), kind))));
      };
      setTimeout(() => tryDemo(8), HOWTO_DELAY_MS);
    }
  }

  // ---- I spy (PR E, E5): the find-the-things scene of one place, as a game ----
  // The same play as the find scene (a letter's things among six, her finds
  // kept), for one of her starred letters whose things live in that place (any
  // letter that fits, before she has one: src/finds.js galleryLetter), with the
  // place's own painting soft behind the tiles. Done: the set's star, back to its menu.
  function playIspy(view, { game: id, onDone }) {
    const place = ispyPlace(id);
    const char = galleryLetter(place, readStars());
    const scene = char && startScene(view, {
      char, place, onDone,
      color: tileColorOf(char),
      lastKind: lastGroupKind(readFinds()),
      backdrop: `assets/art/scenes/scene-${place}.webp`,
      words: true, // PR F (F2): every picture's word under it
    });
    if (!scene) { setTimeout(onDone, 0); return { stop() {}, pause() {}, resume() {} }; }
    els.note?.classList.add('low');
    return { ...scene, stop() { els.note?.classList.remove('low'); scene.stop(); } };
  }

  // ---- the find or count scene, after the last round ----
  // newStar: the star she just earned; it appears on the board after the scene.
  function drawFind(view, newStar) {
    const mine = state;
    const scene = startScene(view, {
      char: state.char,
      color: tileColorOf(state.char),
      lastKind: lastGroupKind(readFinds()),
      place: state.place ?? null, // Slice H2: a frame in her gallery shows its own place
      onDone: () => {
        if (state === mine) go(navigate(state, { type: 'letterDone' }), { newStar });
      },
    });
    if (!scene) return go(navigate(state, { type: 'letterDone' }), { newStar });
    game = scene; // go() stops it, and the turn picture pauses it
    if (upright) game.pause();
  }

  // ---- her shelf of finds: three planks of 8 places, newest first; a tap wiggles one ----
  // An object takes one place; a counted group of 3 or more takes two.
  function drawToys(view) {
    view.innerHTML = '<div class="finds"></div>';
    const shelf = view.querySelector('.finds');
    const rows = [[], [], []];
    let row = 0;
    let used = 0;
    // Her name card (Slice 9C part 2): her name from the profile, with the name's star when earned.
    const word = nameOf(readProfile().name).word;
    const nameStar = readStars().includes(NAME_ID);
    // Page stickers (Slice 5L part 2): the letter on a little lined page, with its page count.
    const pages = readPages();
    const artOf = (f) => {
      if (isNameCard(f)) return word ? nameCardArt(word, nameStar) : null;
      // Her name's sticker (Slice 5L part 3) stores no name: it shows the playing child's name.
      if (isNamePageSticker(f)) return word ? namePageStickerArt(word, pages[f.pg] ?? 1) : null;
      if (isPageSticker(f)) return pageStickerArt(f.pg, pages[f.pg] ?? 1, tileColorOf(f.pg) ?? undefined);
      return findArt(f);
    };
    for (const f of readFinds().slice(-SHELF_SHOWS).reverse()) {
      const art = artOf(f);
      if (!art) continue;
      const places = (f.g && f.n >= 3) || isNameCard(f) || isNamePageSticker(f) ? 2 : 1;
      if (used + places > 8) { row += 1; used = 0; }
      if (row > 2) break;
      rows[row].push({ art, places });
      used += places;
    }
    for (const items of rows) {
      const plank = document.createElement('div');
      plank.className = 'finds-row';
      for (const { art, places } of items) {
        const el = document.createElement('div');
        el.className = `find${places === 2 ? ' wide' : ''}`;
        el.setAttribute('role', 'button');
        el.innerHTML = art;
        el.addEventListener('click', () => {
          popSound();
          wiggle(el, 'wig');
        });
        plank.appendChild(el);
      }
      shelf.appendChild(plank);
    }
    sizeFinds();
  }

  // Three planks share the height; each find is as tall as its plank allows.
  function sizeFinds() {
    const shelf = els.shell.querySelector('.finds');
    if (!shelf) return;
    shelf.style.setProperty('--row', `${Math.max(96, Math.floor((shelf.clientHeight - 3 * 40) / 3))}px`);
  }
  window.addEventListener('resize', sizeFinds);

  // ---- writing ----
  async function startWriting() {
    const mine = state;
    if (state.char === NAME_ID) return startNameWriting(mine);
    const running = await startGame(els, {
      charId: state.char,
      manifest,
      debugOn,
      review: state.review === true,
      onDone: (done) => {
        if (state !== mine) return;
        const { id, star } = done;
        // A review never adds or takes a star. A practice Jugnu helped with still
        // glows and chimes, but earns no gold star.
        const isReview = state.review === true;
        const newStar = !isReview && star ? id : null;
        if (newStar) saveStar(id);
        recordSitting(done, isReview);
        // Then the find or count scene, when her character has one.
        go(navigate(state, { type: afterWriting(id) }), { newStar });
      },
    });
    // She may have pressed home while the character was loading.
    if (state !== mine) running.stop();
    else {
      game = running;
      if (upright) {
        // Pausing holds every animation on the page: take the picture away for
        // that moment, so its own animation starts again when it comes back.
        els.turn.hidden = true;
        game.pause?.();
        els.turn.hidden = false;
      }
    }
  }

  // The practice pages (src/practice-pages.js): extra practice. They never touch
  // stars, reviews, helper levels or the practice-more list. After page 3's star
  // (PR A) she goes back to the board she came from, the letter marked done; back or home leave any time.
  async function startPracticePage() {
    const mine = state;
    const onFinish = ({ id }) => {
      if (state !== mine) return;
      go(navigate(state, { type: 'back' }), { practised: id });
    };
    // Her name's practice pages, with the playing child's own name.
    const running = state.char === NAME_ID
      ? await startPractice(els, { id: NAME_ID, letters: nameOf(readProfile().name).letters, manifest, onFinish })
      : await startPractice(els, { id: state.char, manifest, onFinish });
    if (state !== mine) running.stop();
    else {
      game = running;
      if (upright) {
        els.turn.hidden = true;
        game.pause?.();
        els.turn.hidden = false;
      }
    }
  }

  // Her name (Slice 9C): rounds 1 and 2, the star and her name card. A review is
  // free writing (src/practice-pages.js startFreeWriting): the writing lines and
  // her name's model above them, no judging; she taps done, gets a star, then the next tile.
  async function startNameWriting(mine) {
    const n = nameOf(readProfile().name);
    const isReview = state.review === true;
    // As for a letter: a review never adds or takes a star. Her name card goes on her shelf of finds.
    const onDone = (done) => {
      if (state !== mine) return;
      const newStar = !isReview && done.star ? NAME_ID : null;
      if (newStar) saveStar(NAME_ID);
      recordSitting(done, isReview);
      saveNameCard();
      go(navigate(state, { type: 'letterDone' }), { newStar });
    };
    const running = isReview
      ? await startFreeWriting(els, { id: NAME_ID, letters: n.ok ? n.letters : [], manifest, onDone })
      : await startNameGame(els, { letters: n.ok ? n.letters : [], manifest, debugOn, onDone });
    if (state !== mine) running.stop();
    else {
      game = running;
      if (upright) {
        els.turn.hidden = true;
        game.pause?.();
        els.turn.hidden = false;
      }
    }
  }

  // ---- landscape only ----
  // Upright: pause the game and the music, then cover the screen with Jugnu and
  // a tablet turning sideways. Landscape again: the picture goes, and she carries
  // on where she was.
  if (els.turn) els.turn.innerHTML = TURN;
  function checkTurn() {
    if (!els.turn) return;
    const now = isUpright(window.innerWidth, window.innerHeight);
    if (now === upright) return;
    upright = now;
    if (upright) {
      game?.pause?.(); // before the picture shows, so its own animation keeps playing
      setMusicOn(false);
      els.turn.hidden = false;
    } else {
      els.turn.hidden = true;
      setMusicOn(musicOn);
      game?.resume?.();
    }
  }
  window.addEventListener('resize', checkTurn);
  window.matchMedia?.('(orientation: portrait)').addEventListener?.('change', checkTurn);

  // ---- Slice 5Q: "Add to Home Screen" (iPad and iPhone, the first time only) ----
  // One small grey line for the grown-up at the top of the first screen, in
  // Safari only (not once added to the Home Screen). It fades after a while.
  function homeScreenNote() {
    const el = els.homeNote;
    if (!el) return;
    const standalone = navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
    if (!needsHomeScreenNote({ ios: isAppleTouch(navigator), standalone, seen: readHomeNoteSeen() })) return;
    saveHomeNoteSeen();
    el.textContent = HOME_SCREEN_NOTE;
    el.hidden = false;
    setTimeout(() => el.classList.add('gone'), HOME_NOTE_MS);
    setTimeout(() => { el.hidden = true; }, HOME_NOTE_MS + 800);
  }

  checkTurn();
  render();
  homeScreenNote();
}
