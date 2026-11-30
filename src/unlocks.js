// unlocks.js — pure functions only. No DOM, no storage, no audio.
// Slice 5R: what a locked level tile shows, in every game with levels (Memory,
// Count, Missing piece, Dot Detective and the Drawing book's level rows).
//
// A locked level tile wears progress pips: one pip for each finished board
// (round, play or picture) of the level before it that the level needs, filled
// gold for each one she has already finished, so she can see she is getting
// closer. No text, no numbers. Each game decides when a level is open (its own
// rule, in its own module); this file only turns that into a tile's lock.
//
// A parent's "Unlock all levels" switch (td.unlockAll, saved per child, set on
// the children page) opens every level for that child: no lock, no pips. Her
// real progress keeps counting underneath, so turning it off puts her back
// where her own play left her.

// A level tile's lock: null when the level is open (or every level is open for
// this child); otherwise { need, have }: the pips, and how many are filled.
// open: the game's own rule says the level is open; have: the finished boards
// (rounds, plays, pictures) of the level before; need: how many open it.
export function levelLock({ open, have = 0, need, all = false }) {
  if (open || all) return null;
  const n = Math.max(1, Math.floor(need));
  const h = Number.isFinite(have) ? Math.floor(have) : 0;
  return { need: n, have: Math.max(0, Math.min(n, h)) };
}

// Each pip of a lock: true when filled. [] for an open level.
export const pipStates = (lock) => (lock ? Array.from({ length: lock.need }, (_, i) => i < lock.have) : []);

// The level to glow when she taps a locked tile: the nearest open level before
// it (the one she can play to get closer). levels: the game's levels, in order;
// isOpen(level): whether it is open. null if none is (level 1 is always open).
export function glowLevel(levels, isOpen, level) {
  const before = levels.filter((l) => l < level).reverse();
  return before.find((l) => isOpen(l)) ?? null;
}
