// data/dot-pictures.js — the dot-to-dot drawings of levels 2 and 3 (level 1's
// are in data/drawings.js, which puts them all in PICTURES). Every level has its
// own drawings, harder ones each time: a richer outline, never the same picture
// with more dots. Each lives in a 100 x 100 box. `dots` go round its outline;
// the last joins back to dot 1. Any two dots stand at least 12 apart, so nothing
// crowds on a phone (tests/drawing.test.js).

// The outline through every dot, as an SVG path: straight at the corners (the
// dots numbered in `sharp`, from 1), rounded through the others.
export function through(dots, sharp = []) {
  const n = dots.length;
  const at = (i) => dots[(i + n) % n];
  const r = (v) => Math.round(v * 10) / 10;
  const tangent = (i) => (sharp.includes(((i + n) % n) + 1) ? null : [(at(i + 1)[0] - at(i - 1)[0]) / 6, (at(i + 1)[1] - at(i - 1)[1]) / 6]);
  let d = `M${at(0).join(' ')}`;
  for (let i = 0; i < n; i++) {
    const [a, b, ta, tb] = [at(i), at(i + 1), tangent(i), tangent(i + 1)];
    if (!ta && !tb) { d += ` L${b.join(' ')}`; continue; }
    const c1 = ta ? [a[0] + ta[0], a[1] + ta[1]] : [a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3];
    const c2 = tb ? [b[0] - tb[0], b[1] - tb[1]] : [b[0] - (b[0] - a[0]) / 3, b[1] - (b[1] - a[1]) / 3];
    d += ` C${[...c1, ...c2, ...b].map(r).join(' ')}`;
  }
  return `${d} Z`;
}

