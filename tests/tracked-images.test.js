// Run: node --test tests/tracked-images.test.js
// Slice A1: pictures may only be committed where they belong. The school
// workbook photos must never be committed: anything outside these folders fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

// Slice A2: raw art may be named "x.png.jpg" or "x.jpg".
// The mock-ups the overhaul is built to (docs/mockups/, a JPEG the parent uploads) are allowed too.
const ALLOWED = [/^art\/incoming\/[^/]+\.jpg$/, /^assets\//, /^docs\/screenshots\//, /^docs\/mockups\/[^/]+\.jpg$/];

test('images are committed only as raw art, app assets or screenshots', () => {
  let files;
  try { files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' }).split('\n'); }
  catch { return; } // not a git checkout (the published site): nothing to check
  const images = files.filter((f) => /\.(png|jpe?g|webp|gif|heic|bmp|tiff?|svg)$/i.test(f));
  assert.deepEqual(images.filter((f) => !ALLOWED.some((re) => re.test(f))), []);
});
