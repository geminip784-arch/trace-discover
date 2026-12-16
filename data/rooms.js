// data/rooms.js — written by `npm run art:rooms` (tools/art-rooms.js, Slice H2). Do not edit by hand.
// Each room: its picture (backdrop, size in px), the tappable objects cut out of
// it (file, box [x, y, w, h] in picture px, shape: a grid of cell px cells,
// src/rooms.js decodeBits), and the decor's tap boxes. PLACES: the home's places.
export const ROOMS_ART = {
 "learn": {
  "backdrop": "assets/art/backdrops/room-learn.webp",
  "size": [
   1920,
   1051
  ],
  "cell": 8,
  "objects": [
   {
    "id": "blackboard",
    "file": "assets/rooms/learn/blackboard.webp",
    "box": [
     279,
     178,
     692,
     516
    ],
    "shape": {
     "cols": 87,
     "rows": 65,
     "bits": "A////////////wB/////////////4f/////////////j/////////////8f/////////////z/////////////+f/////////////z/////////////+f/////////////3/////////////+//////////////3/////////////+//////////////3/////////////+//////////////3/////////////+//////////////3/////////////+//////////////3/////////////+//////////////3/////////////+//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+//////////////3/////////////+//////////////3/////////////+//////////////3/////////////+//////////////3/////////////+//////////////3/////////////+//////////////3/////////////+//////////////3/////////////+//////////////3/////////////+//////////////3/////////////+//////////////3/////////////+//////////////z/////////////+f/////////////z/////////////+f/////////////z/////////////8P/////////////AH///////////8AAAAH/4AAAAAAAAA"
    }
   },
   {
    "id": "takhti",
    "file": "assets/rooms/learn/takhti.webp",
    "box": [
     1032,
     413,
     247,
     359
    ],
    "shape": {
     "cols": 31,
     "rows": 45,
     "bits": "AA+AAAA/gAAAf4AAAf8AAAP+AAAH/gAAD/wAAB/4AAA/8AAP//8A////w////4f///+f////v////3//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////4"
    }
   },
   {
    "id": "abacus",
    "file": "assets/rooms/learn/abacus.webp",
    "box": [
     1279,
     532,
     286,
     240
    ],
    "shape": {
     "cols": 36,
     "rows": 30,
     "bits": "CAAAA4H////4P////4P////4P////4P////4P////4P////4P////4P////4P////4P////4P////4P////4P////4P////4P////4P////4P////4P////4P////4P////4P////4P////4P////4P////4////////////////////////"
    }
   },
   {
    "id": "shapes",
    "file": "assets/rooms/learn/shapes.webp",
    "box": [
     488,
     790,
     391,
     245
    ],
    "shape": {
     "cols": 49,
     "rows": 31,
     "bits": "AP//8AAAH////wAAD////8AAB/////AAA/////gAAf////wAAP////4AAH////8AAD////+AAB/////AAA/////gAAf////wAAP////4AAH////8AAD////+AAB/////AAA/////gAAf////wAwP////+A8H///////H///////j///////7///////9////////////////////////3///////7///////w/////8AAH+A8AAAAAAAcAAAAA"
    }
   },
   {
    "id": "parrot",
    "file": "assets/rooms/learn/parrot.webp",
    "box": [
     858,
     707,
     144,
     339
    ],
    "shape": {
     "cols": 18,
     "rows": 43,
     "bits": "DwAH4AP8Af8A/+A/+A/+A/+Af/gP/wP/wP/4P/4P/8P/8P/+P/+//+//+//+f/+A/+Af+Af/Af/Af/AcAAcAAcAAcAAcAAcAAcAAcAAcAAcAH/w//+////////+P/8AMA"
    }
   }
  ],
  "decor": [
   {
    "id": "blocks",
    "box": [
     96,
     778,
     355,
     231
    ]
   },
   {
    "id": "flowers",
    "box": [
     1574,
     715,
     212,
     273
    ]
   }
  ]
 },
 "play": {
  "backdrop": "assets/art/backdrops/room-play.webp",
  "size": [
   1920,
   1051
  ],
  "cell": 8,
  "objects": [
   {
    "id": "chest",
    "file": "assets/rooms/play/chest.webp",
    "box": [
     379,
     464,
     406,
     442
    ],
    "shape": {
     "cols": 51,
     "rows": 56,
     "bits": "AAAAADAAAAAAAD+AAAAAAA/4AAAAAP//gAAAA///+AAAB////wAD//////AA//////4AP//////AD//////wAf/////+AH//////gA//////8AH//////gA//////8AH//////gA//////8AH//////gA//////8AH//////wA//////+AD//////wAf/////+AD//////4AP//////wB///////AP///////h///////+P///////x///////+P///////x///////+P///////5////////P///////5////////P///////5////////H///////4////////H///////4////////H///////4///////+H///////wf//////8B///////AH/////4AAH////4AAAf///4AAAB///4AAAAH//wAAAAAf/wAAAAAB/wAAAAAAH8AAAAAAAAAAAAA"
    }
   },
   {
    "id": "easel",
    "file": "assets/rooms/play/easel.webp",
    "box": [
     814,
     203,
     295,
     564
    ],
    "shape": {
     "cols": 37,
     "rows": 71,
     "bits": "AABwAAAAB8AAAAA+AAAAAfAAAAAP/gAAP//4AAH//8AAD//+AAB///AAB///gAA///4Af////4P////+H/////D/////h/////x/////4/////8f////+P/////H/////h/////w/////4f////8P////+H/////D/////h/////w/////4f////8f////+H/////D/////h/////w/////4f////8P////+H/////D/////h/////w/////4f////8P////+H/////D/////h/////w/////4f////8P////+H/////P////////////////////////f////+D8B8B+B8A+AfA+AfAPgfAPgHwPgHwD4HwD4B8D4AAA+D4AAAPB8AAAHw+AAAD4fAAAB8PgAAA+HwAAAfH4AAAPh4AAADwYAAAAw"
    }
   },
   {
    "id": "storybook",
    "file": "assets/rooms/play/storybook.webp",
    "box": [
     1150,
     589,
     432,
     318
    ],
    "shape": {
     "cols": 54,
     "rows": 40,
     "bits": "AACAAAAAAAAH4AAAAAAAP/AAAAAAAf/wAAAAAA//8AAAAAD//+Af/AAH//////AAP//////AAf//////gA///////gA///////gB///////gB///////wB///////4D///////8H////////P////////f////////////////+////////+////////+f///////+f///////+f///////+f///////+f////////f////////f////////P///////+P///////+H///////+D///////8B///////8A///////4AP//////gAD//////AAA/////+AAAH////wAAAA///8AAAAAAf/AAA"
    }
   }
  ],
  "decor": [
   {
    "id": "slide",
    "box": [
     0,
     147,
     384,
     526
    ]
   },
   {
    "id": "swing",
    "box": [
     1555,
     0,
     365,
     631
    ]
   },
   {
    "id": "ball-red",
    "box": [
     48,
     820,
     173,
     168
    ]
   },
   {
    "id": "ball-blue",
    "box": [
     1699,
     830,
     173,
     168
    ]
   }
  ]
 },
 "explore": {
  "backdrop": "assets/art/backdrops/room-explore.webp",
  "size": [
   1920,
   1051
  ],
  "cell": 8,
  "objects": [
   {
    "id": "frame",
    "file": "assets/rooms/explore/frame.webp",
    "box": [
     564,
     97,
     793,
     534
    ],
    "shape": {
     "cols": 100,
     "rows": 67,
     "bits": "AP////////////+AAP//////////////4D///////////////4f///////////////x////////////////H///////////////8////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7//////////////////////////////////////////////////////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////n///////////////+f///////////////5////////////////H///////////////8P///////////////w///////////////+B///////////////4H///////////////A"
    }
   },
   {
    "id": "globe",
    "file": "assets/rooms/explore/globe.webp",
    "box": [
     118,
     449,
     306,
     419
    ],
    "shape": {
     "cols": 39,
     "rows": 53,
     "bits": "AAPAAAAAD4AAAAA/gAAAAf8AAAAP//AAAD//8AAA///gAAP//8AAD///wAA////AAH///4AB////gAf///8AD////gAf///8AH////gA////8AH////gA/////8H/////+//////3/////+//////3/////+//////j/////8f/////j/////4f/////B/////wP////+A/////gD////4AP////AA////4AD////AAP///4AAf//+AAA///gAAAf+AAAAAPwAAAAB+AAAAAPwAAAAB+AAAAAPwAAAAB+AAAAAP/4AAP///AAD///4AAf///AAH///gAB///gAAIAQAAA"
    }
   },
   {
    "id": "map",
    "file": "assets/rooms/explore/map.webp",
    "box": [
     1541,
     511,
     156,
     320
    ],
    "shape": {
     "cols": 20,
     "rows": 40,
     "bits": "AD4AH/wB/+Af/wP/8D/+A//gP/4D/8A//AP/wD/8A/+AP/gD/4A/8AP/AH/wB/8Af/AH/wB/8Af+AP/gD/4A/8Af/AH/wD/8A//AP/wH/8B/+Af/gP/4D/+A//gD/4AP+AB/AA"
    }
   }
  ],
  "decor": [
   {
    "id": "window",
    "box": [
     1699,
     179,
     192,
     325
    ]
   },
   {
    "id": "rug",
    "box": [
     0,
     872,
     634,
     179
    ]
   }
  ]
 },
 "deen": {
  "backdrop": "assets/art/backdrops/room-mydeen.webp",
  "size": [
   1920,
   1051
  ],
  "cell": 8,
  "objects": [
   {
    "id": "arch",
    "file": "assets/rooms/deen/arch.webp",
    "box": [
     55,
     175,
     458,
     652
    ],
    "shape": {
     "cols": 58,
     "rows": 82,
     "bits": "AAAAP8AAAAAAAH/8AAAAAAB//4AAAAAAP//wAAAAAD///wAAAAA////gAAAAH////gAAAB/////AAAAP////+AAAB/////8AAAP/////4AAB//////wAAP//////gAB///////AAP//////+AB///////4AH///////wA///8A///gH///AB//+Af//4AB//8D///AAD//wP//4AAP//g///AAAf/+H//8AAB//4f//gAAD//x//+AAAP//H//wAAAf/8f//AAAB//z//8AAAH//P//wAAAf/8///AAAB//z//8AAAD//v//wAAAP/+///AAAA//7//8AAAD//v//wAAAP/+///AAAA//7//8AAAD//v//wAAAP/+///AAAA//7//8AAAD//v//wAAAf/+///AAAA//7//8AAAD//v//wAAAP/+///AAAA//7//8AAAD//v//wAAAP/+///AAAA//7//8AAAD//v//wAAAP/+f//AAAA//5//8AAAD//n//wAAAP/+f//AAAA//5//8AAAD//n//wAAAP/+f//AAAA//5//8AAAD//3//wAAAP//f//AAAA//9//8AAAD//3//wAAAP//f//AAAA//9//8AAAD//3//wAAAP//f//AAAA//9//8AgAD//3//wHAAP//f///wAA//9//+AAAB//3//4AAAH//f//gAAAf/5//+AAAA//D//4AAAAHAP//gAAAAAA//+AAAAAAD//4AAAAAAP//gAAAAAAf/8AAAAAAA//wAAAAAAAeAAAAAAAA"
    }
   },
   {
    "id": "mat",
    "file": "assets/rooms/deen/mat.webp",
    "box": [
     710,
     755,
     499,
     212
    ],
    "shape": {
     "cols": 63,
     "rows": 27,
     "bits": "Af//8B///gAD///gP//8AAf///////wAH///////+AA////////wAP////////AB////////4Af////////gD////////8Af////////wH////////+A/////////4P/////////B/////////4P/////////D/////////4f/////////D/////////4//////////H/////////8//////////n/////////8//////////z//////////A+AAAYAAAAAAAAADAAAAAAAAAAQAAAAA"
    }
   },
   {
    "id": "rehal",
    "file": "assets/rooms/deen/rehal.webp",
    "box": [
     1223,
     619,
     346,
     247
    ],
    "shape": {
     "cols": 44,
     "rows": 31,
     "bits": "AB/AAAAAP/8AAAAf//wAAAP//+AAAH///4AAD////AAG////8A/v//////4//////8H/////8A/////+AH////+AAf///+AAD////gAA////4AAP///+AAD////gAA////4AAP///+AAD////wAB/////AB/////4B//////A//////8f//////n//////4//////+AAB////AAAAH/4AAAAAf8AAAAAA+AA"
    }
   },
   {
    "id": "lantern",
    "file": "assets/rooms/deen/lantern.webp",
    "box": [
     1673,
     240,
     161,
     267
    ],
    "shape": {
     "cols": 21,
     "rows": 34,
     "bits": "AHAAA8AAPgAB+AA/4AP/wD/+Af/4H//B//8f//z//+f//x//8P//h//8P//h//8P//h//8P//x//8P//h//8P//h//8P//h//8f//n//+///3//+f//gfwA"
    }
   }
  ],
  "decor": [
   {
    "id": "bush-left",
    "box": [
     115,
     610,
     269,
     147
    ]
   },
   {
    "id": "bush-right",
    "box": [
     1536,
     599,
     250,
     147
    ]
   }
  ]
 }
};
export const PLACES_ART = {
 "learn": {
  "file": "assets/rooms/places/learn.webp",
  "size": [
   555,
   560
  ]
 },
 "play": {
  "file": "assets/rooms/places/play.webp",
  "size": [
   560,
   387
  ]
 },
 "explore": {
  "file": "assets/rooms/places/explore.webp",
  "size": [
   560,
   524
  ]
 },
 "deen": {
  "file": "assets/rooms/places/deen.webp",
  "size": [
   499,
   560
  ]
 }
};
