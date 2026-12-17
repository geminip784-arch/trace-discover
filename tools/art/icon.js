// tools/art/icon.js — *pure*: the app icon's layout and the lantern's cut-out
// (PR D). tools/build-icons.js draws it with sharp; tests/app-icon.test.js checks it.

export const ICON = {
  // The sky, centre to edge: soft sky-blues, never dark.
  sky: ['#D6F0FC', '#A9DCF5', '#82C6EC'],
  // The lantern in assets/art/ui/logo-little-lanterns.webp (1280 x 610): [x, y, w, h].
  lanternBox: [992, 84, 184, 261],
  // In units of the icon's side (the full icon): Jugnu's height, his centre
  // and his feet; the lantern's height, its centre and its foot.
  jugnu: { h: 0.8, cx: 0.39, bottom: 0.93 },
  lantern: { h: 0.45, cx: 0.765, bottom: 0.89 },
  glow: 1.9,          // the warm glow behind the lantern, as a share of its height
  safe: 0.4,          // a maskable icon's safe circle: radius 40 % of the side
  files: [
    { file: 'icon-512.png', size: 512 },
    { file: 'icon-192.png', size: 192 },
    { file: 'icon-maskable-512.png', size: 512, maskable: true },
    { file: 'apple-touch-icon.png', size: 180 },
  ],
};

// Where Jugnu, the lantern and its glow go on an icon `size` px square, from
// the parts' own sizes ({ w, h } in px). maskable: the whole picture shrinks
// about the centre until both parts' boxes fit inside the safe circle.
export function iconLayout(size, { maskable = false, jugnu, lantern }, I = ICON) {
  const box = (part, p) => {
    const h = p.h;
    const w = h * part.w / part.h;
    return { x: p.cx - w / 2, y: p.bottom - h, w, h };
  };
  let j = box(jugnu, I.jugnu);
  let l = box(lantern, I.lantern);
  let k = 1;
  if (maskable) {
    const corners = (b) => [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]];
    const far = Math.max(...[...corners(j), ...corners(l)].map(([x, y]) => Math.hypot(x - 0.5, y - 0.5)));
    k = Math.min(1, I.safe / far);
  }
  const scale = (b) => ({ x: (0.5 + (b.x - 0.5) * k) * size, y: (0.5 + (b.y - 0.5) * k) * size, w: b.w * k * size, h: b.h * k * size });
  j = scale(j);
  l = scale(l);
  const d = l.h * I.glow;
  return { jugnu: j, lantern: l, glow: { x: l.x + l.w / 2 - d / 2, y: l.y + l.h * 0.55 - d / 2, d }, k };
}

// The lantern's alpha, in place on RGBA pixels: warm (red above blue) is the
// lantern, very bright is its flame; the logo's light-blue plaque is not. Two
// specks of the logo's letters at the top corners are cleared.
export function lanternAlpha(data, w, h) {
  const clamp = (v) => Math.max(0, Math.min(1, v));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      const lum = (r + g + b) / 3;
      let a = Math.max(clamp((r - b - 2) / 30), clamp((lum - 232) / 10));
      if (y < h * 0.09 && (x < w * 0.22 || x > w * 0.78)) a = 0;
      data[i + 3] = Math.round(a * 255);
    }
  }
  return data;
}
