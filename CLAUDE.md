# Trace & Discover — instructions for Claude Code

This is the core: it applies to every task. The detail lives in `docs/rules/` — see "Read before you touch" at the end. What changed when: `docs/history.md`, then `docs/history/`.

## What this is
A handwriting-practice app for one 4-year-old girl, right-handed, on a Samsung Galaxy Tab A9+ or A11+ (11 inch, landscape, Android, Chrome).
She traces English capital letters, numbers and Urdu letters with a firefly companion called Jugnu.
Full product spec: `docs/spec.md`. Scope and roadmap: `02-scope.md`. Build order: `09-build-sequence.md`.

## Stack (fixed — do not change without asking)
- Plain HTML, CSS and vanilla JavaScript ES modules. No frameworks, no bundler, no runtime npm packages.
- Guide lines and letter tracks: SVG. Her ink: one `<canvas>` layered on top.
- Settings and progress: `localStorage`. Every personal key is saved per child (`childStore` in `src/storage.js`); only the device settings in `SHARED_KEYS` (`src/children.js`) are shared. Audio clips only: IndexedDB.
- Tests: Node's built-in runner: `npm test`. No test libraries.
- Hosting: GitHub Pages (HTTPS). Installed on the tablet from Chrome as a home-screen web app (PWA).
- Keep one module per concern in `src/`. Pure-logic modules (no DOM, no storage, no audio) are marked *pure* and are tested in `tests/`.

## Ship list
Pages publishes `_site/`, built by `tools/build-site.js` in `.github/workflows/pages.yml`: only `index.html`, `manifest.webmanifest`, `sw.js`, `src/`, `data/` and `assets/`, without the dev pages and their modules (`SITE` in that file). A new dev page or dev-only module must be added there, and art no screen draws to `SITE.notShipped`; `tests/site.test.js` checks the site.

## Hard rules
- Never hand-edit generated files. Change their source and rerun the tool:
  - `data/chars/*.json` — `npm run glyphs` from `data/glyphs.js` (overrides from `recorder.html`);
  - `assets/art/**.webp`, `assets/art/manifest.json`, `data/boards.js`, `art/art-build.json` — `npm run art`;
  - `assets/rooms/**.webp`, `data/rooms.js`, `art/rooms-build.json` — `npm run art:rooms`;
  - `assets/lesson-books/**.webp`, `data/lesson-books.js` — `npm run lesson-books` (from `data/lesson-covers.js`; after `npm run art`);
  - `assets/icons/` — `npm run icons`;
  - `assets/flags/` — `npm run flags` (from the exact designs in `assets/flags/design/`);
  - `_site/`, with the file list and version in its `sw.js` — `npm run build-site` (the source is `sw.js`);
  - `data/explore/files.js` — `npm run explore-files` (after adding a voice file);
  - `data/twemoji.js` — `npm run twemoji`; `data/missing-cuts.js` — `npm run missing-cuts`; `data/missing-turns.js` — `npm run missing-turns`.
- Thresholds live in `DEFAULTS.stages`. Do not change them unless I ask.
- `src/geometry.js` is written and tested: extend it, never rewrite it. Run `npm test` after any change to it.
- The children's real names must never be in a tracked file: `tests/privacy.test.js` checks every file against a hash of each. Use made-up names ("Sara") everywhere.
- Never commit the school workbook photos. Images go only where `docs/rules/art-pipeline.md` says.
- No network calls at runtime once installed. No analytics, no ads, no third-party scripts.
- Fonts (Baloo 2, Noto Naskh Arabic) are downloaded once into `assets/fonts/` and served locally.
- No AI and no API keys anywhere in this project. No AI voices and no speech synthesis.

## Child-screen rules (short form; full rules in `docs/rules/child-screens.md`)
- She never needs to read: prompts are audio, pictures and Jugnu. No text for her except short, kind parent-facing lines.
- Never red, never a buzzer, never erase her whole letter, never snap her ink onto the path.
- At most 3 choices per question or prompt (menus exempt). Child touch targets at least 88 CSS px.
- Everything is clay: no flat buttons, tiles, cards or panels.

## How to work with me
- Build one slice at a time from `09-build-sequence.md`. Never start the next slice on your own.
- Before writing code: restate the slice goal, list the files you will create or change, and wait for my OK.
- Work on a new branch from the latest `main`.
- Never read a whole large file (over 30 KB) to find something: search first, then read only the functions you need.
- While working, run only the tests for the area you touch (`node --test tests/<area>*.test.js`). Run the full `npm test` once before opening the PR.
- When a PR changes `src/games.js` or `src/screens.js`, first move the part it touches into its own module, as a separate commit with no behavior change and all tests green. Then make the change. Do not split `src/copy.js`.
- Take screenshots of the screens you change with the tools in `docs/rules/tools-and-checks.md`.
- When the slice is done: run `npm test`, then give me a numbered list of what to check on the tablet.
- At the end of each slice, open a pull request. I merge it on GitHub.
- If you think something outside the slice is needed, write it in `docs/ideas.md` instead of building it.
- I am new to coding. Explain git, GitHub and terminal steps in plain words, one step at a time.

## Read before you touch
| Topic file | Read it before you… |
|---|---|
| `docs/rules/scoring-and-practice.md` | touch scoring, the rounds, practice pages, reviews, the copy-it round or fair reading (`geometry.js`, `practice*.js`, `progress.js`, `copy.js`, `review.js`, `game.js`, `name*.js`) |
| `docs/rules/child-screens.md` | change anything she sees: the clay look, rooms, boards, games, Jugnu, notes, how to play |
| `docs/rules/art-pipeline.md` | touch art, room cut-outs, icons, or commit an image |
| `docs/rules/devices-and-layout.md` | touch input, sizes, layout, phones, coordinates or character files |
| `docs/rules/file-map.md` | add a module, move code, or look for where something lives |
| `docs/rules/tools-and-checks.md` | run browser checks or take screenshots |
| `docs/history/README.md` | write a PR's history note (a new file each, never a line in `docs/history.md`), or need to know which PR changed a rule |
