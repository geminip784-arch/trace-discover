// data/flip-scenes.js — the pictures of step 5 of the flip books: every animal of FLIP_WHO in or on every
// place of FLIP_PLACES (data/flip-words.js), put together from the clay pictures the app has.
// A scene is an SVG, SCENE.w x SCENE.h units: a wall and a floor, the place, the animal, and, when the animal
// is in it, the place's front once more over the animal. All shapes inside a place are shares of its picture.

export const SCENE = { w: 100, h: 75, floor: 56 };
const ART = 'assets/art/';

// w: how wide it stands; ratio: height for a width of 1; head: where its head's middle is, a share of its width.
const WHO = {
  cat: { art: 'objects/cat', w: 25, ratio: 1.17, head: 0.32 },
  dog: { art: 'objects/dog', w: 27, ratio: 1.06, head: 0.4 },
  pig: { art: 'objects/pig', w: 31, ratio: 0.862, head: 0.38 },
  hen: { art: 'objects/hen', w: 24, ratio: 1.216, head: 0.25 },
  rat: { art: 'objects/rat', w: 34, ratio: 0.618, head: 0.2 },
};

const poly = (...pts) => `M${pts.map(([x, y]) => `${x} ${y}`).join('L')}Z`;
const bar = (x0, x1, y0, y1) => poly([x0, y0], [x1, y0], [x1, y1], [x0, y1]);

// Each place: its picture, how wide, where it stands (x: its middle, y: its lowest edge), and the animal:
//   feet    where the animal stands (`low`: another spot for a low one; `plain`: no shadow under it), or
//   head    where the middle of its head goes and how far down its top is, with `size` times its own size
//   front   what of the place is drawn again over the animal
//   hole    the animal shows only in here (a window, a doorway); `fill`: what is behind it; `glass` over it
//   behind  a shape behind the place, `color`
const PLACES = {
  on: {
    box: { art: 'objects/toybox-shut', ratio: 0.8075, w: 52, x: 50, y: 72, feet: [0.5, 0.2] },
    bed: { art: 'furniture/furniture-bed', ratio: 0.79, w: 78, x: 50, y: 74, feet: [0.52, 0.52], behind: { d: 'M0.56 0.2C0.6 0.02 0.9 0.1 0.9 0.3L0.8 0.42L0.56 0.3Z', color: '#FBF7EE' } },
    van: { art: 'objects/van', ratio: 0.665, w: 68, x: 50, y: 74, feet: [0.6, 0.1] },
    mat: { art: 'objects/mat', ratio: 0.545, w: 80, x: 50, y: 73, feet: [0.5, 0.62] },
    rug: { art: 'objects/rug', ratio: 0.5775, w: 78, x: 50, y: 73, feet: [0.5, 0.62] },
    log: { art: 'objects/log', ratio: 0.65, w: 64, x: 50, y: 73, feet: [0.55, 0.3] },
  },
  in: {
    box: { art: 'props/toybox', ratio: 1.0256, w: 60, x: 50, y: 73, feet: [0.46, 0.66], front: poly([0, 0.42], [0.05, 0.42], [0.6, 0.578], [0.66, 0.57], [0.95, 0.44], [1, 0.44], [1, 1], [0, 1]) },
    bed: { art: 'furniture/furniture-bed', ratio: 0.79, w: 84, x: 50, y: 74, feet: [0.7, 0.53], low: { rat: [0.72, 0.4], pig: [0.74, 0.44] }, behind: { d: 'M0.56 0.2C0.6 0.02 0.9 0.1 0.9 0.3L0.8 0.42L0.56 0.3Z', color: '#FBF7EE' }, front: 'M0.33 0.3C0.36 0.2 0.46 0.21 0.6 0.27S0.82 0.36 0.85 0.5L0.85 0.7L0.5 1L0 1L0 0.4ZM0.78 0.33L0.94 0.43L0.94 0.6L0.8 0.6Z', plain: true },
    van: { art: 'objects/van', ratio: 0.665, w: 92, x: 50, y: 73, head: [0.27, 0.14], size: 0.82, hole: poly([0.2, 0.125], [0.395, 0.15], [0.365, 0.42], [0.135, 0.385]), fill: '#4E7F93', glass: 'rgba(170, 220, 240, 0.18)' },
    cot: { art: 'objects/cot', ratio: 0.7925, w: 78, x: 50, y: 74, feet: [0.6, 0.62], low: { rat: [0.62, 0.52], pig: [0.6, 0.55] }, front: [poly([0.35, 0.375], [0.94, 0.23], [0.95, 0.295], [0.355, 0.455]), bar(0.405, 0.44, 0.42, 0.77), bar(0.5, 0.533, 0.4, 0.75), bar(0.59, 0.623, 0.38, 0.72), bar(0.678, 0.71, 0.36, 0.695), bar(0.76, 0.795, 0.34, 0.665), bar(0.845, 0.878, 0.315, 0.635)].join('') },
    hut: { art: 'objects/hut', ratio: 0.994, w: 74, x: 50, y: 74.5, feet: [0.5, 0.975], size: 0.84, hole: 'M0.355 0.985V0.78C0.36 0.58 0.64 0.58 0.645 0.78V0.985Z', fill: '#4A2A1C' },
  },
};

