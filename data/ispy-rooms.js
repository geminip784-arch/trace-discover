// ispy-rooms.js — where things can stand in the seven painted places of I spy's levels 2 and 3
// (assets/art/scenes/scene-<place>.webp, 1920 x 1080). Measured by hand, in the painting's px.
//   ledges: a shelf, a counter, a bench: { y: where a thing's base stands, x0, x1 }
//   floor:  the ground: a base may stand anywhere from y0 down to y1
//   air:    the sky, or an empty wall: only AIR_THINGS hang there, their lower edge from y0 to y1
//   float:  true under water: things hang anywhere in `floor`, with no shadow under them
export const PAINTING = { w: 1920, h: 1080 };
export const ISPY_ROOMS = {
  kitchen: {
    ledges: [{ y: 388, x0: 290, x1: 895 }, { y: 545, x0: 270, x1: 1190 }, { y: 545, x0: 1480, x1: 1680 }],
    floor: { y0: 745, y1: 1060, x0: 210, x1: 1710 },
  },
  living: {
    ledges: [{ y: 385, x0: 285, x1: 895 }, { y: 277, x0: 1035, x1: 1435 }, { y: 580, x0: 465, x1: 1435 }],
    floor: { y0: 720, y1: 1060, x0: 210, x1: 1710 },
  },
  bedroom: {
    ledges: [{ y: 517, x0: 960, x1: 1190 }],
    floor: { y0: 715, y1: 1060, x0: 210, x1: 1710 },
    air: { y0: 200, y1: 480, x0: 260, x1: 940 },
  },
  study: {
    ledges: [{ y: 455, x0: 292, x1: 1134 }],
    floor: { y0: 745, y1: 1060, x0: 210, x1: 1710 },
  },
  garden: {
    ledges: [],
    floor: { y0: 700, y1: 1060, x0: 20, x1: 1900 },
    air: { y0: 180, y1: 430, x0: 60, x1: 1860 },
  },
  zoo: {
    ledges: [],
    floor: { y0: 750, y1: 1060, x0: 20, x1: 1900 },
    air: { y0: 180, y1: 430, x0: 690, x1: 1880 },
  },
  sea: {
    ledges: [],
    floor: { y0: 300, y1: 1050, x0: 60, x1: 1860 },
    float: true,
  },
};
// What may hang in the sky or on a bare wall.
export const AIR_THINGS = ['sun', 'moon', 'star', 'rainbow', 'kite', 'parrot'];
// Places outdoors: what comes from elsewhere to fill them is an animal first.
export const ANIMAL_PLACES = ['garden', 'zoo'];
