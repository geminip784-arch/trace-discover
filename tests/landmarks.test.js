// Run: node --test tests/landmarks.test.js
// PR K: Explore's landmark tiles: cut whole out of their grids (tools/art/landmarks.js),
// and every landmark in the facts document has its tile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { artAssets, LANDMARK_GRIDS, LANDMARK_LOOK, NOT_YET } from '../data/art-assets.js';
import { findTiles, fitWall, squareOf, squareTile, chromaGain, TILES } from '../tools/art/landmarks.js';
import { hexToRgb } from '../tools/art/color.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const build = JSON.parse(fs.readFileSync(path.join(ROOT, 'art/art-build.json'), 'utf8'));

// A made-up grid: blue tiles with a shadow at their right and foot, on a wall that darkens to the right.
const W = 800, H = 440;
const TILE_AT = [[30, 120, 160, 200], [210, 120, 160, 200], [420, 120, 160, 200], [610, 120, 160, 200]];
const lightAt = (x) => 1 - 0.12 * (x / W);
function grid() {
  const data = new Uint8Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const tile = TILE_AT.some(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h);
    const shade = TILE_AT.some(([a, b, w, h]) => x >= a + 6 && x < a + w + 6 && y >= b + 6 && y < b + h + 6);
    const c = tile ? [70, 130, 200] : [250, 238, 214].map((v) => v * lightAt(x) * (shade ? 0.8 : 1));
    data.set(c.map(Math.round), (y * W + x) * 3);
  }
  return { data, width: W, height: H };
}

test('the tiles of a grid are found left to right, whole', () => {
  const boxes = findTiles(grid());
  assert.equal(boxes.length, 4);
  boxes.forEach(([x, y, w, h], i) => {
    const [a, b, c, d] = TILE_AT[i];
    assert.ok(x <= a && y <= b && x + w >= a + c && y + h >= b + d, `tile ${i + 1} is cropped: ${[x, y, w, h]}`);
    assert.ok(x >= a - 8 && y >= b - 8 && x + w <= a + c + 12 && y + h <= b + d + 12, `tile ${i + 1} is loose: ${[x, y, w, h]}`);
  });
});

test('a tile stands whole in its square, on the one wall colour, with its shadow and without its neighbours', () => {
  const g = grid();
  const boxes = findTiles(g);
  const at = fitWall(g, boxes);
  const box = boxes[1];
  const sq = squareOf(box);
  assert.ok(sq.side >= Math.max(box[2], box[3]) * (1 + 2 * TILES.margin));
  const win = { width: sq.side, height: sq.side, x: 0, y: 0, data: new Uint8Array(sq.side * sq.side * 3) };
  for (let y = 0; y < sq.side; y++) for (let x = 0; x < sq.side; x++) for (let c = 0; c < 3; c++) win.data[(y * sq.side + x) * 3 + c] = g.data[((sq.y + y) * W + sq.x + x) * 3 + c];
  const out = squareTile(win, sq.side, {
    at: (x, y) => at((sq.x + x) / W, (sq.y + y) / H), box: [box[0] - sq.x, box[1] - sq.y, box[2], box[3]],
    next: [boxes[0][0] + boxes[0][2] - sq.x, boxes[2][0] - sq.x], wall: LANDMARK_LOOK.wall,
  });
  const px = (x, y) => [...out.subarray(((y - sq.y) * sq.side + x - sq.x) * 3, ((y - sq.y) * sq.side + x - sq.x) * 3 + 3)];
  const cream = hexToRgb(LANDMARK_LOOK.wall);
  for (let i = 0; i < sq.side; i++) for (const p of [[sq.x + i, sq.y], [sq.x + i, sq.y + sq.side - 1], [sq.x, sq.y + i], [sq.x + sq.side - 1, sq.y + i]]) assert.deepEqual(px(...p), cream, `edge ${p}`);
  const blue = ([r, , b]) => b - r > 60;
  const [a, b, w, h] = TILE_AT[1];
  for (let y = b; y < b + h; y += 3) for (const x of [a, a + w - 1]) assert.ok(blue(px(x, y)), `the tile's own edge at ${x},${y}: ${px(x, y)}`);
  for (let y = sq.y; y < sq.y + sq.side; y += 3) for (let x = sq.x; x < sq.x + sq.side; x++) if (x < a || x >= a + w) assert.ok(!blue(px(x, y)), `a neighbour shows at ${x},${y}`);
  assert.ok(px(a + 60, b + h + 3)[0] < cream[0] - 20, 'the shadow under the tile is kept');
});

test('a grid\'s colours are only gently evened out', () => {
  assert.equal(chromaGain(null, 0.04), 1);
  assert.equal(chromaGain(0.04, 0.04), 1);
  assert.deepEqual([chromaGain(0.01, 0.04), chromaGain(0.4, 0.04)], [TILES.gain[1], TILES.gain[0]]);
});

test('every landmark in the facts document has its tile, and no tile is without a landmark', () => {
  const facts = fs.readFileSync(path.join(ROOT, 'docs/explore-facts-pakistan.md'), 'utf8').split('**Kept for later')[0];
  const ids = [...facts.matchAll(/^\| (pk-[a-z0-9]+)-1 \|/gm)].map((m) => m[1]);
  assert.equal(ids.length, 24);
  const tiles = artAssets().filter((a) => a.category === 'landmark');
  assert.deepEqual(tiles.map((a) => a.name).sort(), [...ids].sort());
  for (const a of tiles) {
    const b = build.assets.find((x) => x.name === a.name);
    assert.deepEqual([b.width, b.height, b.slot, b.source], [800, 800, a.index, a.source], a.name);
  }
});

test('the grids left out say why: Shandur\'s, the holy places, and the other countries', () => {
  assert.equal(NOT_YET['landmarks-pk-kpk.jpg'], 'replaced by landmarks-pk-kpk-2.jpg (Shandur dropped)');
  assert.match(NOT_YET['landmarks-saudi-holy.jpg'], /waiting for the scholar/);
  assert.equal(NOT_YET['landmarks-egypt.jpg'], 'waiting for approved facts');
  assert.ok(LANDMARK_GRIDS.every((g) => g.source.startsWith('landmarks-pk-') && !NOT_YET[g.source]));
});