let made = 0; // each clip shape needs its own id on the page
// The scene as SVG text. parts: [who, 'in' or 'on', place].
export function sceneSvg([who, prep, place]) {
  const a = WHO[who], p = PLACES[prep][place];
  const id = `fs${(made += 1)}`;
  const h = p.w * p.ratio, x0 = p.x - p.w / 2, y0 = p.y - h;
  const at = ([x, y]) => [x0 + x * p.w, y0 + y * h];
  const unit = `translate(${x0} ${y0}) scale(${p.w} ${h})`;
  const image = (art, x, y, w, hh, more = '') => `<image href="${ART}${art}.webp" x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${hh.toFixed(2)}" preserveAspectRatio="none"${more}/>`;
  const shape = (d, fill) => `<path transform="${unit}" d="${d}" fill="${fill}"/>`;
  const clip = (name, d) => `<clipPath id="${id}${name}"><path transform="${unit}" d="${d}"/></clipPath>`;
  const aw = a.w * (p.size ?? 1), ah = aw * a.ratio;
  const [px, py] = at(p.low?.[who] ?? p.feet ?? p.head);
  const x = p.feet ? px - aw / 2 : px - aw * a.head, y = p.feet ? py - ah : py;
  const animal = image(a.art, x, y, aw, ah);
  const thing = image(p.art, x0, y0, p.w, h);
  return `<svg viewBox="0 0 ${SCENE.w} ${SCENE.h}" class="fl-scene" aria-hidden="true"><defs>${p.front ? clip('f', p.front) : ''}${p.hole ? clip('h', p.hole) : ''}</defs>`
    + `<rect width="${SCENE.w}" height="${SCENE.h}" fill="#F3E3C3"/><rect y="${SCENE.floor}" width="${SCENE.w}" height="${SCENE.h - SCENE.floor}" fill="#DDB98A"/>`
    + `<ellipse cx="${p.x}" cy="${p.y - 1}" rx="${p.w * 0.47}" ry="2.6" fill="rgba(90, 55, 20, 0.28)"/>`
    + (p.behind ? shape(p.behind.d, p.behind.color) : '') + thing
    + (p.feet && !p.hole && !p.plain ? `<ellipse cx="${px}" cy="${(py - 0.8).toFixed(2)}" rx="${(aw * 0.4).toFixed(2)}" ry="1.5" fill="rgba(60, 35, 10, 0.28)"/>` : '')
    + (p.hole ? `${shape(p.hole, p.fill)}<g clip-path="url(#${id}h)">${animal}</g>${p.glass ? shape(p.hole, p.glass) : ''}` : animal)
    + (p.front ? `<g clip-path="url(#${id}f)">${thing}</g>` : '')
    + '</svg>';
}
// Is there a scene for these three words? (tests/flip.test.js checks every one that can be made)
export const hasScene = ([who, prep, place]) => !!WHO[who] && !!PLACES[prep]?.[place];
export const scenePictures = () => [...Object.values(WHO), ...Object.values(PLACES.on), ...Object.values(PLACES.in)].map((p) => `${ART}${p.art}.webp`);
