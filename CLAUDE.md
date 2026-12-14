# Trace & Discover — instructions for Claude Code

## What this is
A handwriting-practice app for one 4-year-old girl, right-handed, on a Samsung Galaxy Tab A9+ or A11+ (11 inch, landscape, Android, Chrome).
She traces English capital letters, numbers and Urdu letters with a firefly companion called Jugnu.
Full product spec: `docs/spec.md`. Scope and roadmap: `02-scope.md`. Build order: `09-build-sequence.md`.

## Stack (fixed — do not change without asking)
- Plain HTML, CSS and vanilla JavaScript ES modules. No frameworks, no bundler, no runtime npm packages.
- Guide lines and letter tracks: SVG. Her ink: one `<canvas>` layered on top.
- Settings and progress: `localStorage`. Since Slice 8A every personal key is saved per child (`childStore` in `src/storage.js`); only the device settings in `SHARED_KEYS` (`src/children.js`) are shared. Audio clips only: IndexedDB.
- Tests: Node's built-in runner: `npm test`. No test libraries.
- Hosting: GitHub Pages (HTTPS). Installed on the tablet from Chrome as a home-screen web app (PWA). Since Slice A1, Pages publishes `_site/`, built by `tools/build-site.js` in `.github/workflows/pages.yml`: only `index.html`, `src/`, `data/` and `assets/`, without the dev pages and their modules (`SITE` in that file). A new dev page or dev-only module must be added there; `tests/site.test.js` checks the site.
- Art pipeline (Slice A1, dev only): `npm run art:setup` (once: the cut-out model, outside the repository) and `npm run art` turn the raw art in `art/incoming/` into `assets/art/**.webp` and `assets/art/manifest.json`, from the list in `data/art-assets.js`. Code in `tools/art/` (`grid.js`, `matte.js`, `color.js`, `fit.js` are *pure* and tested; `model.js`, `cutout.js` use the two dev-only packages, `sharp` and `onnxruntime-node`). These packages are never loaded by the app or by `npm test`. The full record (sheets, boxes, clean-up reports) is `art/art-build.json`; the size report is `docs/art-size-report.md`. Review on `art-review.html`. Never hand-edit the WebP files; change the list or the pipeline and run `npm run art` again.
- Images may be committed only under `art/incoming/` (raw art), `assets/` and `docs/screenshots/` (`tests/tracked-images.test.js`). Never commit the school workbook photos.

## Device facts (verified — design around them)
- Neither tablet supports the S Pen. Input is a finger, or a thick-tipped capacitive stylus that the browser reports as an ordinary touch. Never branch on `pointerType === 'pen'`.
- No palm rejection. The app must follow only the first pointer that goes down inside the writing area and ignore every other pointer until that one lifts.
- Landscape only. Use the CSS viewport the tablet reports (Slice 0 measures it). Never hard-code 1920x1200: those are physical pixels.
- Measured in Chrome (Slice 0): landscape is 1280 x 626 CSS px, portrait is 800 x 1106 CSS px, devicePixelRatio is 1.5. The full screen (installed app, no browser bars) is probably 1280 x 800 CSS px.

## Coordinates and character files
- Characters are stored in line units: y = 0 sky line, 0.5 fence (dashed), 1 grass line, 1.5 tail line (brown; where the tails of g j p q y end). x = 0 at the left edge of the character box.
- Urdu screens (Slice 10G) show only a writing band, as in her school workbook: a blue top line at 0.5 and a green bottom line at 1 (`URDU_LINES`, `linesFor(char)` in `src/render.js`). Bodies fill the band, tails drop below it, ا ل and ط's stem start on its top line, only the madd and the slants of ک گ go above. The units are the same, so the letters keep their size.
- At render time, 1 unit = pixel distance from sky line to grass line.
- One file per character: `data/chars/<id>.json`; lowercase letters are `lower-<id>.json` (so `a.json` and `A.json` never clash on Windows or Mac; use `charFile(id)` from `src/session.js`). Format: see `data/chars/L.example.json`.
- `strokes` are in the order she must draw them. `kind` is `line` (a path), `dot` (a single target point, for Urdu nuqtas and the dot on i or j) or `mark` (Slice 10B: a small Urdu mark, the little ṭ on ٹ ڈ ڑ or the madd on آ; its points show its shape, but it is judged only by its place, like a dot).
- Urdu strokes run right to left. The body comes first, then dots.
- Character files are generated from `data/glyphs.js` by `npm run glyphs` (capitals, digits and, since Slice 9A, lowercase); `recorder.html` makes hand-recorded overrides. Do not hand-edit their points.

