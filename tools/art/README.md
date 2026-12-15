# The art pipeline (Slice A1)

Turns the approved raw art in `art/incoming/` into small app-ready WebP files in
`assets/art/`, plus `assets/art/manifest.json` and `docs/art-size-report.md`.
Nothing here is loaded by the app or by `npm test`.

## Run it

```
npm install          # once: the two dev-only packages (sharp, onnxruntime-node)
npm run art:setup    # once: downloads the cut-out model (about 170 MB) and checks it
npm run art          # processes what changed since the last run
npm run art -- --force             # processes everything again (about 3 minutes)
npm run art -- --only egg,cup-red  # just these assets
```

Then open `art-review.html` (with any local web server, for example
`npx http-server` or `python3 -m http.server`) to check every cut-out.

## The cut-out model

| | |
|---|---|
| Model | IS-Net "general use" (DIS, Dichotomous Image Segmentation) |
| Licence | **Apache-2.0**, checked by `npm run art:setup` against https://raw.githubusercontent.com/xuebinqin/DIS/main/LICENSE.md |
| Project | https://github.com/xuebinqin/DIS |
| Download | https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx |
| Size | 178,648,008 bytes |
| SHA-256 | `60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a` |
| Kept in | `~/.cache/little-lanterns/models/` (or `$ART_MODEL_DIR`), never in the repo |

The same values are in `data/art-assets.js` (`MODEL`); `tools/art/model.js`
refuses a file whose size or fingerprint differ. Free, offline at run time, no
API keys. Models deliberately not used: RMBG-1.4 / 2.0 (non-commercial licence)
and `@imgly/background-removal` (AGPL).

## How it works

| File | What it does |
|---|---|
| `data/art-assets.js` | The asset list: names, source sheets, categories, sizes, budgets, where each is used, per-asset options, scene focal points, Jugnu's rig, the scene-object shadow. |
| `tools/art.js` | `npm run art`: runs everything, caches by content, writes the manifest and size report, fails loudly. |
| `tools/art-setup.js` | `npm run art:setup`: downloads and checks the model and its licence. |
| `tools/art/grid.js` | *pure*: finds objects on a sheet. Finds the white gutters (so rows can hold 3, 4 or 2 cells), then the connected regions in each cell; never equal thirds. Sheets without gutters keep each big region and join small pieces to the nearest one. |
| `tools/art/matte.js` | *pure*: turns the model's guess into a clean alpha: the silhouette, contact shadows, enclosed gaps (a mug handle stays open, an igloo's door is filled), trapped cream, a soft outline band; then removes the cream from edge colours. |
| `tools/art/color.js` | *pure*: Lab / OKLab maths and the colour variants' recolouring (hue and strength to the exact target, shading kept). |
| `tools/art/fit.js` | *pure*: real file format from the bytes, WebP size, boxes, sizes. |
| `tools/art/model.js` | Runs the model with onnxruntime-node. |
| `tools/art/cutout.js` | One object: crop, model, clean-up, colour, trim. |

A sheet whose object count does not match its list of names fails and nothing
of it is written (B24's known 10th object and Jugnu's glow, drawn in code, are
listed as `extra`). A file over its size budget, or a colour variant further
than `VARIANT_TOLERANCE` from its target, also fails the run.

When a cut-out is wrong, add an option for that asset in `OPTIONS` in
`data/art-assets.js` (`faint`, `unsure`, `holes: 'keep'`, `shadow: 'keep'`;
see `refineAlpha` in `matte.js`) and run `npm run art -- --only <name>`.

## Slice A2 additions

| What | How |
|---|---|
| Names | `room-learn.png.jpg` becomes `room-learn`; `story-Prophet_Nuh_A.S-flood.jpg` keeps its full name (`outputName` in `adjust.js`). |
| Backdrops (`BACKDROPS`) | Rooms, bases, story scenes, the play table: whole, 1920 px wide at their own shape (1920 x 1051), at most 150 KB. |
| Boards (`BOARDS`) | `board-chalk` and `board-takhti`, like backdrops, plus their measured writing surface and frame (`measureBoard`), written to `data/boards.js` with the classroom wall colour from room-learn (`WALL`). |
| Swatches (`SWATCHES`) | The middle 80% of each clay swatch (the edges are shaded), 256 px squares. |
| Story animals | Seven sheets of five poses, cut out like the other sheets. Where tails overlap and fewer than five are found, the row is cut at its emptiest columns (`splitColumns`). |
| Fixes | The dino's green to RGB(109,152,97) (`STORY_COLORS`, recoloured like the colour variants). One brightness lift for room-explore and inside-explore (`LIFT`): the one that matches inside-play, capped at 1.6 so the clay is not washed out. A soft contact shadow under the lion (`addContactShadow`). |
| Set aside | Raw files not processed yet are listed with a reason in `NOT_YET`; any other unlisted raw file fails the run. |
| Before/after | `node tools/art-before-after.js` writes `docs/screenshots/art-a2/`. |

`tools/art/adjust.js` is *pure* and tested in `tests/art-adjust.test.js`.

The cut-out model is not perfectly repeatable from run to run, so a code change
(which re-runs everything) can change a few bytes of an old cut-out. Keep the
shipped file unless it looks better.
