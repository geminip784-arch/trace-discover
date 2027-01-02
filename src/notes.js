// notes.js — pure functions only. No DOM, no storage, no audio.
// Slice 5J: the short parent-facing lines, shown in small type at the top of
// the writing screen beside the visual reaction. She does not need to read
// them: everything she needs is still shown by Jugnu and the pictures. They
// tell a grown-up watching what the app saw. Never a diagnostic word.

import { flips, flipWord, madeWord, sentence } from './flip.js';

// The tracing rounds (1 and 2): one line per scoreStroke reason.
// A stroke too short to count gets no line.
export const TRACE_NOTES = {
  'wrong-start': 'Start at the glowing dot.',
  'wrong-direction': 'Go the other way. Watch Jugnu.',
  'off-path': 'Stay on the track.',
  // Slice 5J part 2: a stroke traced the other way counts; after the letter Jugnu shows the usual way.
  reversed: 'That counts! Here is the usual way.',
  // Slice 9A: a tap that missed the dot of i or j.
  'off-target': 'Tap right on the dot.',
  // Slice 10D: an Urdu mark (the little ṭ, the madd) drawn away from its place.
  'off-mark': 'Draw it right on the mark.',
  // Slice 5P: a mark is drawn, not tapped; the family test (December 2026): in its own shape.
  'mark-tap': 'Draw the little mark.',
  'mark-shape': 'Almost! Draw the little mark like Jugnu.',
  // One half of the little ṭ: her ink stays and the other half glows.
  'mark-loop': 'Good! Now the little loop.',
  'mark-stick': 'Good! Now the little stick.',
};

export const traceNote = (reason) => TRACE_NOTES[reason] ?? null;

// PR A: practice pages 2 and 3, when a page is checked and not there yet
// (src/practice.js judgePage). The part that is missing glows.
export const PAGE_NOTES = {
  missing: 'Almost! Add the glowing part.',
  'missing-dot': 'Almost! Add the glowing dot.',
  'missing-mark': 'Almost! Draw the glowing mark.',
  stray: 'Almost! Write it on the letter.',
  empty: null,
};
export const pageNote = (reason) => PAGE_NOTES[reason] ?? null;

// The copy-it round: one line per judged result (src/copy.js scoreCopy).
export const COPY_NOTES = {
  'no-letter': "Let's watch Jugnu write it.",
  unrecognized: "Let's watch Jugnu write it.",
  'too-small': 'Make it bigger.',
  'too-big': 'Make it a little smaller.',
  mirrored: 'It faces the other way. Watch Jugnu.',
  'usual-way': 'Well done! Here is the usual way.',
  // Slice 9A: a lowercase letter not where it belongs on the lines.
  'position-tail': 'Let the tail go below the grass.',
  'position-tall': 'Make the stick reach up high.',
  'position-small': 'Keep it between the fence and the grass.',
  // Slice 5U: a passing copy a little small or big (60 to 150% of the model): it counts, with a gentle word.
  'hint-too-small': 'Well done! Next time, a little bigger.',
  'hint-too-big': 'Well done! Next time, a little smaller.',
};

// Slice 5U: the size hint of a passing copy (src/copy.js sizeVerdict), or null.
const sizeHintLine = (hint) => (hint ? COPY_NOTES[`hint-${hint}`] ?? null : null);

// "Almost! Add the missing bar." / "Almost! That looks like R."
// A number's part (Slice 9B) is named with its digit: "Almost! Add the missing bumps of the 3."
// Slice 5T: the line says what to do (it was "The bar is missing."), so it reads
// the same for one part or many ("teeth", "left eye, tail").
const missingLine = (part) => `Almost! Add the missing ${part}.`;
const looksLine = (id) => `Almost! That looks like ${id}.`;
const firstLine = (id) => `Almost! The ${id} comes first.`;

// Urdu (Slice 10C): the dots and small marks. "Almost! It needs two dots." /
// "Almost! It has no dots." / "Almost! The dots go on top." / "Almost! It needs the little ṭ on top."
export const DOT_WORDS = ['no', 'one', 'two', 'three'];
const dotCountLine = (need) => (need === 0 ? 'Almost! It has no dots.' : `Almost! It needs ${DOT_WORDS[need]} dot${need > 1 ? 's' : ''}.`);
const dotSideLine = (side, need) => `Almost! The ${need > 1 ? 'dots go' : 'dot goes'} ${side === 'top' ? 'on top' : 'underneath'}.`;
const MARK_NAMES = { 'small ṭ': 'the little ṭ', madd: 'the madd' };
const markLine = (part) => `Almost! It needs ${MARK_NAMES[part] ?? 'the little mark'} on top.`;

