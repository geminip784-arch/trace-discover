// Run: node --test tests/drawing.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PICTURES, LEVEL_PICTURES, PAIRS, CRAYONS, pictureSVG, previewSVG, crayonSVG } from '../data/drawings.js';
import {
  LEVELS, DOT_REACH_PX, DOT_REACH_SHARE, DOT_REACH_MIN, dotReach, wayBetween, levelPictures, findPicture, pictureId, dotsFor, boxesFor, placeDots, reachUnits,
  startDots, nextDot, startsAtDot, stepDots, HINT_FIRST_MS, HINT_EVERY_MS, HINT_MAX, hintAt, startIdle, tickIdle,
  reachedIdle, levelOpen, UNLOCK_AFTER, rainbowColor, drawLogEntry, LEVEL1_DOTS, MAX_DOTS, fitPicture, nearView, boundsOf,
} from '../src/drawing.js';
import { navigate } from '../src/session.js';
import { boardFit, BOARD } from '../src/games.js';
import { paperPlace } from '../src/board.js';
import { canvasSize, replay } from '../src/strokes.js';

const SCREENS = [[1280, 626], [1280, 800], [640, 626]];

// ---- the pictures ----

test('six pictures at levels 1 and 2, four pairs at level 3, and no drawing in two places', () => {
  assert.deepEqual(LEVEL_PICTURES[1], ['house', 'sun', 'fish', 'car', 'cat', 'tree']);
  assert.deepEqual([1, 2, 3].map((l) => levelPictures(l).length), [6, 6, 4]);
  assert.ok(PAIRS.every((p) => p.things.length === 2 && p.id === p.things.join('-')));
  const things = LEVELS.flatMap((l) => levelPictures(l).flatMap((p) => p.things));
  assert.equal(new Set(things).size, things.length, 'every drawing is in one level, once');
  assert.deepEqual([...things].sort(), Object.keys(PICTURES).sort(), 'and every drawing is used');
  assert.equal(findPicture(3, 'castle-dragon').things.join(), 'castle,dragon');
  assert.equal(findPicture(1, 'castle'), null);
  assert.equal(findPicture(2, 'house'), null);
  assert.equal(pictureId(2, 'boat'), 'L2:boat');
});

test('the screens open every picture the menu shows, and no other', () => {
  const drawing = { screen: 'drawing' };
  for (const level of LEVELS) for (const { id } of levelPictures(level)) {
    assert.deepEqual(navigate(drawing, { type: 'openPicture', level, picture: id }), { screen: 'dots', level, picture: id });
  }
  assert.equal(navigate(drawing, { type: 'openPicture', level: 2, picture: 'house' }), drawing);
});

test('a harder level has harder drawings: more dots in each, but no two of them crowded', () => {
  const counts = (level) => levelPictures(level).flatMap((p) => p.things.map((t) => dotsFor(t).length));
  assert.ok(Math.min(...counts(1)) >= LEVEL1_DOTS[0] && Math.max(...counts(1)) <= LEVEL1_DOTS[1]);
  assert.ok(Math.min(...counts(2)) > Math.max(...counts(1)) && Math.max(...counts(3)) <= MAX_DOTS);
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  assert.ok(mean(counts(3)) > mean(counts(2)));
  for (const level of [2, 3]) for (const { things } of levelPictures(level)) for (const t of things) {
    const dots = dotsFor(t);
    dots.forEach((a, i) => dots.slice(i + 1).forEach((b, k) => {
      assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= 12, `${t}: dots ${i + 1} and ${i + k + 2}`);
    }));
  }
});

test('a child who finished three of the old level 2 pictures keeps level 3 open', () => {
  assert.equal(levelOpen(3, ['L1:house', 'L1:sun', 'L1:car', 'L2:house', 'L2:sun', 'L2:car']), true);
});

test('the house: 7 dots in the order asked, then back to dot 1', () => {
  const [bl, lw, lr, peak, rr, rw, br] = dotsFor('house');
  assert.equal(dotsFor('house').length, 7);
  assert.ok(bl[1] > lw[1] && bl[0] === lw[0], '1 bottom left, 2 straight above it: the top of the left wall');
  assert.ok(lr[0] < lw[0] && lr[1] === lw[1], '3 the left roof edge, out past the wall');
  assert.ok(peak[1] < lr[1] && peak[0] === 50, '4 the roof peak');
  assert.ok(rr[0] > rw[0] && rr[1] === rw[1], '5 the right roof edge, 6 the top of the right wall');
  assert.ok(br[0] === rw[0] && br[1] === bl[1], '7 bottom right, level with dot 1');
});

