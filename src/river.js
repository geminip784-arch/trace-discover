// river.js — pure functions only. No DOM, no storage, no audio.
// Cross the river, on the Follow the path page (src/river-game.js puts it on screen):
//   river-numbers  counting on, and on the last board sometimes back
//   river-letters  capital letters in ABC order
//   river-colors   a color pattern that goes on
// The first stones are given and show the rule; then every step has three
// stones, one of them right. A play is three boards, each harder.

import { freshPlay } from './games.js';
import { shuffle } from './finds.js';

export const RIVER_GAMES = ['river-numbers', 'river-letters', 'river-colors'];
export const RIVER_BOARDS = 3;
export const RIVER_HINT_AFTER = 3; // wrong stones at one step, then the right one wiggles
export const RIVER_CHOICES = 3;
export const RIVER_STEPS = [5, 6, 6]; // the most steps on each board (a small screen has room for fewer)
export const RIVER_COLORS = ['red', 'yellow', 'blue', 'green'];
export const RIVER_CROSSERS = { dog: 'kennel', rabbit: 'hutch', cow: 'barn', cat: 'sofa', horse: 'barn', goat: 'tree', bear: 'honey', frog: 'pond' };
// The color patterns of each board; the letters stand for colors drawn anew each time.
export const RIVER_PATTERNS = [['AB'], ['AAB', 'ABB', 'ABC'], ['ABC', 'AABB', 'ABCD']];
// Levels 2 and 3 (level 1 is the rows above, and `from` in rule() below).
//   numbers  2: higher numbers, and always one board back; 3: in twos, back from 20, in tens
//   letters  2: from the middle of the alphabet on; 3: later still, and the wrong stones are its nearest letters
//   colors   2: longer turns, where a color comes twice; 3: turns whose first color comes back in the middle
export const RIVER_LEVELS = {
  2: {
    numbers: [{ type: 'on', from: [4, 9] }, { type: 'back', from: [10, 14] }, { type: 'on', from: [9, 13] }],
    letters: { from: [[4, 9], [7, 12], [10, 17]], near: 3 },
    patterns: [['AAB', 'ABB', 'ABC'], ['AABB', 'ABCD'], ['AABC', 'ABBC', 'ABCC']],
  },
  3: {
    numbers: [{ type: 'twos', from: [2, 8] }, { type: 'back', from: [14, 20] }, { type: 'tens', from: [10, 20] }],
    letters: { from: [[8, 14], [10, 18], [12, 18]], near: 2 },
    patterns: [['AABB', 'ABCD'], ['AABC', 'ABBC', 'ABCC'], ['ABAC', 'ABCB']],
  },
};
// How each way of counting goes on, where it may start, and what a wrong stone may show.
const COUNTING = {
  on: { by: 1, top: 20, off: [-3, -2, -1, 1, 2, 3] },
  back: { by: -1, top: 20, off: [-3, -2, -1, 1, 2, 3] },
  twos: { by: 2, top: 20, off: [-3, -2, -1, 1, 2] },
  tens: { by: 10, top: 95, off: [-20, -10, -5, 5, 10] },
};
const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

const pick = (list, rand) => list[Math.floor(rand() * list.length)];
const between = (lo, hi, rand) => lo + Math.floor(rand() * (hi - lo + 1));

// The whole row of right stones, and what a wrong stone may show.
function rule(game, i, rand, level) {
  const now = RIVER_LEVELS[level];
  if (game === 'river-colors') {
    const type = pick((now?.patterns ?? RIVER_PATTERNS)[i], rand);
    const colors = shuffle(RIVER_COLORS, rand);
    const turn = [...type].map((c) => colors['ABCD'.indexOf(c)]);
    const given = type.length + 1; // one whole turn, and the start of the next
    const wrong = [...new Set([...turn, ...colors.slice(0, 3)])];
    return { type, given, right: Array.from({ length: given + RIVER_STEPS[i] }, (_, k) => turn[k % turn.length]), wrongFor: () => wrong };
  }
  const n = 2 + RIVER_STEPS[i];
  if (game === 'river-letters') {
    const from = between(...(now?.letters.from ?? [[0, 2], [0, 6], [4, 12]])[i], rand);
    const near = now?.letters.near ?? 4;
    return {
      type: 'on', given: 2, right: LETTERS.slice(from, from + n),
      wrongFor: (l) => LETTERS.filter((x) => Math.abs(LETTERS.indexOf(x) - LETTERS.indexOf(l)) <= near),
    };
  }
  if (now) {
    const { type, from: [lo, hi] } = now.numbers[i];
    const { by, top, off } = COUNTING[type];
    const starts = Array.from({ length: hi - lo + 1 }, (_, k) => lo + k).filter((v) => v % by === 0);
    const first = pick(starts, rand);
    return {
      type, given: 2, right: Array.from({ length: n }, (_, k) => first + k * by),
      wrongFor: (v) => off.map((d) => v + d).filter((x) => x >= 1 && x <= top),
    };
  }
  const back = i === 2 && rand() < 0.5;
  const from = back ? between(n, 10, rand) : [between(1, 2, rand), between(3, 7, rand), between(8, 13, rand)][i];
  return {
    type: back ? 'back' : 'on', given: 2, right: Array.from({ length: n }, (_, k) => from + (back ? -k : k)),
    wrongFor: (v) => [-3, -2, -1, 1, 2, 3].map((d) => v + d).filter((x) => x >= 1 && x <= 20),
  };
}