// The line for a judged copy, or null for a usual pass (nothing to say).
// A failed copy always has a line.
export function copyNote(result) {
  if (result.ok) {
    if (result.mirrored) return COPY_NOTES.mirrored;
    return result.habits?.usual === false ? COPY_NOTES['usual-way'] : sizeHintLine(result.sizeHint);
  }
  const part = result.missing?.part;
  if (result.reason === 'looks-like') return part ? missingLine(part) : looksLine(result.lookalike);
  if (result.reason === 'missing-stroke') return part ? missingLine(part) : 'Almost! Add the missing line.';
  // Numbers 10 to 20 (Slice 9B): "Almost! Add the missing 7." / "Almost! The 1 comes first."
  if (result.reason === 'missing-digit') return part ? missingLine(part) : 'Almost! Add the missing number.';
  if (result.reason === 'swapped-digits') return firstLine(result.first);
  if (result.reason === 'dot-count') return dotCountLine(result.need ?? 0);
  if (result.reason === 'dot-side') return dotSideLine(result.side, result.need ?? 1);
  if (result.reason === 'missing-mark') return markLine(result.missing?.part);
  return COPY_NOTES[result.reason] ?? "Let's watch Jugnu write it.";
}

// The games book (Slice 5J part 2): one short instruction line per kind of
// game, in small grey type at the top while she plays. For a grown-up watching.
export const GAME_NOTES = {
  match: 'Draw a line to its partner',
  path: 'Trace each road home',
  sort: 'Drag each thing into its basket',
  odd: 'Tap the one that is different',
  missing: 'Drag each piece into its gap',
  memory: 'Find two cards that are the same', // Slice 5N
  ispy: 'Find what starts with the letter', // PR E (E5)
  pattern: 'Tap what comes next', // a row with its gap in the middle has its own line: PATTERN_NOTES
  quest: 'Find who is lost in the maze', // each step has its own line: src/quest-worlds.js questNotes
  gone: 'What went away?', // each moment has its own line: src/gone.js goneLookNote, goneNote
};

export const gameNote = (kind) => GAME_NOTES[kind] ?? null;

const TURN_NOTE = 'Tap a piece to turn it, then drag it in';
export const MISSING_HINT_NOTE = 'Turn a piece until it looks like the gap';

// A set with its own line, in place of its kind's.
export const SET_NOTES = {
  // Memory's letters level.
  'memory-5': 'Find the letter each picture starts with',
  // Slice 10F: Dot Detective (from the Urdu board), levels 1 and 2, and level 3 (its own line).
  detective: 'Pick the dots that finish the letter',
  'detective-3': 'Tap the dots onto the letter',
  // Missing piece, the levels whose pieces she turns.
  'missing-5': TURN_NOTE,
  'missing-6': TURN_NOTE,
  // The flip books, before a round's own line (flipNote).
  'flip-1': 'Flip to the first sound, then tap the tick',
  'flip-2': 'Read the word, then tap its picture',
  'flip-3': 'Flip to the last sound, then tap the tick',
  'flip-4': 'Flip to the middle sound, then tap the tick',
  'flip-5': 'Make the sentence, then tap the tick',
  // The Numbers page (src/numbers.js); each round has its own line: numberNote.
  'num-feed': 'Give exactly as many as the number, then tap the tick',
  'num-train': 'Which number is missing?',
  'num-more': 'Who has more?',
  'num-ducks': 'Watch the ducks. How many now?',
  'num-look': 'How many fireflies did you see?',
  'num-ten': 'How many more to fill the box?',
  days: 'The days of the week: read them out together', // each train has its own line: src/days.js daysNote
  skies: 'A whole day goes by: say the names together', // each row has its own line: src/skies.js skiesNote
  seasons: 'A whole year goes by: say the names together', // src/seasons.js seasonsNote
  weather: 'All kinds of weather: say the names together', // src/weather.js weatherNote
  cases: 'Match the big and small letters', // each round has its own line: src/cases.js casesNote
  telling: 'What time is it?', // each round has its own line: src/telling.js tellingNote
  // Sort it's newer sets; each board has its own line: sortNote.
  'sort-three': 'Three baskets: where does each thing go?',
  'sort-again': 'Sort them, then sort them another way',
  'sort-rule': 'What belongs together in each basket?',
  // Odd one out's; each row has its own line: oddNote, and after a hint ODD_LOOKS.
  'odd-count': 'Which card has a different number of things?',
  'odd-small': 'One is a little different. Which one?',
  // The path page's other games; What does it eat and the river have a line per board (roadNote, riverNote).
  'road-food': 'Trace the road to its food',
  'road-hops': 'Trace every hop',
  'road-loops': 'Trace every loop',
  'river-numbers': 'Cross the river: count on',
  'river-letters': 'Cross the river: A, B, C',
  'river-colors': 'Cross the river: keep the pattern going',
};
// eater: level 3 of What does it eat, the other way round: the food looks for the animal.
export const roadNote = (game, who, eater = false) => (game === 'road-food' ? (eater ? `Who eats the ${who}? Trace the road to them` : `What does the ${who} eat? Trace the road to it`) : SET_NOTES[game]);
const RIVER_NOTES = { back: 'Cross the river: count back', twos: 'Cross the river: count in twos', tens: 'Cross the river: count in tens' };
export const riverNote = (game, type) => RIVER_NOTES[type] ?? SET_NOTES[game];
// The line for one set: its own (by its whole id, then by the part before the level), or its kind's.
export const setNote = (game, kind) => SET_NOTES[String(game)] ?? SET_NOTES[String(game).split('-')[0]] ?? gameNote(kind);

