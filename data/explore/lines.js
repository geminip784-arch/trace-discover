// data/explore/lines.js — how a landmark is written in a country's module (pk.js and the others).
// A line's id is its voice file's name: assets/voice/explore/<id>.mp3.
// `tile`: the landmark's picture, assets/art/landmarks/<tile>.webp.

const lines = (id, ...texts) => texts.map((text, i) => ({ id: `${id}-${i + 1}`, text }));
export const landmark = (id, name, ...texts) => ({ id, name, tile: id, lines: lines(id, ...texts) });
