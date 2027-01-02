// session.js — pure functions only. No DOM, no storage, no audio.
// What is on each board, which characters are bright, the first visit of the
// day, and how she moves from screen to screen. screens.js wires it to the page.

import { GOODNIGHT, counts } from './play-limit.js';
import { isNumberGame } from './numbers.js';
import { EVERYDAY, everydayNavigate } from './everyday.js';
import { isShort, musicBox } from './render.js';
import { ROOMS, ROOM_IDS } from './rooms.js';
import { letterBoard, boardFor, LETTER_BOARD } from './board.js';
import { LESSON_SCREENS, lessonsNavigate, lessonsShelf } from './lessons.js';
import { isFlip } from './flip.js';
import { WORDS_BOOK, isWord, wordsNavigate } from './words.js';
import { SHAPES_BOOK, isShape, shapesNavigate } from './shapes.js';
import { EXPLORE_SCREENS, exploreStart, exploreOpen, exploreBack, surpriseScreen } from './explore.js';

// ---------------------------------------------------------------------------
// The boards

const LATIN = (s) => [...s].map((ch) => ({ id: ch, glyph: ch }));

// Urdu letters in qaida order. Ids are ASCII (file names stay plain);
// the letter itself is `glyph` here and `letter` in its character file.
export const URDU = [
  ['ur-alif-madd', 'آ'], ['ur-alif', 'ا'], ['ur-be', 'ب'], ['ur-pe', 'پ'], ['ur-te', 'ت'],
  ['ur-tte', 'ٹ'], ['ur-se', 'ث'], ['ur-jeem', 'ج'], ['ur-che', 'چ'], ['ur-bari-he', 'ح'],
  ['ur-khe', 'خ'], ['ur-dal', 'د'], ['ur-ddal', 'ڈ'], ['ur-zal', 'ذ'], ['ur-re', 'ر'],
  ['ur-rre', 'ڑ'], ['ur-ze', 'ز'], ['ur-zhe', 'ژ'], ['ur-seen', 'س'], ['ur-sheen', 'ش'],
  ['ur-suad', 'ص'], ['ur-zuad', 'ض'], ['ur-toe', 'ط'], ['ur-zoe', 'ظ'], ['ur-ain', 'ع'],
  ['ur-ghain', 'غ'], ['ur-fe', 'ف'], ['ur-qaf', 'ق'], ['ur-kaf', 'ک'], ['ur-gaf', 'گ'],
  ['ur-lam', 'ل'], ['ur-meem', 'م'], ['ur-noon', 'ن'], ['ur-wao', 'و'], ['ur-chhoti-he', 'ہ'],
  ['ur-do-chashmi-he', 'ھ'], ['ur-hamza', 'ء'], ['ur-chhoti-ye', 'ی'], ['ur-bari-ye', 'ے'],
].map(([id, glyph]) => ({ id, glyph }));
// Slice 5T: the letter as she sees it (the find scene's card): the Urdu letter for its id, else the id itself.
export const glyphOf = (id) => URDU.find((t) => t.id === id)?.glyph ?? String(id);