// Match, levels 2 and 3: what to look at (level 1 has its kind's line).
export const MATCH_NOTES = {
  numbers: { 2: 'Count them: the numbers are close', 3: 'Ten and how many more?' },
  colors: { 2: 'Light or dark? Find the same color', 3: 'What color do the two paints make?' },
  letters: { 2: 'What starts with this small letter?', 3: 'Read the word, then find its picture' },
  shadows: { 2: 'Look closely: some shadows are almost the same', 3: 'The shadows have turned. Whose are they?' },
  shapes: { 2: 'Look closely: some shapes are almost the same', 3: 'What do the two shapes make?' },
};
export const matchNote = (game, level) => MATCH_NOTES[game]?.[level] ?? null;

// Sort it: a board's line.
export const SORT_NOTES = {
  home: 'Does it fly, swim or walk?',
  color: 'Sort them by color',
  thing: 'Sort them by what they are',
  'again-color': 'The same things again: now by color',
  'again-thing': 'The same things again: now by what they are',
  // Levels 2 and 3 (src/sort-levels.js).
  mix: 'What color do the two paints make?',
  free: 'What is the same about each basket?',
  'again-free': 'The same things again, another way',
};
export function sortNote(game, board) {
  if (board.free) return SORT_NOTES[board.again ? 'again-free' : 'free'];
  if (board.mixed) return SORT_NOTES.mix;
  if (board.seeded) return SET_NOTES['sort-rule'];
  if (game === 'sort-colors' && board.by) return SORT_NOTES.color;
  if (game === 'sort-again') return SORT_NOTES[board.again ? `again-${board.by}` : board.by];
  return (game === 'sort-three' && SORT_NOTES[board.by]) || (SET_NOTES[game] ?? GAME_NOTES.sort);
}

// Odd one out (Slice 5M): one line per row, by its rule (src/games.js oddRule).
// The kind line names what the three share; the odd one is what is not.
export const ODD_NOTES = {
  color: 'Find the one that is a different color',
  fruit: 'Find the one that is not a fruit',
  toy: 'Find the one that is not a toy',
  animal: 'Find the one that is not an animal',
  clothes: 'Find the one that is not something to wear',
};
export const oddNote = (rule) => ODD_NOTES[rule] ?? GAME_NOTES.odd;
// The two sets where the rule is hers to find: after a hint, the line says what to look at.
export const ODD_LOOKS = {
  count: 'Count the things on each card',
  way: 'Look which way each one faces',
  size: 'Look how big each one is',
  paint: 'Look at the color of the small thing',
  order: 'Look which one comes first',
  // Levels 2 and 3 (src/odd-levels.js).
  kind: 'Three belong together. What are they for?',
  home: 'Look where each one lives: sky, water or land',
  real: 'Which are big and which are small in real life?',
  shape: 'Which are round and which have corners?',
  hue: 'Look at the color of each one',
  tone: 'Look how light or dark each one is',
};
export const oddLook = (rule) => ODD_LOOKS[rule] ?? oddNote(rule);

