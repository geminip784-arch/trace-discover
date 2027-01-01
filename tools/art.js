// tools/art.js — `npm run art`: raw art -> app-ready WebP files (Slice A1).
//
//   npm run art                  process what changed since the last run
//   npm run art -- --force       process everything again
//   npm run art -- --only egg,cup-red,scene-sea   just these assets
//
// Reads data/art-assets.js and art/incoming/; writes assets/art/**.webp,
// assets/art/manifest.json and docs/art-size-report.md. Free and offline:
// the cut-out model runs on this machine (tools/art/model.js). Each sheet's
// objects are found by tools/art/grid.js and must match the list's names, or
// the sheet fails loudly and nothing of it is written.

import { createHash } from 'node:crypto';
import { writeExploreFiles } from './explore-files.js';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { artAssets, SHEETS, MODEL, CATEGORIES, VARIANT_TOLERANCE, BOARDS, WALL, LIFT, NOT_YET, FULL_SCREEN, LANDMARK_GRIDS, LANDMARK_LOOK } from '../data/art-assets.js';
import { measureBoard, centreBox, liftTable, applyTable, meanLuma, liftFor, addContactShadow, medianColor, splitColumns } from './art/adjust.js';
import { detectObjects, nameObjects, borderLab, GRID } from './art/grid.js';
import { labPlanes, deltaE } from './art/color.js';
import { sniffFormat, baseName, padBox, scaleBox, fitLong, QUALITY_STEPS } from './art/fit.js';
import { findTiles, fitWall, squareOf, skyChroma, chromaGain, squareTile } from './art/landmarks.js';
import { loadModel } from './art/model.js';
import { cutOut } from './art/cutout.js';
import { patchCutout } from './art/patch.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const INCOMING = path.join(ROOT, 'art/incoming');
// The app's lean list (published) and the full build record (cache keys,
// boxes, clean-up reports, sheet layouts: for the pipeline and art-review.html only).
const MANIFEST = path.join(ROOT, 'assets/art/manifest.json');
const BUILD = path.join(ROOT, 'art/art-build.json');
// Slice A2: what the app needs to know about its clay boards (written, never edited by hand).
const BOARDS_JS = path.join(ROOT, 'data/boards.js');
const REPORT = path.join(ROOT, 'docs/art-size-report.md');
// The pipeline's own code is part of every asset's cache key, so a change to
// it makes everything again. Bump PIPELINE_VERSION to force that by hand.
const PIPELINE_VERSION = 2; // 2: Slice A2 (backdrops, boards, swatches, story animals)
const DETECT_LONG = 1376;      // sheets are searched for objects at this width
const PAD = 0.06;              // margin around an object before cutting (share of its size)
const WORK = 1.5;              // cut-outs are matted at up to 1.5x their output size

sharp.cache(false);
const args = process.argv.slice(2);
const force = args.includes('--force');
const onlyArg = args.find((a) => a.startsWith('--only'));
const only = onlyArg ? new Set((onlyArg.includes('=') ? onlyArg.split('=')[1] : args[args.indexOf(onlyArg) + 1]).split(',')) : null;

const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const CODE_SHA = sha(['art/grid.js', 'art/matte.js', 'art/color.js', 'art/fit.js', 'art/model.js', 'art/cutout.js', 'art/adjust.js']
  .map((f) => readFileSync(path.join(ROOT, 'tools', f))).join('\n'));
// PR K: only the landmark tiles depend on their own code.
const LANDMARK_SHA = sha(readFileSync(path.join(ROOT, 'tools/art/landmarks.js')));
const PATCH_SHA = sha(readFileSync(path.join(ROOT, 'tools/art/patch.js'))); // and only the patched cut-outs on theirs
const LANDMARK_LONG = 1344; // a grid's tiles are looked for at this width
const kb = (n) => Math.round(n / 102.4) / 10;

// Encode at the best quality that fits the budget. Returns { buf, quality }.
async function encode(input, rawInfo, budgetKB, { alpha = true } = {}) {
  for (const [q, aq] of QUALITY_STEPS) {
    const img = rawInfo ? sharp(input, { raw: rawInfo }) : sharp(input);
    const buf = await img.webp({ quality: q, alphaQuality: alpha ? aq : 100, effort: 6, smartSubsample: true }).toBuffer();
    if (buf.length <= budgetKB * 1024) return { buf, quality: q };
  }
  return null;
}

