// writing-screens.js — the writing screens (moved out of src/screens.js): a character's
// rounds or review, its practice pages, her name, and a short word.

import { startGame } from './game.js';
import { startNameGame } from './name-game.js';
import { startPractice, startFreeWriting } from './practice-pages.js';
import { NAME_ID, nameOf } from './name.js';
import { afterWriting } from './finds.js';
import { isShape } from './shapes.js';
import { isWord, wordOf, lettersOf } from './words.js';
import { wordCard } from './words-menu.js';
import { saveStar, saveGameStar, readGameStars, readProfile, saveNameCard } from './storage.js';

// stateNow(): the shell's screen state now. go(event, extra): the shell moves on.
// setGame(game): the shell keeps the running game. isUpright(): the tablet is upright.
// recordSitting(done, isReview): moves the letter along its schedule.
export function createWritingScreens(els, { manifest, debugOn, stateNow, go, setGame, isUpright, recordSitting }) {
  // A shape or a word is done: its star is a game's star, and it is never due for review.
  function doneWithGameStar({ id, star }) {
    const fresh = star && !readGameStars().includes(id);
    if (star) saveGameStar(id);
    go({ type: 'letterDone' }, { newGameStar: fresh ? id : null });
  }

  async function startWriting() {
    const mine = stateNow();
    if (mine.char === NAME_ID) return startNameWriting(mine);
    if (isWord(mine.char)) return startWordWriting(mine);
    const running = await startGame(els, {
      charId: mine.char,
      manifest,
      debugOn,
      review: mine.review === true,
      onDone: (done) => {
        if (stateNow() !== mine) return;
        const { id, star } = done;
        if (isShape(id)) return doneWithGameStar(done);
        // A review never adds or takes a star. A practice Jugnu helped with still
        // glows and chimes, but earns no gold star.
        const isReview = mine.review === true;
        const newStar = !isReview && star ? id : null;
        if (newStar) saveStar(id);
        recordSitting(done, isReview);
        // Then the find or count scene, when her character has one.
        go({ type: afterWriting(id) }, { newStar });
      },
    });
    // She may have pressed home while the character was loading.
    if (stateNow() !== mine) running.stop();
    else {
      setGame(running);
      if (isUpright()) {
        // Pausing holds every animation on the page: take the picture away for
        // that moment, so its own animation starts again when it comes back.
        els.turn.hidden = true;
        running.pause?.();
        els.turn.hidden = false;
      }
    }
  }

  // The practice pages (src/practice-pages.js): extra practice. They never touch
  // stars, reviews, helper levels or the practice-more list. After page 3's star
  // (PR A) she goes back to the board she came from, the letter marked done; back or home leave any time.
  async function startPracticePage() {
    const mine = stateNow();
    const onFinish = ({ id }) => {
      if (stateNow() !== mine) return;
      go({ type: 'back' }, { practised: id });
    };
    // Her name's practice pages, with the playing child's own name.
    const running = mine.char === NAME_ID
      ? await startPractice(els, { id: NAME_ID, letters: nameOf(readProfile().name).letters, manifest, onFinish })
      : await startPractice(els, { id: mine.char, manifest, onFinish });
    if (stateNow() !== mine) running.stop();
    else {
      setGame(running);
      if (isUpright()) {
        els.turn.hidden = true;
        running.pause?.();
        els.turn.hidden = false;
      }
    }
  }

  // Her name (Slice 9C): rounds 1 and 2, the star and her name card. A review is
  // free writing (src/practice-pages.js startFreeWriting): the writing lines and
  // her name's model above them, no judging; she taps done, gets a star, then the next tile.
  async function startNameWriting(mine) {
    const n = nameOf(readProfile().name);
    const isReview = mine.review === true;
    // As for a letter: a review never adds or takes a star. Her name card goes on her shelf of finds.
    const onDone = (done) => {
      if (stateNow() !== mine) return;
      const newStar = !isReview && done.star ? NAME_ID : null;
      if (newStar) saveStar(NAME_ID);
      recordSitting(done, isReview);
      saveNameCard();
      go({ type: 'letterDone' }, { newStar });
    };
    const running = isReview
      ? await startFreeWriting(els, { id: NAME_ID, letters: n.ok ? n.letters : [], manifest, onDone })
      : await startNameGame(els, { letters: n.ok ? n.letters : [], manifest, debugOn, onDone });
    if (stateNow() !== mine) running.stop();
    else {
      setGame(running);
      if (isUpright()) {
        els.turn.hidden = true;
        running.pause?.();
        els.turn.hidden = false;
      }
    }
  }

  // A short word (src/words.js): her name's two rounds, letter by letter, then its picture.
  async function startWordWriting(mine) {
    const id = mine.char;
    const running = await startNameGame(els, {
      id, letters: lettersOf(id), card: () => wordCard(wordOf(id)), manifest, debugOn,
      onDone: (done) => { if (stateNow() === mine) doneWithGameStar(done); },
    });
    if (stateNow() !== mine) running.stop();
    else {
      setGame(running);
      if (isUpright()) {
        els.turn.hidden = true;
        running.pause?.();
        els.turn.hidden = false;
      }
    }
  }

  return { startWriting, startPracticePage };
}