// Finish the pattern: the line for a row, by where its empty spots are (src/pattern.js).
export const PATTERN_NOTES = {
  next: GAME_NOTES.pattern,
  gap: 'Tap what goes in the empty spot',
  two: 'Fill the two empty spots',
};
export const patternNote = (round) => PATTERN_NOTES[round.blanks.length > 1 ? 'two' : round.blanks[0] === round.row.length - 1 ? 'next' : 'gap'];

// The flip books: what the grown-up beside her says, round by round (src/flip.js), until the sounds are
// recorded. A sound that can be held is written long, so it is not said "muh".
const LONG_SOUNDS = { m: 'mmm', n: 'nnn', f: 'fff', v: 'vvv', s: 'sss', r: 'rrr', l: 'lll' };
export const soundsOut = ({ letter, end }) => `${LONG_SOUNDS[letter] ?? letter} … ${end}`;
const partsOf = (round) => round.slots.map((s) => s.text);
const FLIP_ASKS = { 1: 'What sound is first?', 3: 'What sound is last?', 4: 'What sound is in the middle?' };
// state: the round so far (src/flip.js startFlip). A round of steps 3 and 4 where two pages flip asks for the whole word.
export function flipNote(level, round, { won = false, made = null } = {}) {
  if (level === 5) {
    if (won) return `Read it together: “${sentence(partsOf(round))}”`;
    if (made) return `That is “${sentence(made)}”. Look again`;
    return `Say “${sentence(partsOf(round))}”`;
  }
  if (won) return `Say it together: “${round.word}”`;
  if (level === 2) return made ? `That is “${made}”. Say “${soundsOut(flipWord(round.word))}”` : `Say “${soundsOut(flipWord(round.word))}”. Which one is it?`;
  if (made) return `That is “${madeWord(level, made)}”. We want “${round.word}”`;
  return `Say “${round.word}”. ${round.slots.filter(flips).length > 1 ? 'What sounds are in it?' : FLIP_ASKS[level]}`;
}

// Her name's book (Slice 9C): one grey line on the name page when there is no
// name to write yet (src/name.js nameOf reasons, and 'too-long'). For a grown-up.
export const NAME_NOTES = {
  none: 'Add her name on the setup page (index.html?setup=1).',
  unsupported: 'Her name can use the letters a to z only. See the setup page.',
  'too-long': 'Her name is too long for one line. See the setup page.',
};
export const nameNote = (reason) => NAME_NOTES[reason] ?? null;

// Slice H2: an object in a room that is not built yet (the storybook, the
// globe, My Deen). Jugnu thinks and glows; this short line is for a grown-up,
// small at the top, and it says what is coming, never that something is wrong.
export const SOON_NOTE = 'Coming soon';

// Slice 5Q: on an iPad or iPhone, Safari may clear a website's saved data after
// some days unused; an app added to the Home Screen keeps it. So the first time
// the app opens there in Safari (not from the Home Screen), one grey line for
// the grown-up, at the top, then never again on that device.
export const HOME_SCREEN_NOTE = 'Add to Home Screen to keep progress.';
// Show it? `ios`: an iPad or iPhone; `standalone`: opened from the Home Screen;
// `seen`: it has been shown on this device before.
export const needsHomeScreenNote = ({ ios, standalone, seen }) => ios === true && standalone !== true && seen !== true;
// An iPad or iPhone, from what the browser says about itself. iPadOS Safari calls
// itself a Mac, but a Mac has no touch screen.
export const isAppleTouch = ({ userAgent = '', platform = '', maxTouchPoints = 0 } = {}) =>
  /iPad|iPhone|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);

// I spy, levels 2 and 3 (level 1 has its kind's line). letters: the ones asked for.
export function ispyNote(level, letters) {
  if (level === 1) return GAME_NOTES.ispy;
  return letters.length > 1 ? `Two letters: what starts with ${letters[0]}, and what with ${letters[1]}?` : `Look all around: what starts with ${letters[0]}?`;
}