test('every dot sits inside the board and inside its picture box', () => {
  for (const level of LEVELS) {
    for (const p of levelPictures(level)) {
      p.things.forEach((t, k) => {
        const box = boxesFor(p.things)[k];
        for (const [x, y] of placeDots(dotsFor(t), box)) {
          assert.ok(x >= box.x && x <= box.x + box.size && y >= box.y && y <= box.y + box.size);
          assert.ok(x >= 0 && x <= BOARD.w && y >= 0 && y <= BOARD.h);
        }
      });
    }
  }
});

test('two dots in a row are always farther apart than the reach (so a touch never reaches the next dot by itself)', () => {
  for (const [w, h] of SCREENS.slice(0, 2)) {
    const { s } = boardFit(w, h);
    for (const level of LEVELS) {
      for (const p of levelPictures(level)) {
        p.things.forEach((t, k) => {
          const dots = placeDots(dotsFor(t), boxesFor(p.things)[k]);
          dots.forEach((a, i) => {
            const b = dots[(i + 1) % dots.length];
            assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) * s > DOT_REACH_PX + 4, `L${level} ${t} dots ${i + 1} and ${(i + 1) % dots.length + 1}`);
          });
        });
      }
    }
  }
});

test('every picture has its colored version, a preview and nothing from the network', () => {
  for (const id of Object.keys(PICTURES)) {
    for (const s of [pictureSVG(id), previewSVG(id)]) {
      assert.ok(s.startsWith('<svg') && s.endsWith('</svg>'));
      assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(s));
    }
  }
  // PR F (F3): the box of 12 (tests/pr-f-crayons.test.js checks the colors and their order).
  assert.equal(CRAYONS.length, 12);
  assert.ok(CRAYONS.every((c) => crayonSVG(c).startsWith('<svg')));
});

// ---- reaching dots ----

const square = [[100, 100], [400, 100], [400, 400], [100, 400]];

test('reaching a dot: within 40 px of the next dot, and no farther', () => {
  assert.equal(DOT_REACH_PX, 40);
  for (const [w, h] of SCREENS) {
    const { s } = boardFit(w, h);
    const reach = reachUnits(s);
    const state = startDots(4);
    const at = (px) => [400 - px / s, 100]; // px short of dot 2, on her screen
    assert.equal(stepDots(state, at(0), square, reach).reached, 1);
    assert.equal(stepDots(state, at(39), square, reach).reached, 1, `39 px at ${w}x${h}`);
    assert.equal(stepDots(state, at(40), square, reach).reached, 1, `40 px at ${w}x${h}`);
    assert.equal(stepDots(state, at(41), square, reach).reached, null, `41 px at ${w}x${h}`);
  }
});

// The family test (December 2026): on phones the lines cut across the dots.
const PHONES = [[932, 430], [852, 393], [852, 277], [740, 360], [667, 330], [592, 280]];
test('on every screen, phones too, her line reaches a dot only when her finger is nearer to it than to any dot before it', () => {
  for (const [w, h] of [...SCREENS, ...PHONES]) {
    const { s } = boardFit(w, h);
    for (const level of LEVELS) {
      for (const p of levelPictures(level)) {
        p.things.forEach((t, k) => {
          const dots = placeDots(dotsFor(t), boxesFor(p.things)[k]);
          let state = startDots(dots.length);
          let from = dots[0];
          for (let i = 1; i <= dots.length; i++) {
            const to = dots[i % dots.length];
            let reachedAt = null;
            for (const u of wayBetween(from, to, 3 / s)) {
              const r = stepDots(state, u, dots, dotReach(dots, nextDot(state), s));
              if (r.reached === null) continue;
              state = r.state;
              reachedAt = u;
              break;
            }
            const what = `L${level} ${t} dot ${i + 1} at ${w}x${h}`;
            assert.ok(reachedAt, `${what}: reached`);
            const d = (q) => Math.hypot(q[0] - reachedAt[0], q[1] - reachedAt[1]);
            assert.ok(d(to) <= d(dots[i - 1]) + 1e-6, `${what}: not from the dot before it`);
            from = to;
          }
          assert.equal(state.done, true);
        });
      }
    }
  }
});