// dir 'rtl': the board fills right to left, starting top right.
// The ABC book has two pages (Slice 9A): capitals, then lowercase, switched by a
// picture tile at the end of the grid. `tiles` is every letter of the book (both
// pages); `pages` holds each page's tiles in board order.
// The 123 book (Slice 9B part 2): 0 to 20 in rows of ten (`cols`), so each
// teen sits under its ones digit (17 under 7) and 20 under 0.
const UPPER = LATIN('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
const NUMBERS = [...LATIN('0123456789'), ...Array.from({ length: 11 }, (_, k) => String(10 + k)).map((id) => ({ id, glyph: id }))];
const LOWER = LATIN('abcdefghijklmnopqrstuvwxyz');
export const BOARDS = {
  abc: { tiles: [...UPPER, ...LOWER], pages: { upper: UPPER, lower: LOWER }, dir: 'ltr', script: 'latin' },
  num: { tiles: NUMBERS, dir: 'ltr', script: 'latin', cols: 10 },
  urdu: { tiles: URDU, dir: 'rtl', script: 'urdu' },
};

// Tile colors: each is dark enough to read on white (contrast at least 4.5 : 1;
// tests/session.test.js checks it). No red: red is never used for her letters.
export const TILE_COLORS = ['#1565C0', '#2E7D32', '#6A1B9A', '#AD1457', '#00695C', '#8D5B00', '#4527A0', '#00838F'];

export const tileColor = (index) => TILE_COLORS[index % TILE_COLORS.length];

// The pages of a book, in order ('upper', 'lower'); a book without pages has one, 'all'.
export const pagesOf = (book) => Object.keys(BOARDS[book]?.pages ?? { all: true });
// The page a character is on: 'lower' for a to z, 'upper' for the other ABC letters, 'all' elsewhere.
export function pageOf(id) {
  for (const board of Object.values(BOARDS)) {
    for (const [page, tiles] of Object.entries(board.pages ?? {})) if (tiles.some((t) => t.id === id)) return page;
  }
  return 'all';
}
// The tiles of one page of a book (the whole book when it has no pages).
export const pageTiles = (book, page = 'upper') => BOARDS[book]?.pages?.[page] ?? BOARDS[book]?.tiles ?? [];
// The page to show: the state's, or the book's first.
export const pageNow = (state) => state.page ?? pagesOf(state.book)[0];

// A character's tile color on its board (her letter's color in a find scene), or
// null. Colors count from the start of its page, so a has A's color.
export function tileColorOf(id) {
  for (const [book, board] of Object.entries(BOARDS)) {
    for (const page of pagesOf(book)) {
      const i = pageTiles(book, page).findIndex((t) => t.id === id);
      if (i >= 0) return tileColor(i);
    }
  }
  return null;
}

// The board each character is on ('name' for her name, Slice 9C; 'shapes' for a shape to trace, 'words' for a word), or null.
export function bookOf(id) {
  if (id === NAME_BOOK) return NAME_BOOK;
  if (isShape(id)) return SHAPES_BOOK;
  if (isWord(id)) return WORDS_BOOK;
  for (const [book, board] of Object.entries(BOARDS)) {
    if (board.tiles.some((t) => t.id === id)) return book;
  }
  return null;
}

// Every tile of a board page with bright (tappable: it is in the manifest), star,
// and due (one of today's reviews, src/review.js; only a bright tile can be due).
// `page`: 'upper' or 'lower' for the ABC book (Slice 9A); other books have one page.
// `practice` (Slice 5L): the board is in practice mode (its pencil tile is on).
// Then `pencil` marks a starred, bright tile (it shows a pencil badge and opens
// its practice page), and only those tiles are `open`; every other tile is faint.
// Outside practice mode `open` is `bright` and no tile has a pencil.
export function boardTiles(book, manifest, stars = [], due = [], page = pagesOf(book)[0], practice = false) {
  const recorded = new Set(manifest);
  const starred = new Set(stars);
  const dueSet = new Set(due);
  const on = practice && hasPencil(book);
  return pageTiles(book, page).map((t, i) => {
    const bright = recorded.has(t.id);
    const star = starred.has(t.id);
    const pencil = on && bright && star;
    return {
      ...t,
      color: tileColor(i),
      bright,
      star,
      due: bright && dueSet.has(t.id),
      pencil,
      open: on ? pencil : bright,
    };
  });
}

// ---------------------------------------------------------------------------
// The practice page (Slice 5L)
//
// The ABC and 123 boards have one big pencil tile, last in the grid (in the ABC
// book just after the "A a" switch). A tap turns the board's practice mode on or
// off. In practice mode a starred tile shows a pencil badge and opens its
// practice page; other tiles are faint and wiggle. Leaving the board ends
// practice mode (it is part of the board's screen state only).
export const PRACTICE_BOOKS = ['abc', 'num', 'urdu']; // Slice 10D: Urdu too
export const hasPencil = (book) => PRACTICE_BOOKS.includes(book);
// Slice 10F: the Urdu board's magnifying-glass tile, next to the pencil tile, opens Dot Detective.
export const DETECTIVE_BOOKS = ['urdu'];
export const hasDetective = (book) => DETECTIVE_BOOKS.includes(book);
export const DETECTIVE_LEVELS = ['detective-1', 'detective-2', 'detective-3'];
// The 123 board's rabbit tile, next to the pencil tile, opens the Numbers page (src/numbers.js).
export const hasNumbers = (book) => book === 'num';
// The ABC board's duck tile, last on both its pages, opens Big and small letters (src/cases.js).
export const hasCases = (book) => book === 'abc';
export const CASES_GAME = 'cases';
// The 123 board's clock tile, after the rabbit, opens Telling the time (src/telling.js).
export const hasTelling = (book) => book === 'num';
export const TELLING_GAME = 'telling';

// Slice 5L part 3: her name's book has the same pencil tile, beside her name
// tile. In practice mode her name tile shows the pencil badge and opens her
// name's practice page once it has its gold star (and can be written: `ready`);
// without the star it is faint and wiggles. Outside practice mode the tile
// opens her name as before, when ready.
//   { pencil, open } for her name tile.
export function nameTile({ ready = false, star = false, practice = false } = {}) {
  const pencil = practice && ready && star;
  return { pencil, open: practice ? pencil : ready };
}

// How many tiles a board page's grid holds: its characters, the page switch
// (ABC) and the pencil tile (ABC and 123). Every one must be at least 88 px.
export const boardTileCount = (book, page = pagesOf(book)[0]) =>
  pageTiles(book, page).length + (pagesOf(book).length > 1 ? 1 : 0) + (hasPencil(book) ? 1 : 0) + (hasDetective(book) ? 1 : 0) + (hasNumbers(book) ? 1 : 0) + (hasCases(book) ? 1 : 0) + (hasTelling(book) ? 1 : 0);

// The switch tile (Slice 9A): the page it turns to, and whether that page holds
// one of today's due letters (then the switch glows too), or null for a book
// with one page.
export function pageSwitch(book, page, manifest, due = []) {
  const pages = pagesOf(book);
  if (pages.length < 2) return null;
  const to = pages[(pages.indexOf(page) + 1) % pages.length];
  const recorded = new Set(manifest);
  return { to, due: pageTiles(book, to).some((t) => recorded.has(t.id) && due.includes(t.id)) };
}

// Every character on every board, ABC (capitals, then lowercase) then 123 then Urdu: the order reviews break ties in.
export const BOARD_ORDER = Object.values(BOARDS).flatMap((b) => b.tiles.map((t) => t.id));

// The order today's reviews break ties in (src/review.js pickToday): her name
// first (Slice 9C part 2), then every board's characters.
export const REVIEW_ORDER = ['name', ...BOARD_ORDER];

// The books that hold at least one of today's due letters (their objects glow on the home meadow).
export const booksWithDue = (due) => [...new Set(due.map(bookOf).filter(Boolean))];

// The file name of a character: data/chars/<charFile(id)>.json. Lowercase
// letters are lower-a ... lower-z (Slice 9A), so a.json and A.json never
// clash on a computer whose file names ignore capitals (Windows, Mac).
export const charFile = (id) => (/^[a-z]$/.test(id) ? `lower-${id}` : id);
// The id a file name stands for (charFile turned round).
export const fileChar = (name) => (/^lower-[a-z]$/.test(name) ? name.slice('lower-'.length) : name);

// The app only ever requests character files listed in the manifest.
export const canLoad = (id, manifest) => typeof id === 'string' && manifest.includes(id);

// The button column (`left`: other screens' writing room starts right of it,
// src/render.js) and the letter boards' gap between tiles. Since PR C a letter
// board is the clay blackboard or takhti (src/board.js letterBoard).
export const BOARD_BOX = { left: 136, gap: LETTER_BOARD.gap };

// The space the tiles have on a w x h screen, inside the board's clay rims
// (the takhti for the Urdu book, the blackboard for the others). On a short
// screen (a phone held sideways) the board ends left of the music corner.
export const boardSpace = (w, h, book = 'abc') => {
  const script = BOARDS[book]?.script ?? 'latin';
  const { inner } = letterBoard(boardFor(script), w, h, { right: isShort(h) ? musicBox(h).w : LETTER_BOARD.margin });
  return { x: inner.x, y: inner.y, w: Math.floor(inner.w), h: Math.floor(inner.h) };
};

// Columns and tile size (CSS px) for n square tiles in a w x h box, with `gap`
// between them: the column count that gives the biggest tiles, capped at `max`.
// When several give the same size, the one with the fewest empty spaces wins.
export function gridFor(n, w, h, gap = 12, max = 190) {
  let best = null;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const size = Math.floor(Math.min((w - gap * (cols - 1)) / cols, (h - gap * (rows - 1)) / rows, max));
    const empty = cols * rows - n;
    if (!best || size > best.size || (size === best.size && empty < best.empty)) best = { cols, rows, size, empty };
  }
  return { cols: best.cols, rows: best.rows, size: best.size };
}

