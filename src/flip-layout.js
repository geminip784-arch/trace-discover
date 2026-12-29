// flip-layout.js — pure functions only. No DOM, no storage, no audio.
// Where everything stands on a flip book's screen, in board units, as { x0, y0, x1, y1 }: on the tablet's
// 1280 x 640 board, and on a phone held sideways in the room it has (src/phone-layout.js phoneArea).

const box = (x, y, w, h) => ({ x0: x, y0: y, x1: x + w, y1: y + h });
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// A book, from the height of its pages: the first page, the ending's wider page, the honey back they lie on.
export const FLIP_BOOK = { letter: 0.76, end: 1.02, gap: 0.05, side: 0.08, top: 0.2, bottom: 0.1 };
const bookWidth = FLIP_BOOK.letter + FLIP_BOOK.end + FLIP_BOOK.gap + 2 * FLIP_BOOK.side; // for pages 1 unit high
const bookHeight = 1 + FLIP_BOOK.top + FLIP_BOOK.bottom;
function book(cx, cy, room, most) {
  const B = FLIP_BOOK;
  const p = Math.min(most, room.w / bookWidth, room.h / bookHeight);
  const x = cx - (p * bookWidth) / 2, y = cy - (p * bookHeight) / 2;
  const first = box(x + p * B.side, y + p * B.top, p * B.letter, p);
  return { book: box(x, y, p * bookWidth, p * bookHeight), pages: [first, box(first.x1 + p * B.gap, first.y0, p * B.end, p)], page: p };
}

// area: { w, h, corner? }, corner: a phone's music corner ({ x0, y1 }), kept free.
const measures = ({ w, h, corner = null }) => {
  const phone = corner !== null;
  const m = phone ? 4 : 24;
  const dots = phone ? { r: 5, gap: 18, y: 8 } : { r: 13, gap: 48, y: 78 };
  return { phone, m, gap: phone ? 10 : 36, top: phone ? 20 : 104, under: phone ? corner.y1 + 6 : 104, right: w - m, bottom: h - m, dots };
};
const dotsAt = ({ r, gap, y }, x) => ({ r, y, xs: [-2, -1, 0, 1, 2].map((k) => x + k * gap) });

// Step 1: the picture on the left (or two, one above the other), the book, the tick.
export function flipBoard1(area) {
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
    ...book(cx, cy, { w: x1 - x0, h }, phone ? 210 : 330),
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
    const b = book(area.w / 2, top + 118, { w: 640, h: 236 }, 200);
    return {
      ...b, dots: dotsAt(dots, area.w / 2), jugnu: 110,
      cards: [-1, 0, 1].map((k) => box(area.w / 2 + k * (card + 44) - card / 2, bottom - card, card, card)),
    };
  }
  const bw = 0.36 * area.w;
  const b = book(m + bw / 2, (top + bottom) / 2, { w: bw, h: bottom - top }, 160);
  const x0 = b.book.x1 + gap;
  const card = Math.min((right - x0 - 2 * gap) / 3, bottom - under, 190);
  const left = x0 + (right - x0 - 3 * card - 2 * gap) / 2;
  return {
    ...b, dots: dotsAt(dots, m + bw / 2), jugnu: 60,
    cards: [0, 1, 2].map((k) => box(left + k * (card + gap), (under + bottom - card) / 2, card, card)),
  };
}