test('on a phone the thing she is drawing fills the paper: every dot on it, dots in a row at least 28 px apart', () => {
  for (const [w, h] of [[932, 430], [915, 412], [852, 393], [826, 324], [740, 360], [667, 330], [640, 360], [592, 280]]) {
    const { inner } = paperPlace(w, h);
    const s = inner.w / 1280;
    const paperH = Math.round(inner.h / s);
    for (const level of LEVELS) for (const p of levelPictures(level)) {
      const { boxes } = fitPicture(boxesFor(p.things), paperH, { scene: p.things.length > 1 });
      p.things.forEach((t, k) => {
        const what = `L${level} ${t} at ${w}x${h}`;
        const dots = placeDots(dotsFor(t), boxes[k]);
        const cam = nearView(boundsOf(dots), paperH);
        assert.ok(cam.z > 1.1, `${what}: ${cam.z} times bigger`);
        for (const [x, y] of dots) { // with the ring round it (33 units)
          const [px, py] = [(x - cam.x) * cam.z, (y - cam.y) * cam.z];
          assert.ok(Math.min(px, 1280 - px, py, paperH - py) >= 33 * cam.z, `${what}: on the paper`);
        }
        dots.forEach((a, i) => {
          const b = dots[(i + 1) % dots.length];
          const gap = Math.hypot(a[0] - b[0], a[1] - b[1]) * s * cam.z;
          assert.ok(gap >= 28, `${what}: dots ${i + 1} and ${((i + 1) % dots.length) + 1} ${gap.toFixed(1)} px apart`);
        });
      });
    }
  }
});

test('her coloring is drawn from the same near view, and as before without one', () => {
  const moves = [];
  const ctx = { setTransform: (...m) => moves.push(m), clearRect() {} };
  const paper = { w: 1280, h: 640 };
  replay(ctx, [], canvasSize(0.5, 2, paper, { x: 100, y: 50, z: 2 }));
  assert.deepEqual(moves.pop(), [2, 0, 0, 2, -200, -100]);
  assert.deepEqual([canvasSize(0.5, 2, paper, { x: 100, y: 50, z: 2 }).width, canvasSize(0.5, 2, paper).width], [1280, 1280], 'no bigger canvas');
  replay(ctx, [], canvasSize(0.5, 2, paper));
  assert.deepEqual(moves.pop(), [1, 0, 0, 1, 0, 0]);
});

test('far apart dots keep the 40 px reach; close ones get a smaller one, never under 12 px or half the way', () => {
  assert.equal(dotReach(square, 1, 1), DOT_REACH_PX);
  assert.ok(Math.abs(dotReach(square, 1, 0.2) - (60 * DOT_REACH_SHARE) / 0.2) < 1e-9); // 60 px apart: 27 px
  assert.equal(dotReach(square, 1, 0.085) * 0.085, DOT_REACH_MIN); // 25.5 px apart
  assert.equal(dotReach(square, 1, 0.05) * 0.05, 7.5); // 15 px apart
});

test('a quick line passes every point between two touches', () => {
  assert.deepEqual(wayBetween([0, 0], [10, 0], 5), [[5, 0], [10, 0]]);
  assert.deepEqual(wayBetween([0, 0], [1, 0], 5), [[1, 0]]);
});

test('a line starts only at the dot she has reached', () => {
  const reach = 40;
  let state = startDots(4);
  assert.equal(startsAtDot([110, 95], square, state, reach), true);
  assert.equal(startsAtDot([400, 100], square, state, reach), false);
  state = stepDots(state, [400, 100], square, reach).state;
  assert.equal(startsAtDot([395, 110], square, state, reach), true);
  assert.equal(startsAtDot([100, 100], square, state, reach), false);
});

test('dot order: only the next dot counts; a later dot is never reached first', () => {
  const reach = 40;
  let state = startDots(4);
  assert.equal(nextDot(state), 1);
  // Straight to dot 3 (skipping dot 2): nothing.
  let r = stepDots(state, [400, 400], square, reach);
  assert.equal(r.reached, null);
  assert.equal(r.state.at, 0);
  // Several dots without lifting: 2, then 3.
  r = stepDots(state, [400, 100], square, reach);
  assert.equal(r.reached, 1);
  r = stepDots(r.state, [400, 400], square, reach);
  assert.equal(r.reached, 2);
  state = r.state;
  assert.equal(state.segments, 2);
  assert.equal(nextDot(state), 3);
});

