// tools/art-setup.js — `npm run art:setup`: download the cut-out model once (Slice A1).
// Saves IS-Net (general use) and its licence into ~/.cache/little-lanterns/models
// (or $ART_MODEL_DIR), outside the repo. Checks that the licence is Apache-2.0
// and that the model's size and SHA-256 fingerprint match data/art-assets.js.
// After this, `npm run art` runs fully offline.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { MODEL } from '../data/art-assets.js';
import { MODEL_DIR, MODEL_PATH, fileSha256 } from './art/model.js';

const LICENSE_PATH = path.join(MODEL_DIR, 'DIS-LICENSE.md');

// Download with Node's fetch; if that fails (a proxy, an old Node), with curl.
async function download(url, file) {
  const tmp = `${file}.part`;
  try {
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    writeFileSync(tmp, Buffer.from(await res.arrayBuffer()));
  } catch (err) {
    console.log(`  fetch failed (${err.message}); trying curl`);
    execFileSync('curl', ['-fsSL', '--retry', '3', '-o', tmp, url], { stdio: 'inherit' });
  }
  renameSync(tmp, file);
}

async function main() {
  mkdirSync(MODEL_DIR, { recursive: true });
  console.log(`Model folder: ${MODEL_DIR}`);

  if (!existsSync(LICENSE_PATH)) { console.log('Downloading the licence...'); await download(MODEL.licenseUrl, LICENSE_PATH); }
  const licence = readFileSync(LICENSE_PATH, 'utf8');
  if (!/Apache License/.test(licence) || !/Version 2\.0/.test(licence)) {
    throw new Error(`The licence at ${MODEL.licenseUrl} no longer says Apache License 2.0. Stop and check before using the model.`);
  }
  console.log(`Licence: Apache License 2.0 (${MODEL.licenseUrl})`);

  if (existsSync(MODEL_PATH) && statSync(MODEL_PATH).size === MODEL.bytes && (await fileSha256(MODEL_PATH)) === MODEL.sha256) {
    console.log(`Model already here and checked: ${MODEL.file}`);
    return;
  }
  console.log(`Downloading ${MODEL.file} (${Math.round(MODEL.bytes / 1048576)} MB) from ${MODEL.url} ...`);
  await download(MODEL.url, MODEL_PATH);
  const got = await fileSha256(MODEL_PATH);
  if (got !== MODEL.sha256) throw new Error(`Fingerprint mismatch: got ${got}, expected ${MODEL.sha256}. The file was not what we recorded; do not use it.`);
  console.log(`Model saved and checked (SHA-256 ${got.slice(0, 16)}...). You can now run: npm run art`);
}

main().catch((err) => { console.error(err.message); process.exitCode = 1; });