const INK = '#2A2370';
const shape = (dots, sharp, fill, edge) => `<path d="${through(dots, sharp)}" fill="${fill}" stroke="${edge}" stroke-width="2.5" stroke-linejoin="round"/>`;
const eye = (x, y, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x - r * 0.15}" cy="${y}" r="${r * 0.6}" fill="${INK}"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.25}" r="${r * 0.2}" fill="#fff"/>`;
const cheek = (x, y, r = 3.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#FF9EC4" opacity=".8"/>`;
const line = (d, color, width = 2) => `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const dotsOf = (list, r, color) => `<g fill="${color}">${list.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;
const mirror = (half) => half + `<g transform="matrix(-1 0 0 1 100 0)">${half}</g>`;

const D = {
  // level 2
  boat: [[26, 92], [6, 67], [43, 67], [43, 54], [12, 54], [48, 6], [88, 54], [57, 54], [57, 67], [94, 67], [76, 92]],
  butterfly: [[50, 32], [90, 10], [94, 42], [68, 53], [86, 70], [70, 90], [50, 70], [30, 90], [14, 70], [32, 53], [6, 42], [10, 10]],
  duck: [[5, 37], [21, 27], [36, 10], [54, 22], [51, 43], [70, 53], [94, 38], [90, 70], [68, 89], [36, 89], [17, 68], [27, 47]],
  rocket: [[50, 5], [66, 28], [66, 58], [88, 75], [88, 91], [63, 82], [37, 82], [12, 91], [12, 75], [34, 58], [34, 28]],
  whale: [[6, 58], [21, 38], [45, 32], [66, 46], [79, 36], [65, 14], [82, 21], [97, 9], [93, 40], [88, 68], [66, 86], [32, 86]],
  crown: [[16, 88], [6, 38], [23, 55], [28, 20], [42, 46], [50, 9], [58, 46], [72, 20], [77, 55], [94, 38], [84, 88]],
  // level 3
  castle: [[6, 92], [6, 46], [17, 21], [28, 46], [42, 46], [42, 30], [50, 8], [58, 30], [58, 46], [72, 46], [83, 21], [94, 46], [94, 92]],
  dragon: [[5, 36], [19, 13], [37, 24], [41, 44], [57, 5], [72, 19], [93, 13], [69, 45], [80, 61], [97, 46], [91, 78], [70, 93], [34, 93], [24, 52]],
  dinosaur: [[5, 25], [19, 8], [35, 18], [41, 44], [62, 38], [80, 54], [97, 79], [77, 74], [73, 93], [57, 93], [50, 78], [42, 93], [26, 93], [21, 36]],
  volcano: [[4, 93], [20, 64], [34, 40], [13, 27], [31, 21], [34, 4], [50, 17], [66, 4], [69, 21], [87, 27], [66, 40], [80, 64], [96, 93]],
  elephant: [[4, 74], [8, 40], [24, 16], [50, 13], [71, 27], [92, 40], [91, 93], [73, 93], [60, 74], [46, 93], [28, 93], [26, 64], [17, 82]],
  palm: [[40, 95], [44, 48], [10, 60], [30, 35], [13, 9], [38, 22], [50, 3], [62, 22], [87, 9], [70, 35], [90, 60], [58, 48], [60, 95]],
  robot: [[33, 7], [67, 7], [67, 33], [92, 42], [92, 66], [74, 64], [74, 94], [50, 78], [26, 94], [26, 64], [8, 66], [8, 42], [33, 33]],
  spaceship: [[4, 54], [27, 42], [33, 20], [50, 8], [67, 20], [73, 42], [96, 54], [78, 70], [87, 93], [62, 76], [38, 76], [13, 93], [22, 70]],
};

const ART = {
  boat: '<path d="M43 52 H57 V69 H43 Z" fill="#9B6B43" stroke="#7A5232" stroke-width="2"/>'
    + '<path d="M48 6 L12 54 H48 Z" fill="#FFD43B" stroke="#E7B500" stroke-width="2.5" stroke-linejoin="round"/><path d="M48 6 L88 54 H48 Z" fill="#FF8FB8" stroke="#E0659A" stroke-width="2.5" stroke-linejoin="round"/>'
    + line('M42 26 L32 40', '#FFF3C4', 4)
    + '<path d="M6 67 H94 L76 92 H26 Z" fill="#4D96FF" stroke="#2F74D9" stroke-width="2.5" stroke-linejoin="round"/><path d="M11 71 H89 L86 76 H15 Z" fill="#fff" opacity=".75"/>'
    + '<g fill="#FFE9A0" stroke="#2F74D9" stroke-width="2"><circle cx="34" cy="83" r="4"/><circle cx="50" cy="83" r="4"/><circle cx="66" cy="83" r="4"/></g>'
    + line('M4 96 Q12 90 20 96 T36 96 T52 96 T68 96 T84 96 T98 95', '#7FB8FF', 3),
  butterfly: shape(D.butterfly, [1, 4, 7, 10], '#B57BEA', '#8E4FC9')
    + mirror('<ellipse cx="77" cy="29" rx="10" ry="11" fill="#FFB3D4"/><circle cx="77" cy="29" r="5" fill="#FFE066"/><circle cx="69" cy="72" r="7" fill="#7FD6FF"/><circle cx="69" cy="72" r="3" fill="#fff"/><circle cx="60" cy="42" r="3" fill="#FFE066"/>')
    + line('M48 26 Q44 14 36 12 M52 26 Q56 14 64 12', '#5B3A12', 2.5) + dotsOf([[36, 12], [64, 12]], 2.6, '#5B3A12')
    + '<rect x="45" y="30" width="10" height="44" rx="5" fill="#8A5A2B" stroke="#6B4320" stroke-width="1.5"/><circle cx="50" cy="29" r="7.5" fill="#8A5A2B" stroke="#6B4320" stroke-width="1.5"/>'
    + dotsOf([[47.3, 28], [52.7, 28]], 1.5, '#fff') + line('M47.5 32 Q50 34 52.5 32', '#fff', 1.4),
  duck: shape(D.duck, [1, 2, 7, 12], '#FFD43B', '#E0AC00')
    + '<path d="M5 37 L21 27 Q26 37 25 45 Q14 45 5 37 Z" fill="#FF9A1F" stroke="#E07B00" stroke-width="2" stroke-linejoin="round"/>' + line('M7 38 Q15 39 24 37', '#C25A00', 1.8)
    + '<path d="M42 60 Q58 54 78 58 Q76 78 58 78 Q44 76 42 60 Z" fill="#FFE68A" stroke="#E0AC00" stroke-width="2"/>' + line('M54 70 Q62 71 70 65', '#E0AC00', 2)
    + eye(36, 26, 4.5) + cheek(38, 37) + line('M10 95 Q20 90 30 95 T50 95 T70 95 T92 95', '#7FB8FF', 3),
  rocket: '<path d="M41 82 Q38 91 50 99 Q62 91 59 82 Z" fill="#FF9A1F"/><path d="M45 82 Q44 88 50 93 Q56 88 55 82 Z" fill="#FFE066"/>'
    + '<path d="M34 58 L12 75 V91 L37 82 Z M66 58 L88 75 V91 L63 82 Z" fill="#FF7A9C" stroke="#D9527A" stroke-width="2.5" stroke-linejoin="round"/>'
    + '<path d="M50 5 Q61 14 66 28 V58 L63 82 H37 L34 58 V28 Q39 14 50 5 Z" fill="#EAF1FB" stroke="#9DB2CF" stroke-width="2.5" stroke-linejoin="round"/>'
    + '<path d="M50 5 Q59 12 64 24 H36 Q41 12 50 5 Z" fill="#FF7A9C" stroke="#D9527A" stroke-width="2"/>'
    + '<circle cx="50" cy="42" r="9.5" fill="#7FD6FF" stroke="#4D96FF" stroke-width="3"/><path d="M44 41 Q46 36 51 36" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
    + '<path d="M36 66 H64 L63 73 H37 Z" fill="#FFD43B"/>',
  whale: shape(D.whale, [6, 7, 8], '#4FA8F0', '#2C7FC7')
    + '<path d="M7 62 Q34 72 68 66 Q80 64 87 70 Q80 82 66 86 Q48 90 32 86 Q14 78 7 62 Z" fill="#D9F0FF"/>' + line('M24 72 Q24 80 30 84 M37 73 Q37 82 41 86 M50 73 Q50 82 53 87', '#A8D6F2', 2)
    + line('M34 27 Q32 14 22 14 M34 27 Q35 12 46 13', '#7FD6FF', 4) + dotsOf([[20, 20], [48, 20]], 2.2, '#7FD6FF')
    + eye(23, 52, 4) + cheek(31, 59) + line('M8 62 Q14 65 20 63', INK, 2)
    + '<ellipse cx="40" cy="40" rx="8" ry="3" fill="#fff" opacity=".35" transform="rotate(-8 40 40)"/>',
  crown: shape(D.crown, D.crown.map((_, i) => i + 1), '#FFD43B', '#E0AC00')
    + '<path d="M13 74 H87 L84 88 H16 Z" fill="#FFB400" stroke="#E0AC00" stroke-width="2" stroke-linejoin="round"/>'
    + '<g stroke="#fff" stroke-width="1.5"><circle cx="6" cy="38" r="5" fill="#7FD6FF"/><circle cx="28" cy="20" r="5" fill="#FF8FB8"/><circle cx="50" cy="9" r="6" fill="#B57BEA"/><circle cx="72" cy="20" r="5" fill="#FF8FB8"/><circle cx="94" cy="38" r="5" fill="#7FD6FF"/>'
    + '<path d="M50 50 L58 60 L50 70 L42 60 Z" fill="#FF7A9C"/><circle cx="28" cy="64" r="4.5" fill="#35C46A"/><circle cx="72" cy="64" r="4.5" fill="#35C46A"/></g>'
    + dotsOf([[26, 81], [38, 81], [50, 81], [62, 81], [74, 81]], 2.6, '#FFF3C4'),
  castle: '<path d="M6 46 H94 V92 H6 Z" fill="#E9D8F5" stroke="#A98AC9" stroke-width="2.5" stroke-linejoin="round"/><path d="M42 30 H58 V48 H42 Z" fill="#F4E9FB" stroke="#A98AC9" stroke-width="2.5"/>'
    + '<path d="M28 47 V91 M72 47 V91" stroke="#A98AC9" stroke-width="2"/>'
    + '<g fill="#FF8FB8" stroke="#D9628F" stroke-width="2.5" stroke-linejoin="round"><path d="M6 46 L17 21 L28 46 Z"/><path d="M72 46 L83 21 L94 46 Z"/><path d="M42 30 L50 8 L58 30 Z"/></g>'
    + '<path d="M39 92 V74 Q39 62 50 62 Q61 62 61 74 V92 Z" fill="#9B6B43" stroke="#7A5232" stroke-width="2"/>' + line('M50 63 V91', '#7A5232', 1.8) + '<circle cx="54" cy="80" r="1.6" fill="#FFD43B"/>'
    + '<g fill="#7FD6FF" stroke="#fff" stroke-width="1.8"><path d="M13 66 V59 Q17 53 21 59 V66 Z"/><path d="M79 66 V59 Q83 53 87 59 V66 Z"/><circle cx="50" cy="39" r="3.8"/></g>'
    + line('M10 78 H16 M18 84 H24 M76 84 H82 M84 78 H90 M34 54 H40 M60 54 H66', '#C9B0DE', 2.4),
  dragon: '<path d="M41 44 Q43 20 57 5 Q62 15 72 19 Q83 20 93 13 Q88 34 69 45 L58 62 Z" fill="#FFB95C" stroke="#E08A2B" stroke-width="2.5" stroke-linejoin="round"/>' + line('M57 8 L54 48 M72 20 L59 50 M90 16 L63 50', '#E08A2B', 2)
    + '<path d="M24 15 L28 1 L36 21 Z" fill="#FFE066" stroke="#E0AC00" stroke-width="1.5" stroke-linejoin="round"/>'
    + `<path d="${through([[5, 36], [19, 13], [37, 24], [41, 44], [69, 45], [80, 61], [97, 46], [91, 78], [70, 93], [34, 93], [24, 52]], [1, 7])}" fill="#5CC98A" stroke="#2F9A60" stroke-width="2.5" stroke-linejoin="round"/>`
    + '<path d="M26 50 Q35 56 37 70 Q42 84 54 92 H37 Q26 82 25 60 Z" fill="#FFF0B8"/>' + line('M27 62 H34 M28 72 H37 M33 82 H43', '#E8CF7A', 2)
    + eye(22, 26, 4.5) + cheek(26, 37) + dotsOf([[9.5, 32]], 1.3, INK) + line('M8 40 Q15 43 21 40', INK, 2)
    + line('M48 92 Q48 80 58 79 Q68 80 69 92', '#2F9A60', 2.2) + dotsOf([[72, 66], [80, 74], [64, 60]], 2.4, '#3FAE73'),
  dinosaur: shape(D.dinosaur, [7, 9, 10, 12, 13], '#8FD14F', '#5F9E2A')
    + dotsOf([[50, 52], [62, 50], [72, 59], [56, 63], [30, 36], [44, 64]], 3.4, '#6FB535')
    + '<path d="M25 58 Q36 78 50 75 Q64 78 74 72 Q58 70 46 68 Q34 66 25 58 Z" fill="#DDF2B0" opacity=".85"/>'
    + eye(20, 19, 4.2) + cheek(25, 27, 3) + dotsOf([[8.5, 23]], 1.2, INK) + line('M8 29 Q14 32 19 30', INK, 2)
    + dotsOf([[30, 91], [35, 91], [61, 91], [66, 91]], 1.8, '#fff'),
  volcano: `<path d="${through(D.volcano.slice(2, 11), [1, 2, 4, 6, 8, 9])}" fill="#FFB347" stroke="#F08A24" stroke-width="2.5" stroke-linejoin="round"/>`
    + '<path d="M40 40 Q34 28 39 17 Q46 27 50 25 Q54 27 61 17 Q66 29 60 40 Z" fill="#FFE066"/>'
    + '<path d="M4 93 L20 64 L34 40 H66 L80 64 L96 93 Z" fill="#A97C5A" stroke="#7F583B" stroke-width="2.5" stroke-linejoin="round"/>'
    + '<path d="M34 40 H66 L71 49 Q67 58 63 50 Q60 46 57 56 Q56 74 50 72 Q45 70 45 56 Q42 46 38 54 Q33 58 29 49 Z" fill="#FF8A1F" stroke="#F06A00" stroke-width="1.5"/>'
    + line('M18 82 L26 68 M80 82 L74 72 M34 86 L38 76 M62 88 L64 78', '#8E6646', 3) + dotsOf([[14, 10], [87, 10], [50, 4]], 2.6, '#FF8A1F'),
  elephant: shape(D.elephant, [6, 7, 8, 10, 11], '#A9B8D6', '#7588AE')
    + '<path d="M40 24 Q60 20 62 40 Q62 58 48 60 Q36 54 36 40 Q36 30 40 24 Z" fill="#C3CFE6" stroke="#7588AE" stroke-width="2.2"/><path d="M44 31 Q55 29 56 41 Q55 51 48 53 Q42 48 42 40 Q42 34 44 31 Z" fill="#FFC2D9"/>'
    + eye(24, 34, 4.2) + cheek(27, 46) + line('M7 60 Q12 62 18 60 M6 68 Q11 71 17 69', '#7588AE', 2)
    + '<path d="M22 58 Q14 60 12 52 Q18 54 24 50 Z" fill="#fff" stroke="#C9D3E6" stroke-width="1.2"/>'
    + line('M92 42 Q99 50 96 62', '#7588AE', 3) + dotsOf([[96, 64]], 2.8, '#7588AE') + dotsOf([[32, 90], [38, 90], [43.5, 90], [76, 90], [82, 90], [88, 90]], 2, '#fff'),
  palm: '<path d="M44 46 L40 95 H60 L58 46 Z" fill="#B98350" stroke="#8A5A2B" stroke-width="2.5" stroke-linejoin="round"/>' + line('M43.5 60 Q51 64 57.5 60 M42.5 71 Q51 75 58 71 M41.5 82 Q51 86 58.5 82', '#8A5A2B', 2.2)
    + shape(D.palm.slice(1, 12), [1, 2, 4, 6, 8, 10, 11], '#35C46A', '#23994F')
    + line('M48 42 Q30 44 16 56 M47 36 Q32 28 18 14 M53 36 Q68 28 82 14 M52 42 Q70 44 84 56 M50 34 V10', '#7FE0A2', 2.6)
    + '<g fill="#8A5A2B" stroke="#5B3A12" stroke-width="1.5"><circle cx="45" cy="48" r="5.5"/><circle cx="56" cy="49" r="5.5"/></g>' + dotsOf([[43.5, 46.5], [54.5, 47.5]], 1.4, '#D9A873'),
  robot: line('M50 7 V-1', '#7588AE', 2.5) + dotsOf([[50, -2]], 3.4, '#FF8FB8')
    + '<path d="M33 33 L8 42 V66 L26 64 Z M67 33 L92 42 V66 L74 64 Z" fill="#7FD6FF" stroke="#3FA3D6" stroke-width="2.5" stroke-linejoin="round"/>'
    + '<path d="M26 65 V94 L50 78 L74 94 V65 Z" fill="#FFB347" stroke="#E08A2B" stroke-width="2.5" stroke-linejoin="round"/>'
    + '<path d="M33 33 H67 L74 64 V71 H26 V64 Z" fill="#B7E8FF" stroke="#3FA3D6" stroke-width="2.5" stroke-linejoin="round"/>'
    + '<rect x="33" y="7" width="34" height="26" rx="3" fill="#D5F2FF" stroke="#3FA3D6" stroke-width="2.5"/>'
    + eye(42.5, 17, 4.2) + eye(57.5, 17, 4.2) + line('M42 26 Q50 31 58 26', INK, 2.2) + cheek(37.5, 25, 2.5) + cheek(62.5, 25, 2.5)
    + '<path d="M50 60 L41 51 Q38 43 45 43 Q49 43 50 47 Q51 43 55 43 Q62 43 59 51 Z" fill="#FF7A9C"/>' + dotsOf([[36, 65], [50, 66], [64, 65]], 2, '#FFD43B'),
  spaceship: '<path d="M22 70 L13 93 L38 76 Z M78 70 L87 93 L62 76 Z" fill="#B8C2CF" stroke="#8593A6" stroke-width="2.5" stroke-linejoin="round"/>'
    + `<path d="${through([[27, 42], [33, 20], [50, 8], [67, 20], [73, 42], [50, 50]], [1, 5])}" fill="#C9F0FF" stroke="#5FB8DE" stroke-width="2.5"/>`
    + '<path d="M42 46 Q38 26 50 25 Q62 26 58 46 Z" fill="#8FD14F" stroke="#5F9E2A" stroke-width="2"/>' + eye(46, 34, 2.8) + eye(54, 34, 2.8) + line('M47 40 Q50 42 53 40', INK, 1.6)
    + '<path d="M4 54 L27 42 Q50 51 73 42 L96 54 L78 70 L62 76 H38 L22 70 Z" fill="#B57BEA" stroke="#8E4FC9" stroke-width="2.5" stroke-linejoin="round"/>'
    + dotsOf([[18, 55], [34, 59], [50, 61], [66, 59], [82, 55]], 3.6, '#FFE066') + '<path d="M36 18 Q40 13 46 12" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>',
};

export const DOT_PICTURES = Object.fromEntries(Object.keys(D).map((id) => [id, { dots: D[id], art: ART[id] }]));