## Scoring (src/geometry.js — written and tested; extend it, never rewrite it)
- `scoreStroke(child, ref, stage)` checks direction, then shape, then start. Returns `ok` and `reason`: `too-short`, `wrong-direction`, `off-path` or `wrong-start`.
- `scoreDot(child, refPoint, stage)` checks a dot tap.
- `createLiveTracker(ref, stage)` gives live `onPath`, `wrongWay` and `progress` while her finger moves.
- Strokes must be drawn in order, in one of the character's allowed stroke plans (`plans` in the character file, from `data/glyphs.js`; Slice 5J). Stroke k of her plan is compared with stroke k of that plan. The default plan (`strokes`) is what the model card and Jugnu show.
- Practising a character (or her name) is rounds 1 and 2, then the star and the find scene (Slice 5K). The star needs both rounds without Jugnu's help. The copy-it round is used only in a letter's reviews, on the 1, 3, 7, 21-day schedule: copying from memory on a later day. A review of her name is free writing (practice page 3: the lines, her name above, done, a star), never judged.
- Practice pages (`src/practice.js`, `src/practice-pages.js`; they replaced the practice boxes): three pages for a letter, a number, an Urdu letter or her name. Page 1 guided tracing (Jugnu shows the current stroke again after 2 misses and never draws it for her, `PAGE_ONE_RULES`). Page 2 a faint dotted guide with start dots; it is done once her ink covers `COVERAGE.share` (0.7) of the guide, in any order or direction, with no popups. Page 3 only the writing lines (Urdu: the band) and a small model above; no boxes, no grading; the done button gives a star. "Show me" only on pages 1 and 2, only on her tap, drawn on `#demo` under her ink. Her strokes never fade, move or resize on a page; undo takes her last stroke only; a resize scales the whole page as one (`fitPage`). A finished page stays until she taps next. No box code anywhere.
- The copy-it round (reviews only) judges the whole letter by shape with the $P recognizer (`src/pdollar.js`, BSD license; keep its credit). Start, direction and order there are habits: logged and coached, never failed. Child-style templates (`data/child-shapes.js`, Slice 5J part 2) let crude but recognizable letters pass; they are never shown to her.
- Fair reading (Slice 5U, `fairReading` in `src/copy.js`): when another letter is only a little nearer, her copy still counts if it has every part of the asked letter and a part the other lacks (or sits where only it can on the lines). Never for a same-shape or turned letter; it must never make a mirror or a wrong letter pass (`tests/fair-judging.test.js`). Size 60 to 150% counts with a gentle hint (`SIZE_HINT`), except where size is the only difference between two letters.
- The copy-it round has a fading helper per character (`HELPER` in `src/progress.js`, saved in `td.helper`): level 1 a dotted ghost and the first start dot, level 2 start dots only, level 3 nothing.
- The help ladder (Slice 5U, `ladderLevel` in `src/progress.js`), in a letter's reviews: after 1 miss the start dot, after 2 the dotted letter, the 3rd counts with Jugnu's help; in reviews never less help than her helper level. Tracing: Jugnu shows a stroke after 2 misses (`failsForDemo`), draws it after 3 (`failsForAssist`); never on practice page 1.
- Thresholds live in `DEFAULTS.stages`. Do not change them unless I ask. Her name (Slice 9C) uses `withMinLeeway`: no tolerance narrower than 45 px on screen; `DEFAULTS` itself is unchanged.
- Run `npm test` after any change to `src/geometry.js`.
- The children's real names must never be in a tracked file: `tests/privacy.test.js` checks every file against a hash of each. Use made-up names ("Sara") everywhere.