test('closed shapes: after the last dot, the line joins back to dot 1, and that ends it', () => {
  const reach = 40;
  let state = startDots(4);
  const path = [[400, 100], [400, 400], [100, 400]];
  for (const p of path) state = stepDots(state, p, square, reach).state;
  assert.equal(state.done, false);
  assert.equal(nextDot(state), 0, 'the last line goes back to dot 1');
  const r = stepDots(state, [100, 100], square, reach);
  assert.equal(r.reached, 0);
  assert.equal(r.done, true);
  assert.equal(r.state.segments, 4);
  assert.equal(stepDots(r.state, [400, 100], square, reach).reached, null, 'nothing after the end');
  assert.equal(startsAtDot([100, 100], square, r.state, reach), false);
});

// ---- Jugnu's hint ----

test('Jugnu: at 8 s without progress, then every 15 s, at most 3 times for one dot', () => {
  assert.equal(HINT_FIRST_MS, 8000);
  assert.equal(HINT_EVERY_MS, 15000);
  assert.equal(HINT_MAX, 3);
  assert.deepEqual([0, 1, 2, 3].map(hintAt), [8000, 23000, 38000, Infinity]);
  // Tick in 250 ms steps, as the screen does, and note when he flies.
  let idle = startIdle();
  const flights = [];
  for (let t = 250; t <= 60000; t += 250) {
    const r = tickIdle(idle, 250);
    idle = r.idle;
    if (r.hint) flights.push(t);
  }
  assert.deepEqual(flights, [8000, 23000, 38000]);
});

test('Jugnu: reaching a dot starts the count again', () => {
  let idle = startIdle();
  idle = tickIdle(idle, 7900).idle;
  idle = reachedIdle();
  assert.equal(tickIdle(idle, 7900).hint, false, 'not 8 s since she reached a dot');
  let r = tickIdle(idle, 8000);
  assert.equal(r.hint, true);
  // After 3 hints, a new dot gives 3 more.
  idle = r.idle;
  idle = tickIdle(idle, 15000).idle;
  idle = tickIdle(idle, 15000).idle;
  assert.equal(idle.given, 3);
  assert.equal(tickIdle(idle, 60000).hint, false);
  r = tickIdle(reachedIdle(), 8000);
  assert.equal(r.hint, true);
});

// ---- levels ----

test('level 2 opens after 3 level 1 pictures; level 3 after 3 level 2 pictures', () => {
  assert.equal(UNLOCK_AFTER, 3);
  assert.equal(levelOpen(1, []), true);
  assert.equal(levelOpen(2, ['L1:house', 'L1:sun']), false);
  assert.equal(levelOpen(2, ['L1:house', 'L1:sun', 'L1:cat']), true);
  assert.equal(levelOpen(3, ['L1:house', 'L1:sun', 'L1:cat', 'L2:fish', 'L2:car']), false);
  assert.equal(levelOpen(3, ['L1:house', 'L1:sun', 'L1:cat', 'L2:fish', 'L2:car', 'L2:tree']), true);
  // Level 3 needs level 2 open as well.
  assert.equal(levelOpen(3, ['L2:fish', 'L2:car', 'L2:tree']), false);
  // Stars of level 3 do not count for level 2.
  assert.equal(levelOpen(2, ['L3:car-building', 'L3:fish-sun', 'L3:cat-house']), false);
});

// ---- crayons and the log ----

test('the rainbow crayon changes color as the line grows', () => {
  assert.notEqual(rainbowColor(0), rainbowColor(100));
  assert.equal(rainbowColor(0), rainbowColor(600));
  assert.match(rainbowColor(250), /^hsl\(\d+, 90%, 58%\)$/);
});

test('a draw log entry: picture, level, the dot reached, ms, and whether Jugnu helped', () => {
  const now = new Date('2026-11-05T10:00:00Z');
  assert.deepEqual(drawLogEntry({ picture: 'house', thing: 'house', level: 1, dot: 3, ms: 2450.4, helped: false, now }),
    { type: 'draw', time: '2026-11-05T10:00:00.000Z', picture: 'house', thing: 'house', level: 1, dot: 3, ms: 2450, helped: false });
  assert.equal(drawLogEntry({ picture: 'car-building', thing: 'building', level: 3, dot: 1, ms: 9, helped: true, now }).helped, true);
});

test('the navigation opens exactly the Drawing book\'s pictures', async () => {
  const { navigate } = await import('../src/session.js');
  const drawing = { screen: 'drawing' };
  for (const level of LEVELS) {
    for (const p of levelPictures(level)) {
      assert.deepEqual(navigate(drawing, { type: 'openPicture', level, picture: p.id }), { screen: 'dots', level, picture: p.id });
    }
  }
  assert.equal(navigate(drawing, { type: 'openPicture', level: 2, picture: 'cat-house' }), drawing);
});
