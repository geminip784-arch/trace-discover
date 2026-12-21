# Devices, coordinates, character files, phone layout

Read before you touch input, layout, sizes, `src/render.js`, `src/phone-layout.js`, `src/input.js`, or any file in `data/chars/`.

## Device facts (verified — design around them)
- Neither tablet supports the S Pen. Input is a finger, or a thick-tipped capacitive stylus that the browser reports as an ordinary touch. Never branch on `pointerType === 'pen'`.
- No palm rejection. The app must follow only the first pointer that goes down inside the writing area and ignore every other pointer until that one lifts.
- Landscape only. Use the CSS viewport the tablet reports. Never hard-code 1920x1200: those are physical pixels.
- Measured in Chrome: landscape is 1280 x 626 CSS px, portrait is 800 x 1106 CSS px, devicePixelRatio is 1.5. The full screen (installed app, no browser bars) is probably 1280 x 800 CSS px.
- Phones are tested installed first (`manifest.webmanifest`: fullscreen, landscape), the browser tab second. Galaxy S24 Ultra held sideways (PR G): installed 915 x 412, or 832 x 384 at Android's other display size; in a browser tab 826 x 324 (bars plus the side navigation bar, measured from a screen recording). A small Android phone in a browser tab: about 592 x 280 (an estimate).

## Coordinates and character files
- Characters are stored in line units: y = 0 sky line, 0.5 fence (dashed), 1 grass line, 1.5 tail line (brown; where the tails of g j p q y end). x = 0 at the left edge of the character box.
- Urdu screens show only a writing band, as in her school workbook: a blue top line at 0.5 and a green bottom line at 1 (`URDU_LINES`, `linesFor(char)` in `src/render.js`). Bodies fill the band, tails drop below it, ا ل and ط's stem start on its top line, only the madd and the slants of ک گ go above. The units are the same, so the letters keep their size.
- At render time, 1 unit = pixel distance from sky line to grass line.
- One file per character: `data/chars/<id>.json`; lowercase letters are `lower-<id>.json` (so `a.json` and `A.json` never clash on Windows or Mac; use `charFile(id)` from `src/session.js`). Format: see `data/chars/L.example.json`.
- `strokes` are in the order she must draw them. `kind` is `line` (a path), `dot` (a single target point, for Urdu nuqtas and the dot on i or j) or `mark` (a small Urdu mark, the little ṭ on ٹ ڈ ڑ or the madd on آ; its points show its shape, but it is judged only by its place, like a dot).
- Urdu strokes run right to left. The body comes first, then dots.
- Character files are generated from `data/glyphs.js` by `npm run glyphs` (capitals, digits and lowercase); `recorder.html` makes hand-recorded overrides. Do not hand-edit their points.

## Phone layout
- The games' and letter boards' layouts on a phone held sideways: `src/phone-layout.js` (*pure*). A phone keeps the practice board full screen.
- On a short screen (a phone held sideways, height at most `SHORT_SCREEN` = 520 px in `src/render.js`) music sits top right with the round lights under it; nothing she writes may reach that corner.
- Sizes on a short screen (PR G): one setting, `SHORT_SIZES` next to `TARGET` in `src/rooms.js`, used by `home-layout.js`, `phone-layout.js`, the writing boards and the device check. Round buttons are drawn `clamp(56px, 18vh, 88px)` (`shortButton`); their tap area is at least 64 px even when drawn smaller (`shortTap`; index.html `--tap`, a `::after` ring). Home's and the rooms' objects, letter-board tiles and crayons may go down to 64 px. Screens taller than 520 px keep `TARGET` = 88 px and are unchanged.
- Short-screen order of priority: the paper, board or letter gets the space. Buttons stand in a slim column at the left (home, back, undo, show me) and the right (music, check, eraser, round lights), never over the content (`leftRoom`, `rightRoom`, `musicBox` in `src/render.js`). A writing board fills the height (`fillBoard`, `writingRoom` in `src/board.js`); the writing lines stop at the two columns; the grown-up's line sits above the top line (`NOTE_ROOM`); Jugnu's perch has `JUGNU_LEAD` px beside the left column. Word labels shrink their text to fit their card (`fitWordLabel`, `fitWord`), never below 14 px on screen (`WORD_MIN`, `src/word-fit.js`, PR H): a word that still does not fit goes onto two lines inside its card (`splitWord`); a picture never leaves its card. Where the crayons would need three rows (the smallest phone in a browser tab) they wait in a crayon drawer (`useDrawer` in `src/drawing.js`): one button under music shows her crayon and opens the box; the paper keeps the board. A dot-to-dot picture is scaled to end above the crayons (`fitPicture`).
- Home keeps the painting (`mode: 'scene'`) on every installed phone; `phoneLayout` is only a backup.
- If a letter's sky-to-grass height would end up under `MIN_UNIT` (64 px) on any device, stop and ask: never lower `MIN_UNIT`.
- The device check (`node tools/device-checks.cjs`, see `docs/rules/tools-and-checks.md`) fails on overlaps, anything cut off at the screen's edge, targets under 88 px (64 on a short screen; crayons 44 on a tall one), tiny letters, a button, note, Jugnu or label on a board's writing lines, a note on a short screen's board frame, a word label wider than its card or touching another, a picture leaving its card, and home in `phoneLayout` on an installed phone; `tests/layout.test.js` is part of `npm test`.
- Taller screens (PR H): the practice pages' check (done) stands in the right column under the three stars, show me in the left column; the grown-up's line (`#note`) sits inside a writing board, between its top and the top line (`tallNotePlace` in `src/board.js`; the compact `#note.tight` where that room is small), never on its frame.