## Child-screen rules (every screen she sees)
- She never needs to read. All prompts are audio, pictures and Jugnu. An ear button replays the last prompt.
- No text for her. The one kind of text allowed: short parent-facing lines (game instructions, and why a stroke or a copy did not count) in small type at the top of the screen, beside the visual reaction they describe (`src/notes.js`). Kind words only: never a diagnostic word.
- At most 3 choices per question or prompt. Menus (the bookshelf and the character boards) are exempt. Child touch targets at least 88 CSS px.
- Never red, never a buzzer, never erase her whole letter, never snap her ink onto the path. One exception: after a failed copy in a letter's copy-it round (a review), her letter fades so she can write a fresh copy, once the reason has been shown. After the 3rd miss (Slice 5U) nothing fades: her letter stays and Jugnu traces it over hers in gold.
- Wrong direction (rounds 1 and 2, Slice 5J part 2): a stroke traced along the track the other way, from its far end, counts. Her ink keeps glowing, it is logged as a habit, and after the letter Jugnu flies it the usual way once. Off path: the trail dims and she carries on; it does not count. Wrong start: the start dot pulses.
- Ink must follow her finger with no visible lag. Draw inside `requestAnimationFrame` and use `getCoalescedEvents()` when the browser offers it.
- Kid-proofing: `touch-action: none` on the writing area; `overscroll-behavior: none` on `html` and `body` (stops pull-to-refresh); block the context menu and text selection.
- Jugnu and buttons float on the left side, on top of the writing area. The whole screen stays writable; only Jugnu and the buttons themselves take taps.

## Privacy and safety
- No network calls at runtime once installed. No analytics, no ads, no third-party scripts.
- Fonts (Baloo 2, Noto Naskh Arabic) are downloaded once into `assets/fonts/` and served locally.
- No AI and no API keys anywhere in this project.

