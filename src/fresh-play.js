// fresh-play.js — pure functions only. No DOM, no storage, no audio.
// Variety (Slice 5H)

// n sets (or boards, or rows) for one play, made by make(i). None has the same
// key as a set of the last play (`last`: their keys) or as an earlier set of
// this play. A set is redrawn until it is new; every game's pool holds far
// more sets than a play uses, so this ends at once.
export function freshPlay(make, keyOf, n, last = [], tries = 200) {
  const seen = new Set(last);
  const out = [];
  for (let i = 0; i < n; i++) {
    let item = make(i);
    for (let t = 1; t < tries && seen.has(keyOf(item)); t++) item = make(i);
    if (seen.has(keyOf(item))) throw new Error('no new set');
    seen.add(keyOf(item));
    out.push(item);
  }
  return out;
}