async function main() {
  const assets = artAssets();
  const previous = existsSync(BUILD) ? JSON.parse(readFileSync(BUILD, 'utf8')) : { assets: [] };
  const prevBy = new Map(previous.assets.map((a) => [a.name, a]));
  const results = new Map();
  const sheetsInfo = new Map((previous.sheets ?? []).map((x) => [x.sheet, x]));
  const failures = [];
  let session = null;
  const model = async () => (session ??= await loadModel());

  // Every raw file is either on the list or set aside on purpose (NOT_YET).
  const listed = new Set(assets.map((a) => a.source));
  for (const f of readdirSync(INCOMING)) {
    if (f === 'README.md' || listed.has(f) || NOT_YET[f]) continue;
    failures.push(`${f}: in art/incoming but neither listed nor set aside (NOT_YET in data/art-assets.js)`);
  }
  const lift = await roomLift();
  console.log(`Explore rooms: brightness ${lift.before.map(Math.round).join(' and ')} -> ${lift.after.map(Math.round).join(' and ')} (inside-play ${Math.round(lift.target)}); lift ${lift.lift}${lift.capped ? ` (capped; a full match needs ${lift.full})` : ''}`);

  // Group the assets by their source file.
  const bySource = new Map();
  for (const a of assets) { if (!bySource.has(a.source)) bySource.set(a.source, []); bySource.get(a.source).push(a); }

  for (const [source, group] of bySource) {
    const file = path.join(INCOMING, source);
    const bytes = readFileSync(file);
    const format = sniffFormat(bytes);
    if (format === 'unknown') { failures.push(`${source}: not an image`); continue; }
    const sourceSha = sha(bytes);
    currentSourceSha = sourceSha;
    const meta = await sharp(bytes).metadata();
    const wanted = group.filter((a) => !only || only.has(a.name));
    const keyOf = (a, extra) => sha(JSON.stringify([PIPELINE_VERSION, CODE_SHA, sourceSha, a.name, a.index, a.px, a.kb, a.color, a.options, a.focal, extra]));
    const fresh = (a, key) => !force && prevBy.get(a.name)?.key === key && shippedAsBuilt(prevBy.get(a.name), a.file);
    const save = (a, buf) => { mkdirSync(path.dirname(path.join(ROOT, a.file)), { recursive: true }); writeFileSync(path.join(ROOT, a.file), buf); };

    // Slice A2: the clay swatches: the middle of each square, no background.
    if (group[0].category === 'swatch') {
      for (const a of wanted) {
        const key = keyOf(a, null);
        if (fresh(a, key)) { results.set(a.name, stamped(prevBy.get(a.name))); continue; }
        const [x, y, w, h] = centreBox(boxPx(a.options.box, meta), a.options.share);
        const raw = await sharp(bytes).extract({ left: x, top: y, width: w, height: h }).resize(a.px, a.px, { fit: 'cover', kernel: 'lanczos3' }).removeAlpha().toBuffer();
        const enc = await encode(raw, null, a.kb, { alpha: false });
        if (!enc) { failures.push(`${a.name}: over its ${a.kb} KB budget even at the lowest quality`); continue; }
        save(a, enc.buf);
        results.set(a.name, entry(a, { key, format, meta, width: a.px, height: a.px, bytes: enc.buf.length, quality: enc.quality, box: [x, y, w, h] }));
        console.log(`  ${a.name}: ${kb(enc.buf.length)} KB`);
      }
      continue;
    }

    // PR K: Explore's landmark tiles: each one whole, on a square of plain wall.
    if (group[0].category === 'landmark') {
      const names = LANDMARK_GRIDS.find((g) => g.source === source).names;
      const small = await sharp(bytes).resize(LANDMARK_LONG).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const grid = { data: small.data, width: small.info.width, height: small.info.height };
      const boxes = findTiles(grid);
      if (boxes.length !== names.length) { failures.push(`${source}: ${boxes.length} tiles found, ${names.length} listed`); continue; }
      const wallAt = fitWall(grid, boxes);
      const sky = skyChroma(grid, boxes);
      const gain = chromaGain(sky, LANDMARK_LOOK.sky);
      const up = meta.width / grid.width;
      console.log(`${source}: ${boxes.length} tiles; sky ${sky?.toFixed(3)}, colours x ${gain.toFixed(2)}`);
      for (const a of wanted) {
        const key = keyOf(a, [LANDMARK_SHA, LANDMARK_LOOK, names]);
        if (fresh(a, key)) { results.set(a.name, stamped(prevBy.get(a.name))); continue; }
        const box = boxes[a.index].map((v) => v * up);
        const sq = squareOf(box);
        const k = a.px / sq.side; // grid px -> tile px
        const left = Math.max(0, sq.x), top = Math.max(0, sq.y);
        const cut = { left, top, width: Math.min(meta.width, sq.x + sq.side) - left, height: Math.min(meta.height, sq.y + sq.side) - top };
        const win = await sharp(bytes).extract(cut).resize(Math.round(cut.width * k), Math.round(cut.height * k), { fit: 'fill', kernel: 'lanczos3' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
        const beside = [boxes[a.index - 1], boxes[a.index + 1]];
        const data = squareTile({ data: win.data, width: win.info.width, height: win.info.height, x: Math.round((left - sq.x) * k), y: Math.round((top - sq.y) * k) }, a.px, {
          at: (x, y) => wallAt((sq.x + x / k) / meta.width, (sq.y + y / k) / meta.height),
          box: [(box[0] - sq.x) * k, (box[1] - sq.y) * k, box[2] * k, box[3] * k],
          next: [beside[0] ? ((beside[0][0] + beside[0][2]) * up - sq.x) * k : null, beside[1] ? (beside[1][0] * up - sq.x) * k : null],
          wall: LANDMARK_LOOK.wall, gain,
        });
        const enc = await encode(Buffer.from(data.buffer), { width: a.px, height: a.px, channels: 3 }, a.kb, { alpha: false });
        if (!enc) { failures.push(`${a.name}: over its ${a.kb} KB budget even at the lowest quality`); continue; }
        save(a, enc.buf);
        results.set(a.name, entry(a, { key, format, meta, width: a.px, height: a.px, bytes: enc.buf.length, quality: enc.quality, box: box.map(Math.round), slot: a.index }));
        console.log(`  ${a.name}: tile ${a.index + 1}, ${kb(enc.buf.length)} KB, quality ${enc.quality}`);
      }
      continue;
    }

    // Slice A2: full-screen pictures and the boards: whole, 1920 px wide, their own shape.
    if (group[0].category === 'backdrop' || group[0].category === 'board') {
      if (group[0].category === 'backdrop' && baseName(source) !== group[0].name) { failures.push(`${source}: name does not match its list entry`); continue; }
      for (const a of wanted) {
        const board = BOARDS.find((b) => b.name === a.name);
        const key = keyOf(a, [a.options.lift ? lift.lift : null, board ? [String(board.isSurface), String(board.isFrame), board.seed, board.frameSides, board.gap ?? 0, board.span ?? null, ...(board.bottomLike ? [board.bottomLike] : [])] : null, board ? WALL : null]);
        if (fresh(a, key)) { results.set(a.name, stamped(prevBy.get(a.name))); continue; }
        const width = a.px, height = a.options.high ?? Math.round(meta.height * a.px / meta.width);
        let { data, info } = await sharp(bytes).resize(width, height, { fit: 'fill', kernel: 'lanczos3' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
        if (a.options.lift) data = Buffer.from(applyTable(data, liftTable(lift.lift)));
        let measured = null;
        if (board) {
          try {
            const m = measureBoard(data, width, height, {
              seed: [board.seed[0] * width, board.seed[1] * height], isSurface: board.isSurface, isFrame: board.isFrame,
              frameSides: board.frameSides, gap: Math.round((board.gap ?? 0) * height), span: board.span,
            });
            // The takhti on its side: the bottom rim as thick as the top one (its left side is the handle).
            if (board.bottomLike === 'top') m.frame[3] = m.surface[1] + m.surface[3] + (m.surface[1] - m.frame[1]) - m.frame[1];
            const share = ([x, y, w, h]) => [x / width, y / height, w / width, h / height].map((v) => Math.round(v * 10000) / 10000);
            measured = { surface: share(m.surface), frame: share(m.frame), surfacePx: m.surface, framePx: m.frame, wall: await wallColor() };
          } catch (err) { failures.push(`${a.name}: ${err.message}`); continue; }
        }
        const enc = await encode(data, { width, height, channels: 3 }, a.kb, { alpha: false });
        if (!enc) { failures.push(`${a.name}: over its ${a.kb} KB budget even at the lowest quality`); continue; }
        save(a, enc.buf);
        results.set(a.name, entry(a, { key, format, meta, width, height, bytes: enc.buf.length, quality: enc.quality, box: [0, 0, meta.width, meta.height], board: measured, lift: a.options.lift ? lift : null }));
        console.log(`  ${a.name}: ${width}x${height}, ${kb(enc.buf.length)} KB${measured ? `, surface ${measured.surfacePx.join(',')}, frame ${measured.framePx.join(',')}` : ''}`);
      }
      continue;
    }
    if (baseName(source) !== (group[0].sheet ?? group[0].name)) { failures.push(`${source}: name does not match its list entry`); continue; }

    // Scenes: whole picture, 16:9 at 1920 x 1080 (the swap slice crops on screen).
    if (group[0].category === 'scene') {
      for (const a of wanted) {
        const key = keyOf(a, null);
        const prev = prevBy.get(a.name);
        if (!force && prev?.key === key && shippedAsBuilt(prev, a.file)) { results.set(a.name, stamped(prev)); continue; }
        const resized = await sharp(bytes).resize(1920, 1080, { fit: 'cover', position: 'centre', kernel: 'lanczos3' }).removeAlpha().toBuffer();
        const enc = await encode(resized, null, a.kb, { alpha: false });
        if (!enc) { failures.push(`${a.name}: over its ${a.kb} KB budget even at the lowest quality`); continue; }
        mkdirSync(path.dirname(path.join(ROOT, a.file)), { recursive: true });
        writeFileSync(path.join(ROOT, a.file), enc.buf);
        results.set(a.name, entry(a, { key, format, meta, width: 1920, height: 1080, bytes: enc.buf.length, quality: enc.quality, box: [0, 0, meta.width, meta.height] }));
        console.log(`  ${a.name}: ${kb(enc.buf.length)} KB`);
      }
      continue;
    }

    if (only && !wanted.length) continue;
    // Find the objects on the sheet (or the one object on a single).
    const detScale = Math.min(1, DETECT_LONG / meta.width);
    const det = await sharp(bytes).resize(Math.round(meta.width * detScale)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const sheetDef = SHEETS.find((s) => s.sheet === group[0].sheet);
    let objects;
    try {
      let found = detectObjects({ data: det.data, width: det.info.width, height: det.info.height, channels: 3 }, { single: !sheetDef });
      // Slice A2: poses in a row whose tails overlap (four story animals) are found as fewer
      // objects: then the row is cut at its emptiest columns.
      if (sheetDef?.split === 'columns' && found.objects.length !== sheetDef.names.length) {
        const { width: dw, height: dh } = det.info;
        const lab = labPlanes(det.data, dw, dh, 3);
        const bg = borderLab(lab, dw, dh);
        const mask = new Uint8Array(dw * dh);
        for (let i = 0; i < dw * dh; i++) mask[i] = deltaE([lab.L[i], lab.a[i], lab.b[i]], bg) > GRID.strongDelta ? 1 : 0;
        const boxes = splitColumns(mask, dw, dh, sheetDef.names.length);
        const cells = boxes.map((b, k) => {
          const left = k === 0 ? 0 : Math.round((boxes[k - 1][0] + boxes[k - 1][2] + b[0]) / 2);
          const right = k === boxes.length - 1 ? dw : Math.round((b[0] + b[2] + boxes[k + 1][0]) / 2);
          return { x: left, y: 0, w: right - left, h: dh };
        });
        found = { objects: boxes.map((box, k) => ({ box, cell: cells[k], row: 0 })), cells, gutters: false };
      }
      objects = sheetDef ? nameObjects(sheetDef.sheet, found.objects, sheetDef) : found.objects.map((o) => ({ ...o, name: group[0].name, index: 0 }));
      if (!sheetDef && objects.length !== 1) throw new Error(`${source}: found no object`);
      console.log(`${source} (${format}, ${meta.width}x${meta.height}): ${found.objects.length} object(s)${found.gutters ? `, ${found.cells.length} cells` : ''}`);
      if (sheetDef) {
        // What the review page draws over the sheet: cells and numbered boxes, extras included.
        const k = 1 / detScale;
        sheetsInfo.set(sheetDef.sheet, {
          sheet: sheetDef.sheet, source, format, size: [meta.width, meta.height], gutters: found.gutters, layout: sheetDef.layout ?? '3x3',
          cells: found.cells.map((c) => scaleBox([c.x, c.y, c.w, c.h], k)),
          objects: found.objects.map((o, i) => ({ slot: i, name: objects.find((x) => x.index === i)?.name ?? null, box: scaleBox(o.box, k) })),
        });
      }
    } catch (err) { failures.push(err.message); continue; }

    const s = 1 / detScale;
    for (const a of wanted) {
      const obj = objects.find((o) => o.name === a.name);
      const cell = obj.cell ? scaleBox([obj.cell.x, obj.cell.y, obj.cell.w, obj.cell.h], s) : [0, 0, meta.width, meta.height];
      const limit = [Math.max(0, cell[0]), Math.max(0, cell[1]), Math.min(meta.width, cell[0] + cell[2]) - Math.max(0, cell[0]), Math.min(meta.height, cell[1] + cell[3]) - Math.max(0, cell[1])];
      // White clay on cream is found by its shadow: then the list says where it is (`at`).
      const srcBox = a.options.at ?? scaleBox(obj.box, s);
      const crop = padBox(srcBox, PAD, limit);
      const key = keyOf(a, a.options.patch ? [crop, PATCH_SHA] : crop);
      const prev = prevBy.get(a.name);
      if (!force && prev?.key === key && shippedAsBuilt(prev, a.file)) { results.set(a.name, stamped(prev)); continue; }

      const cut = await cutOut({ bytes, crop, workLong: a.px * WORK, session: await model(), options: a.options, color: a.color });
      let { rgba, h: wh } = cut;
      const { w: ww, workScale, report, color: colorCheck } = cut;
      // The little lessons: a part the model dropped, a loop it filled, a neighbour's piece.
      if (a.options.patch) {
        const lab = labPlanes(cut.rgb, ww, wh, 3);
        rgba = patchCutout({ rgba, rgb: cut.rgb, lab, w: ww, h: wh, bg: borderLab(lab, ww, wh), box: cut.box }, a.options.patch);
        cut.box = boxOfAlpha(rgba, ww, wh);
      }
      // Slice A2: a soft contact shadow under the feet (the lion on honey floors).
      if (a.options.contactShadow) {
        const sh = addContactShadow(rgba, ww, wh);
        rgba = sh.rgba; wh = sh.h; cut.box = boxOfAlpha(rgba, ww, wh);
      }
      if (colorCheck && (colorCheck.distance === null || colorCheck.distance > VARIANT_TOLERANCE)) {
        failures.push(`${a.name}: body colour ${colorCheck.after} is ${colorCheck.distance} from ${a.color} (limit ${VARIANT_TOLERANCE})`);
      }
      const tb = cut.box;
      if (!tb) { failures.push(`${a.name}: the cut-out came out empty`); continue; }
      const fit = fitLong(tb[2], tb[3], a.px);
      const trimmed = await sharp(Buffer.from(rgba.buffer), { raw: { width: ww, height: wh, channels: 4 } })
        .extract({ left: tb[0], top: tb[1], width: tb[2], height: tb[3] })
        .resize(fit.width, fit.height, { kernel: 'lanczos3' }).raw().toBuffer();
      const enc = await encode(trimmed, { width: fit.width, height: fit.height, channels: 4 }, a.kb);
      if (!enc) { failures.push(`${a.name}: over its ${a.kb} KB budget even at the lowest quality`); continue; }
      mkdirSync(path.dirname(path.join(ROOT, a.file)), { recursive: true });
      writeFileSync(path.join(ROOT, a.file), enc.buf);
      // Where the cut-out came from, in source pixels (for the review page).
      const inv = 1 / workScale;
      const box = [Math.round(crop[0] + tb[0] * inv), Math.round(crop[1] + tb[1] * inv), Math.round(tb[2] * inv), Math.round(tb[3] * inv)];
      results.set(a.name, entry(a, { key, format, meta, width: fit.width, height: fit.height, bytes: enc.buf.length, quality: enc.quality, box, cell: obj.cell ? cell : null, slot: obj.index, matte: report, color: colorCheck }));
      console.log(`  ${a.name}: ${fit.width}x${fit.height}, ${kb(enc.buf.length)} KB${colorCheck ? `, colour ${colorCheck.after} (${colorCheck.distance} from ${a.color})` : ''}`);
    }
  }

  // Keep entries for assets not processed this run (--only), drop ones no longer listed.
  const all = assets.map((a) => results.get(a.name) ?? prevBy.get(a.name)).filter(Boolean);
  const discarded = SHEETS.filter((s) => s.extra?.length).map((s) => ({ sheet: `${s.sheet}.png.jpg`, slots: s.extra, why: s.sheet === 'jugnu-parts' ? 'the glow is drawn in code' : 'not in the list (known extra)' }));
  const totalsAll = totals(all);
  const build = {
    note: 'Written by `npm run art` (tools/art.js) from data/art-assets.js. Do not edit by hand. Not published.',
    model: { name: MODEL.name, url: MODEL.url, sha256: MODEL.sha256, license: MODEL.license },
    pipeline: PIPELINE_VERSION,
    totals: totalsAll,
    discarded,
    sheets: SHEETS.map((x) => sheetsInfo.get(x.sheet)).filter(Boolean),
    assets: all,
  };
  const manifest = {
    note: 'App-ready art (Slices A1 and A2). Written by `npm run art` from data/art-assets.js; do not edit by hand.',
    totalBytes: totalsAll.bytes,
    assets: all.map((a) => ({ name: a.name, file: a.file, category: a.category, source: a.source, sourceSha: a.sourceSha, fileSha: a.fileSha, width: a.width, height: a.height, bytes: a.bytes, ...(a.focal ? { focal: a.focal } : {}), ...(a.board ? { surface: a.board.surface, frame: a.board.frame } : {}) })),
  };
  mkdirSync(path.dirname(MANIFEST), { recursive: true });
  writeFileSync(BUILD, `${JSON.stringify(build, null, 1)}\n`);
  writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 1)}\n`);
  writeFileSync(REPORT, report(all, totalsAll));
  writeFileSync(BOARDS_JS, boardsModule(all));
  writeExploreFiles(); // PR K: data/explore/files.js, the landmark pictures that are there
  console.log(`\n${all.length} assets, ${kb(totalsAll.bytes)} KB in all (${(totalsAll.bytes / 1048576).toFixed(2)} MB).`);
  if (failures.length) {
    console.error(`\n${failures.length} problem(s):\n- ${failures.join('\n- ')}`);
    process.exitCode = 1;
  }
}

// A box given as shares of the picture -> px.
const boxPx = ([x, y, w, h], meta) => [Math.round(x * meta.width), Math.round(y * meta.height), Math.round(w * meta.width), Math.round(h * meta.height)];

// The trimmed box of an RGBA picture's opaque pixels.
function boxOfAlpha(rgba, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (rgba[(y * w + x) * 4 + 3] > 0) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

// The classroom wall's colour, from room-learn.
let wallMemo = null;
async function wallColor() {
  if (wallMemo) return wallMemo;
  const { data, info } = await sharp(path.join(INCOMING, WALL.source)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  wallMemo = medianColor(data, info.width, boxPx(WALL.box, info));
  return wallMemo;
}

// Slice A2: one brightness lift for both explore rooms (LIFT), worked out on small copies.
async function roomLift() {
  const small = async (name) => {
    const a = artAssets().find((x) => x.name === name);
    return (await sharp(path.join(INCOMING, a.source)).resize(480).removeAlpha().raw().toBuffer());
  };
  const rooms = await Promise.all(LIFT.rooms.map(small));
  const target = meanLuma(await small(LIFT.matchTo));
  const avg = (l) => rooms.reduce((s, r) => s + meanLuma(applyTable(r, liftTable(l))), 0) / rooms.length;
  const full = liftFor(avg, target);
  const lift = Math.min(full, LIFT.most);
  return { lift, full, capped: full > LIFT.most, target, before: rooms.map((r) => meanLuma(r)), after: rooms.map((r) => meanLuma(applyTable(r, liftTable(lift)))) };
}

// data/boards.js: the boards' pictures and their measured writing surfaces, for src/board.js.
function boardsModule(all) {
  const boards = {};
  let wall = null;
  for (const b of BOARDS) {
    const a = all.find((x) => x.name === b.name);
    if (!a?.board) continue;
    boards[b.name.replace('board-', '')] = { file: a.file, width: a.width, height: a.height, surface: a.board.surface, frame: a.board.frame };
    wall = a.board.wall;
  }
  const swatches = Object.fromEntries(all.filter((a) => a.category === 'swatch').map((a) => [a.name.replace('swatch-', ''), a.file]));
  return [
    '// data/boards.js — written by `npm run art` (tools/art.js, Slice A2). Do not edit by hand.',
    '// The practice pages\' clay boards: each picture, its size, and, as shares of',
    '// the picture ([x, y, w, h]), the writing surface (measured inside the frame)',
    '// and the frame round it. WALL: the classroom wall in room-learn, the colour',
    '// round a board. SWATCHES: the clay swatches (the middle 80% of each).',
    '',
    `export const BOARD_ART = ${JSON.stringify(boards, null, 2)};`,
    '',
    `export const WALL = ${JSON.stringify(wall)};`,
    '',
    `export const SWATCHES = ${JSON.stringify(swatches, null, 2)};`,
    '',
  ].join('\n');
}

// Each entry records the checksum of its raw file in art/incoming (sourceSha)
// and of the WebP it wrote (fileSha), and both go in the manifest:
// tests/art-assets.test.js checks that every shipped picture is the one built
// from today's master, so an old design cannot silently stay shipped.
let currentSourceSha = null;
// A shipped file counts as built only if it is the very file the pipeline wrote.
function shippedAsBuilt(prev, file) {
  const full = path.join(ROOT, file);
  if (!existsSync(full)) return false;
  return !prev.fileSha || prev.fileSha === sha(readFileSync(full));
}
const stamped = (prev) => ({ ...prev, sourceSha: currentSourceSha, fileSha: prev.fileSha ?? sha(readFileSync(path.join(ROOT, prev.file))) });

function entry(a, r) {
  return {
    name: a.name, file: a.file, category: a.category, source: a.source, sourceSha: currentSourceSha, fileSha: sha(readFileSync(path.join(ROOT, a.file))), sourceFormat: r.format,
    sourceSize: [r.meta.width, r.meta.height], box: r.box, ...(r.cell ? { cell: r.cell } : {}), ...(r.slot !== undefined ? { slot: r.slot } : {}),
    width: r.width, height: r.height, bytes: r.bytes, budgetKB: a.kb, quality: r.quality, css: a.css,
    usedIn: a.usedIn, ...(a.focal ? { focal: a.focal } : {}), ...(r.board ? { board: r.board } : {}), ...(r.lift ? { lift: { lift: r.lift.lift, full: r.lift.full, target: Math.round(r.lift.target) } } : {}), ...(r.color ? { color: r.color } : {}), ...(r.matte ? { matte: r.matte } : {}), key: r.key,
  };
}

function totals(all) {
  const byCategory = {};
  for (const a of all) { const c = (byCategory[a.category] ??= { count: 0, bytes: 0 }); c.count++; c.bytes += a.bytes; }
  return { count: all.length, bytes: all.reduce((s, a) => s + a.bytes, 0), byCategory };
}

function report(all, t) {
  const lines = [
    '# Art size report',
    '',
    'Written by `npm run art` (Slice A1). Sizes of the app-ready files in `assets/art/`.',
    '',
    `**Total: ${all.length} files, ${(t.bytes / 1048576).toFixed(2)} MB** (${kb(t.bytes)} KB).`,
    '',
    `Over 200 KB: ${all.filter((a) => a.bytes > 200 * 1024).map((a) => `${a.name} (${kb(a.bytes)} KB)`).join(', ') || 'none'}.`,
    '',
    '| Category | Files | Size | Display (CSS px) | File (px) | Budget each |',
    '|---|---:|---:|---:|---:|---:|',
    ...Object.entries(t.byCategory).map(([c, v]) => `| ${c} | ${v.count} | ${kb(v.bytes)} KB | ${CATEGORIES[c].css} | ${CATEGORIES[c].px} | ${CATEGORIES[c].kb} KB |`),
    '',
    '## Every asset',
    '',
    '| Asset | Category | Size | Pixels | WebP quality | Source |',
    '|---|---|---:|---:|---:|---|',
    ...all.map((a) => `| ${a.name} | ${a.category} | ${kb(a.bytes)} KB | ${a.width}x${a.height} | ${a.quality} | ${a.source}${a.slot !== undefined ? ` #${a.slot + 1}` : ''} |`),
    '',
    '## Raw files not processed yet (`NOT_YET` in `data/art-assets.js`)',
    '',
    ...Object.entries(NOT_YET).map(([f, why]) => `- ${f}: ${why}`),
    '',
  ];
  return lines.join('\n');
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