## How to work with me (slice discipline)
- Build one slice at a time from `09-build-sequence.md`. Never start the next slice on your own.
- Before writing code: restate the slice goal, list the files you will create or change, and wait for my OK.
- Keep one module per concern in `src/`. Pure-logic modules (no DOM, no storage, no audio) are marked *pure* and are tested in `tests/`.
  - Shell: `screens.js` (every screen and its animations), `session.js` (*pure*: boards, books, navigation), `home-layout.js` (*pure*: where each piece of the home meadow sits on any screen size, its art and the zoom, Slice H1; the screen is still called `shelf` inside the app), `children.js` (*pure*: children's profiles, per-child keys and the migration, Slice 8A), `art.js` (the shell's SVG pictures), `music.js` (background tunes), `storage.js` (localStorage), `audio.js` (chimes and speech).
  - Tracing: `input.js` (single-pointer tracking), `render.js` (lines, tracks, ink), `game.js` (one character's rounds on screen), `name-game.js` (her name's rounds on screen, Slice 9C), `practice-pages.js` (the three practice pages on screen, for a character and for her name, and her name's review as free writing), `practice.js` (*pure*: the practice pages, page 2's coverage check `COVERAGE`, page 3's lines, `fitPage` for resizes, and the log entry), `name.js` (*pure*: her name as she writes it, its letter spacing and layout), `progress.js` (*pure*: strokes, help and rounds), `copy.js` (*pure*: the copy-it round's whole-letter judging), `urdu-dots.js` (*pure*: an Urdu copy's dots and small marks, how many and on top or not, Slice 10C), `detective.js` (*pure*: Dot Detective's rules, Slice 10F), `detective-game.js` (Dot Detective on screen, from the Urdu board), `pdollar.js` (*pure*: the $P point-cloud recognizer), `notes.js` (*pure*: the parent-facing lines), `undo.js` (*pure*: undo one stroke, the undo list and its log entry, Slice 5O), `review.js` (*pure*: reviews on later days and the practice-more list), `variants.js` (*pure*: accepted joined versions and stroke plans), `geometry.js` (*pure*: scoring), `jugnu.js` (Jugnu on screen), `demo-skip.js` (her touch ends a demonstration of Jugnu's at once, Slice 5T), `debug.js` (the `?debug=1` panel), `rescue.js` (the stuck-screen safety net, Slice 5P: if no start dot follows a finished letter or round within 8 s, it moves her on (never a finished practice page: it waits for next) and logs it in `td.rescues`; the children page shows the count), `unlocks.js` (*pure*: a locked level tile's progress pips, the level a locked tap glows, and the per-child "Unlock all levels" switch, Slice 5R), `phone-layout.js` (*pure*: the games' and letter boards' layouts on a phone held sideways, Slice 5S).
  - Find and count: `scene.js` (on screen), `finds.js` (*pure*: what a scene holds).
  - Games book: `games.js` (*pure*: every game's rules), `match.js`, `path.js`, `sort.js`, `odd.js`, `missing.js`, `memory.js`, `count.js` (each game on screen; Memory and Count, then pick the number since Slice 5N).
  - Drawing book: `drawing.js` (*pure*: levels and dots), `dots.js` (dot to dot on screen), `paper.js` (free drawing), `strokes.js` (crayon and eraser ink), `hold.js` (press-and-hold buttons).
  - Dev pages: `art-review-page.js` for `art-review.html` (Slice A1), with the art list in `data/art-assets.js`.
  - Parent tools: `setup.js` (the children page: first run, the door's gear and `?setup=1`, Slice 8A), `recorder.js` and `recording.js` (*pure*) for `recorder.html`, `glyphs-page.js` and `glyph-points.js` (*pure*) for `glyphs.html`, `finds-page.js` for `finds.html`.
  - Data lives in `data/`: `chars/`, `glyphs.js`, `stroke-order.js`, `finds.js` (the find library and places), `find-art.js` (Slice 5G pictures and outdoor backdrops), `twemoji.js` (the Twemoji pictures, CC BY 4.0, written by `npm run twemoji`; Slice 5M), `credits.js` (the credits screen's text), `games.js`, `missing-cuts.js` (written by `npm run missing-cuts`), `drawings.js`, `child-shapes.js` (round 3's child-style templates).
- When the slice is done: run `npm test`, then give me a numbered list of what to check on the tablet.
- Browser checks (Slice 5P): `node tools/browser-checks.cjs` drives the real app in Chrome through Playwright and writes screenshots to `tools/shots/`. Not part of `npm test`. `--unlocks` runs only Slice 5R's checks (screenshots in `docs/screenshots/slice-5r/`). The practice pages: `node tools/practice-checks.cjs` (`--quick`: the tablet only), screenshots in `docs/screenshots/practice-pages/`.
- Device check (Slice 5Q): `node tools/device-checks.cjs` runs the app on phones, iPads and the Galaxy Tab in Chromium and WebKit (Safari) and fails on overlaps, cut-offs, targets under 88 px or tiny letters; screenshots in `docs/screenshots/devices/`. Not part of `npm test` (`tests/layout.test.js` is). On a short screen (a phone held sideways, `SHORT_SCREEN` in `src/render.js`) music sits top right with the round lights under it; nothing she writes may reach that corner.
- At the end of each slice, open a pull request. I merge it on GitHub.
- If you think something outside the slice is needed, write it in `docs/ideas.md` instead of building it.
- I am new to coding. Explain git, GitHub and terminal steps in plain words, one step at a time.
