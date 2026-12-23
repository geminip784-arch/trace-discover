// data/finds.js — everything the find and count scenes show (Slices 5C and 5G).
// Ported from docs/mockups/mockup4.html: the objects' art, the four backdrops
// (Slice 5G took every find-object shape out of them: window suns became clouds,
// the framed star a landscape, the bedroom's wallpaper stars dots, the chalk circle a triangle),
// the small countable things and their pools, the basket and the toy box.
// The Slice 5C art was generated once from the mockup and is not hand-edited
// (Slice 5M part 3 took the little faces off the drawings that stayed);
// Slice 5G's pictures and outdoor places are drawn in data/find-art.js.
// Slice 5H: the lunchbox's printed star became two stripes, so it is never taken for a star.
//
// Coordinates: a backdrop is 1280 x 640. A spot is { x, bottom, w }: the
// object's centre, the y its base sits on, and its width (its height is
// w * 1.2, from the 200 x 240 art). Every spot stays visible and clear of the
// left button column on screens from 1280 x 800 to 1280 x 626 (tests/finds.test.js).

import { ART, BACKDROPS } from './find-art.js';
import { TWEMOJI } from './twemoji.js';

// One word per object, always the same. letter: the capital it starts with
// (and its first sound: words start with the letter's sound, not its name).
// places: the one or two places (PLACES, below) a 4-year-old expects it in.
// animal: true for a living creature; a scene borrowing a picture from another
// place takes portable things (food, toys, small objects) before animals.
// finds: false keeps a picture out of find scenes (and the Letter to picture
// game) while it still shows on her shelf of finds and in the Shadow game.
export const OBJECTS = [
  {
    id: 'egg', word: 'egg', letter: 'E', places: ['kitchen'], reward: 'egg',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><ellipse cx="100" cy="226" rx="58" ry="9" fill="#000" opacity=".12"/><g class="egg" style="transform-origin:100px 170px"><ellipse cx="100" cy="106" rx="46" ry="58" fill="#FFF6E5" stroke="#EAD5AE" stroke-width="4"/><circle cx="84" cy="104" r="6" fill="#3B2416"/><circle cx="116" cy="104" r="6" fill="#3B2416"/><circle cx="86" cy="102" r="2" fill="#fff"/><circle cx="118" cy="102" r="2" fill="#fff"/><path d="M90 124 Q100 134 110 124" fill="none" stroke="#3B2416" stroke-width="3.5" stroke-linecap="round"/><circle cx="70" cy="122" r="7" fill="#FF8FAB" opacity=".6"/><circle cx="130" cy="122" r="7" fill="#FF8FAB" opacity=".6"/></g><path d="M58 160 H142 L128 218 H72 Z" fill="#FF6B6B"/><rect x="52" y="152" width="96" height="14" rx="7" fill="#E84C4C"/><path d="M76 184 H124" stroke="#fff" stroke-width="5" opacity=".6" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'eraser', word: 'eraser', letter: 'E', places: ['study'], finds: false, reward: 'eraser',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><ellipse cx="100" cy="224" rx="74" ry="9" fill="#000" opacity=".12"/><g transform="rotate(-10 100 170)"><g class="wob" style="transform-origin:100px 170px"><rect x="26" y="126" width="148" height="88" rx="16" fill="#FF9EC4"/><rect x="26" y="126" width="54" height="88" rx="16" fill="#4D96FF"/><rect x="62" y="126" width="18" height="88" fill="#4D96FF"/></g></g></svg>`,
  },
  {
    id: 'elephant', word: 'elephant', letter: 'E', places: ['bedroom', 'living'], reward: 'elephant',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><ellipse cx="100" cy="228" rx="70" ry="9" fill="#000" opacity=".12"/><g class="ele" style="transform-origin:100px 220px"><ellipse cx="108" cy="168" rx="66" ry="50" fill="#A9B4D6"/><rect x="58" y="190" width="24" height="34" rx="10" fill="#A9B4D6"/><rect x="132" y="190" width="24" height="34" rx="10" fill="#A9B4D6"/><ellipse cx="44" cy="118" rx="34" ry="40" fill="#C2CBE6"/><circle cx="70" cy="124" r="40" fill="#A9B4D6"/><path d="M44 140 Q24 176 42 204 Q48 212 56 204 Q44 182 62 152 Z" fill="#A9B4D6"/><circle cx="80" cy="116" r="6" fill="#2A2370"/><circle cx="82" cy="114" r="2" fill="#fff"/><circle cx="90" cy="136" r="7" fill="#FF9EB5" opacity=".6"/><path d="M168 150 q14 -6 16 10" stroke="#A9B4D6" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M120 120 H160 V150 H120 Z" fill="#FF8FC7" opacity=".9"/></g></svg>`,
  },
  {
    id: 'fan', word: 'fan', letter: 'F', places: ['kitchen', 'living'], reward: 'fan',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><ellipse cx="100" cy="226" rx="58" ry="12" fill="#3F6FB5"/><rect x="92" y="150" width="16" height="76" rx="6" fill="#5B8FD9"/><circle cx="100" cy="92" r="68" fill="#E8F3FF" stroke="#4D96FF" stroke-width="8"/><g class="blades" style="transform-origin:100px 92px"><ellipse cx="100" cy="56" rx="17" ry="32" fill="#4D96FF"/><ellipse cx="100" cy="56" rx="17" ry="32" fill="#4D96FF" transform="rotate(90 100 92)"/><ellipse cx="100" cy="56" rx="17" ry="32" fill="#4D96FF" transform="rotate(180 100 92)"/><ellipse cx="100" cy="56" rx="17" ry="32" fill="#4D96FF" transform="rotate(270 100 92)"/></g><circle cx="100" cy="92" r="15" fill="#FFD43B" stroke="#E7B500" stroke-width="4"/></svg>`,
  },
  {
    id: 'flag', word: 'flag', letter: 'F', places: ['study'], reward: 'flag',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><ellipse cx="100" cy="224" rx="48" ry="9" fill="#000" opacity=".12"/><rect x="94" y="40" width="10" height="184" rx="5" fill="#9B6B43"/><circle cx="99" cy="36" r="10" fill="#FFD43B"/><g class="cloth" style="transform-origin:104px 60px"><path d="M104 50 C130 38 152 64 186 50 L186 122 C152 136 130 110 104 122 Z" fill="#FF6B6B"/><path d="M146 66 l7 16 17 2 -13 11 4 17 -15 -9 -15 9 4 -17 -13 -11 17 -2z" fill="#fff"/></g></svg>`,
  },
  {
    id: 'fork', word: 'fork', letter: 'F', places: ['kitchen'], reward: 'fork',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><ellipse cx="100" cy="228" rx="46" ry="8" fill="#000" opacity=".12"/><g class="fk" style="transform-origin:100px 160px"><rect x="74" y="22" width="10" height="56" rx="5" fill="#B8C2CF"/><rect x="88" y="22" width="10" height="56" rx="5" fill="#B8C2CF"/><rect x="102" y="22" width="10" height="56" rx="5" fill="#B8C2CF"/><rect x="116" y="22" width="10" height="56" rx="5" fill="#B8C2CF"/><rect x="72" y="68" width="56" height="22" rx="11" fill="#B8C2CF"/><rect x="92" y="84" width="16" height="96" rx="8" fill="#9AA6B5"/><rect x="96" y="92" width="5" height="70" rx="2" fill="#fff" opacity=".5"/></g><path d="M60 150 H140 L130 224 H70 Z" fill="#FF8FD6"/><rect x="54" y="142" width="92" height="14" rx="7" fill="#E86BBE"/><circle cx="86" cy="186" r="5" fill="#fff" opacity=".6"/><circle cx="112" cy="196" r="5" fill="#fff" opacity=".6"/></svg>`,
  },
  {
    id: 'frock', word: 'frock', letter: 'F', places: ['bedroom'], reward: 'frock',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><path d="M100 18 q0 -12 10 -10" stroke="#9B6B43" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M46 46 Q100 18 154 46" stroke="#9B6B43" stroke-width="7" fill="none" stroke-linecap="round"/><g class="frk" style="transform-origin:100px 40px"><path d="M70 46 H130 L168 214 Q100 232 32 214 Z" fill="#FFF3E3" stroke="#F2D9A8" stroke-width="3"/><path d="M70 46 H130 L134 70 H66 Z" fill="#F2D9A8"/><g fill="#FF8FB8"><circle cx="80" cy="110" r="8"/><circle cx="118" cy="100" r="8"/><circle cx="98" cy="146" r="8"/><circle cx="66" cy="182" r="8"/><circle cx="136" cy="176" r="8"/><circle cx="104" cy="196" r="7"/></g><g fill="#FFD43B"><circle cx="80" cy="110" r="3"/><circle cx="118" cy="100" r="3"/><circle cx="98" cy="146" r="3"/><circle cx="66" cy="182" r="3"/><circle cx="136" cy="176" r="3"/><circle cx="104" cy="196" r="3"/></g></g></svg>`,
  },
  {
    id: 'hat', word: 'hat', letter: 'H', places: ['living', 'bedroom'], reward: 'hat',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><circle cx="100" cy="20" r="10" fill="#9B6B43"/><path d="M100 28 V48" stroke="#9B6B43" stroke-width="6" stroke-linecap="round"/><g class="swing" style="transform-origin:100px 40px"><ellipse cx="100" cy="160" rx="90" ry="24" fill="#3A7FE0"/><path d="M44 156 C44 66 156 66 156 156 Z" fill="#4D96FF"/><rect x="46" y="130" width="108" height="20" fill="#FFD43B"/><circle cx="132" cy="120" r="12" fill="#FF8FAB"/><circle cx="132" cy="120" r="5" fill="#FFF3B0"/></g></svg>`,
  },
  {
    id: 'heart', word: 'heart', letter: 'H', places: ['study', 'living'], reward: 'heart',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><ellipse cx="100" cy="228" rx="52" ry="8" fill="#000" opacity=".1"/><g class="beat" style="transform-origin:100px 140px"><path d="M100 220 C14 150 24 66 68 60 C90 57 100 74 100 84 C100 74 110 57 132 60 C176 66 186 150 100 220 Z" fill="#FF5C7C"/><ellipse cx="62" cy="92" rx="16" ry="10" fill="#fff" opacity=".45" transform="rotate(-30 62 92)"/><circle cx="78" cy="124" r="7" fill="#3B2416"/><circle cx="122" cy="124" r="7" fill="#3B2416"/><circle cx="80" cy="122" r="2.5" fill="#fff"/><circle cx="124" cy="122" r="2.5" fill="#fff"/><path d="M86 146 Q100 160 114 146" fill="none" stroke="#3B2416" stroke-width="4" stroke-linecap="round"/></g></svg>`,
  },
  {
    id: 'honey', word: 'honey', letter: 'H', places: ['kitchen'], reward: 'honey',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><ellipse cx="100" cy="228" rx="64" ry="8" fill="#000" opacity=".12"/><g class="jar" style="transform-origin:100px 224px"><rect x="44" y="96" width="112" height="128" rx="30" fill="#FFB703"/><rect x="58" y="112" width="14" height="86" rx="7" fill="#fff" opacity=".35"/><rect x="66" y="138" width="68" height="50" rx="12" fill="#FFF3B0"/><path d="M100 148 l14 8 v16 l-14 8 l-14 -8 v-16 z" fill="#FFB703"/><rect x="52" y="70" width="96" height="30" rx="10" fill="#FF6B6B"/><path d="M52 92 q12 12 24 0 q12 12 24 0 q12 12 24 0 q12 12 24 0" fill="#FF6B6B"/></g><g class="drip"><path d="M154 112 C144 132 144 146 154 148 C164 146 164 132 154 112 Z" fill="#FFB703"/></g></svg>`,
  },
  {
    id: 'ice-cream', word: 'ice cream', letter: 'I', places: ['kitchen'], finds: false, reward: 'ice',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><path d="M64 124 L100 230 L136 124 Z" fill="#F2B66D"/><g stroke="#D9934A" stroke-width="3" opacity=".8"><line x1="76" y1="150" x2="122" y2="196"/><line x1="124" y1="150" x2="84" y2="200"/><line x1="70" y1="134" x2="130" y2="134"/></g><g class="scoop2"><circle cx="100" cy="62" r="34" fill="#9EE6C9"/><circle cx="84" cy="52" r="7" fill="#fff" opacity=".5"/></g><circle cx="100" cy="106" r="42" fill="#FF9EC4"/><circle cx="70" cy="132" r="10" fill="#FF9EC4"/><circle cx="96" cy="140" r="9" fill="#FF9EC4"/><circle cx="124" cy="134" r="10" fill="#FF9EC4"/><circle cx="86" cy="102" r="5" fill="#3B2416"/><circle cx="114" cy="102" r="5" fill="#3B2416"/><path d="M90 116 Q100 124 110 116" fill="none" stroke="#3B2416" stroke-width="3" stroke-linecap="round"/><g class="cherry"><circle cx="104" cy="66" r="10" fill="#E8203A"/><path d="M104 58 q4 -14 14 -16" stroke="#2F9E5B" stroke-width="3" fill="none" stroke-linecap="round"/></g></svg>`,
  },
  {
    id: 'ink', word: 'ink', letter: 'I', places: ['study'], reward: 'ink',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><ellipse cx="100" cy="226" rx="62" ry="9" fill="#000" opacity=".12"/><g class="bottle" style="transform-origin:100px 214px"><rect x="48" y="112" width="104" height="104" rx="20" fill="#2A2370"/><rect x="64" y="142" width="72" height="48" rx="8" fill="#fff"/><path d="M100 148 C88 164 88 176 100 178 C112 176 112 164 100 148 Z" fill="#2A2370"/><rect x="78" y="86" width="44" height="30" fill="#2A2370"/><rect x="72" y="66" width="56" height="26" rx="6" fill="#FF6B6B"/><rect x="58" y="122" width="10" height="60" rx="5" fill="#fff" opacity=".25"/></g><g class="drop"><path d="M176 70 C164 92 164 110 176 112 C188 110 188 92 176 70 Z" fill="#4D96FF"/></g></svg>`,
  },
  {
    id: 'insect', word: 'insect', letter: 'I', places: ['living', 'bedroom'], animal: true, reward: 'insect',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><g class="bug" style="transform-origin:100px 150px"><g stroke="#2A2370" stroke-width="6" stroke-linecap="round"><line x1="46" y1="130" x2="22" y2="120"/><line x1="44" y1="160" x2="18" y2="166"/><line x1="154" y1="130" x2="178" y2="120"/><line x1="156" y1="160" x2="182" y2="166"/><line x1="92" y1="62" x2="76" y2="36"/><line x1="108" y1="62" x2="124" y2="36"/></g><ellipse cx="100" cy="144" rx="62" ry="58" fill="#FF4D4D"/><path d="M100 88 V202" stroke="#2A2370" stroke-width="5"/><circle cx="72" cy="122" r="11" fill="#2A2370"/><circle cx="128" cy="122" r="11" fill="#2A2370"/><circle cx="70" cy="168" r="10" fill="#2A2370"/><circle cx="130" cy="168" r="10" fill="#2A2370"/><circle cx="100" cy="82" r="28" fill="#2A2370"/><circle cx="90" cy="76" r="7" fill="#fff"/><circle cx="110" cy="76" r="7" fill="#fff"/><circle cx="91" cy="77" r="3" fill="#2A2370"/><circle cx="111" cy="77" r="3" fill="#2A2370"/><circle cx="76" cy="36" r="5" fill="#2A2370"/><circle cx="124" cy="36" r="5" fill="#2A2370"/></g></svg>`,
  },
  {
    id: 'lamp', word: 'lamp', letter: 'L', places: ['study', 'bedroom'], reward: 'lamp',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><defs><radialGradient id="td-lamp-glow"><stop offset="0" stop-color="#FFF3A8" stop-opacity=".95"/><stop offset=".55" stop-color="#FFE066" stop-opacity=".45"/><stop offset="1" stop-color="#FFE066" stop-opacity="0"/></radialGradient></defs><circle class="glow" cx="100" cy="70" r="170" fill="url(#td-lamp-glow)" opacity="0"/><ellipse cx="100" cy="224" rx="54" ry="12" fill="#7A4E2D"/><rect x="94" y="96" width="12" height="130" rx="5" fill="#9B6B43"/><polygon points="56,22 144,22 176,100 24,100" fill="#FFD43B" stroke="#E7B500" stroke-width="4" stroke-linejoin="round"/><path d="M62 26 H138" stroke="#FFF3B0" stroke-width="7" stroke-linecap="round"/><path d="M42 62 H158" stroke="#FFF3B0" stroke-width="6" stroke-linecap="round" opacity=".8"/><circle cx="100" cy="100" r="7" fill="#FFF3B0"/></svg>`,
  },
  {
    id: 'lemon', word: 'lemon', letter: 'L', places: ['kitchen'], reward: 'lemon',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><ellipse cx="100" cy="226" rx="70" ry="9" fill="#000" opacity=".12"/><g class="drops"><circle cx="38" cy="96" r="8" fill="#FFE14D"/><circle cx="168" cy="88" r="7" fill="#FFE14D"/><circle cx="62" cy="70" r="6" fill="#FFE14D"/><circle cx="146" cy="62" r="5" fill="#FFE14D"/></g><g class="lem" style="transform-origin:100px 210px"><ellipse cx="22" cy="156" rx="12" ry="10" fill="#FFE14D"/><ellipse cx="178" cy="156" rx="12" ry="10" fill="#FFE14D"/><ellipse cx="100" cy="156" rx="76" ry="58" fill="#FFE14D" stroke="#F2C300" stroke-width="4"/><ellipse cx="122" cy="96" rx="24" ry="10" fill="#35D07F" transform="rotate(-25 122 96)"/><circle cx="82" cy="150" r="6" fill="#3B2416"/><circle cx="118" cy="150" r="6" fill="#3B2416"/><path d="M88 168 Q100 178 112 168" fill="none" stroke="#3B2416" stroke-width="3.5" stroke-linecap="round"/><circle cx="68" cy="166" r="7" fill="#FF8FAB" opacity=".5"/><circle cx="132" cy="166" r="7" fill="#FF8FAB" opacity=".5"/></g></svg>`,
  },
  {
    id: 'lunchbox', word: 'lunchbox', letter: 'L', places: ['kitchen', 'study'], reward: 'lunch',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><ellipse cx="100" cy="224" rx="74" ry="9" fill="#000" opacity=".12"/><g class="pop"><circle cx="100" cy="124" r="26" fill="#FF3B3B"/><path d="M100 98 q4 -16 18 -18" stroke="#2F9E5B" stroke-width="6" fill="none" stroke-linecap="round"/><ellipse cx="114" cy="90" rx="10" ry="6" fill="#35D07F" transform="rotate(-30 114 90)"/></g><rect x="22" y="126" width="156" height="92" rx="16" fill="#FF6B6B"/><rect x="22" y="156" width="156" height="11" fill="#FFD43B"/><rect x="22" y="180" width="156" height="11" fill="#FFD43B"/><g class="lid" style="transform-origin:22px 126px"><rect x="22" y="98" width="156" height="32" rx="12" fill="#E84C4C"/><path d="M70 98 C70 70 130 70 130 98" stroke="#7A4E2D" stroke-width="10" fill="none" stroke-linecap="round"/><rect x="90" y="120" width="20" height="16" rx="4" fill="#FFD43B"/></g></svg>`,
  },
  {
    id: 'teddy', word: 'teddy', letter: 'T', places: ['living', 'bedroom'], reward: 'hop', // Slice 5M: was 'toys' (old saved finds of 'toys' show as teddy)
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><ellipse cx="100" cy="228" rx="86" ry="9" fill="#000" opacity=".12"/><g class="tcar"><rect x="104" y="188" width="82" height="26" rx="10" fill="#4D96FF"/><path d="M122 188 L132 168 H166 L176 188 Z" fill="#7FB8FF"/><circle cx="126" cy="216" r="11" fill="#2A2370"/><circle cx="168" cy="216" r="11" fill="#2A2370"/><circle cx="126" cy="216" r="4" fill="#fff"/><circle cx="168" cy="216" r="4" fill="#fff"/></g><g class="tb1"><rect x="14" y="166" width="60" height="58" rx="8" fill="#FF6B6B"/><rect x="22" y="174" width="44" height="10" rx="4" fill="#fff" opacity=".4"/></g><g class="tb2"><rect x="24" y="108" width="52" height="54" rx="8" fill="#FFD43B"/><rect x="31" y="115" width="38" height="9" rx="4" fill="#fff" opacity=".5"/></g><g class="tbear" transform="translate(70,6) scale(.64)"><ellipse cx="100" cy="230" rx="64" ry="10" fill="#000" opacity=".12"/><ellipse cx="66" cy="214" rx="26" ry="20" fill="#B07A4F"/><ellipse cx="134" cy="214" rx="26" ry="20" fill="#B07A4F"/><ellipse cx="66" cy="216" rx="14" ry="10" fill="#E8C9A6"/><ellipse cx="134" cy="216" rx="14" ry="10" fill="#E8C9A6"/><ellipse cx="100" cy="164" rx="58" ry="58" fill="#B07A4F"/><ellipse cx="100" cy="172" rx="36" ry="40" fill="#E8C9A6"/><ellipse cx="46" cy="152" rx="16" ry="30" fill="#B07A4F" transform="rotate(20 46 152)"/><g class="arm" style="transform-origin:148px 132px"><ellipse cx="156" cy="148" rx="16" ry="30" fill="#B07A4F" transform="rotate(-20 156 148)"/></g><circle cx="62" cy="52" r="20" fill="#B07A4F"/><circle cx="62" cy="52" r="11" fill="#E8C9A6"/><circle cx="138" cy="52" r="20" fill="#B07A4F"/><circle cx="138" cy="52" r="11" fill="#E8C9A6"/><circle cx="100" cy="86" r="52" fill="#B07A4F"/><ellipse cx="100" cy="102" rx="24" ry="18" fill="#E8C9A6"/><ellipse cx="100" cy="94" rx="8" ry="6" fill="#3B2416"/><path d="M92 108 Q100 116 108 108" fill="none" stroke="#3B2416" stroke-width="3" stroke-linecap="round"/><circle cx="80" cy="78" r="6" fill="#3B2416"/><circle cx="120" cy="78" r="6" fill="#3B2416"/><circle cx="82" cy="76" r="2" fill="#fff"/><circle cx="122" cy="76" r="2" fill="#fff"/><polygon points="100,138 78,126 78,150" fill="#FF6B6B"/><polygon points="100,138 122,126 122,150" fill="#FF6B6B"/><circle cx="100" cy="138" r="7" fill="#E84C4C"/></g></svg>`,
  },
  {
    id: 'tiger', word: 'tiger', letter: 'T', places: ['study', 'bedroom'], reward: 'tiger',
    art: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><g class="tilt" style="transform-origin:100px 110px"><rect x="14" y="6" width="172" height="204" rx="14" fill="#B7814A"/><rect x="26" y="18" width="148" height="180" rx="8" fill="#FFF1C9"/><circle cx="62" cy="62" r="22" fill="#FFA63D"/><circle cx="62" cy="62" r="11" fill="#FFE0B0"/><circle cx="138" cy="62" r="22" fill="#FFA63D"/><circle cx="138" cy="62" r="11" fill="#FFE0B0"/><circle cx="100" cy="110" r="56" fill="#FFA63D"/><g stroke="#5B3A12" stroke-width="6" stroke-linecap="round"><line x1="100" y1="58" x2="100" y2="76"/><line x1="82" y1="62" x2="86" y2="78"/><line x1="118" y1="62" x2="114" y2="78"/><line x1="50" y1="106" x2="66" y2="110"/><line x1="52" y1="126" x2="68" y2="124"/><line x1="150" y1="106" x2="134" y2="110"/><line x1="148" y1="126" x2="132" y2="124"/></g><ellipse cx="100" cy="136" rx="30" ry="22" fill="#fff"/><path d="M90 122 H110 L100 134 Z" fill="#FF6B8A"/><path d="M100 134 V142 M86 146 Q100 156 114 146" fill="none" stroke="#5B3A12" stroke-width="4" stroke-linecap="round"/><circle cx="80" cy="102" r="7" fill="#2A2370"/><circle cx="120" cy="102" r="7" fill="#2A2370"/><circle cx="82" cy="100" r="2.5" fill="#fff"/><circle cx="122" cy="100" r="2.5" fill="#fff"/></g></svg>`,
  },
  // Slice 10E part 2: redrawn in data/find-art.js, so it is never taken for an apple.
  { id: 'tomato', word: 'tomato', letter: 'T', places: ['kitchen'], reward: 'tomato', art: ART.tomato },
  // Slice 5G: sound-first pictures for every letter (art in data/find-art.js).
  { id: 'apple', word: 'apple', letter: 'A', places: ['kitchen', 'garden'], reward: 'wobble', art: ART.apple },
  { id: 'ant', word: 'ant', letter: 'A', places: ['garden'], animal: true, reward: 'hop', art: ART.ant },
  { id: 'alligator', word: 'alligator', letter: 'A', places: ['zoo'], animal: true, reward: 'hop', art: ART.alligator },
  { id: 'ball', word: 'ball', letter: 'B', places: ['living', 'bedroom'], reward: 'hop', art: ART.ball },
  { id: 'banana', word: 'banana', letter: 'B', places: ['kitchen'], reward: 'wobble', art: ART.banana },
  { id: 'bus', word: 'bus', letter: 'B', places: ['bedroom', 'living'], reward: 'hop', art: ART.bus },
  { id: 'cat', word: 'cat', letter: 'C', places: ['garden'], animal: true, reward: 'hop', art: ART.cat },
  { id: 'cup', word: 'cup', letter: 'C', places: ['kitchen'], reward: 'wobble', art: ART.cup },
  { id: 'cake', word: 'cake', letter: 'C', places: ['kitchen'], reward: 'wobble', art: ART.cake },
  { id: 'dog', word: 'dog', letter: 'D', places: ['garden'], animal: true, reward: 'hop', art: ART.dog },
  { id: 'duck', word: 'duck', letter: 'D', places: ['garden'], animal: true, reward: 'hop', art: ART.duck },
  { id: 'drum', word: 'drum', letter: 'D', places: ['living', 'bedroom'], reward: 'hop', art: ART.drum },
  { id: 'envelope', word: 'envelope', letter: 'E', places: ['study', 'living'], reward: 'wobble', art: ART.envelope },
  { id: 'fish', word: 'fish', letter: 'F', places: ['sea'], animal: true, reward: 'hop', art: ART.fish },
  { id: 'goat', word: 'goat', letter: 'G', places: ['garden'], animal: true, reward: 'hop', art: ART.goat },
  { id: 'gift', word: 'gift', letter: 'G', places: ['living', 'bedroom'], reward: 'hop', art: ART.gift },
  { id: 'grapes', word: 'grapes', letter: 'G', places: ['kitchen', 'garden'], reward: 'wobble', art: ART.grapes },
  { id: 'horse', word: 'horse', letter: 'H', places: ['garden'], animal: true, reward: 'hop', art: ART.horse },
  { id: 'igloo', word: 'igloo', letter: 'I', places: ['bedroom'], reward: 'wobble', art: ART.igloo },
  { id: 'jug', word: 'jug', letter: 'J', places: ['kitchen'], reward: 'wobble', art: ART.jug },
  { id: 'jellyfish', word: 'jellyfish', letter: 'J', places: ['sea'], animal: true, reward: 'hop', art: ART.jellyfish },
  { id: 'juice', word: 'juice', letter: 'J', places: ['kitchen'], reward: 'wobble', art: ART.juice },
  { id: 'kite', word: 'kite', letter: 'K', places: ['garden'], reward: 'swing', art: ART.kite },
  { id: 'key', word: 'key', letter: 'K', places: ['living', 'kitchen'], reward: 'swing', art: ART.key },
  { id: 'kettle', word: 'kettle', letter: 'K', places: ['kitchen'], reward: 'wobble', art: ART.kettle },
  { id: 'lion', word: 'lion', letter: 'L', places: ['zoo'], animal: true, reward: 'hop', art: ART.lion },
  { id: 'moon', word: 'moon', letter: 'M', places: ['bedroom'], reward: 'wobble', art: ART.moon },
  { id: 'mango', word: 'mango', letter: 'M', places: ['kitchen'], reward: 'wobble', art: ART.mango },
  { id: 'milk', word: 'milk', letter: 'M', places: ['kitchen'], reward: 'wobble', art: ART.milk },
  { id: 'nest', word: 'nest', letter: 'N', places: ['garden'], reward: 'wobble', art: ART.nest },
  { id: 'nut', word: 'nut', letter: 'N', places: ['kitchen', 'garden'], reward: 'wobble', art: ART.nut },
  { id: 'net', word: 'net', letter: 'N', places: ['sea'], reward: 'swing', art: ART.net },
  { id: 'octopus', word: 'octopus', letter: 'O', places: ['sea'], animal: true, reward: 'hop', art: ART.octopus },
  { id: 'orange', word: 'orange', letter: 'O', places: ['kitchen'], reward: 'wobble', art: ART.orange },
  { id: 'olive', word: 'olive', letter: 'O', places: ['kitchen'], reward: 'wobble', art: ART.olive },
  { id: 'pencil', word: 'pencil', letter: 'P', places: ['study'], reward: 'swing', art: ART.pencil },
  { id: 'pear', word: 'pear', letter: 'P', places: ['kitchen', 'garden'], reward: 'wobble', art: ART.pear },
  { id: 'parrot', word: 'parrot', letter: 'P', places: ['zoo'], animal: true, reward: 'hop', art: ART.parrot },
  { id: 'queen', word: 'queen', letter: 'Q', places: ['bedroom'], reward: 'hop', art: ART.queen },
  { id: 'quilt', word: 'quilt', letter: 'Q', places: ['bedroom'], reward: 'wobble', art: ART.quilt },
  { id: 'rabbit', word: 'rabbit', letter: 'R', places: ['garden'], animal: true, reward: 'hop', art: ART.rabbit },
  { id: 'ring', word: 'ring', letter: 'R', places: ['bedroom'], reward: 'swing', art: ART.ring },
  { id: 'rainbow', word: 'rainbow', letter: 'R', places: ['garden'], reward: 'wobble', art: ART.rainbow },
  { id: 'sun', word: 'sun', letter: 'S', places: ['sea'], reward: 'wobble', art: ART.sun },
  { id: 'sock', word: 'sock', letter: 'S', places: ['bedroom'], reward: 'wobble', art: ART.sock },
  { id: 'star', word: 'star', letter: 'S', places: ['bedroom', 'study'], reward: 'hop', art: ART.star },
  { id: 'umbrella', word: 'umbrella', letter: 'U', places: ['sea', 'living'], reward: 'swing', art: ART.umbrella },
  { id: 'umpire', word: 'umpire', letter: 'U', places: ['living', 'garden'], reward: 'hop', art: ART.umpire }, // Slice 5J part 2
  { id: 'van', word: 'van', letter: 'V', places: ['living', 'bedroom'], reward: 'hop', art: ART.van },
  { id: 'vase', word: 'vase', letter: 'V', places: ['living'], reward: 'wobble', art: ART.vase },
  { id: 'violin', word: 'violin', letter: 'V', places: ['living', 'study'], reward: 'swing', art: ART.violin },
  { id: 'watch', word: 'watch', letter: 'W', places: ['bedroom'], reward: 'swing', art: ART.watch },
  { id: 'whale', word: 'whale', letter: 'W', places: ['sea'], animal: true, reward: 'hop', art: ART.whale },
  { id: 'worm', word: 'worm', letter: 'W', places: ['garden'], animal: true, reward: 'hop', art: ART.worm },
  { id: 'yoyo', word: 'yo-yo', letter: 'Y', places: ['bedroom', 'living'], reward: 'swing', art: ART.yoyo },
  { id: 'yak', word: 'yak', letter: 'Y', places: ['zoo'], animal: true, reward: 'hop', art: ART.yak },
  { id: 'yogurt', word: 'yogurt', letter: 'Y', places: ['kitchen'], reward: 'wobble', art: ART.yogurt },
  { id: 'zebra', word: 'zebra', letter: 'Z', places: ['zoo'], animal: true, reward: 'hop', art: ART.zebra },
  { id: 'zip', word: 'zip', letter: 'Z', places: ['bedroom'], reward: 'swing', art: ART.zip },
];

// Slice 5M part 3: the find pictures that are Twemoji (CC BY 4.0; the pictures
// themselves are in data/twemoji.js, copied by `npm run twemoji`). Each one's
// code, and how it moves when she finds it (its `reward`: hop, wobble, swing or
// beat; CSS in index.html). A picture is Twemoji only when it makes her say the
// word: alligator, queen, nut, lamp, milk and the pictures with no emoji keep
// our drawings, without their little faces so they sit well beside the emoji.
export const TWEMOJI_FINDS = {
  egg: { emoji: '1f95a', move: 'wobble' },
  elephant: { emoji: '1f418', move: 'hop' },
  flag: { emoji: '1f6a9', move: 'swing' },
  frock: { emoji: '1f457', move: 'swing' },
  hat: { emoji: '1f452', move: 'swing' },
  heart: { emoji: '2764', move: 'beat' },
  honey: { emoji: '1f36f', move: 'wobble' },
  'ice-cream': { emoji: '1f368', move: 'wobble' },
  insect: { emoji: '1f41e', move: 'hop' },
  lemon: { emoji: '1f34b', move: 'wobble' },
  teddy: { emoji: '1f9f8', move: 'hop' },
  tiger: { emoji: '1f405', move: 'hop' },
  apple: { emoji: '1f34e', move: 'wobble' },
  ant: { emoji: '1f41c', move: 'hop' },
  ball: { emoji: '26bd', move: 'hop' },
  banana: { emoji: '1f34c', move: 'wobble' },
  bus: { emoji: '1f68c', move: 'hop' },
  cat: { emoji: '1f408', move: 'hop' },
  cup: { emoji: '2615', move: 'wobble' },
  cake: { emoji: '1f382', move: 'wobble' },
  dog: { emoji: '1f415', move: 'hop' },
  duck: { emoji: '1f986', move: 'hop' },
  drum: { emoji: '1f941', move: 'hop' },
  envelope: { emoji: '2709', move: 'wobble' },
  fish: { emoji: '1f41f', move: 'hop' },
  goat: { emoji: '1f410', move: 'hop' },
  gift: { emoji: '1f381', move: 'hop' },
  grapes: { emoji: '1f347', move: 'wobble' },
  horse: { emoji: '1f40e', move: 'hop' },
  jellyfish: { emoji: '1fabc', move: 'hop' },
  juice: { emoji: '1f9c3', move: 'wobble' },
  kite: { emoji: '1fa81', move: 'swing' },
  key: { emoji: '1f511', move: 'swing' },
  lion: { emoji: '1f981', move: 'hop' },
  moon: { emoji: '1f319', move: 'wobble' },
  // Slice 10E part 2: a yellow Pakistani mango (Chaunsa, Sindhri), not Twemoji's red one.
  mango: { emoji: '1f96d', move: 'wobble', colors: { '#EA564B': '#F4B31F', '#F97253': '#FFD54F' } },
  nest: { emoji: '1faba', move: 'wobble' },
  net: { emoji: '1f945', move: 'swing' },
  octopus: { emoji: '1f419', move: 'hop' },
  orange: { emoji: '1f34a', move: 'wobble' },
  olive: { emoji: '1fad2', move: 'wobble' },
  pencil: { emoji: '270f', move: 'swing' },
  pear: { emoji: '1f350', move: 'wobble' },
  parrot: { emoji: '1f99c', move: 'hop' },
  rabbit: { emoji: '1f407', move: 'hop' },
  ring: { emoji: '1f48d', move: 'swing' },
  rainbow: { emoji: '1f308', move: 'wobble' },
  sun: { emoji: '2600', move: 'wobble' },
  star: { emoji: '2b50', move: 'hop' },
  umbrella: { emoji: '2602', move: 'swing' },
  van: { emoji: '1f690', move: 'hop' },
  violin: { emoji: '1f3bb', move: 'swing' },
  watch: { emoji: '231a', move: 'swing' },
  whale: { emoji: '1f40b', move: 'hop' },
  worm: { emoji: '1fab1', move: 'hop' },
  yoyo: { emoji: '1fa80', move: 'swing' },
  zebra: { emoji: '1f993', move: 'hop' },
};

// A Twemoji picture in a find object's 200 x 240 box, standing on y = 224 like
// the drawings, with a ground shadow and the moving group.
export const emojiObjectArt = (code, colors = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible">`
  + '<ellipse cx="100" cy="226" rx="64" ry="9" fill="#000" opacity=".12"/>'
  + `<g class="anim" style="transform-origin:100px 220px"><svg x="28" y="80" width="144" height="144" viewBox="0 0 36 36">${recolor(TWEMOJI[code], colors)}</svg></g></svg>`;

// A Twemoji drawing with some fill colours changed (Twemoji is CC BY 4.0, which
// allows changes; the credits say these pictures' colours were changed).
// colors: { '#OLD': '#NEW' }.
export function recolor(svg, colors = {}) {
  let out = svg;
  for (const [from, to] of Object.entries(colors)) out = out.split(`fill="${from}"`).join(`fill="${to}"`);
  return out;
}

for (const o of OBJECTS) {
  const t = TWEMOJI_FINDS[o.id];
  if (t) Object.assign(o, { emoji: t.emoji, art: emojiObjectArt(t.emoji, t.colors), reward: t.move });
}

// The family test (December 2026): X starts no word she can picture, so its word
// holds it (fox), as ڑ ھ ی ے do in Urdu below. Not in OBJECTS: the games and the
// other letters' scenes sort those pictures by their first letter. Its picture is
// the clay fox of the front door (src/finds.js objectPicture).
export const INSIDE_OBJECTS = [
  {
    id: 'fox', word: 'fox', letter: 'X', inside: true, places: ['garden'], animal: true, emoji: null, reward: 'hop',
    art: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="art" style="overflow:visible"><g class="anim"><image href="assets/art/avatars/avatar-fox.webp" x="10" y="40" width="180" height="180"/></g></svg>',
  },
];

// Old saved ids of pictures that were renamed (Slice 5M: toys became teddy).
export const RENAMED_FINDS = { toys: 'teddy' };

// Pictures too alike to share a find scene, a count scene or a game set
// (Slice 5M: Twemoji's apple and our tomato are both round and red).
// Slice 10E part 2: the mango is yellow now, like the lemon.
export const LOOKALIKES = [['apple', 'tomato'], ['mango', 'lemon']];

// ---------------------------------------------------------------------------
// Urdu (Slice 10E): one picture word per letter, approved with her qaida's
// sounds in mind: the word starts with the letter (and its sound). `from`: a
// picture of the library above, reused as it is (its art, places, animal and
// move). The others are new: Twemoji (`emoji`, `move`; `colors` repaints it) or our drawing (`art`).
// `meaning`: the English word, for the parent's review page only.
// `inside: true` (Slice 10E part 2): ڑ ھ ی ے start no word she knows, so their
// word holds the letter inside (گاڑی گھوڑا کرسی چائے).
// Slice 10E part 2 changed ا to انڈا, ٹ to ٹماٹر, ج to جگ, س to سورج, ص to
// صوفہ and ن to ناک (her school workbook's words, and pictures she names at once),
// and added the four `inside` words.
// They stand only in Urdu scenes: English scenes and games never see the new ones.
// و got وین (a van, the library's picture) after the family test, December 2026.
// The 7 letters with no word yet (ث ح ذ ژ ض ظ ء) have no scene: they are the only
// exceptions, listed in tests/picture-pages.test.js.
export const URDU_FINDS = [
  { letter: 'ur-alif-madd', word: 'آم', meaning: 'mango', from: 'mango' },
  { letter: 'ur-alif', word: 'انڈا', meaning: 'egg', from: 'egg' },
  { letter: 'ur-be', word: 'بکری', meaning: 'goat', from: 'goat' },
  { letter: 'ur-pe', word: 'پتنگ', meaning: 'kite', from: 'kite' },
  { letter: 'ur-te', id: 'butterfly', word: 'تتلی', meaning: 'butterfly', places: ['garden'], animal: true, emoji: '1f98b', move: 'hop' },
  { letter: 'ur-tte', word: 'ٹماٹر', meaning: 'tomato', from: 'tomato' },
  { letter: 'ur-jeem', word: 'جگ', meaning: 'jug', from: 'jug' },
  { letter: 'ur-che', word: 'چاند', meaning: 'moon', from: 'moon' },
  { letter: 'ur-khe', word: 'خرگوش', meaning: 'rabbit', from: 'rabbit' },
  { letter: 'ur-dal', id: 'door', word: 'دروازہ', meaning: 'door', places: ['living', 'bedroom'], emoji: '1f6aa', move: 'swing' },
  { letter: 'ur-ddal', id: 'dhol', word: 'ڈھول', meaning: 'drum (a dhol)', places: ['living'], emoji: '1fa98', move: 'hop' },
  { letter: 'ur-re', id: 'bear', word: 'ریچھ', meaning: 'bear', places: ['zoo'], animal: true, emoji: '1f43b', move: 'hop' },
  { letter: 'ur-rre', id: 'car', word: 'گاڑی', meaning: 'car', inside: true, places: ['garden', 'living'], emoji: '1f697', move: 'hop' },
  { letter: 'ur-ze', id: 'giraffe', word: 'زرافہ', meaning: 'giraffe', places: ['zoo'], animal: true, emoji: '1f992', move: 'hop' },
  { letter: 'ur-seen', word: 'سورج', meaning: 'sun', from: 'sun' },
  { letter: 'ur-sheen', word: 'شیر', meaning: 'lion', from: 'lion' },
  { letter: 'ur-suad', id: 'sofa', word: 'صوفہ', meaning: 'sofa', places: ['living'], art: ART.sofa, move: 'wobble' },
  { letter: 'ur-toe', word: 'طوطا', meaning: 'parrot', from: 'parrot' },
  { letter: 'ur-ain', id: 'glasses', word: 'عینک', meaning: 'glasses', places: ['study', 'bedroom'], emoji: '1f453', move: 'swing' },
  { letter: 'ur-ghain', id: 'balloon', word: 'غبارہ', meaning: 'balloon', places: ['living', 'bedroom'], emoji: '1f388', move: 'swing' },
  { letter: 'ur-fe', word: 'فٹ بال', meaning: 'football', from: 'ball' },
  { letter: 'ur-qaf', id: 'scissors', word: 'قینچی', meaning: 'scissors', places: ['study'], emoji: '2702', move: 'swing' },
  { letter: 'ur-kaf', word: 'کیلا', meaning: 'banana', from: 'banana' },
  { letter: 'ur-gaf', id: 'cow', word: 'گائے', meaning: 'cow', places: ['garden'], animal: true, emoji: '1f404', move: 'hop' },
  { letter: 'ur-lam', word: 'لیموں', meaning: 'lemon', from: 'lemon' },
  { letter: 'ur-meem', word: 'مچھلی', meaning: 'fish', from: 'fish' },
  { letter: 'ur-noon', id: 'nose', word: 'ناک', meaning: 'nose', places: ['bedroom', 'living'], emoji: '1f443-1f3fd', move: 'wobble' },
  { letter: 'ur-wao', word: 'وین', meaning: 'van', from: 'van' },
  { letter: 'ur-chhoti-he', word: 'ہاتھی', meaning: 'elephant', from: 'elephant' },
  { letter: 'ur-do-chashmi-he', word: 'گھوڑا', meaning: 'horse', inside: true, from: 'horse' },
  { letter: 'ur-chhoti-ye', id: 'chair', word: 'کرسی', meaning: 'chair', inside: true, places: ['living', 'study'], emoji: '1fa91', move: 'wobble' },
  { letter: 'ur-bari-ye', id: 'tea', word: 'چائے', meaning: 'tea', inside: true, places: ['kitchen'], emoji: '2615', move: 'wobble',
    colors: { '#8A4B38': '#C08A5B' } }, // milky Pakistani chai, not black tea
];

// Slice 10E part 2: Urdu pictures no longer in any scene. A find she already
// made keeps its place on her shelf of finds, so their art stays.
export const URDU_RETIRED = [
  { id: 'pomegranate', word: 'انار', meaning: 'pomegranate', art: ART.pomegranate },
  { id: 'cap', word: 'ٹوپی', meaning: 'cap', emoji: '1f9e2' },
  { id: 'soap', word: 'صابن', meaning: 'soap', emoji: '1f9fc' },
].map((r) => ({ ...r, letter: null, places: [], animal: false, finds: false, art: r.emoji ? emojiObjectArt(r.emoji) : r.art, emoji: r.emoji ?? null, reward: 'wobble' }));

// Every Urdu find picture as a scene object: { id, word, meaning, letter,
// inside, places, animal, art, emoji, reward }, in qaida order.
export const URDU_OBJECTS = URDU_FINDS.map((f) => {
  const inside = f.inside === true;
  if (f.from) {
    const o = OBJECTS.find((x) => x.id === f.from);
    if (!o) throw new Error(`data/finds.js: no library picture ${f.from}`);
    return { id: o.id, word: f.word, meaning: f.meaning, letter: f.letter, inside, places: o.places, animal: o.animal === true, art: o.art, emoji: o.emoji ?? null, reward: o.reward };
  }
  return {
    id: f.id, word: f.word, meaning: f.meaning, letter: f.letter, inside, places: f.places, animal: f.animal === true,
    art: f.emoji ? emojiObjectArt(f.emoji, f.colors) : f.art, emoji: f.emoji ?? null, reward: f.move,
  };
});

// Urdu letters that share a sound (Slice 10E): never in one scene, so a
// picture whose word starts with the same sound is never one to leave alone.
export const SAME_SOUND = [['ur-te', 'ur-toe'], ['ur-seen', 'ur-suad', 'ur-se'], ['ur-alif', 'ur-alif-madd'], ['ur-ze', 'ur-zal', 'ur-zuad', 'ur-zoe'], ['ur-bari-he', 'ur-chhoti-he']];

// Urdu pictures too alike to share a scene (Slice 10E: by their main color and
// their outline, tests/urdu-finds.test.js; the sheet is in docs/screenshots/slice-10e/).
export const URDU_LOOKALIKES = [
  ['tomato', 'balloon'],             // round and red (Slice 10E part 2)
  ['mango', 'lemon'],                // an oval yellow fruit with a leaf (outlines overlap 0.70)
  ['moon', 'banana'],                // a yellow crescent
  ['lion', 'bear'],                  // a round furry face (outlines overlap 0.86)
  ['goat', 'cow'],                   // a white animal on four legs (outlines overlap 0.71)
  ['car', 'van'],                    // a car is easily called a van, and the other way round
];

// The four rooms. spots: where the 7 objects of a letter scene stand.
// groups: where the 3 placemats of a number scene stand ({ x, bottom, maxW }).
// pool: the small things a number scene counts there (mockup4's random pools).
export const ROOMS = {
  living: {
    spots: [
      { x: 330, bottom: 525, w: 120 }, { x: 460, bottom: 625, w: 120 }, { x: 600, bottom: 525, w: 120 },
      { x: 730, bottom: 625, w: 120 }, { x: 870, bottom: 525, w: 120 }, { x: 990, bottom: 625, w: 120 },
      { x: 1095, bottom: 525, w: 110 },
    ],
    groups: [{ x: 400, bottom: 620, maxW: 260 }, { x: 685, bottom: 620, maxW: 260 }, { x: 970, bottom: 620, maxW: 260 }],
    pool: ['ball', 'flower', 'apple', 'block', 'star'],
    backdrop: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 640" width="1280" height="640"><rect width="1280" height="640" fill="#FFE3A3"/><circle cx="30" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="90" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="150" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="210" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="270" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="330" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="390" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="450" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="510" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="570" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="630" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="690" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="750" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="810" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="870" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="930" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="990" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1050" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1110" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1170" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1230" cy="30" r="5" fill="#FFD27A" opacity=".8"/><circle cx="60" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="120" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="180" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="240" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="300" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="360" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="420" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="480" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="540" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="600" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="660" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="720" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="780" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="840" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="900" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="960" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1020" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1080" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1140" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1200" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1260" cy="90" r="5" fill="#FFD27A" opacity=".8"/><circle cx="30" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="90" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="150" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="210" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="270" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="330" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="390" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="450" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="510" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="570" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="630" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="690" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="750" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="810" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="870" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="930" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="990" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1050" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1110" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1170" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1230" cy="150" r="5" fill="#FFD27A" opacity=".8"/><circle cx="60" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="120" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="180" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="240" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="300" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="360" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="420" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="480" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="540" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="600" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="660" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="720" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="780" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="840" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="900" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="960" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1020" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1080" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1140" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1200" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1260" cy="210" r="5" fill="#FFD27A" opacity=".8"/><circle cx="30" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="90" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="150" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="210" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="270" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="330" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="390" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="450" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="510" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="570" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="630" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="690" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="750" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="810" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="870" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="930" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="990" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1050" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1110" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1170" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1230" cy="270" r="5" fill="#FFD27A" opacity=".8"/><circle cx="60" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="120" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="180" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="240" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="300" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="360" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="420" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="480" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="540" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="600" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="660" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="720" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="780" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="840" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="900" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="960" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1020" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1080" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1140" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1200" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1260" cy="330" r="5" fill="#FFD27A" opacity=".8"/><circle cx="30" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="90" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="150" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="210" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="270" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="330" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="390" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="450" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="510" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="570" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="630" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="690" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="750" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="810" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="870" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="930" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="990" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1050" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1110" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1170" cy="390" r="5" fill="#FFD27A" opacity=".8"/><circle cx="1230" cy="390" r="5" fill="#FFD27A" opacity=".8"/><g transform="translate(770,70)"><rect width="260" height="210" rx="18" fill="#fff"/><rect x="14" y="14" width="232" height="182" rx="10" fill="#BDE6FF"/><ellipse cx="186" cy="60" rx="38" ry="15" fill="#fff"/><ellipse cx="206" cy="49" rx="24" ry="14" fill="#fff"/><ellipse cx="82" cy="120" rx="52" ry="20" fill="#fff"/><ellipse cx="116" cy="106" rx="36" ry="22" fill="#fff"/><rect x="124" y="14" width="12" height="182" fill="#fff"/><rect x="14" y="100" width="232" height="12" fill="#fff"/></g><g transform="translate(1060,90)"><rect width="170" height="130" rx="10" fill="#B7814A"/><rect x="12" y="12" width="146" height="106" rx="6" fill="#FFF7E0"/><ellipse cx="62" cy="40" rx="24" ry="9" fill="#BDE6FF"/><path d="M12 92 Q48 52 88 80 Q120 58 158 84 V118 H12 Z" fill="#8FD18A"/><path d="M12 104 Q72 80 158 100 V118 H12 Z" fill="#6CBF6A"/></g><rect y="462" width="1280" height="178" fill="#E7A862"/><rect y="454" width="1280" height="14" fill="#C98544"/><g stroke="#CF8F4B" stroke-width="3" opacity=".6"><line x1="0" y1="520" x2="1280" y2="520"/><line x1="0" y1="575" x2="1280" y2="575"/><line x1="0" y1="625" x2="1280" y2="625"/></g><ellipse cx="520" cy="574" rx="470" ry="56" fill="#3DB8A8"/><ellipse cx="520" cy="574" rx="400" ry="40" fill="#6AD2C4"/></svg>`,
  },
  kitchen: {
    spots: [
      { x: 300, bottom: 410, w: 110 }, { x: 425, bottom: 410, w: 110 }, { x: 550, bottom: 410, w: 110 },
      { x: 675, bottom: 410, w: 110 }, { x: 800, bottom: 410, w: 110 }, { x: 925, bottom: 410, w: 110 },
      { x: 1050, bottom: 410, w: 110 },
    ],
    groups: [{ x: 400, bottom: 412, maxW: 260 }, { x: 685, bottom: 412, maxW: 260 }, { x: 970, bottom: 412, maxW: 260 }],
    pool: ['egg', 'spoon', 'cookie', 'cup', 'lemon', 'tomato', 'apple'],
    backdrop: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 640" width="1280" height="640"><rect width="1280" height="640" fill="#FFF4E0"/><rect x="0" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="40" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="80" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="120" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="160" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="200" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="240" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="280" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="320" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="360" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="400" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="440" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="480" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="520" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="560" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="600" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="640" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="680" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="720" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="760" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="800" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="840" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="880" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="920" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="960" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="1000" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="1040" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="1080" y="236" width="38" height="38" fill="#E3F2FF"/><rect x="0" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="40" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="80" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="120" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="160" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="200" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="240" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="280" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="320" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="360" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="400" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="440" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="480" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="520" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="560" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="600" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="640" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="680" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="720" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="760" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="800" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="840" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="880" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="920" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="960" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="1000" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="1040" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="1080" y="276" width="38" height="38" fill="#E3F2FF"/><rect x="0" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="40" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="80" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="120" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="160" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="200" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="240" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="280" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="320" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="360" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="400" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="440" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="480" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="520" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="560" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="600" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="640" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="680" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="720" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="760" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="800" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="840" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="880" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="920" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="960" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="1000" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="1040" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="1080" y="316" width="38" height="38" fill="#E3F2FF"/><rect x="0" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="40" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="80" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="120" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="160" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="200" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="240" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="280" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="320" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="360" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="400" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="440" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="480" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="520" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="560" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="600" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="640" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="680" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="720" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="760" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="800" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="840" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="880" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="920" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="960" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="1000" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="1040" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="1080" y="356" width="38" height="38" fill="#E3F2FF"/><rect x="0" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="40" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="80" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="120" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="160" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="200" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="240" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="280" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="320" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="360" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="400" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="440" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="480" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="520" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="560" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="600" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="640" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="680" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="720" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="760" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="800" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="840" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="880" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="920" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="960" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="1000" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="1040" y="396" width="38" height="38" fill="#E3F2FF"/><rect x="1080" y="396" width="38" height="38" fill="#E3F2FF"/><g transform="translate(440,40)"><rect width="260" height="170" rx="16" fill="#fff"/><rect x="12" y="12" width="236" height="146" rx="8" fill="#BDE6FF"/><ellipse cx="66" cy="56" rx="34" ry="14" fill="#fff"/><ellipse cx="82" cy="45" rx="20" ry="12" fill="#fff"/><ellipse cx="170" cy="100" rx="46" ry="18" fill="#fff"/><rect x="124" y="12" width="12" height="146" fill="#fff"/></g><rect x="0" y="405" width="1120" height="30" rx="6" fill="#C98544"/><rect x="0" y="435" width="1120" height="205" fill="#7FD1C7"/><rect x="14" y="455" width="164" height="168" rx="12" fill="#6CC3B8"/><circle cx="160" cy="540" r="7" fill="#F4FAFF"/><rect x="194" y="455" width="164" height="168" rx="12" fill="#6CC3B8"/><circle cx="340" cy="540" r="7" fill="#F4FAFF"/><rect x="374" y="455" width="164" height="168" rx="12" fill="#6CC3B8"/><circle cx="520" cy="540" r="7" fill="#F4FAFF"/><rect x="554" y="455" width="164" height="168" rx="12" fill="#6CC3B8"/><circle cx="700" cy="540" r="7" fill="#F4FAFF"/><rect x="734" y="455" width="164" height="168" rx="12" fill="#6CC3B8"/><circle cx="880" cy="540" r="7" fill="#F4FAFF"/><rect x="794" y="455" width="168" height="168" rx="12" fill="#4A5568"/><rect x="814" y="490" width="128" height="80" rx="10" fill="#2D3748"/><rect x="814" y="468" width="128" height="10" rx="5" fill="#A0AEC0"/><rect x="786" y="397" width="186" height="10" rx="4" fill="#4A5568"/><rect x="1124" y="96" width="156" height="544" rx="14" fill="#F4F7FB" stroke="#CBD5E1" stroke-width="4"/><line x1="1124" y1="300" x2="1280" y2="300" stroke="#CBD5E1" stroke-width="4"/><rect x="1140" y="200" width="12" height="80" rx="6" fill="#A0AEC0"/><rect x="1140" y="320" width="12" height="110" rx="6" fill="#A0AEC0"/><circle cx="1210" cy="150" r="12" fill="#FF6B6B"/><circle cx="1240" cy="190" r="10" fill="#4D96FF"/><circle cx="1196" cy="230" r="11" fill="#FFD43B"/></svg>`,
  },
  study: {
    spots: [
      { x: 300, bottom: 446, w: 115 }, { x: 425, bottom: 446, w: 115 }, { x: 550, bottom: 446, w: 115 },
      { x: 675, bottom: 446, w: 115 }, { x: 845, bottom: 622, w: 115 }, { x: 968, bottom: 622, w: 115 },
      { x: 1091, bottom: 622, w: 115 },
    ],
    groups: [{ x: 400, bottom: 625, maxW: 260 }, { x: 685, bottom: 625, maxW: 260 }, { x: 970, bottom: 625, maxW: 260 }],
    pool: ['book', 'crayon', 'star', 'apple', 'block'],
    backdrop: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 640" width="1280" height="640"><rect width="1280" height="640" fill="#D6F1E4"/><path d="M0 12 Q640 108 1280 12" stroke="#7A4E2D" stroke-width="4" fill="none"/><polygon points="10,13.8125 70,13.8125 40,61.8125" fill="#FF6B6B"/><polygon points="90,24.3125 150,24.3125 120,72.3125" fill="#FFD43B"/><polygon points="170,33.3125 230,33.3125 200,81.3125" fill="#4D96FF"/><polygon points="250,40.8125 310,40.8125 280,88.8125" fill="#35D07F"/><polygon points="330,46.8125 390,46.8125 360,94.8125" fill="#FF8FD6"/><polygon points="410,51.3125 470,51.3125 440,99.3125" fill="#FF6B6B"/><polygon points="490,54.3125 550,54.3125 520,102.3125" fill="#FFD43B"/><polygon points="570,55.8125 630,55.8125 600,103.8125" fill="#4D96FF"/><polygon points="650,55.8125 710,55.8125 680,103.8125" fill="#35D07F"/><polygon points="730,54.3125 790,54.3125 760,102.3125" fill="#FF8FD6"/><polygon points="810,51.3125 870,51.3125 840,99.3125" fill="#FF6B6B"/><polygon points="890,46.8125 950,46.8125 920,94.8125" fill="#FFD43B"/><polygon points="970,40.8125 1030,40.8125 1000,88.8125" fill="#4D96FF"/><polygon points="1050,33.3125 1110,33.3125 1080,81.3125" fill="#35D07F"/><polygon points="1130,24.3125 1190,24.3125 1160,72.3125" fill="#FF8FD6"/><polygon points="1210,13.8125 1270,13.8125 1240,61.8125" fill="#FF6B6B"/><g transform="translate(430,80)"><rect width="330" height="150" rx="14" fill="#B7814A"/><rect x="12" y="12" width="306" height="126" rx="8" fill="#2F7D5B"/><path d="M40 70 q16 -26 32 0 t32 0 t32 0" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".9"/><path d="M206 88 L230 40 L254 88 Z" fill="none" stroke="#FFE066" stroke-width="5" stroke-linejoin="round" opacity=".9"/><rect x="30" y="112" width="48" height="8" rx="3" fill="#fff"/></g><rect y="470" width="1280" height="170" fill="#F2C879"/><rect x="80" y="470" width="80" height="57" fill="#EDB95F"/><rect x="240" y="470" width="80" height="57" fill="#EDB95F"/><rect x="400" y="470" width="80" height="57" fill="#EDB95F"/><rect x="560" y="470" width="80" height="57" fill="#EDB95F"/><rect x="720" y="470" width="80" height="57" fill="#EDB95F"/><rect x="880" y="470" width="80" height="57" fill="#EDB95F"/><rect x="1040" y="470" width="80" height="57" fill="#EDB95F"/><rect x="1200" y="470" width="80" height="57" fill="#EDB95F"/><rect x="0" y="527" width="80" height="57" fill="#EDB95F"/><rect x="160" y="527" width="80" height="57" fill="#EDB95F"/><rect x="320" y="527" width="80" height="57" fill="#EDB95F"/><rect x="480" y="527" width="80" height="57" fill="#EDB95F"/><rect x="640" y="527" width="80" height="57" fill="#EDB95F"/><rect x="800" y="527" width="80" height="57" fill="#EDB95F"/><rect x="960" y="527" width="80" height="57" fill="#EDB95F"/><rect x="1120" y="527" width="80" height="57" fill="#EDB95F"/><rect x="80" y="584" width="80" height="57" fill="#EDB95F"/><rect x="240" y="584" width="80" height="57" fill="#EDB95F"/><rect x="400" y="584" width="80" height="57" fill="#EDB95F"/><rect x="560" y="584" width="80" height="57" fill="#EDB95F"/><rect x="720" y="584" width="80" height="57" fill="#EDB95F"/><rect x="880" y="584" width="80" height="57" fill="#EDB95F"/><rect x="1040" y="584" width="80" height="57" fill="#EDB95F"/><rect x="1200" y="584" width="80" height="57" fill="#EDB95F"/><rect y="462" width="1280" height="10" fill="#D9A850"/><rect x="60" y="440" width="700" height="30" rx="8" fill="#C98544"/><rect x="90" y="470" width="16" height="110" fill="#A86B30"/><rect x="714" y="470" width="16" height="110" fill="#A86B30"/></svg>`,
  },
  bedroom: {
    spots: [
      { x: 295, bottom: 428, w: 110 }, { x: 400, bottom: 428, w: 100 }, { x: 525, bottom: 474, w: 100 },
      { x: 645, bottom: 622, w: 115 }, { x: 772, bottom: 622, w: 115 }, { x: 899, bottom: 622, w: 115 },
      { x: 1040, bottom: 528, w: 110 },
    ],
    groups: [{ x: 400, bottom: 625, maxW: 260 }, { x: 685, bottom: 625, maxW: 260 }, { x: 970, bottom: 625, maxW: 260 }],
    pool: ['sock', 'star', 'ball', 'block', 'book', 'flower'],
    backdrop: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 640" width="1280" height="640"><rect width="1280" height="640" fill="#EFE4FF"/><circle cx="40" cy="30" r="4" fill="#D9C6FF"/><circle cx="137" cy="83" r="4" fill="#D9C6FF"/><circle cx="234" cy="136" r="4" fill="#D9C6FF"/><circle cx="331" cy="189" r="4" fill="#D9C6FF"/><circle cx="428" cy="242" r="4" fill="#D9C6FF"/><circle cx="525" cy="295" r="4" fill="#D9C6FF"/><circle cx="622" cy="348" r="4" fill="#D9C6FF"/><circle cx="719" cy="61" r="4" fill="#D9C6FF"/><circle cx="816" cy="114" r="4" fill="#D9C6FF"/><circle cx="913" cy="167" r="4" fill="#D9C6FF"/><circle cx="1010" cy="220" r="4" fill="#D9C6FF"/><circle cx="1107" cy="273" r="4" fill="#D9C6FF"/><circle cx="1204" cy="326" r="4" fill="#D9C6FF"/><circle cx="61" cy="39" r="4" fill="#D9C6FF"/><circle cx="158" cy="92" r="4" fill="#D9C6FF"/><circle cx="255" cy="145" r="4" fill="#D9C6FF"/><circle cx="352" cy="198" r="4" fill="#D9C6FF"/><circle cx="449" cy="251" r="4" fill="#D9C6FF"/><circle cx="546" cy="304" r="4" fill="#D9C6FF"/><circle cx="643" cy="357" r="4" fill="#D9C6FF"/><circle cx="740" cy="70" r="4" fill="#D9C6FF"/><circle cx="837" cy="123" r="4" fill="#D9C6FF"/><circle cx="934" cy="176" r="4" fill="#D9C6FF"/><circle cx="1031" cy="229" r="4" fill="#D9C6FF"/><circle cx="1128" cy="282" r="4" fill="#D9C6FF"/><circle cx="1225" cy="335" r="4" fill="#D9C6FF"/><rect y="470" width="1280" height="170" fill="#E9B98A"/><rect y="462" width="1280" height="12" fill="#D9A06A"/><ellipse cx="760" cy="586" rx="250" ry="44" fill="#FFB8DA"/><ellipse cx="760" cy="586" rx="200" ry="30" fill="#FFD3E8"/><rect x="40" y="300" width="26" height="250" rx="8" fill="#C9678F"/><rect x="40" y="290" width="150" height="40" rx="16" fill="#C9678F"/><rect x="50" y="430" width="400" height="80" rx="18" fill="#fff"/><rect x="150" y="420" width="300" height="100" rx="18" fill="#FF8FC7"/><g fill="#FFD3E8"><circle cx="210" cy="460" r="8"/><circle cx="290" cy="482" r="8"/><circle cx="370" cy="458" r="8"/><circle cx="420" cy="494" r="8"/></g><rect x="70" y="396" width="90" height="44" rx="16" fill="#fff" stroke="#F2D9E8" stroke-width="3"/><rect x="60" y="510" width="16" height="50" fill="#B05578"/><rect x="430" y="510" width="16" height="50" fill="#B05578"/><rect x="470" y="470" width="110" height="90" rx="10" fill="#B7814A"/><rect x="480" y="490" width="90" height="26" rx="6" fill="#C98544"/><circle cx="525" cy="503" r="4" fill="#FFD43B"/><g transform="translate(990,70)"><rect width="200" height="170" rx="14" fill="#fff"/><rect x="12" y="12" width="176" height="146" rx="8" fill="#BDE6FF"/><ellipse cx="56" cy="58" rx="30" ry="12" fill="#fff"/><ellipse cx="146" cy="98" rx="28" ry="11" fill="#fff"/><rect x="94" y="12" width="12" height="146" fill="#fff"/></g></svg>`,
  },
};

// The outdoor places (Slice 5G): find scenes only. Count scenes and the games
// keep the four rooms. Objects stand on the same 7 spots as the living room's.
const OUTDOOR_SPOTS = ROOMS.living.spots;
export const OUTDOORS = {
  garden: { spots: OUTDOOR_SPOTS, backdrop: BACKDROPS.garden }, // the farm-garden
  zoo: { spots: OUTDOOR_SPOTS, backdrop: BACKDROPS.zoo },
  sea: { spots: OUTDOOR_SPOTS, backdrop: BACKDROPS.sea },
};

// Every place a find scene can use.
export const PLACES = { ...ROOMS, ...OUTDOORS };

// Small countable things, each drawn in a 60 x 60 box (mockup4's MINI), with
// the word for one and for more than one.
export const THINGS = {
  egg: { one: 'egg', many: 'eggs', emoji: '1f95a', art: '<ellipse cx="30" cy="32" rx="17" ry="22" fill="#FBE3C0" stroke="#C9965A" stroke-width="3"/><ellipse cx="24" cy="24" rx="4" ry="6" fill="#fff" opacity=".6"/>' },
  spoon: { one: 'spoon', many: 'spoons', emoji: '1f944', art: '<ellipse cx="30" cy="16" rx="11" ry="14" fill="#B8C2CF"/><rect x="27" y="26" width="6" height="30" rx="3" fill="#9AA6B5"/>' },
  cookie: { one: 'cookie', many: 'cookies', emoji: '1f36a', art: '<circle cx="30" cy="30" r="22" fill="#D9A066" stroke="#C0853F" stroke-width="3"/><circle cx="22" cy="24" r="3.5" fill="#5B3A12"/><circle cx="37" cy="28" r="3.5" fill="#5B3A12"/><circle cx="28" cy="40" r="3.5" fill="#5B3A12"/>' },
  cup: { one: 'cup', many: 'cups', emoji: '2615', art: '<path d="M40 22 q12 0 12 11 q0 11 -12 11" stroke="#4D96FF" stroke-width="5" fill="none"/><rect x="12" y="16" width="30" height="36" rx="7" fill="#4D96FF"/>' },
  lemon: { one: 'lemon', many: 'lemons', emoji: '1f34b', art: '<ellipse cx="30" cy="32" rx="22" ry="17" fill="#FFE14D" stroke="#F2C300" stroke-width="3"/><ellipse cx="38" cy="14" rx="7" ry="3.5" fill="#35D07F"/>' },
  tomato: { one: 'tomato', many: 'tomatoes', art: '<circle cx="30" cy="34" r="21" fill="#FF4D3D"/><path d="M30 14 l4 -6 2 7 7 -2 -5 6 6 3 -8 1 z M30 14 l-4 -6 -2 7 -7 -2 5 6 -6 3 8 1 z" fill="#35A853"/>' },
  apple: { one: 'apple', many: 'apples', emoji: '1f34e', art: '<circle cx="30" cy="34" r="20" fill="#FF4D4D"/><path d="M30 15 q2 -8 7 -9" stroke="#5B3A12" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="38" cy="11" rx="6" ry="3" fill="#35D07F"/>' },
  ball: { one: 'ball', many: 'balls', emoji: '26bd', art: '<circle cx="30" cy="30" r="21" fill="#FF6B6B"/><path d="M11 24 C20 32 40 32 49 24" stroke="#fff" stroke-width="5" fill="none"/><path d="M11 38 C20 46 40 46 49 38" stroke="#FFD43B" stroke-width="5" fill="none"/>' },
  star: { one: 'star', many: 'stars', emoji: '2b50', art: '<path d="M30 6 l7 15 16 2 -12 11 3 16 -14 -8 -14 8 3 -16 -12 -11 16 -2z" fill="#FFD43B" stroke="#E7B500" stroke-width="2"/>' },
  crayon: { one: 'crayon', many: 'crayons', emoji: '1f58d', art: '<rect x="22" y="14" width="16" height="36" rx="3" fill="#FF6B6B"/><polygon points="22,14 38,14 30,2" fill="#FFD9A8"/><rect x="22" y="24" width="16" height="5" fill="#fff" opacity=".6"/>' },
  book: { one: 'book', many: 'books', emoji: '1f4d5', art: '<rect x="12" y="10" width="36" height="42" rx="4" fill="#4D96FF"/><rect x="16" y="14" width="6" height="34" fill="#fff" opacity=".5"/>' },
  flower: { one: 'flower', many: 'flowers', emoji: '1f338', art: '<g fill="#FF8FD6"><circle cx="30" cy="16" r="9"/><circle cx="43" cy="26" r="9"/><circle cx="38" cy="41" r="9"/><circle cx="22" cy="41" r="9"/><circle cx="17" cy="26" r="9"/></g><circle cx="30" cy="30" r="8" fill="#FFD43B"/>' },
  sock: { one: 'sock', many: 'socks', art: '<path d="M22 6 H40 V34 L48 42 Q50 54 38 54 L22 46 Z" fill="#FF8FD6"/><rect x="22" y="6" width="18" height="8" fill="#fff" opacity=".7"/><rect x="22" y="22" width="18" height="5" fill="#fff" opacity=".5"/>' },
  block: { one: 'block', many: 'blocks', art: '<rect x="12" y="12" width="36" height="36" rx="6" fill="#FFD43B"/><rect x="18" y="18" width="24" height="24" rx="4" fill="none" stroke="#fff" stroke-width="3" opacity=".7"/>' },
};

// Slice 5M part 3: the countable things with an `emoji` show that Twemoji
// picture in their 60 x 60 box; sock (a pair would count as 2), block (only a
// brick exists) and tomato (too like the apple) keep our drawings. `drawn`
// keeps every drawing: Odd one out's color rows paint our cup, sock and crayon,
// and the colors game keeps our star (data/games.js).
for (const t of Object.values(THINGS)) {
  t.drawn = t.art;
  if (t.emoji) t.art = `<svg x="3" y="3" width="54" height="54" viewBox="0 0 36 36">${TWEMOJI[t.emoji]}</svg>`;
}

// The basket a found object flies into, and the toy box on the bookshelf (150 x 150).
export const BASKET = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 150" class="art" style="overflow:visible"><ellipse cx="75" cy="146" rx="66" ry="7" fill="#000" opacity=".12"/><path d="M30 70 C30 10 120 10 120 70" stroke="#B7814A" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M10 66 H140 L126 142 H24 Z" fill="#D9954B"/><g stroke="#B7814A" stroke-width="4" opacity=".9"><line x1="14" y1="90" x2="136" y2="90"/><line x1="18" y1="114" x2="132" y2="114"/><line x1="48" y1="66" x2="52" y2="142"/><line x1="75" y1="66" x2="75" y2="142"/><line x1="102" y1="66" x2="98" y2="142"/></g><rect x="6" y="60" width="138" height="14" rx="7" fill="#C98544"/></svg>`;
export const TOYBOX = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 150" class="art" style="overflow:visible"><ellipse cx="75" cy="146" rx="70" ry="7" fill="#000" opacity=".12"/><rect x="4" y="52" width="142" height="92" rx="14" fill="#D9954B"/><rect x="4" y="52" width="142" height="22" rx="10" fill="#7A4E2D"/><g stroke="#C07F36" stroke-width="3" opacity=".8"><line x1="4" y1="96" x2="146" y2="96"/><line x1="4" y1="120" x2="146" y2="120"/></g><circle cx="75" cy="108" r="22" fill="#FFD43B"/><path d="M75 92 l5 11 12 1 -9 8 3 12 -11 -7 -11 7 3 -12 -9 -8 12 -1z" fill="#FF8FAB"/></svg>`;
