// flip-layout.js — pure functions only. No DOM, no storage, no audio.
// Where everything stands on a flip book's screen, in board units, as { x0, y0, x1, y1 }: on the tablet's
// 1280 x 640 board, and on a phone held sideways in the room it has (src/phone-layout.js phoneArea).

const box = (x, y, w, h) => ({ x0: x, y0: y, x1: x + w, y1: y + h });
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// A book, from the height of its pages (1): how wide a page is, by what is on it, and the honey back they lie on.
export const FLIP_BOOK = {
  widths: { letter: 0.76, end: 1.02, narrow: 0.72, who: 1.12, prep: 0.88, place: 1.12, The: 0.72, is: 0.4, the: 0.66 },
  gap: 0.05, side: 0.08, top: 0.2, bottom: 0.1,
};
const bookHeight = 1 + FLIP_BOOK.top + FLIP_BOOK.bottom;
const bookWidth = (kinds) => kinds.reduce((sum, k) => sum + FLIP_BOOK.widths[k], 0) + FLIP_BOOK.gap * (kinds.length - 1) + 2 * FLIP_BOOK.side;
// kinds: what stands on the back from left to right. Returns { book, pages, page }: a box each, and the page height.
function book(cx, cy, room, most, kinds) {
  const B = FLIP_BOOK;
  const w = bookWidth(kinds);
  const p = Math.min(most, room.w / w, room.h / bookHeight);
  const x = cx - (p * w) / 2, y = cy - (p * bookHeight) / 2;
  let at = x + p * B.side;
  const pages = kinds.map((k) => {
    const b = box(at, y + p * B.top, p * B.widths[k], p);
    at = b.x1 + p * B.gap;
    return b;
  });
  return { book: box(x, y, p * w, p * bookHeight), pages, page: p };
}
// The pages of a word, from how many parts it is in and whether the first is one letter.
const wordPages = (parts) => (parts.length === 3 ? ['narrow', 'narrow', 'narrow'] : parts.map((t) => (t.length > 1 ? 'end' : 'letter')));

// area: { w, h, corner? }, corner: a phone's music corner ({ x0, y1 }), kept free.
const measures = ({ w, h, corner = null }) => {
  const phone = corner !== null;
  const m = phone ? 4 : 24;
  const dots = phone ? { r: 5, gap: 18, y: 8 } : { r: 13, gap: 48, y: 78 };
  return { phone, m, gap: phone ? 10 : 36, top: phone ? 20 : 104, under: phone ? corner.y1 + 6 : 104, right: w - m, bottom: h - m, dots };
};
const dotsAt = ({ r, gap, y }, x) => ({ r, y, xs: [-2, -1, 0, 1, 2].map((k) => x + k * gap) });

// Steps 1, 3 and 4: the picture on the left (or two, one above the other), the book, the tick.
// parts: the word, page by page.
export function flipBoard1(area, parts = ['m', 'ap']) {
  const { phone, m, gap, top, under, right, bottom, dots } = measures(area);
  const h = bottom - top;
  const small = (h - gap / 2) / 2;
  const big = Math.min(phone ? 0.3 * area.w : 330, h);
  const tick = phone ? clamp(0.28 * area.h, 64, 100) : 150;
  const tickX = right - tick;
  const x0 = m + Math.max(big, small) + gap, x1 = tickX - gap;
  const cx = (x0 + x1) / 2, cy = (top + bottom) / 2;
  return {
    one: box(m, cy - big / 2, big, big),
    two: [box(m, top, small, small), box(m, bottom - small, small, small)],
    ...book(cx, cy, { w: x1 - x0, h }, phone ? 210 : 330, wordPages(parts)),
    tick: box(tickX, phone ? (under + bottom - tick) / 2 : cy - tick / 2, tick, tick),
    dots: dotsAt(dots, cx),
    jugnu: phone ? 60 : 110,
  };
}

// Step 2: the book above its three pictures; on a phone, beside them.
export function flipBoard2(area) {
  const { phone, m, gap, top, under, right, bottom, dots } = measures(area);
  if (!phone) {
    const card = 268;
    const b = book(area.w / 2, top + 118, { w: 640, h: 236 }, 200, ['letter', 'end']);
    return {
      ...b, dots: dotsAt(dots, area.w / 2), jugnu: 110,
      cards: [-1, 0, 1].map((k) => box(area.w / 2 + k * (card + 44) - card / 2, bottom - card, card, card)),
    };
  }
  const bw = 0.36 * area.w;
  const b = book(m + bw / 2, (top + bottom) / 2, { w: bw, h: bottom - top }, 160, ['letter', 'end']);
  const x0 = b.book.x1 + gap;
  const card = Math.min((right - x0 - 2 * gap) / 3, bottom - under, 190);
  const left = x0 + (right - x0 - 3 * card - 2 * gap) / 2;
  return {
    ...b, dots: dotsAt(dots, m + bw / 2), jugnu: 60,
    cards: [0, 1, 2].map((k) => box(left + k * (card + gap), (under + bottom - card) / 2, card, card)),
  };
}

// Step 5: the scene (or two, side by side), and under it the sentence: three pages that flip, the small words
// printed on the back between them, and the tick at its end. words: { The, is, the } boxes.
export function flipBoard5(area) {
  const { phone, m, gap, top, right, bottom, dots } = measures(area);
  const tick = phone ? clamp(0.28 * area.h, 64, 100) : 150;
  const x1 = right - tick - gap / 2;
  const room = { w: x1 - m, h: (phone ? 0.48 : 0.5) * (bottom - top) };
  const { pages: all, ...b } = book((m + x1) / 2, bottom - room.h / 2, room, 180, ['The', 'who', 'is', 'prep', 'the', 'place']);
  const lift = bottom - b.book.y1; // it lies at the bottom, whatever its size
  const down = (p) => ({ ...p, y0: p.y0 + lift, y1: p.y1 + lift });
  const back = down(b.book), at = all.map(down);
  const sceneTop = phone ? 18 : top;
  const cx = (m + (phone ? area.corner.x0 : right)) / 2;
  const h = Math.min(back.y0 - (phone ? 6 : 20) - sceneTop, 0.75 * (phone ? (area.corner.x0 - m - gap) / 2 : 560));
  const w = h / 0.75;
  return {
    one: box(cx - w / 2, sceneTop, w, h),
    two: [box(cx - w - gap / 2, sceneTop, w, h), box(cx + gap / 2, sceneTop, w, h)],
    book: back, page: b.page, pages: [at[1], at[3], at[5]], words: { The: at[0], is: at[2], the: at[4] },
    tick: box(right - tick, (back.y0 + back.y1 - tick) / 2, tick, tick),
    dots: dotsAt(dots, cx),
    jugnu: phone ? 60 : 110,
  };
}