// The tile size (CSS px) for n tiles in a fixed number of columns (the 123
// book's rows of ten), in a w x h box: { cols, rows, size }.
export function gridForCols(n, cols, w, h, gap = 12, max = 190) {
  const rows = Math.ceil(n / cols);
  return { cols, rows, size: Math.floor(Math.min((w - gap * (cols - 1)) / cols, (h - gap * (rows - 1)) / rows, max)) };
}

// The smallest tile a board may have (a child's tap target, CSS px).
export const MIN_TILE = 88;
// A board page's grid: the book's fixed columns (the 123 book's rows of ten),
// or the best fit (gridFor); fixed columns only while their tiles are at least
// MIN_TILE (PR C: on an iPad the 123 tiles take the best fit instead).
// PR I: a small tablet (1024 x 600, 1024 x 530: taller than SHORT_SCREEN, so
// not a phone) cannot hold the Urdu board's 41 tiles at MIN_TILE on one page.
// Then the tiles come in pages, as on a phone (src/phone-layout.js boardPages),
// on the same clay board: as many MIN_TILE tiles as fit in the w x h space,
// the last place of each page the next-page tile. Returns { cols, rows, topCols,
// perPage, size, gap }, or null when one page holds all n at MIN_TILE or more
// (the tablet and the iPads: unchanged).
export function tallBoardPages(book, n, w, h, gap = BOARD_BOX.gap) {
  if (boardGrid(book, n, w, h, gap).size >= MIN_TILE) return null;
  const cols = Math.max(1, Math.floor((w + gap) / (MIN_TILE + gap)));
  const rows = Math.max(1, Math.floor((h + gap) / (MIN_TILE + gap)));
  return { cols, rows, topCols: cols, perPage: cols * rows, size: MIN_TILE, gap };
}