// One play: its boards, { who, type, given: [stones], steps: [{ stones: [3], right }] }.
export function riverPlay(game, last = [], rand = Math.random, level = 1) {
  return freshPlay((i) => {
    const r = rule(game, i, rand, level);
    return {
      who: pick(Object.keys(RIVER_CROSSERS), rand),
      type: r.type,
      given: r.right.slice(0, r.given),
      steps: r.right.slice(r.given).map((v) => {
        const wrong = shuffle(r.wrongFor(v).filter((x) => x !== v), rand).slice(0, RIVER_CHOICES - 1);
        const stones = shuffle([v, ...wrong], rand);
        return { stones, right: stones.indexOf(v) };
      }),
    };
  }, riverKey, RIVER_BOARDS, last);
}
export const riverKey = (b) => [b.type, ...b.given, '/', ...b.steps.map((s) => `${s.stones.join(' ')}:${s.right}`)].join(' ');

// ---------------------------------------------------------------------------
// Where the stones lie, in board units: the river between two banks, the given
// stones small in the middle row, then a column of three for each step.
// steps: how many the board has; fewer are played where fewer fit.
export const RIVER = { minPx: 88, stone: 112, gap: 14, maxPitch: 168, w: 1280, top: 44, bottom: 612, bank: 170, minSteps: 3, minPhone: 64, minSmall: 28 };
export function riverLayout({ given, steps }, { phone = null, s = 1 } = {}, R = RIVER) {
  const area = phone
    ? { x0: 0, x1: phone.corner.x0, y0: 0, y1: phone.h }
    : { x0: 0, x1: R.w, y0: R.top, y1: R.bottom };
  const h = area.y1 - area.y0;
  const gap = phone ? 6 : R.gap;
  // On a narrow phone the stones give way first (never under R.minPhone), so the given ones stay clear to see.
  const across = phone ? (area.x1 - 76 - 1.5 * gap - given * (R.minSmall + gap / 2)) / Math.min(R.minSteps, steps) - gap : 0;
  const stone = phone ? Math.min(96, (h - 4 * gap) / 3, Math.max(R.minPhone, across)) : Math.min((h - 4 * gap) / 3, Math.max(R.stone, Math.ceil((R.minPx + 2) / s)));
  const end = phone ? Math.min(66, stone) : R.bank - 20;           // the home's size
  // On a phone the traveller waits below the given stones; on the tablet on its own bank.
  const x0 = phone ? area.x0 + 4 : area.x0 + R.bank;
  const x1 = area.x1 - (phone ? end + 6 : R.bank);
  // The given stones are only looked at: they shrink first where three full steps would not fit.
  const spare = (x1 - x0 - 1.5 * gap - Math.min(R.minSteps, steps) * (stone + gap)) / given - gap / 2;
  const small = Math.min((phone ? 0.5 : 0.62) * stone, spare);
  const lead = gap + given * (small + gap / 2);
  const pitch0 = stone + gap;
  const n = Math.max(Math.min(R.minSteps, steps), Math.min(steps, Math.floor((x1 - x0 - lead - gap / 2) / pitch0)));
  const pitch = Math.min(R.maxPitch, (x1 - x0 - lead - gap / 2) / n);
  const riverEnd = x0 + lead + n * pitch + gap / 2;
  const shift = phone ? 0 : (x1 - riverEnd) / 2;                   // a short row stands in the middle
  const row = (r) => area.y0 + (h / 3) * (r + 0.5);
  const who = phone ? Math.min(80, stone) : 140;
  return {
    stone, small, n, pitch,
    river: { x0: x0 + shift, x1: riverEnd + shift, y0: area.y0, y1: area.y1 },
    given: Array.from({ length: given }, (_, k) => [x0 + shift + gap + small / 2 + k * (small + gap / 2), row(1)]),
    columns: Array.from({ length: n }, (_, k) => [0, 1, 2].map((r) => [x0 + shift + lead + (k + 0.5) * pitch, row(r)])),
    who: { size: who, at: phone ? [x0 + gap + who / 2, row(2)] : [x0 + shift - 88, row(1)] },
    home: { size: end, at: [riverEnd + shift + (phone ? 4 + end / 2 : 88), row(1)] },
    jugnu: 0.9 * stone,
  };
}

// ---------------------------------------------------------------------------
export const startRiver = () => ({ step: 0, misses: 0 });
// She touched stone `index` of the step she is at. hint: the stone to wiggle now, or null.
export function touchStone(state, board, index) {
  const { right } = board.steps[state.step];
  if (index === right) return { state: { step: state.step + 1, misses: 0 }, ok: true, hint: null };
  const misses = state.misses + 1;
  const hint = misses >= RIVER_HINT_AFTER;
  return { state: { ...state, misses: hint ? 0 : misses }, ok: false, hint: hint ? right : null };
}
// The stone of a column under a point: the nearest, within `reach` of its middle.
export function stoneAt([x, y], column, reach) {
  const d = column.map(([cx, cy]) => Math.hypot(x - cx, y - cy));
  const i = d.indexOf(Math.min(...d));
  return d[i] <= reach ? i : null;
}
