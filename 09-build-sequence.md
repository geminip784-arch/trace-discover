# Build sequence

Build in this order, one slice at a time. Each slice ends with `npm test`, a numbered list of checks on the tablet, and a pull request. Do not start a slice until the previous one is merged.

What the app does today is in `docs/spec.md`.

---

## Done

| Slice | What it built |
| --- | --- |
| 0 ✅ | Skeleton on the tablet. The viewport was measured and GitHub Pages set up |
| 1 ✅ | Ink that follows her finger: the four colored lines, single-pointer tracking, no lag |
| 2 ✅ | Scoring wired in, with the `?debug=1` panel |
| 3 ✅ | The stroke recorder (`recorder.html`) |
| 4 ✅ | The tracing game for one character: three stages, Jugnu, start dots, the feedback rules, never-stuck help (4A, 4B) |
| 5A ✅ | The app shell: front door, bookshelf, ABC, 123 and Urdu boards, music |
| 5B ✅ | Three practice rounds and gold stars |
| 5C ✅ | Find and count scenes, and her shelf of finds |
| 5D ✅ | The Games book: match (numbers, colors) and follow the path |
| 5E ✅ | The Drawing book: free paper, dot to dot in three levels, the eraser |
| 5F ✅ | More games: match sets (letters, shadows, shapes), furniture to rooms, Sort it, Odd one out. Every capital and digit generated |
| 5G ✅ | Docs and housekeeping; sound-first find pictures for every letter but U and X, the farm-garden, zoo and sea, and `finds.html` |
| A1 ✅ | The art pipeline (dev only): 207 clay pictures cut out of the raw sheets in `art/incoming/` into `assets/art/` (3.5 MB of WebP), `art-review.html`, and a published site without raw art, docs or dev pages. Nothing on her screens changes yet |
| A2 ✅ | The new clay art processed (rooms, insides, bases, story scenes, the play table, the boards, swatches and 35 story-animal poses; 5.8 MB of WebP in all) with per-picture fixes, and the practice pages written on the clay blackboard (Urdu on the takhti), in chalk and takhti-ink colours |
| H2 ✅ | The clay home: four clay places (Learn, Play, Explore, My Deen) open four rooms whose objects are the buttons, cut out of the room pictures (tapped by their own shape). The games shelf (Count gets its own cubby), her gallery of find places, the rolled map for her finds, "coming soon" for what is not built yet, and the gentle due glow. The H1 meadow is gone |
| 8A ✅ | Children's profiles: up to 6 children, each with their own progress; first-run setup, the children's tiles at the door, switch child, and the children page behind a 3-second lock |

---

## To build, in order

### 5G — Housekeeping and find pictures ✅
Docs brought up to date and dead code removed (done in its own pull request first). Then every letter gets find pictures whose words start with the letter's **sound**:

A apple, ant, alligator · B ball, banana, bus · C cat, cup, cake · D dog, duck, drum · E egg, elephant, envelope · F fish, fan, fork, flag, frock · G goat, gift, grapes · H hat, horse, honey, heart · I insect, igloo, ink · J jug, jellyfish, juice · K kite, key, kettle · L lamp, lemon, lion, lunchbox · M moon, mango, milk · N nest, nose, net · O octopus, orange, olive · P pencil, pear, parrot · Q queen, quilt · R rabbit, ring, rainbow · S sun, sock, star · T tiger, tomato, toys · U umbrella · V van, vase, violin · W watch, whale, window · Y yo-yo, yak, yogurt · Z zebra, zip. X has none for now.

Ice cream and eraser leave the find scenes and the Letter to picture game. Their pictures stay, for the Shadow game and her saved finds. New places: the farm-garden, the zoo and the sea. A scene borrowing from another place takes portable things before animals. `finds.html` is the review sheet.

**Done when:**
- [ ] Every letter except U and X opens a find scene with 3 targets (2 for Q and Z), from the place that holds most of its objects
- [ ] No distractor starts with the scene's letter
- [ ] Her old finds of ice cream or eraser still show on her shelf
- [ ] You have approved the art on `finds.html`

### 5H — Game variety and the Missing piece game
More sets for the existing games, so a play does not repeat, and a new **Missing piece** game. Two pull requests:

