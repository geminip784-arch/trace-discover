// notes.js — pure functions only. No DOM, no storage, no audio.
// Slice 5J: the short parent-facing lines, shown in small type at the top of
// the writing screen beside the visual reaction. She does not need to read
// them: everything she needs is still shown by Jugnu and the pictures. They
// tell a grown-up watching what the app saw. Never a diagnostic word.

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
  // Slice 10D: a tap or small stroke that missed an Urdu mark (the little ṭ, the madd).
  'off-mark': 'Tap right on the mark.',
  // Slice 5P: from round 2 the little ṭ is drawn, not tapped.
  'mark-tap': 'Draw the little mark.',
};

export const traceNote = (reason) => TRACE_NOTES[reason] ?? null;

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
};

export const gameNote = (kind) => GAME_NOTES[kind] ?? null;

// Slice 5N: a set with its own line, in place of its kind's (Count, then pick
// the number is in Match, but she counts and taps instead of drawing a line).
export const SET_NOTES = {
  count: 'Count them, then tap the number',
  // Slice 10F: Dot Detective (from the Urdu board), levels 1 and 2, and level 3 (its own line).
  detective: 'Pick the dots that finish the letter',
  'detective-3': 'Tap the dots onto the letter',
};
// The line for one set: its own (by its whole id, then by the part before the level), or its kind's.
export const setNote = (game, kind) => SET_NOTES[String(game)] ?? SET_NOTES[String(game).split('-')[0]] ?? gameNote(kind);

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

// Her name's book (Slice 9C): one grey line on the name page when there is no
// name to write yet (src/name.js nameOf reasons, and 'too-long'). For a grown-up.
export const NAME_NOTES = {
  none: 'Add her name on the setup page (index.html?setup=1).',
  unsupported: 'Her name can use the letters a to z only. See the setup page.',
  'too-long': 'Her name is too long for one line. See the setup page.',
};
export const nameNote = (reason) => NAME_NOTES[reason] ?? null;

// Her name's copy-it round (Slice 9C part 2): the line names the letter, and
// that letter glows on the model card. `result` is src/name-copy.js scoreName's;
// `ids` her name's letters. null for a usual pass.
export function nameCopyNote(result, ids) {
  if (result.ok) {
    if (result.mirrored) return COPY_NOTES.mirrored;
    return result.habits?.usual === false ? COPY_NOTES['usual-way'] : sizeHintLine(result.letters?.find((x) => x.result?.sizeHint)?.result.sizeHint);
  }
  const id = ids[result.letter];
  const part = result.letters?.[result.letter]?.part;
  switch (result.reason) {
    case 'unfinished': return 'Here is the next letter.';
    case 'missing-letter': return missingLine(id);
    case 'looks-like': return part ? missingLine(`${part} of the ${id}`) : looksLine(result.lookalike);
    case 'missing-stroke': return part ? missingLine(`${part} of the ${id}`) : `Almost! Add the missing line of the ${id}.`;
    case 'wrong-case': return /^[a-z]$/.test(id) ? `Almost! The ${id} is a small letter.` : `Almost! The ${id} is a capital letter.`;
    case 'too-small': return `Make the ${id} bigger.`;
    case 'too-big': return `Make the ${id} a little smaller.`;
    case 'position-tail': return `Let the tail of the ${id} go below the grass.`;
    case 'position-tall': return `Make the ${id} reach up high.`;
    case 'position-small': return `Keep the ${id} between the fence and the grass.`;
    case 'unrecognized': return `Let's watch Jugnu write the ${id}.`;
    // Slice 5O part 3: a stroke between two boxes that fits neither letter.
    case 'overlap': return `Let's write the ${id} again, inside its box.`;
    default: return "Let's watch Jugnu write it.";
  }
}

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
