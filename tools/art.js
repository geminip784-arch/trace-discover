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
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { artAssets, SHEETS, MODEL, CATEGORIES, VARIANT_TOLERANCE } from '../data/art-assets.js';
import { detectObjects, nameObjects } from './art/grid.js';
import { sniffFormat, baseName, padBox, scaleBox, fitLong, QUALITY_STEPS } from './art/fit.js';
import { loadModel } from './art/model.js';
import { cutOut } from './art/cutout.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const INCOMING = path.join(ROOT, 'art/incoming');
// The app's lean list (published) and the full build record (cache keys,
// boxes, clean-up reports, sheet layouts: for the pipeline and art-review.html only).
const MANIFEST = path.join(ROOT, 'assets/art/manifest.json');
const BUILD = path.join(ROOT, 'art/art-build.json');
const REPORT = path.join(ROOT, 'docs/art-size-report.md');
// The pipeline's own code is part of every asset's cache key, so a change to
// it makes everything again. Bump PIPELINE_VERSION to force that by hand.
const PIPELINE_VERSION = 1;
const DETECT_LONG = 1376;      // sheets are searched for objects at this width
const PAD = 0.06;              // margin around an object before cutting (share of its size)
const WORK = 1.5;              // cut-outs are matted at up to 1.5x their output size

sharp.cache(false);
const args = process.argv.slice(2);
const force = args.includes('--force');
const onlyArg = args.find((a) => a.startsWith('--only'));
const only = onlyArg ? new Set((onlyArg.includes('=') ? onlyArg.split('=')[1] : args[args.indexOf(onlyArg) + 1]).split(',')) : null;

const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const CODE_SHA = sha(['art/grid.js', 'art/matte.js', 'art/color.js', 'art/fit.js', 'art/model.js', 'art/cutout.js']
  .map((f) => readFileSync(path.join(ROOT, 'tools', f))).join('\n'));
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

  // Group the assets by their source file.
  const bySource = new Map();
  for (const a of assets) { if (!bySource.has(a.source)) bySource.set(a.source, []); bySource.get(a.source).push(a); }

  for (const [source, group] of bySource) {
    const file = path.join(INCOMING, source);
    const bytes = readFileSync(file);
    const format = sniffFormat(bytes);
    if (format === 'unknown') { failures.push(`${source}: not an image`); continue; }
    if (baseName(source) !== (group[0].sheet ?? group[0].name)) { failures.push(`${source}: name does not match its list entry`); continue; }
    const sourceSha = sha(bytes);
    const meta = await sharp(bytes).metadata();
    const wanted = group.filter((a) => !only || only.has(a.name));
    const keyOf = (a, extra) => sha(JSON.stringify([PIPELINE_VERSION, CODE_SHA, sourceSha, a.name, a.index, a.px, a.kb, a.color, a.options, a.focal, extra]));

    // Scenes: whole picture, 16:9 at 1920 x 1080 (the swap slice crops on screen).
    if (group[0].category === 'scene') {
      for (const a of wanted) {
        const key = keyOf(a, null);
        const prev = prevBy.get(a.name);
        if (!force && prev?.key === key && existsSync(path.join(ROOT, a.file))) { results.set(a.name, prev); continue; }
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
      const found = detectObjects({ data: det.data, width: det.info.width, height: det.info.height, channels: 3 }, { single: !sheetDef });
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
      const srcBox = scaleBox(obj.box, s);
      const crop = padBox(srcBox, PAD, limit);
      const key = keyOf(a, crop);
      const prev = prevBy.get(a.name);
      if (!force && prev?.key === key && existsSync(path.join(ROOT, a.file))) { results.set(a.name, prev); continue; }

      const cut = await cutOut({ bytes, crop, workLong: a.px * WORK, session: await model(), options: a.options, color: a.color });
      const { rgba, w: ww, h: wh, workScale, report, color: colorCheck } = cut;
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
    note: 'App-ready art (Slice A1). Written by `npm run art` from data/art-assets.js; do not edit by hand.',
    totalBytes: totalsAll.bytes,
    assets: all.map((a) => ({ name: a.name, file: a.file, category: a.category, width: a.width, height: a.height, bytes: a.bytes, ...(a.focal ? { focal: a.focal } : {}) })),
  };
  mkdirSync(path.dirname(MANIFEST), { recursive: true });
  writeFileSync(BUILD, `${JSON.stringify(build, null, 1)}\n`);
  writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 1)}\n`);
  writeFileSync(REPORT, report(all, totalsAll));
  console.log(`\n${all.length} assets, ${kb(totalsAll.bytes)} KB in all (${(totalsAll.bytes / 1048576).toFixed(2)} MB).`);
  if (failures.length) {
    console.error(`\n${failures.length} problem(s):\n- ${failures.join('\n- ')}`);
    process.exitCode = 1;
  }
}

function entry(a, r) {
  return {
    name: a.name, file: a.file, category: a.category, source: a.source, sourceFormat: r.format,
    sourceSize: [r.meta.width, r.meta.height], box: r.box, ...(r.cell ? { cell: r.cell } : {}), ...(r.slot !== undefined ? { slot: r.slot } : {}),
    width: r.width, height: r.height, bytes: r.bytes, budgetKB: a.kb, quality: r.quality, css: a.css,
    usedIn: a.usedIn, ...(a.focal ? { focal: a.focal } : {}), ...(r.color ? { color: r.color } : {}), ...(r.matte ? { matte: r.matte } : {}), key: r.key,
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
  ];
  return lines.join('\n');
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