export function boardGrid(book, n, w, h, gap = BOARD_BOX.gap) {
  const cols = BOARDS[book]?.cols;
  if (cols) {
    const g = gridForCols(n, cols, w, h, gap);
    if (g.size >= MIN_TILE) return g;
  }
  return gridFor(n, w, h, gap);
}

// ---------------------------------------------------------------------------
// Her name's book (Slice 9C). Since Slice H2 the books are reached through the
// rooms' objects (src/rooms.js ROOMS); what is not built yet (stories, World,
// My Deen) is an object that gives Jugnu's "coming soon".
export const NAME_BOOK = 'name';

// ---------------------------------------------------------------------------
// The first visit of the day

// The tablet's own calendar date, as 'YYYY-MM-DD'.
export function localDay(date) {
  const pad = (v) => String(v).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// lastVisit: the saved day (or null). The door shows when it is not today.
export const isFirstVisitToday = (lastVisit, today) => lastVisit !== today;

// ---------------------------------------------------------------------------
// Screens and navigation
//
// A screen state is { screen, book?, char? }:
//   door   the house front with one tile per child (Slice 8A): the first visit
//          of the day, every fresh open with 2 or more children, ?door=1, or
//          home's switch-child button
//   children the children page for a parent (Slice 8A part 2), from the door's
//          gear (after its press-and-hold lock). first: true on the first run,
//          before any child has a name: it can only be left once every child has one
//   shelf  the home meadow (Slice H1; it was the bookshelf, and keeps its name here):
//          the four places (Slice H2), Today and the switch button
//   room   one of the four clay rooms behind the places (Slice H2): room is
//          'learn', 'play', 'explore' or 'deen'; its objects open the books
//   board  a letter board: book is 'abc', 'num' or 'urdu'; page is 'lower' on the
//          ABC book's lowercase page (Slice 9A), otherwise left out (the first page)
//   games  the games book. Step 1 (no kind): the games shelf, a cubby per kind of game. Step 2
//          (kind is 'match', 'path', 'sort', 'odd', 'missing', 'memory', ...): that kind's sets
//   numbers the Numbers page (src/numbers.js), from the 123 board: its six activities
//   play   one game from the games book: game is a tile's id ('numbers', 'path-rooms', ...);
//          from: 'shapes' when the shape sorter's page opened it
//   drawing the Drawing book: its menu of free drawing and dot-to-dot pictures
//   dots   one dot-to-dot picture: level 1, 2 or 3 and picture ('house', 'castle-dragon', ...)
//   paper  the free-drawing page
//   world, countries, regions, landmarks, landmark   Explore by country (PR K, src/explore.js): the world
//          map, a continent's countries, a country's regions, a region's landmarks, one landmark and its lines
//   everyday the everyday shelf's page (src/everyday.js), from the Explore room: a tile a topic (play)
//   shapes the shape sorter's page (src/shapes.js), from the Learn room: three shapes to trace (write, book: 'shapes') and Match's shapes set
//   flip              the flip books' five steps (src/flip.js), from the Learn room's toy blocks; play leads back here
//   words  the words to trace (src/words.js), from the flip books' page: part is the page of six (left out: the one
//          with the word that suits her now); a word is { screen: 'write', char: 'word-cat', book: 'words' }
//   lessons, lesson   the little lessons' bookcase, and one page of a lesson (src/lessons.js); from: 'learn' or 'play',
//          the room whose door opened it
//   write  the tracing game for char; book is the board she returns to (or null);
//          review: true for a review (one copy-it round, src/review.js);
//          from: 'today' when the Today button opened it (Slice H1): she goes back home after it
//   find   the find or count scene after the last round of char (same book);
//   name   her name's book (Slice 9C): one tile with her name. Writing her name
//          is { screen: 'write', char: 'name', book: 'name' }
//   toys   her shelf of finds, from the rolled map in the Explore room (Slice H2)
//   practice the practice page for char (Slice 5L), from a board in practice
//          mode (practice: true on the board's state); book is that board

// The first screen. ?char=X goes straight to writing X; ?door=1 always shows the door.
// ?practice=X (for checks, Slice 5L) goes straight to X's practice page.
// ?debug=1&char=X&review=1 (for checks, Slice 10E part 2) opens X as a review (the copy-it round);
// src/screens.js passes review only with ?debug=1, and then saves to the test keys.
// Slice 8A: setup (no child, or a child with no name yet: src/children.js
// needsSetup) opens the children page as the first run; welcomed false (the
// parent has not seen the children page since the update) opens it once;
// children: how many there are. With 2 or more the door (their tiles) shows at
// every fresh open; with 1 the daily door rule stays.
export function startScreen({ lastVisit = null, today, forceDoor = false, char = null, practice = null, review = false, setup = false, welcomed = true, children = 1 } = {}) {
  if (practice && (hasPencil(bookOf(practice)) || practice === NAME_BOOK)) return { screen: 'practice', char: practice, book: bookOf(practice) };
  if (char) return review === true ? { screen: 'write', char, book: bookOf(char), review: true } : { screen: 'write', char, book: bookOf(char) };
  if (setup) return { screen: 'children', first: true };
  if (!welcomed) return { screen: 'children' };
  if (forceDoor || children >= 2 || isFirstVisitToday(lastVisit, today)) return { screen: 'door' };
  return { screen: 'shelf' };
}

const SHELF = { screen: 'shelf' };
const LEARN = { screen: 'room', room: 'learn' };
const FLIP_BOOKS_MENU = { screen: 'flip' };
// A board screen: the first page leaves `page` out, so its state stays { screen, book }.
const boardState = (book, page, practice = false) => {
  const state = page && page !== pagesOf(book)[0] && pagesOf(book).includes(page)
    ? { screen: 'board', book, page } : { screen: 'board', book };
  return practice ? { ...state, practice: true } : state;
};
// The games menu: each kind of game and its sets (src/games.js GAME_ROWS;
// tests/games-menu.test.js checks they agree). The ids are her saved stars.
export const GAME_KINDS = {
  match: ['numbers', 'colors', 'letters', 'shadows', 'shapes'],
  path: ['path', 'path-rooms', 'road-food', 'road-hops', 'road-loops', 'river-numbers', 'river-letters', 'river-colors'],
  sort: ['sort-colors', 'sort-kinds', 'sort-three', 'sort-again', 'sort-rule'],
  odd: ['odd-kinds', 'odd-colors', 'odd-count', 'odd-small'],
  missing: ['missing-1', 'missing-2', 'missing-3', 'missing-4', 'missing-5', 'missing-6'],
  // Memory
  memory: ['memory-1', 'memory-2', 'memory-3', 'memory-4', 'memory-5'], // Slice 5N
  // I spy
  ispy: ['ispy-kitchen', 'ispy-living', 'ispy-bedroom', 'ispy-study', 'ispy-garden', 'ispy-zoo', 'ispy-sea'], // PR E (E5)
  pattern: ['pattern-1', 'pattern-2', 'pattern-3', 'pattern-4'], // Finish the pattern (src/pattern.js)
  quest: ['quest-duck', 'quest-fish', 'quest-elephant', 'quest-chick'], // the maze adventures (src/quest-worlds.js)
  gone: ['gone'], // What's missing? (src/gone.js)
};
// A kind with one set has no menu of its own: the shelf opens the set.
const onlySet = (kind) => (GAME_KINDS[kind]?.length === 1 ? GAME_KINDS[kind][0] : null);
const kindOfGame = (game) => Object.keys(GAME_KINDS).find((k) => GAME_KINDS[k].includes(game));
const setsOf = (game) => (onlySet(kindOfGame(game)) ? { screen: 'games' } : { screen: 'games', kind: kindOfGame(game) });
// The Drawing book's pictures, per level (data/drawings.js has their dots).
const DRAW_PICTURES = {
  1: ['house', 'sun', 'fish', 'car', 'cat', 'tree'],
  2: ['boat', 'butterfly', 'duck', 'rocket', 'whale', 'crown'],
  3: ['castle-dragon', 'dinosaur-volcano', 'elephant-palm', 'robot-spaceship'],
};

// The next screen after an event. An event that does not apply changes nothing
// (the same state comes back). Events:
//   { type: 'openDoor' }                 door  -> shelf (a child's tile was tapped)
//   { type: 'switchChild' }              shelf -> door (Slice 8A: the children's tiles)
//   { type: 'openParents' }              door  -> children (after the gear's lock)
//   { type: 'closeParents', ready }      children -> door (ready: false, a child still has no name: no change)
//   { type: 'openRoom', room }           shelf -> that room (Slice H2: 'learn', 'play', 'explore' or 'deen')
//   { type: 'openObject', object, go, ready, review } room -> what the tapped object opens (src/rooms.js ROOMS):
//                                        abc/urdu/num -> board; shapes -> the shape sorter's page;
//                                        name -> write her name (ready: true; review when due) or the name book;
//                                        games -> games; drawing -> drawing; finds -> toys;
//                                        soon -> no change (Jugnu's "coming soon")
//                                        world -> the world map (PR K, src/explore.js);
//                                        surprise -> the landmark `place` ({ country, region, landmark })
//                                        lessons -> the little lessons' bookcase, back leads to that room;
//   { type: 'openLesson', id }, { type: 'lessonPage', to } the bookcase and its lessons (src/lessons.js lessonsNavigate)
//   { type: 'openShape', id }, { type: 'openShapeMatch' } the shape sorter's page -> a shape to trace, Match's shapes (src/shapes.js)
//   { type: 'openWords' }, { type: 'openWord', id }, { type: 'wordsPage', part } the flip books' page -> the words to trace -> one of them (src/words.js)
//   { type: 'openPlace', id }            world -> countries -> regions -> landmarks -> landmark: the tapped continent's or tile's
//                                        screen (src/explore.js; a step with one choice is passed by)
//   { type: 'openSurprise', place }      a surprise landmark -> another one (its small globe)
//   { type: 'turnPage' }                 board -> the book's other page (ABC only)
//   { type: 'openChar', id, manifest, review } board -> write (faint characters: no change);
//                                        review: true when the tile is due for review
//   { type: 'openName', ready, review }  the name book -> write her name (ready: false, no name to write: no change);
//                                        review: true when her name is due for review
//   { type: 'togglePractice' }           board (ABC or 123) or the name book -> the same, with practice mode on, or off
//   { type: 'openPractice', id, manifest, stars } board in practice mode -> practice (starred, bright tiles only)
//   { type: 'openPractice', id: 'name', stars, ready } the name book in practice mode, or its finish screen
//                                        after the desk (Slice 5U, H2: { screen: 'name', finish: true }) -> her name's practice page
//                                        (only with the name's star, and a name that can be written)
//   { type: 'openScene' }                write -> find (the same char and book)
//   { type: 'letterDone' }               write or find -> its board, on the letter's page (or the shelf);
//                                        her name -> the name book (from the desk: its finish screen); from Today -> the shelf (home);
//   { type: 'openToday', due, manifest, nameOk } shelf -> write: the first of today's due
//                                        letters (her name first) as a review, from: 'today';
//                                        nothing due (or none that loads): no change
//   { type: 'openKind', kind }           games step 1 -> step 2 (that kind's sets)
//   { type: 'openGame', game }           games step 2 -> play (only that kind's sets)
//   { type: 'gameDone' }                 play -> games step 2 (the game's kind); from the shape sorter's page -> that page
//   { type: 'openPicture', level, picture } drawing -> dots (only the book's pictures)
//   { type: 'openPaper' }                drawing -> paper
//   { type: 'pictureDone' }              dots -> drawing
//   { type: 'back' }                     play -> games step 2 (from the shape sorter's page: that page); games step 2 -> step 1;
//                                        dots or paper -> drawing; a board or the name book -> Learn;
//                                        games step 1 or drawing -> Play; toys -> Explore;
//                                        a room -> the shelf;
//                                        a landmark -> its region -> the regions -> the countries -> the map, past the steps with
//                                        one choice, then Explore; a surprise landmark -> Explore;
//                                        practice -> its board, on the letter's page (practice mode off);
//                                        her name's practice page -> the name book (practice mode off)
//   { type: 'home' }                     any screen -> shelf
export function navigate(state, event) {
  const { screen } = state;
  const everyday = event && everydayNavigate(state, event);
  if (everyday) return everyday;
  const shapes = event && shapesNavigate(state, event);
  if (shapes) return shapes;
  const words = event && wordsNavigate(state, event);
  if (words) return words;
  switch (event?.type) {
    case 'home':
      return screen === 'shelf' || screen === 'children' || screen === GOODNIGHT ? state : SHELF;
    case 'openDoor':
      return screen === 'door' ? SHELF : state;
    case 'switchChild':
      return screen === 'shelf' || screen === GOODNIGHT ? { screen: 'door' } : state;
    // The play time limit (src/play-limit.js): the day ends with Jugnu's goodnight, until there is time again.
    case 'timeUp':
      return counts(state) ? { screen: GOODNIGHT } : state;
    case 'timeAgain':
      return screen === GOODNIGHT ? SHELF : state;
    case 'openParents':
      return screen === 'door' ? { screen: 'children' } : state;
    case 'closeParents':
      return screen === 'children' && event.ready === true ? { screen: 'door' } : state;
    case 'openRoom':
      return screen === 'shelf' && ROOM_IDS.includes(event.room) ? { screen: 'room', room: event.room } : state;
    case 'openObject': {
      if (screen !== 'room' || !ROOMS[state.room]?.[event.object]) return state;
      const go = ROOMS[state.room][event.object];
      if (BOARDS[go]) return { screen: 'board', book: go };
      if (go === 'shapes') return { screen: SHAPES_BOOK }; // the shape sorter's page
      if (go === NAME_BOOK) {
        if (event.ready !== true) return { screen: NAME_BOOK };
        // Slice 5U: her name to write in one tap; review: true when it is due today.
        return { screen: 'write', char: NAME_BOOK, book: NAME_BOOK, from: 'room', ...(event.review === true ? { review: true } : {}) };
      }
      if (go === 'games') return { screen: 'games' };
      if (go === 'drawing') return { screen: 'drawing' };
      if (go === 'finds') return { screen: 'toys' };
      if (go === 'flip') return FLIP_BOOKS_MENU; // the flip books' five steps
      if (go === 'lessons') return lessonsShelf(state.room); // the little lessons' bookcase
      if (go === 'world') return exploreStart() ?? state; // PR K: the world map
      if (go === 'surprise') return surpriseScreen(event.place) ?? state; // the globe
      if (go === EVERYDAY) return { screen: EVERYDAY }; // the everyday shelf: a tile a topic
      return state; // 'soon': Jugnu's "coming soon", no new screen
    }
    case 'openLesson':
    case 'lessonPage':
      return (LESSON_SCREENS.includes(screen) && lessonsNavigate(state, event)) || state;
    case 'openPlace':
      return exploreOpen(state, event.id) ?? state;
    case 'openSurprise':
      return (screen === 'landmark' && state.surprise && surpriseScreen(event.place)) || state;
    case 'turnPage': {
      if (screen !== 'board') return state;
      const pages = pagesOf(state.book);
      if (pages.length < 2) return state;
      // Turning the page stays on the board, so practice mode stays as it is.
      return boardState(state.book, pages[(pages.indexOf(pageNow(state)) + 1) % pages.length], state.practice === true);
    }
    case 'togglePractice':
      if (screen === NAME_BOOK) return state.practice === true ? { screen: NAME_BOOK } : { screen: NAME_BOOK, practice: true };
      if (screen !== 'board' || !hasPencil(state.book)) return state;
      return boardState(state.book, pageNow(state), state.practice !== true);
    case 'openPractice': {
      if (screen === NAME_BOOK) {
        if ((state.practice !== true && state.finish !== true) || event.id !== NAME_BOOK) return state;
        const tile = nameTile({ ready: event.ready === true, star: (event.stars ?? []).includes(NAME_BOOK), practice: true });
        return tile.pencil ? { screen: 'practice', char: NAME_BOOK, book: NAME_BOOK } : state;
      }
      if (screen !== 'board' || state.practice !== true) return state;
      const tile = boardTiles(state.book, event.manifest ?? [], event.stars ?? [], [], pageNow(state), true)
        .find((t) => t.id === event.id);
      return tile?.pencil ? { screen: 'practice', char: event.id, book: state.book } : state;
    }
    case 'openChar': {
      if (screen !== 'board' || state.practice === true) return state;
      const onBoard = pageTiles(state.book, pageNow(state)).some((t) => t.id === event.id);
      if (!onBoard || !canLoad(event.id, event.manifest ?? [])) return state;
      const write = { screen: 'write', char: event.id, book: state.book };
      return event.review === true ? { ...write, review: true } : write;
    }
    case 'openName':
      if (screen !== NAME_BOOK || state.practice === true || event.ready !== true) return state;
      // review: true when her name is due for review today (Slice 9C part 2): the copy-it round alone.
      return { screen: 'write', char: NAME_BOOK, book: NAME_BOOK, ...(event.review === true ? { review: true } : {}) };
    case 'openScene':
      if (screen !== 'write') return state;
      return state.from === 'today' ? { screen: 'find', char: state.char, book: state.book, from: 'today' } : { screen: 'find', char: state.char, book: state.book };
    case 'letterDone':
      if (screen !== 'write' && screen !== 'find') return state;
      if (state.from === 'today') return SHELF; // Slice H1: Today leads back home
      // Slice 5U: from the desk, her name's finish screen: the name book with
      // its pencil tile opening her name's practice page in one tap (once it has its star).
      if (state.book === NAME_BOOK) return state.from === 'room' ? { screen: NAME_BOOK, finish: true } : { screen: NAME_BOOK };
      return state.book ? boardState(state.book, pageOf(state.char)) : SHELF;
    case 'openToday': {
      if (screen !== 'shelf') return state;
      const id = todayLetter(event.due ?? [], event.manifest ?? [], event.nameOk === true);
      return id ? { screen: 'write', char: id, book: bookOf(id), review: true, from: 'today' } : state;
    }
    case 'openKind':
      if (screen === 'games' && !state.kind && Object.hasOwn(GAME_KINDS, event.kind ?? '') && onlySet(event.kind)) return { screen: 'play', game: onlySet(event.kind) };
      return screen === 'games' && !state.kind && Object.hasOwn(GAME_KINDS, event.kind ?? '') ? { screen: 'games', kind: event.kind } : state;
    case 'openGame':
      return screen === 'games' && (Object.hasOwn(GAME_KINDS, state.kind ?? '') && GAME_KINDS[state.kind].includes(event.game)) ? { screen: 'play', game: event.game } : state;
    case 'gameDone':
      if (screen === 'play' && DETECTIVE_LEVELS.includes(state.game)) return { screen: 'detective' }; // Slice 10F
      if (screen === 'play' && isFlip(state.game)) return FLIP_BOOKS_MENU;
      if (screen === 'play' && isNumberGame(state.game)) return { screen: 'numbers' };
      if (screen === 'play' && state.game === CASES_GAME) return boardState('abc', state.page);
      if (screen === 'play' && state.game === TELLING_GAME) return boardState('num');
      return screen === 'play' ? setsOf(state.game) : state;
    // Slice 10F: Dot Detective, from the Urdu board's magnifying-glass tile: its
    // three levels, then a level (`open`: the level is open, src/detective.js).
    case 'openDetective':
      return screen === 'board' && hasDetective(state.book) ? { screen: 'detective' } : state;
    case 'openDetectiveLevel':
      return screen === 'detective' && DETECTIVE_LEVELS.includes(event.game) && event.open === true ? { screen: 'play', game: event.game } : state;
    case 'openFlip': // one step of the flip books: all are always open
      return screen === 'flip' && isFlip(event.game) ? { screen: 'play', game: event.game } : state;
    // Big and small letters, from the ABC board: page is the board's page to come back to.
    case 'openCases':
      return screen === 'board' && hasCases(state.book) ? { screen: 'play', game: CASES_GAME, ...(state.page ? { page: state.page } : {}) } : state;
    // Telling the time, from the 123 board.
    case 'openTelling':
      return screen === 'board' && hasTelling(state.book) ? { screen: 'play', game: TELLING_GAME } : state;
    // The Numbers page, from the 123 board, then one activity (`open`: it is not locked, src/numbers.js numberLock).
    case 'openNumbers':
      return screen === 'board' && hasNumbers(state.book) ? { screen: 'numbers' } : state;
    case 'openNumberGame':
      return screen === 'numbers' && isNumberGame(event.game) && event.open === true ? { screen: 'play', game: event.game } : state;
    case 'openPicture':
      return screen === 'drawing' && DRAW_PICTURES[event.level]?.includes(event.picture)
        ? { screen: 'dots', level: event.level, picture: event.picture } : state;
    case 'openPaper':
      // With drawings on her shelf (`shelf`), the menu's paper leads there; its first place is a new sheet.
      if (screen === 'drawing') return { screen: event.shelf === true ? 'drawings' : 'paper' };
      return screen === 'drawings' ? { screen: 'paper' } : state;
    case 'openDrawing': // one from her shelf, to look at or draw on
      return screen === 'drawings' && Number.isInteger(event.id) ? { screen: 'paper', drawing: event.id } : state;
    case 'pictureDone':
      return screen === 'dots' ? { screen: 'drawing' } : state;
    case 'back':
      if (screen === 'play' && DETECTIVE_LEVELS.includes(state.game)) return { screen: 'detective' }; // Slice 10F
      if (screen === 'play' && isFlip(state.game)) return FLIP_BOOKS_MENU;
      if (screen === 'flip' || screen === SHAPES_BOOK) return LEARN;
      if (screen === 'play' && isNumberGame(state.game)) return { screen: 'numbers' };
      if (screen === 'play' && state.game === CASES_GAME) return boardState('abc', state.page);
      if (screen === 'play' && state.game === TELLING_GAME) return boardState('num');
      if (screen === 'detective') return boardState('urdu');
      if (screen === 'numbers') return boardState('num');
      if (screen === 'play') return setsOf(state.game);
      if (screen === 'games' && state.kind) return { screen: 'games' };
      if (screen === 'paper' && event.shelf === true) return { screen: 'drawings' }; // her drawing, on her shelf
      if (screen === 'dots' || screen === 'paper' || screen === 'drawings') return { screen: 'drawing' };
      if (screen === 'practice' && state.book === NAME_BOOK) return { screen: NAME_BOOK };
      if (screen === 'practice') return state.book ? boardState(state.book, pageOf(state.char)) : SHELF;
      // Slice H2: back always leads to the room the screen was opened from.
      if (screen === 'board' || screen === NAME_BOOK) return LEARN;
      if (screen === 'games' || screen === 'drawing') return { screen: 'room', room: 'play' };
      if (LESSON_SCREENS.includes(screen)) return lessonsNavigate(state, event);
      if (EXPLORE_SCREENS.includes(screen)) return exploreBack(state) ?? { screen: 'room', room: 'explore' }; // PR K
      if (screen === 'toys') return { screen: 'room', room: 'explore' };
      if (screen === 'room') return SHELF;
      return state;
    default:
      return state;
  }
}

// Slice H1: the letter the Today button opens: the first of today's due
// letters (in their order: her name first, src/review.js) that can be written
// now (her name only when nameOk; a letter only when its file is in the
// manifest), or null.
export function todayLetter(due, manifest, nameOk) {
  for (const id of due) {
    if (id === NAME_BOOK) { if (nameOk) return id; continue; }
    if (bookOf(id) && canLoad(id, manifest)) return id;
  }
  return null;
}

// Which background tune plays on a screen: none at the door; a calm, quiet one while she writes.
// none in a lesson either, where a grown-up reads aloud.
// Nor in a flip book, where she has to hear the sounds a grown-up says.
export function tuneFor(screen, game = null) {
  if (screen === 'play' && isFlip(game)) return null;
  if (screen === 'shelf' || screen === 'toys' || screen === 'room' || screen === 'lessons') return 'shelf';
  if (['board', 'name', 'find', 'games', 'play', 'drawing', 'drawings', 'dots', 'paper', 'detective', 'flip', 'shapes', 'words', 'numbers', EVERYDAY, ...EXPLORE_SCREENS].includes(screen)) return 'board';
  if (screen === 'write' || screen === 'practice') return 'write';
  return null;
}
