// tools/art/model.js — runs the cut-out model on this machine (Slice A1).
// IS-Net "general use" (Apache-2.0), an ONNX file downloaded once by
// `npm run art:setup` into ~/.cache/little-lanterns/models (or $ART_MODEL_DIR).
// Offline and free at run time. Uses the dev-only packages sharp and
// onnxruntime-node; never loaded by the app or by `npm test`.

import { createHash } from 'node:crypto';
import { createReadStream, existsSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import ort from 'onnxruntime-node';
import { MODEL } from '../../data/art-assets.js';

export const MODEL_DIR = process.env.ART_MODEL_DIR || path.join(os.homedir(), '.cache', 'little-lanterns', 'models');
export const MODEL_PATH = path.join(MODEL_DIR, MODEL.file);

export async function fileSha256(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

// Open the model after checking it is the exact file recorded in data/art-assets.js.
export async function loadModel() {
  if (!existsSync(MODEL_PATH)) throw new Error(`The cut-out model is missing (${MODEL_PATH}). Run: npm run art:setup`);
  if (statSync(MODEL_PATH).size !== MODEL.bytes || (await fileSha256(MODEL_PATH)) !== MODEL.sha256) {
    throw new Error(`The model file at ${MODEL_PATH} is not the recorded one (size or fingerprint differ). Delete it and run: npm run art:setup`);
  }
  const threads = Math.max(1, Math.min(8, os.cpus().length));
  return ort.InferenceSession.create(MODEL_PATH, { intraOpNumThreads: threads, graphOptimizationLevel: 'all' });
}

// The model's 0..1 object value for each pixel of an RGB crop (w x h).
// The crop is padded to a square with the background colour first, so
// nothing is squashed on the way to the model's 1024 x 1024 input.
export async function predictAlpha(session, rgb, w, h, bgRgb) {
  const N = MODEL.size;
  const S = Math.max(w, h);
  const ox = Math.floor((S - w) / 2), oy = Math.floor((S - h) / 2);
  const square = Buffer.alloc(S * S * 3);
  for (let i = 0; i < S * S; i++) { square[i * 3] = bgRgb[0]; square[i * 3 + 1] = bgRgb[1]; square[i * 3 + 2] = bgRgb[2]; }
  const src = Buffer.isBuffer(rgb) ? rgb : Buffer.from(rgb.buffer, rgb.byteOffset, rgb.byteLength);
  for (let y = 0; y < h; y++) src.copy(square, ((y + oy) * S + ox) * 3, y * w * 3, (y + 1) * w * 3);
  const input = await sharp(square, { raw: { width: S, height: S, channels: 3 } }).resize(N, N, { kernel: 'lanczos3' }).raw().toBuffer();
  const t = new Float32Array(3 * N * N);
  for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) t[c * N * N + i] = input[i * 3 + c] / 255 - 0.5;
  const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, N, N]) });
  const pred = out[session.outputNames[0]].data;
  let mi = Infinity, ma = -Infinity;
  for (const v of pred) { if (v < mi) mi = v; if (v > ma) ma = v; }
  const span = ma - mi || 1;
  const small = Buffer.alloc(N * N);
  for (let i = 0; i < N * N; i++) small[i] = Math.round(((pred[i] - mi) / span) * 255);
  const big = await sharp(small, { raw: { width: N, height: N, channels: 1 } })
    .resize(S, S, { kernel: 'lanczos3' }).extract({ left: ox, top: oy, width: w, height: h }).extractChannel(0).raw().toBuffer();
  const alpha = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) alpha[i] = big[i] / 255;
  return alpha;
}