1. **Game variety** (built): pools for every game (7 colors with 3 or 4 things each, every letter's sound-first words, any distinctive shadow, 4 things per shape, 8 animal homes, counts to 9), no repeat of the last play per game (`td.lastPlay`), a plain tap wiggles a card, and the lunchbox's star became stripes. Screenshots: `docs/screenshots/slice-5h/`.
2. **Missing piece** (built): its own menu row with a tile per level; four levels (shape and color, shape only, two gaps in one shape, picture puzzles); every round generated and checked so exactly one piece fits each gap and no other piece shares a gap's outline. Screenshots: `docs/screenshots/slice-5h-missing/`.

**Done when:**
- [ ] Two plays of the same game in a row look different
- [ ] She can finish a Missing piece play on her own

### 5I — Practice and review
1. **Copy it** (built): round 3 shows empty lines and a model card; Jugnu draws the letter once on the card, she writes it anywhere on the lines, and the whole letter is judged on shape, order, start and direction at 75 to 125% of the model's size. If she stops part way, after 5 seconds Jugnu shows the next stroke on the card (a hint, not a fail). A fail fades her letter and Jugnu replays the stroke that went wrong; 3 failed copies end the round with help. Each copy is logged (type `copy`). Screenshots: `docs/screenshots/slice-5i/`.
2. **Reviews** (built): after 1, 3, 7 and 21 days, then the letter graduates; a fail or a help-only practice goes back to 1 day. Due letters glow on their board with a firefly light, and their book glows on the shelf; at most 2 a day. A review is one copy-it round, then the find scene. The practice-more list (help, 2+ failed copies or 3+ wrong starts in one sitting) brings a letter back after 1 day. Each review is logged (type `review`). `?debug=1&today=` checks later days without touching her real progress (changes go to `test.` keys). Screenshots: `docs/screenshots/slice-5i-review/`.

The optional "again?" after the star moved to `docs/ideas.md`.

**Done when:**
- [ ] A letter written a little bigger or smaller than the model still passes round 3
- [ ] A letter starred today comes back for review tomorrow, then 3, 7 and 21 days later
- [ ] Letters she often gets wrong appear on the practice-more list

### 5J — Testing fixes
**PR 1** (built): stroke plans, shape-based judging, habits coached, clear failure reasons.
1. **Allowed stroke plans:** each character has a short list of ways to draw it, built from the same exact geometry (`data/glyphs.js`, shown on `glyphs.html`). B 2 or 3, R 3 or 2, K 3 or 2 (K's leg now starts at the stem), M 2 or 4, N 2 or 3, E with an L first, H stem-bar-stem, 4 slant and bar first, T and X either order, V, W, Y, Z, 2, 3 and 9 split or joined. Rounds 1 and 2 accept any plan, still checking start and direction per stroke.
2. **Shape judging in round 3:** the $P recognizer compares her letter with the board (and look-alikes S/5, Z/2, O/0, I/1, B/8, G/6). O and 0 count as each other. Every part must have ink, size 75–125%. Scribbles fail.
3. **Habits coach, never fail:** a different plan, start, direction or order passes, and Jugnu replays the usual way. A mirrored letter passes, Jugnu shows it the right way round, and it goes on the practice-more list ("mirrored").
4. **Failure reasons:** her letter beside the model with the missed part glowing; a dashed outline at the right size; Jugnu drawing the missing part; or Jugnu tracing the whole model slowly. A short parent line for each, and for wrong start, wrong direction and off the track in rounds 1 and 2. Screenshots: `docs/screenshots/slice-5j/`.

**PR 2A** (built): frustration fixes in writing.
1. **Fading helper in round 3:** per character, level 1 a dotted ghost and the first start dot, level 2 start dots only (following her plan), level 3 nothing. Up after 2 passes without a hint, down after 2 failed copies in a row. Reviews use the current level; each copy entry logs it.
2. **M and N from the bottom:** a one-stroke plan from the bottom left for each.
3. **Direction coaches, never blocks:** in rounds 1 and 2 a stroke traced the other way along the track counts; Jugnu replays the usual way after the letter. Off the track still does not count.
4. **Crude letters:** six child-style templates for the recognizer (M shallow, M less shallow, M splayed, N short diagonal, W shallow, B uneven bumps). No limit loosened. 123 of 124 crude test letters pass; 140 of 144 crude wrong letters still fail. Screenshots: `docs/screenshots/slice-5j-2/`.

**PR 2B** (built): game help and the U scene.
1. **Instruction lines:** one short grey parent-facing line at the top of every game.
2. **Show me:** a picture-only button (Jugnu with a play mark) in the left column of every game replays Jugnu's demonstration on the current set without making the move. Logged as help, never as her move.
3. **Slower Odd one out demonstration:** Jugnu looks at each card in turn (each lifts a little), pauses, then taps the different one: about 5 seconds.
4. **U scene:** a cricket umpire doll (raised finger, drawn like the queen) in the living room and farm-garden, so U's scene opens in the living room with the umbrella. The queen and the umpire share a shadow look-alike group. X still skips its scene. Screenshots: `docs/screenshots/slice-5j-3/`.

**Done when:**
- [ ] B in 3 strokes and R in 2 strokes pass rounds 1 and 2
- [ ] A copy drawn in another order or direction passes, and Jugnu shows the usual way
- [ ] Every failed copy shows why before it fades

### 5K — Feedback from testing with her
Four pull requests, one at a time.

1. **Round 3 moves to review days (built):** practising a letter, number or her name is rounds 1 and 2, then the glow, the star and the find scene (two round lights). The star needs both rounds with no help. The copy-it round, with its helper levels, judging and reasons, is used only in reviews (1, 3, 7 and 21 days). Why: copying from memory on a later day shows what she has kept; straight after tracing it only shows what she has just seen. Saved progress: a practice left in the old round 3 counts as finished (its star if no help was used, its first review the next day); nothing she has earned is lost. Screenshots: `docs/screenshots/slice-5k/`.
2. **Follow the path:** Jugnu flies the first road only the first time she ever plays it; a new generated road layout every play (1 or 2 crossings at a clear angle, a minimum gap, random start and home heights, some plays from the right), never the last play's layout.
3. **Randomization:** match sides and Jugnu's first card; Sort it basket sides, samples and bigger pools; Odd one out's easy row; Missing piece's first gap; dot to dot start dots (the house's level 1 order kept), direction, mirroring, place, level 3 sides and pairs, 8 new pictures, and 6 tiles per visit favouring unfinished ones, never the same six twice in a row. Free-paper crayons stay put.
4. **Mango and tomato** redrawn in our style.

**Done when:**
- [ ] A new letter takes two rounds, then its star and scene
- [ ] The next day it comes back as a copy-it review
- [ ] A letter she left in the old round 3 has its star (if she had no help) and is due for review

### 5L — The practice page
Extra practice for a letter, number or her name once it has its gold star. Three pull requests, one at a time; all three are built.

1. **Letters and numbers (built):** one big pencil tile on the ABC and 123 boards (in ABC just after the "A a" tile). A tap turns practice mode on: starred tiles wear a pencil badge and open their practice page, every other tile is faint and wiggles; a second tap turns it off, and leaving the board ends it. Every tile stays at least 88 px (ABC 120 px, 123 95 px). The page: one set of four lines with 3 spaces side by side, sized to fit (20 is the smallest at 186 px), with the 45 px tolerance floor. Space 1 is traced like round 1 and stays as her model; spaces 2 and 3 are blank and judged like the copy-it round, with its reasons. Each finished space lights a firefly. Never stuck: Jugnu draws a stroke of space 1 after 5 misses on it (round 1's rule), and writes space 2 or 3 after 3 failed copies; the space counts as done, with help. When all 3 are done, a big arrow tile in the left column offers a fresh page. Back and home always leave. It never changes stars, reviews, helper levels or the practice-more list; each space is logged as a `practice` entry. Screenshots: `docs/screenshots/slice-5l/`.
2. **Page stickers (built):** each full page adds one to that letter's count (`td.pages`) and moves its one sticker to the newest place on her shelf of finds: the letter on a little lined page, a stack of sheets behind it (up to 5) and the number of pages in a gold badge. Stars, reviews and helper levels stay untouched. Screenshot: `docs/screenshots/slice-5l/shelf-page-stickers.png`.
3. **Her name (built):** the name book gets the same pencil tile; in practice mode a starred name shows the pencil badge and opens its practice page, without a star it is faint and wiggles. One practice space per screen at the name book's line size, 3 screens make a page: screen 1 traced letter by letter like the name's round 1, screens 2 and 3 written on her own under the model card (on screen 2 Jugnu writes it on the card, fast, and her touch finishes the card at once; on screen 3 it is already there, no demonstration) and judged like the name's copy round, with its letter-by-letter reasons; the 3 fireflies across all three screens; the 45 px floor throughout. Never stuck: screen 1 as in round 1; on screens 2 and 3 Jugnu writes the name after 3 failed copies (done, with help). After screen 3 the arrow tile offers a fresh page; each full page adds to the name's page count and moves its one sticker (two places wide, storing no name) to the newest place. Per child, using the playing child's own name; renaming clears the name's pages and sticker. Each screen is logged as a `practice` entry. Screenshots: `docs/screenshots/slice-5l/name-*.png`.
4. **The boxes replaced (built, Dec 2026):** after testing with her, the practice boxes (per-letter boxes, per-letter grading, "Almost!" prompts, corrections in a box, letters fading) were removed, and so was her name's copy round in reviews. Every letter, number, Urdu letter and her name now has three pages: page 1 guided tracing (Jugnu re-shows the current stroke after 2 misses, never draws it for her), page 2 a faint dotted guide that is done at 70% coverage in any order (`COVERAGE.share`), page 3 only the lines and a small model above, a done button and a star. "Show me" only on her tap, pages 1 and 2, under her ink. Strokes never fade or move; undo takes the last stroke; a resize scales the page as one; a finished page waits for next. Her name's review is page 3 alone. `src/practice-pages.js`, `tools/practice-checks.cjs`, screenshots in `docs/screenshots/practice-pages/`.

**Done when:**
- [ ] The pencil tile turns practice mode on and off; only starred tiles open a practice page
- [ ] A full page lights 3 fireflies and offers a fresh page
- [ ] Practising never changes a star, a review date or a helper level
- [ ] Each full page moves that letter's sticker to the newest place on her shelf, with the new count
- [ ] Her name: the pencil only on a starred name, 3 screens make a page, and its sticker counts per child

### 5M — Clearer games and better pictures
Four pull requests, one at a time.

1. **No automatic first move (built):** Jugnu never makes a move for her in any game. The first-move code is gone from Match, Follow the path, Sort it, Odd one out and Missing piece; every set takes her touch at once. The instruction line and "show me" stay. `tests/no-first-move.test.js` checks that a move is made only from her own touch.
2. **Odd one out, made clear (built):** a specific instruction line per row, by rule ("Find the one that is a different color", "Find the one that is not a fruit", ...); a picture of the rule above the row; show me visits the three that match, a ring groups them with the rule picture, then Jugnu points at the odd one; a right answer shows the same ring. Built as a gold outline on each of the three and a gold band above the row, hopping over the odd card when it sits between them; the three cards turn pale gold. Screenshots: `docs/screenshots/slice-5m/`.
3. **Twemoji find pictures (built):** the find pictures switch to Twemoji (CC BY 4.0), copied into the repo; the credit in the README and on a credits screen on the parent page; a word list approved first; shadow and look-alike checks re-run; a review sheet. Built: 57 Twemoji find pictures and 11 countable things; 21 drawings kept, faces removed; toys became teddy; apple and tomato a look-alike pair; Missing piece level 4 re-paired by color; Shadow groups cake/cup/drum and cat/dog added. Screenshots: `docs/screenshots/slice-5m/`.
4. **Twemoji game pictures (built):** the game pictures switch the same way (Twemoji is never recolored); color checks re-run; a review sheet. Built: Match colors, Follow the path, Sort it and Odd one out's kind rows in Twemoji; Odd one out's color rows keep our paintings (no book); our spider, Shape to thing and the homes and stove with no emoji stay ours; the re-run color check swapped in moon, pear, red car and pink heart.

**Done when:**
- [ ] No game makes a move by itself: every first set waits for her
- [ ] Every Odd one out row has its own instruction and rule picture
- [ ] The review sheets of the new pictures are checked on the tablet

### 5N — Two games from the old prototypes
Three pull requests, one at a time.

1. **Docs:** the My Deen book and the Stories book written up in `docs/ideas.md` (notes only, nothing built), and a later level 3 for Count, then pick the number.
2. **Memory (a 6th kind on the Games menu; built):** cards face down; she flips two. A pair glows with a chime and stays face up; a mismatch flips back after about 1.2 seconds, silently, and taps wait meanwhile. Levels: 3 pairs (2×3), 6 pairs (3×4), 8 pairs (4×4); one board makes a play and earns the level's star; a level opens after 3 finished boards of the one before (`td.memory`). Pictures at random from the find library, never two from one look-alike group (`LOOKALIKES` and `SHADOW_LOOKALIKES`), never the last board's set. Cards at least 120 px. No text, no move counter. Line: "Find two cards that are the same". Show me: every card peeks face up for 1.5 seconds, then flips back. Screenshots: `docs/screenshots/slice-5n/`.
3. **Count, then pick the number (two sets in Match; built):** a group of things she counts by tapping each (the count shows as she goes), then three big number tiles, at least 2 apart; she taps the right one. Level 1: 1 to 10, counted one by one. Level 2: 11 to 20 in ten-frames, counting on, as in the count scenes. 3 groups make a play; a star per level. The counting numbers stay on screen while she picks. Line: "Count them, then tap the number". Match's set screen shows two rows: the five draw-a-line sets, then the two count levels. Screenshots: `docs/screenshots/slice-5n/count-*.png`.

Every game: per child, logged as `game` entries, laid out in board units, paused while the tablet is upright, `touch-action: none`, offline.

**Done when:**
- [ ] Each Memory level plays, earns its star and opens the next after 3 boards
- [ ] Both Count levels play and earn their stars
- [ ] One child's stars and unlocks never show for another

### 5O — Fixes from testing with her
Four pull requests, one at a time.

1. **Undo one stroke (built), and two notes:** on every writing screen (tracing rounds 1 and 2, the copy round in reviews, the letter and name practice pages, her name's rounds) a big picture-only undo button (a curved arrow, 96 px) in the left column, where the games' "show me" sits. Each tap takes away her last stroke and what it scored: in tracing, her last stroke that counted (the stroke is to trace again, its start dot comes back); in a copy, her last stroke, and the judging wait is cancelled (nothing is judged until her next stroke; only the hint wait comes back). A copy is judged at once only when it passes; a whole letter that would fail waits the usual 2 seconds, with undo there, so she can take back a slip before it is judged (her name already waits 3 seconds after every stroke). Faint and still when there is nothing to undo, while her finger is down, while Jugnu demonstrates, while a reason or a reward shows, and while the tablet is upright. Finished work is never undone: a finished round, a letter of her name that lit gold, a finished practice space, a judged copy, or a stroke Jugnu drew. A stroke that did not count fades by itself, so undo skips it. Each undo is an `undo` entry in the attempt log (the stroke's own entry stays). On a finished practice page the next-page tile takes its place. Notes in `docs/ideas.md` for after Slice 10: a front-end redesign and a General Knowledge section. Screenshots: `docs/screenshots/slice-5o/`.
2. **Corrections always on top (built):** whenever a reason is shown (a glowing part, Jugnu drawing a missing stroke, a size outline, the guide lines glowing), all her ink goes faint first and the correction is drawn above it, in reviews, practice spaces 2 and 3, her name's copy round and her name's practice screens 2 and 3; then a failed copy fades out and the rest of her ink comes back. Jugnu rests in the button column, just under the undo button (`restingSpot` in `src/jugnu.js`), so no button ever covers him, at 1280 x 626 and 1280 x 800. Screenshots: `docs/screenshots/slice-5o/` (`*-reason.png`, `jugnu-rest-*.png`).
3. **Letter slots in name writing (built):** faint boxes on the lines, one per letter, sized from the model (her name's copy round and name practice screens 2 and 3). Strokes are given to letters by the slot that holds most of each stroke; a stroke with no slot holding at least 60% of it is unclear: if its letter fails it is tried with the other, and if neither works she rewrites the letter whose slot it started in. Slots by helper level: level 1 a faint fill and an outline, level 2 the outline, level 3 small ticks on the grass line; practice screens 2 and 3 the outline. Built: a tap near the edge of its box (an i's dot drawn a little to the side) is unclear too; when she writes across the boxes (bigger, spread out), the strokes are read by place and shape as before; the failing letter's slot glows over her faint ink (her whole name still fades until part 4). Screenshots: `docs/screenshots/slice-5o/slots-*.png`, `slot-*.png`.
4. **Rewrite only the wrong letter (built):** only that letter's slot glows and only its ink fades; the letters that passed stay and are locked. Its slot stays softly gold (at every helper level) until she has written it again. Wrong letters are shown one at a time, from the left. After 3 failed judgings a review ends with help as before; on her name's practice screens 2 and 3 Jugnu writes only the letters still open, in their slots. Also: narrow letters (i, l, I, 1; j and t are already wide enough) get a slot of at least 0.33 of a line unit, about half of a, the letter centred and the letters after it moved along, on the copy screens only. Screenshots: `docs/screenshots/slice-5o/rewrite-*.png`, `slots-min-width-*.png`.

**Follow-up (built), before Slice 10C:** a tap shows as a round dot of her ink, the same color and thickness as her strokes, on every writing screen, so the dots of i and j (and later the Urdu dots) show on the lines; it works with undo and with the faint and fade steps. The setup page's (and the name book's) "fits on one line" check uses the copy screens' slot spacing, so a name that passes setup always fits them. Screenshots: `docs/screenshots/slice-5o/dot-*.png`.

**Done when:**
- [ ] Undo takes back her last stroke on every writing screen, and an undo in a copy cancels the judging wait
- [ ] Every correction is drawn above her faint ink
- [ ] In her name, a wrong letter glows only its own slot and only that letter is rewritten

### 5Q — Device check before sharing with family
One pull request. The app works on any phone or tablet held sideways, in Chrome (Android) and Safari (iPad, iPhone), and the Galaxy Tab stays exactly as it was.

1. **Device check:** `node tools/device-checks.cjs` drives the real app in Chromium and WebKit on the Galaxy Tab (1280 x 626 and 1280 x 800), iPad 10th gen and iPad mini (both ways round), a large and a small phone (both ways round, plus Safari-with-bars and Android sizes). Screenshots of the home screen, an English letter, an Urdu letter, her name (and a long made-up name), the practice pages, Match and Path, the Urdu board and a review copy round go to `docs/screenshots/devices/<device>-<orientation>/`. It fails if a touch target is under 88 px, two tappable things overlap, anything is cut off, a button sits on the letter, Jugnu, the round lights or the picture word, or a letter is under 64 px sky to grass.
2. **Layout test** (`tests/layout.test.js`, in `npm test`): the same rules from the pure layout functions on every size, and the Galaxy Tab's layouts exactly as before (`tests/fixtures/tab-layout-5q.json`).
3. **Short screens** (a phone held sideways, at most 520 CSS px tall: `SHORT_SCREEN`): home and back stay top left, undo and show me go bottom left, music goes top right (away from her right palm) with the round lights under it. Names, practice pages, the model card, picture words, letter boards and the games' board stay clear of that corner. The shelf shows two rows of books, each at least 88 px wide.
4. **A long name on 2 rows** on a small screen when one row would give under 80 px (`src/name.js NAME_ROWS`). Her copies are moved back onto one row before judging, so judging is unchanged. Never on the tablet or an iPad.
5. **Upright phones and iPads:** the turn picture (as before).
6. **Safari:** pinch and double-tap zoom blocked, the page pinned (no bounce, no pull-to-refresh), no text growing on rotation, Home Screen app opens full screen.
7. **"Add to Home Screen to keep progress."**: a small grey line for the grown-up on an iPad or iPhone in Safari, the first time only (`td.a2hsSeen`, shared).

**Done when:**
- [ ] The Galaxy Tab looks the same as before (before and after screenshots)
- [ ] Every screen in the list passes the device check on every size, except what is listed as waiting for a decision
- [ ] On an iPhone, tracing never scrolls, zooms or bounces the page

### 5T — Fixes from tablet testing (Dec 1)
One pull request.

1. **Missing strokes never pass.** A Λ passed as A: a wobbly slant's ink at the bar's height was given to the bar, and both ends covered 67% of it. Now her ink counts for a part only where it runs the same way (judged locally along curves) and alongside it; a part whose ink stops short, or a long bare stretch, is missing; a letter read turned round must be a clear match. Line: "Almost! Add the missing bar.", with a dashed gold guide where it goes on her letter (also as a hint when she stops part way). Practice pages, reviews and name copies. `tests/missing-parts.test.js`: every multi-stroke character, every plan, each stroke left out, child-like hands. One known exception: u without its stick (its cup is within a wobble of a whole u; `docs/ideas.md`).
2. **The usual way.** A one-stroke a, d, g or q was coached every time: only the two-stroke plan counted as the usual way. Now the default strokes joined or split count (`usualPlans`), the usual-way demonstration comes at most once per practice page, every demonstration is twice as fast, and her touch during one ends it at once (`src/demo-skip.js`; Jugnu's stopped moves now resolve). `tests/habits-5t.test.js`.
3. **Four practice spaces.** The guided space and 3 blank ones, equal width, the letter centred, the same minimum box; one row of 4, or two rows of 2 when that gives the bigger letter. English and Urdu; her name's page keeps 3 screens.
4. **Urdu on ruled paper (revised after review).** One scale and one baseline for every Urdu letter, on every screen, after a Pakistani calligraphy school's sheet: the blue line is the top of the tall letters (ا آ ل ط ظ ک گ, the alif's height), the green line the baseline, no middle line. Widths and proportions from the sheet (`SHEET` in `data/glyphs.js`; table in `docs/screenshots/slice-5t/urdu-proportions.md`), tails at today's depth. The scale is the largest at which the whole alphabet fits under the home button: ا 454 px and ب's body 205 px on 1280 x 800 (332 and 150 on 1280 x 626). آ's madd inside the top line. On the tracing rounds her pen, ink, start dots, Jugnu and tolerances stay as before (the pen: `withPen`, `penOf`); reviews and practice pages are smaller only where their room needs it. Old shapes stay accepted in copies (a clear match only). `tests/urdu-place.test.js`.
5. **One letter-word activity.** The picture beside the Urdu letter is gone; the find scene's card shows the big letter beside the shadows of the pictures to find, each find flies into its shadow, and at the end the card shows the letter with all its pictures.

6. **Found on the way:** on a phone held sideways Jugnu rested on the undo button after a demonstration (the faster demonstrations showed it in the device check); he now rests just under back there. The Galaxy Tab is unchanged.

Screenshots: `docs/screenshots/slice-5t/` (`node tools/browser-checks.cjs --slice-5t`).

**Done when:**
- [ ] On the tablet, a Λ on the A practice page does not light a firefly, and the bar shows where it goes
- [ ] A one-stroke a passes with no demonstration; a different order shows it once per page
- [ ] Practice pages have 4 boxes; Urdu letters are bigger and stand on the same band

### 5U — Fair judging
One pull request. From a video of her name's practice page: a two-stroke r (stem, then a short arch) was refused 4 or 5 times.

1. **Why it was refused.** Order and direction never failed a copy (1999 in 2004 tries). The shape did: a short arch on a stem is nearer to l, i, I or 1 by the shape recognizer, and only 29% of realistic two-stroke r's passed. Plain 1, rounded y, open 4 and J with a top bar failed the same way.
2. **Fair reading** (`src/copy.js` `fairReading`). When another letter is a little nearer, her copy still counts as the letter asked for if it has every part of it, her ink lies on it, and it has a part the other letter lacks (the r's arch) or sits where only it can (a lowercase letter on the lines). Never for a letter that is the same shape as the target, or turned into it. Now: r 90 to 100% (very small arches about 65%), plain 1, I with bars, J with a top bar, open 4; rounded y about 70% (the rest read as a g left open). New accepted shapes in `data/child-shapes.js` (`alt: true`, never shown).
3. **Mirrors and wrong letters are unchanged.** Reversed b/d/p/q still read as the other letter; mirrored s, z, N, S, Z, 2, 3, 5, 7, 9 judge exactly as before (they pass, with "It faces the other way", as since 5J); r/n, h/n, u/v, a/d, i/l, b/h, c/e, o/a, U/V, M/N, E/F, P/R, O/Q and C/G written as the wrong letter still fail; scribbles still fail. A sweep of every board pair finds no new wrong-letter pass. `tests/fair-judging.test.js`.
4. **Size.** 60 to 150% of the model counts, with a gentle line ("Well done! Next time, a little bigger."), except where size alone tells two letters apart (c/C, o/O, s/S, v/V, w/W, x/X, z/Z). `SIZE_HINT`, `sizeVerdict`.
5. **More stroke orders when tracing:** D in one stroke, E and F top bar first, P and R stem and bump in one, f and 5 in the other common orders (`data/glyphs.js`). Direction stays strict.
6. **The help ladder** (`src/progress.js` `ladderLevel`). In a free space, on her name's screens 2 and 3, and in reviews: after one miss the start dot, after two the dotted letter, and the third counts with Jugnu's help. Her letter is never erased then: it stays and Jugnu traces the letter over it in gold (`modelOverHers`). Reviews start from her helper level and never give less help. Tracing: Jugnu shows a stroke after 2 misses and draws it after 3 (was 3 and 4).
7. **Her name waits for the arch.** When the letter she wrote last reads as only begun (r's stem), her name waits 5 s instead of 3 s before it is judged (`nameWaitMs`).
8. **Her badge opens her name in one tap** (a review when it is due). A pencil chip on the badge was the first choice, but on her tablet's Chrome screen (1280 x 626) and on phones an 88 px chip would cover the toy box, Jugnu or a section; so, as agreed, after writing from the badge she comes to her name's finish screen, where the pencil tile glows and opens her name's practice page in one tap (once her name has its star). `tests/badge.test.js`.

**Done when:**
- [ ] Her name with a short-arch r (stem, lift, arch) passes on the practice page
- [ ] A plain-stick 1, a rounded y and an open 4 pass on their practice pages; a b written for d does not
- [ ] After two misses the dotted letter is there; the third ends with her letter staying and Jugnu's gold over it
- [ ] Her badge opens her name in one tap

### 5S — Phone games and boards
One pull request. On a phone held sideways every game piece and letter tile is at least 88 px; the Galaxy Tab and iPads stay exactly as they were (before and after screenshots, every game and board, compared picture for picture with a fixed "random" deal).

1. **Phone layouts** (`src/phone-layout.js`, *pure*): on a short screen each game is laid out in the phone's own play area (right of the buttons, below the grown-up's line, never in the music corner), in CSS px, instead of shrinking the tablet's 1280 x 640 board.
   - Match: 3 rows (3 pairs a set). Path: bigger travellers and homes, homes left of music, roads 3/4 of a lane wide, her trace counts within 28 px of the middle. Sort: things in 2 rows of 3 over the baskets. Odd one out: 4 big cards. Memory: level 1 2 x 3, level 2 3 x 4, level 3 7 pairs in rows of 4, 5 and 5. Missing piece: 2 shapes a round, the pieces in a 2 x 2 grid (3 x 2 at level 3) beside them, each piece's box at least 88 px.
   - The game menus wrap onto up to 3 rows of tiles of at least 88 px.
2. **Letter boards on a phone:** pages of 88 px tiles (small phones: Urdu 4, ABC 3, numbers 2; large phones 2 or fewer). The last tile of each page turns the page (the practice page's next-page picture), with one small pip per page, hers gold; on the last page it goes back to page 1. The top row leaves the music corner empty. The tablet keeps one page.
3. **Checks:** `tests/phone-layout.test.js`; the device check covers every game, level and board.

**Done when:**
- [ ] The Galaxy Tab looks the same as before in every game and board
- [ ] Every game and board passes the device check on every phone size
- [ ] On a phone, the board's next-page tile turns through every page and back to the first

### 5R — Unlocks and progress
One pull request.

1. **Memory unlocks sooner:** level 2 opens after 2 finished boards of level 1 (was 3), and level 3 after 2 finished boards of level 2.
2. **Count's level 2 is locked** until she finishes level 1 twice (`td.count`, per child). A child who had already played or finished Count level 2 before this update keeps it open.
3. **Progress pips** on every locked level tile in every leveled game: Memory, Count, Missing piece, Dot Detective and the Drawing book's level rows. One big pip (30 px; 26 px on the Drawing tiles) per finished board, round, play or picture the level needs, gold once done. No text. The tile is faint, its pips are not (`src/unlocks.js`).
4. **A locked tap is never a dead tap:** the pips hop and the open level before it glows gold for a moment.
5. **Her progress from before the update counts:** boards, rounds, plays and pictures already saved count toward the new unlocks. Count's finished plays are read once from the attempt log and her stars.
6. **"Unlock all levels"** on the children page: a switch per child (for older cousins), off by default, saved in that child's own storage (`td.unlockAll`). When on, every level is open for that child only; her real progress keeps counting underneath.

Screenshots: `docs/screenshots/slice-5r/` (`node tools/browser-checks.cjs --unlocks`).

**Done when:**
- [ ] Memory level 2 opens after 2 boards, level 3 after 2 more
- [ ] Every locked level tile shows pips that fill as she plays, and a tap on it hops them and glows the open level
- [ ] The switch opens every level for one child and leaves the others as they were

### A1 — Art pipeline ✅
Turns the raw clay art (`art/incoming/`, JPEG sheets and scenes) into app-ready pictures. Dev only: nothing she sees changes; a later swap slice puts the pictures on her screens.

- `npm run art:setup` downloads the IS-Net cut-out model once (Apache-2.0; source and fingerprint in `tools/art/README.md`). `npm run art` finds each object on a sheet by its connected regions (it fails loudly if a sheet holds a different number of objects than listed), cuts it out with the model plus clean-up rules (handles and loops, dark openings, white objects on cream, contact shadows), recolours the variants to exactly #E53935, #42A5F5, #FDD835, #43A047, and writes WebP at about twice their size on screen, each within its budget.
- Scenes and the home background stay whole at 16:9 (1920 x 1080) with a focal point each; the swap slice crops them on screen with `object-fit: cover`.
- Jugnu: 5 poses, the front, side and back views, and a body with two wings for flying. His glow, the scene objects' outline and shadow (`SCENE_OBJECT_FILTER`), small buttons and the drawing book stay drawn in code.
- `art-review.html` (dev page): every cut-out on checkerboard, dark and every scene, the sheets with numbered boxes, the hard cases, the outline and shadow switch, and an approved list.
- GitHub Pages now publishes `_site/`, built by `tools/build-site.js` in a GitHub Actions workflow: no raw art, docs, tools, tests or dev pages.

**Done when:**
- [ ] Every picture on `art-review.html` looks clean on checkerboard, dark and the scenes
- [ ] Pages Source is set to GitHub Actions, and the published app still opens and plays

### 8A — Children's profiles ✅
One tablet, more than one child. Each child has a name (a to z, as the name book needs), one of 8 animal pictures and a color; up to 6 children. Two pull requests:

1. **Per-child storage and migration (built; nothing changes on screen):** everything personal is saved per child: stars, rounds, helper levels, reviews and the practice-more list, finds and stickers, the name book, the last play per game, first-time flags and the attempt log (each entry also carries the child's id). Music and other device settings stay shared. On the first open after the update, all saved progress is copied to the first child, named from the setup page. The old keys are left untouched as a backup, and the migration is only marked done once the copy has been checked against the original; an interrupted migration simply runs again on the next open. The privacy test checks both children's real names (hashes only).
2. **The screens (built):** a first-run setup screen (at least one child to continue); the front door shows one big tile per child (at least 160 px, name and picture), and tapping it opens the bookshelf as that child; with 2 or more children the tiles show every time the app opens fresh, with 1 child the daily door rule stays. A small picture-only "switch child" button on the shelf returns to the tiles. A gear on the front door, behind a 3-second press-and-hold lock with a filling ring, opens the children page: add, rename (and change picture and color), or remove a child (asked twice; only that child's progress is deleted). Renaming restarts only that child's name book. After the migration the parent is shown the children page once. Screenshots: `docs/screenshots/slice-8a/`.

**Done when:**
- [ ] Nothing saved before the update is lost: it is all on the first child
- [ ] A star earned by one child never shows for another
- [ ] Six children's tiles fit at 1280 x 626 and 1280 x 800
- [ ] Removing a child deletes only that child's progress

### 6 — Voice and phonics
- A family voice recorder (clips stored in IndexedDB).
- Jugnu greets her by name.
- Spoken prompts, and the ear button to replay the last prompt.
- Each letter's name, sound and picture word ("B, buh, ball!").

Browser speech is only a fallback.

**Done when:**
- [ ] Jugnu greets her by name in your voice
- [ ] Every prompt is spoken, and the ear button replays it
- [ ] Clips still play with Wi-Fi off

### 9A — Lowercase (built)
Built in two pull requests.
1. **The letters:** a to z generated from exact lines and arcs in `data/glyphs.js` (plain print, true circles, straight sticks), with a default stroke plan and allowed alternatives for each. A fourth line: the brown tail line at 1.5 (it replaces the ground line at 1.3); capitals and digits keep their size. The dots on i and j are taps (`scoreDot`) in tracing and copying. `glyphs.html` shows them all.
2. **In the app:** the ABC book has a capitals page and a lowercase page, switched by a picture-only "A a" tile at the end of the grid (120 px tiles). Rounds, helper levels, reviews and stars work as for capitals, and each lowercase letter uses its capital's find scene. Round 3 compares lowercase with the lowercase set plus look-alike capitals and digits; size is the model's own height; b d p q, n u and m w turned into each other read as the other letter; l and I count as one shape; and a gentle line-position check (tails below the grass, tall letters above the fence, small letters between the fence and the grass). Screenshots: `docs/screenshots/slice-9a/`.

**Done when:**
- [x] Every lowercase letter plays all three rounds
- [ ] On the tablet: the page switch, a tail letter, b written as d, and P written for p behave as in the screenshots

Note: **Slice 6B is parked** until we have the school's phonics programme. `voice.html` (6A) stays as it is.

### 9B — Numbers 10 to 20
Two digits side by side, left digit first.

**Done when:**
- [x] 10 to 20 play all three rounds, and count scenes reach 20

### 9C — Write my name
Her name (from the setup page, written "Sara": a capital, then lowercase) on the four lines as one word, in its own book, first on the shelf. Built in two pull requests.
1. **The name book and rounds 1 and 2 (built):** the name book with her name on its cover and one big name tile (a grey parent line when no name is set, when it has characters other than a to z, or when it is too long for one line). The lines shrink to fit the name and keep that size in every round; every tolerance is at least 45 px on screen. Round 1 traces letter by letter with the full track and start dots, each letter lighting up gold; round 2 the whole name with the thinner track. When Jugnu draws a stroke, only that letter is traced again, once. A `name` log entry per round. The setup page shows how the name will be written, or why it cannot be. Changing the name starts its practice again. Screenshots: `docs/screenshots/slice-9c/`.
2. **Round 3 and the reward (built):** the copy-it round for the whole name (her strokes assigned to letters by position, each letter judged as on its own), the name glowing letter by letter, a name card with a gold star on her shelf of finds, and reviews. Screenshots: `docs/screenshots/slice-9c/`.

**Done when:**
- [ ] She traces her name letter by letter, then the whole name, then copies it
- [ ] Her name card is on her shelf of finds

### 9D — Words level
Short words made of letters she has starred (moved from 9C). They can join her name in the name book.

**Done when:**
- [x] She can trace a three-letter word letter by letter, then see its picture (48 words, from the flip books' page)

### 10 — Urdu
The 39 letters of the Urdu board, isolated (stand-alone) form only, in a plain Naskh print as in a qaida. Joined forms are out of scope. Six pull requests, each approved before the next starts:

- **10A** (built) — Shape method and six samples. Letters drawn with smooth curves (`curve` pieces in `data/glyphs.js`) on the four lines, the grass line as the Urdu baseline, following Noto Naskh Arabic. Samples ا ب ج د ع ے on `glyphs.html`, each over the faint font letter. The Noto Naskh Arabic font served locally (Urdu tiles and `glyphs.html`).
- **10B** (built) — All 39 letters, their default stroke plans and natural alternatives (body first, right to left, then dots and small marks), on `glyphs.html`. Letters that differ only in dots share one body. The small marks (the little ṭ, the madd) are a new stroke kind, `mark`, judged by their place. Qaida photos, if they come, replace the font as the model.
- **10C** (built) — Copy-round judging for Urdu (`src/copy.js` and `src/urdu-dots.js`): the body by shape against every Urdu body, then the dots and marks: how many, and on top or not ("Almost! It needs two dots.", "Almost! The dot goes underneath.", "Almost! It needs the little ṭ on top."). Look-alikes that differ only in dots are told apart by their dots; د and ر by whether her ink dips below the grass. Letters whose tail or bowl dips must dip (gently). Once her body is whole, no hint shows the dots: the letter is judged after a 4-second wait that each new dot restarts. Dots side by side in any order. No child-style templates were needed: crude letters pass on the plans alone.
- **10D** (built) — Urdu in the app: the 39 character files (`npm run glyphs`), the board bright with its pencil tile, rounds 1 and 2 (dots as taps in any order; the little ṭ and the madd as marks, judged by their place: a tap or small stroke inside a dashed ring, "Tap right on the mark."), reviews (10C's judging), practice pages running right to left (space 1 on the right, the spaces ending left of the fireflies), per child. Jugnu perches to the right of an Urdu start dot. `tests/lights.test.js` checks that the round lights never cover any letter's model ink, the marks above ک, گ and آ and their rings included, at 1280 x 626 and 1280 x 800, in tracing, the copy screen with its model card, and Urdu practice pages. Screenshots: `docs/screenshots/slice-10d/`.
- **10E** (built) — Picture words and find scenes for the 27 letters with an approved word (`URDU_FINDS` in `data/finds.js`): 14 library pictures reused, 12 new Twemoji (ڈھول is the 🪘 long drum), and our drawing of انار. She finds the one picture among 7 Urdu pictures; never a letter that shares its sound (ت ط, س ص, ا آ) and never two look-alikes (color and outline checks: apple, pomegranate, mango; apple, balloon; mango, lemon; moon, banana; lion, bear; goat, cow). The other 12 letters go straight back to the board. English scenes and games are unchanged. Review sheet: `finds.html`; screenshots: `docs/screenshots/slice-10e/`.
- **10E part 2** (built) — The picture word beside the letter. When she finishes an Urdu letter in tracing (round 1), its picture pops in beside it and stays for round 2; in a review it comes after a copy that counts, under the model card's letter. No text and no voice. Its place comes from the letter's own ink box (never the guide lines): on the side away from the first start dot, so the left for most letters, and the right, raised level with the letter's top, for the 7 that start in their left third (ج چ ح خ ط ظ م). New table: ا انڈا, ٹ ٹماٹر (a clearer tomato, redrawn), ج جگ, س سورج, ص صوفہ (our drawing), ن ناک, and words that hold the letter inside: ڑ گاڑی, ھ گھوڑا, ی کرسی, ے چائے (milky chai). 31 letters have a word; ث ح ذ ژ ض ظ و ء have none. A scene never shows another picture whose word starts with her letter or, for the four inside words, holds it; Dot Detective leaves the inside words out. The mango is a yellow Pakistani mango everywhere. انار ٹوپی صابن stay only on her shelf of finds. Screenshots: `docs/screenshots/slice-10e/picture-*.png` (`node tools/browser-checks.cjs --picture-words`).
- **10F** (built) — **Dot Detective**, from a magnifying-glass tile on the Urdu board (next to the pencil tile; the Games menu is unchanged). A letter's body without its dots; she gives it the right ones. Level 1 Look (the whole letter on a card; pick 1 of 3 dot tiles), level 2 Remember (its find picture; pick 1 of 3), level 3 Do it herself (she taps the dots on, judged as the copy round, with the 4-second wait and undo). The 26 letters of the 9 families that differ only in dots or a mark; levels 2 and 3 the 19 with a picture word. 4 letters a play; a level's star; the next level after 3 plays (`td.detective`). Screenshots: `docs/screenshots/slice-10f/`.
- **10G** (built) — **The Urdu writing band**, matching her school workbook. Every Urdu screen (tracing, practice, reviews and their model card, Dot Detective) shows two lines, blue on top and green below, instead of the four English ones; English is unchanged. ا ل ط ظ start on the band's top line and آ has a short alif with the madd on the top line (the old tall shapes stay copy templates, `legacy` in `data/child-shapes.js`, and a copy their size is not too big). Dots of ت ث ج چ moved inside the band. Stroke orders from the workbook: ط ظ stem first (stem and body in one go also accepted), ک گ body first; the old orders stay accepted, noted as a habit at most. A tail that does not dip makes only the bottom line glow. Jugnu perches clear of آ's madd ring. Tests: `tests/urdu-band.test.js`. Screenshots: `docs/screenshots/slice-10g/` (`node tools/browser-checks.cjs --urdu-band`), with `before-after-tall-letters.png`.

`recorder.html` support for Urdu moved to `docs/ideas.md`: the letters are generated, so the recorder is needed only for a hand-made override.

**Done when:**
- [x] The boat family (ب پ ت ٹ ث) plays all three rounds, dots included
- [x] Dot Detective plays on the boat family

### 8 — Parent zone
- A lock: press and hold for 3 seconds (built), then a simple sum.
- Settings.
- A progress grid (built, Jan 2027: the progress page).
- A replay of her last attempt on any character.
- Her wrong starts per week, from the attempt log.
- A reset.

**Done when:**
- [x] You can replay exactly how she wrote her last mistake on any character
- [x] You can see her wrong-start count per week

### 7 — Install as an app
A web app manifest (full screen, landscape, icons), a service worker for offline use, and a safe update flow. Plain steps to install from Chrome and pin the app.

**Done when:**
- [ ] It opens full screen from a home-screen icon
- [ ] It works in airplane mode
- [ ] With the app pinned, she cannot get out without you

### 11 — Shapes book
The Shapes book on the shelf opens: tracing circles, squares, triangles and more.

**Done when:**
- [ ] The Shapes book opens and each shape plays all three rounds

### 12 — Stories and the daily rhythm
- The Stories book.
- A short warm-up before writing.
- Jugnu's light that grows with her progress.
- A daily time limit that ends with Jugnu's goodnight.

**Done when:**
- [ ] When the limit is reached, the session ends kindly and stays closed until tomorrow or a parent unlock
- [ ] A full day runs from the door to goodnight without you touching anything

---

## Then: the two-week trial
Let her use it daily within the limit. It is worth building further only if all three hold:
1. She asks to play on most days without being prompted.
2. Her wrong starts drop from week 1 to week 2 (from the attempt log).
3. The ink never lags or misses her finger.
