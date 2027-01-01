// data/rooms.js — written by `npm run art:rooms` (tools/art-rooms.js, Slices H2 and PR B). Do not edit by hand.
// Each room: its picture (backdrop, size in px), the tappable objects cut out of
// it (file, box [x, y, w, h] in picture px, shape: a grid of cell px cells,
// src/rooms.js decodeBits), and the decor's tap boxes. HOME_ART: the home, one
// painting (home-scene) and its five objects (learn, play, explore, deen, today), the same way.
// WORLD_ART: the world map behind the Explore room's board and its seven continents.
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
     274,
     179,
     689,
     525
    ],
    "shape": {
     "cols": 87,
     "rows": 66,
     "bits": "A////////////AB/////////////8f/////////////z/////////////+f/////////////z/////////////+f/////////////z/////////////+//////////////3/////////////+//////////////3/////////////+//////////////3/////////////+//////////////3/////////////+//////////////3/////////////+//////////////3/////////////8/////////////8H/////////////g/////////////8H/////////////g/////////////8H/////////////g/////////////8H/////////////A/////////////4H/////////////A/////////////4H/////////////A/////////////4H/////////////A/////////////4H/////////////A/////////////4H/////////////A/////////////4H/////////////A/////////////4H/////////////A/////////////8H/////////////g/////////////8H/////////////g/////////////4H/////////////A/////////////4H/////////////A/////////////4H/////////////A/////////////4H/////////////A/////////////8H/////////////wf////////////+D/////////////4f/////////////j/////////////8f/////////////j/////////////8H////////////+AD///////////gAAAD/////////4AAAAD////////+AA"
    }
   },
   {
    "id": "takhti",
    "file": "assets/rooms/learn/takhti.webp",
    "box": [
     1049,
     412,
     241,
     353
    ],
    "shape": {
     "cols": 31,
     "rows": 45,
     "bits": "AA8AAAA/AAAA/wAAAf4AAAP8AAAH+AAAD/AAAB/gAAA/wAAAf4AB////h////4////8f///+P////H////j////5////8////+f////P////n////z////5////8////+f////P////n////z////5////8////+f////AD///gB///wA///4Af//+AP///AH///gD///wB///4A///8Af//+AP///AH///wD///4"
    }
   },
   {
    "id": "abacus",
    "file": "assets/rooms/learn/abacus.webp",
    "box": [
     1294,
     534,
     294,
     231
    ],
    "shape": {
     "cols": 37,
     "rows": 29,
     "bits": "DAAAAYD////8B/////A/////gf////wP////4H////8D////+B/////A/////g/////wf////4P////8H////+D/////B/////g/////wf////4P////8H////+D/////B/////g/////wf////4P////8f///////////////////////+"
    }
   },
   {
    "id": "shapes",
    "file": "assets/rooms/learn/shapes.webp",
    "box": [
     491,
     788,
     291,
     237
    ],
    "shape": {
     "cols": 37,
     "rows": 30,
     "bits": "AAP/+AH////gD////wB////4A////8Af///+AP////AH////gD////wB////4A////8Af///+AP////AH////gD////wB/////A/////wf////4P/////H/////n//////////////////////////////////////////7/////8/////8P///8A"
    }
   },
   {
    "id": "desk",
    "file": "assets/rooms/learn/desk.webp",
    "box": [
     736,
     672,
     550,
     374
    ],
    "shape": {
     "cols": 69,
     "rows": 47,
     "bits": "AAB////8AAAAAAf////wAAAAAD////+AAAAAAf////wAAAAAD////+AAAAAAf////wAAAAAD////+AAAAAAf////wAAAAAD////+AAAAAAf////wAAAAAD////+AAAAAAf////wAAAAAD////+AAAAAAf////wAAAAAD////+AAAAf/////////wP//////////j//////////+///////////////////////////////////////////////////////////////////////////////////////////////////////////////////f//////////wP/wAAAAAf/gB/+AAAAAD/8AP/wAAAAAf/gB/+AAAAAD/8AP/wAAAAAf/gB/+AAAAAD/8AP/wAAAAAf/gB/+AAAAAD/8AP/wAAAAAf/gB/+AAAAAD/8AP/wAAAAAf/gB/+AAAAAD/8AP/wAAAAAf/gB/+AAAAAD/8AP/wAAAAAf/gB/+AAAAAB/8AP/AAAAAAH/gB/4AAAAAA/8A"
    }
   },
   {
    "id": "blocks",
    "file": "assets/rooms/learn/blocks.webp",
    "box": [
     97,
     785,
     346,
     235
    ],
    "keep": [
     264,
     784,
     180,
     204
    ],
    "shape": {
     "cols": 44,
     "rows": 30,
     "bits": "AAAD/8AAAAB//gAAAAf/4AAAAH/+AAAAB//gAAAAf/4AAAAH/+AAAAB//gAAAAf/4AAAAH/+AAAAB//gAAAAf//gAAf////gAf////8H//////f////////////////////////////////////////////////////////////////////////P///4AAD///AAAA///AAAAP//AAAAB/+AAAAA"
    }
   }
  ],
  "decor": [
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
  "backdrop": "assets/art/backdrops/room-explore-shelf-2.webp",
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
     563,
     97,
     794,
     534
    ],
    "shape": {
     "cols": 100,
     "rows": 67,
     "bits": "AP////////////+AAf//////////////8D///////////////8f///////////////x////////////////H///////////////+f///////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////7////////////////v///////////////+////////////////5////////////////n///////////////+f///////////////5////////////////H///////////////8P///////////////w///////////////+B///////////////4H///////////////g"
    }
   },
   {
    "id": "globe",
    "file": "assets/rooms/explore/globe.webp",
    "box": [
     118,
     449,
     307,
     418
    ],
    "shape": {
     "cols": 39,
     "rows": 53,
     "bits": "AAPAAAAAD4AAAAA/gAAAAf/+AAAP//+AAD///8AA////wAP////AD////8A/////wH/////B/////4f/////j/////8f/////3/////+//////3///////////////////////////////////////////////////z/////+f/////z/////8f/////h/////4P////+A/////gD////4AP////AA////4AD////AAP///4AAf//+AAA///gAAAf+AAAAAPwAAAAB+AAAAAPwAAAAB+AAAAAPwAAAAB+AAAAAP/4AAP///AAB///4AAP///AAH///gAB///wAAAAwAAA"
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
     "bits": "AD8AH/wB//Af/wP/8D/+A//gP/4D/8A//AP/wD/8A/+AP/gD/4A/8AP/AH/wB/8Af/AH/wB/8Af+AP/gD/4A/8Af/AH/wD/8A//AP/wH/8B/+Af/gP/4D/+A//gD/4AP+AB/AA"
    }
   },
   {
    "id": "shelf",
    "file": "assets/rooms/explore/shelf.webp",
    "box": [
     568,
     630,
     783,
     373
    ],
    "shape": {
     "cols": 98,
     "rows": 47,
     "bits": "P///////////////H///////////////7//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8"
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
export const HOME_ART = {
 "backdrop": "assets/art/backdrops/home-scene.webp",
 "size": [
  1920,
  1051
 ],
 "cell": 8,
 "objects": [
  {
   "id": "learn",
   "file": "assets/rooms/home/learn.webp",
   "box": [
    151,
    189,
    368,
    391
   ],
   "shape": {
    "cols": 46,
    "rows": 49,
    "bits": "AAAOAAAAAAB+AAAAAAf+AAAAAD/+AAAAAf/4AAAAB//gAAAAD/8AAAAAD/wAAAAAP/AAAAAA/8AAAAAD/wAAAAAP/AAAAAA/8AAAAAD/wAAAAAf/gAAAAB//AAAAAf/+AAAAD//8AAAAP//4AAAB///gEAH/////+P//////5///////3///////f////////////////////////////////////////////////////////////H//////8P//////w///////D//////8P//////w///////D//////8P//////w///////D//////8P/////+A/////wAD/////AAH////8AAf////wAA4CAf8AAAAAAYAAA"
   }
  },
  {
   "id": "play",
   "file": "assets/rooms/home/play.webp",
   "box": [
    540,
    325,
    412,
    288
   ],
   "shape": {
    "cols": 52,
    "rows": 36,
    "bits": "AAAAAAAHAAAAAD//+AAAf////4AAB/////gAAH////+AAAf////4AAB/////gAAH/////AAAf////8AAB/////wAAH/////AAA/////8AAD/////wAH//////D///////8f///////5////////n///////+f///////5////////n///////+f////4A/5////gAD/n///+AAAPf///4AAA5////gAAAP///+AAAA////4AAAD////gAAAOA///gAAA4B//+AAAAAD//4AAAAAP//wAAAAAf/+AAAAAA//gAAAAAA/AAAAA"
   }
  },
  {
   "id": "explore",
   "file": "assets/rooms/home/explore.webp",
   "box": [
    1083,
    360,
    313,
    381
   ],
   "shape": {
    "cols": 40,
    "rows": 48,
    "bits": "AAAAGAAAAAf+AAAAD/8AAAAP/4AAAP//wAAB///gAAP//+AAA///8AAH///wAAf///AAB///8AAH///wAAf///AAB///8AAH///wAAP///AAA///4AAB///gAAH//8AAAf//gAAB//8AAAH//wAAAf//AA4B//8AD////wAP////AA////8AH/////gf/////h/////+P/////4//////j/////8P/////h/////8H/////Af////4B/////gH////+A/////4D//+A/gP/+AD+AP/4AP4AAHAA/gAAYAD+AAAAAP4AAAAA/gAAAAAMA"
   }
  },
  {
   "id": "deen",
   "file": "assets/rooms/home/deen.webp",
   "box": [
    1412,
    214,
    316,
    285
   ],
   "shape": {
    "cols": 40,
    "rows": 36,
    "bits": "BgAAAAAfAAAAAD+AA4AAf8APwAB/wD/wAH/Af/wAf////gB/////AH////+Af////8B/////wH/////gf////+B/////4P/////g/////+B/////4H/////8f/////5//////3//////f/////9///////////////////7//////v/////+//////7//////n/////+f/////5//////gP////4AP////AAH///AAAA//8A"
   }
  },
  {
   "id": "today",
   "file": "assets/rooms/home/today.webp",
   "box": [
    1569,
    460,
    277,
    505
   ],
   "shape": {
    "cols": 35,
    "rows": 64,
    "bits": "AAAB/AAAAH/gAAAf/gAAA//AAAB/+AAAD/8AHgH/8Af///8D////4P////wf///+A////4B////wD////gH////AP///+Af///8A////4H////wP////B////+H////8P////4f////w/////h/////D////+H////8P////4f////g/////B////+D////8H////4P////wf////g/////B////+D////8H////4H////wH////gH///+AH///8AD///4AAAP/wAAAf/gAAA//AAAB/+AAAD/8AAAH/4AAAP/wAAAf/gAAA//AAAB/+AAAH/8AAAf/4AAA//gAAB//AAAB/+AAAB/gAAAB8AAAAA4AAAAAAAA"
   }
  }
 ],
 "decor": []
};
export const WORLD_ART = {
 "backdrop": "assets/art/backdrops/world-table.webp",
 "size": [
  1920,
  1051
 ],
 "cell": 8,
 "objects": [
  {
   "id": "na",
   "file": "assets/rooms/world/na.webp",
   "box": [
    327,
    245,
    547,
    251
   ],
   "shape": {
    "cols": 69,
    "rows": 32,
    "bits": "AAAAAAAf///4AAAAAAf////AAAAPAH////4AAAD//////8Af/////////gf/////////8D//////////j//////////8f////////wAH////////4AA///////+AAAAB//////wAAAAP/////+AAAAB//////wAAAAP/////8AAAAB/////4AAAAAP////gAAAAAB////4AAAAAAP///8AAAAAAA////gAAAAAAH///8AAAAAAA////gAAAAAAD///8AAAAAAAf///gAAAAAAB///8AAAAAAAD///gAAAAAAAf//8AAAAAAAA//AAAAAAAAAA/4AAAAAAAAAAfAAAAAAAAAAB4AAAAAAAAAAHAAAAAAA"
   }
  },
  {
   "id": "sa",
   "file": "assets/rooms/world/sa.webp",
   "box": [
    525,
    469,
    210,
    251
   ],
   "shape": {
    "cols": 27,
    "rows": 32,
    "bits": "D/8AB//8AP//wB//+Af//wH///g////n/////////////f///7///+P///g///8D///gH//4A//+AH//AA//wAH/8AA//AAH/wAA/8AAH/gAA/wAAH+AAAfwAAD+AAAfwAAB+AAAHwAAAeAA"
   }
  },
  {
   "id": "eu",
   "file": "assets/rooms/world/eu.webp",
   "box": [
    855,
    269,
    278,
    124
   ],
   "shape": {
    "cols": 35,
    "rows": 16,
    "bits": "AAAPgAAB///4AH///wA////gD////D////+H////8/////9/////7////8H////wP////g/////B///4AD//8AAGAH4AAA"
   }
  },
  {
   "id": "af",
   "file": "assets/rooms/world/af.webp",
   "box": [
    815,
    385,
    308,
    261
   ],
   "shape": {
    "cols": 39,
    "rows": 33,
    "bits": "A/8AAAAP/4AAAD///8AA////gAP///+AD////4A/////AH////8A/////wH/////A/////////////f/////5//////H/////wAB///+AAP///wAB///+AAH///wAA///+AAD///wAAf///AAD///4AAf///AAD///wAAf//+AAD///wAAP//8AAB///AAAH/gAAAAf4AAAAD+AAAAAeAAA"
   }
  },
  {
   "id": "as",
   "file": "assets/rooms/world/as.webp",
   "box": [
    1004,
    258,
    530,
    291
   ],
   "shape": {
    "cols": 67,
    "rows": 37,
    "bits": "AAAD/gAAAAAAAAf////4AAAAB///////wAAA////////wAA////////+AAf////////AAP///////+AAH///////8AAD///////+AAH////////AAH////////gAD///////+AAD////////AAH////////gP/////////wH/////////4D/////////8A/////////+AH////////8AB////////4AA////////8AAP///////+AAD////////AAB////////gAAP///////wAAD/gH////4AAA/AB////+AAAAAA/////gAAAAAP////wAAAAAD////4AAAAAAAH//4AAAAAAAB//8AAAAAAAAf/8AAAAAAAAH/+AAAAAAAAB//AAAAAAAAAP4AAAAAAAAAB8AAA"
   }
  },
  {
   "id": "oc",
   "file": "assets/rooms/world/oc.webp",
   "box": [
    1398,
    484,
    266,
    205
   ],
   "shape": {
    "cols": 34,
    "rows": 26,
    "bits": "ADAAAAAOAAAAA+AAAAD4AAAAf+AAAB/+AAAH/4AAAf/4AAD//gAAf/+AAH//4AB///gAf//+AD///4AP///gA///+AD///4AP///gA///+AD///4DgAf/gPAAf//8AB///gAHAf4AAIB8AAAAHgA"
   }
  },
  {
   "id": "an",
   "file": "assets/rooms/world/an.webp",
   "box": [
    448,
    684,
    1020,
    132
   ],
   "shape": {
    "cols": 128,
    "rows": 17,
    "bits": "AAAAAAAAAAAAAHgAAAAAAAAAAAAAAAAAAAD8AAAAAAAAAAAAAAAAAAAA/AAAAAAAAAAAAAAAAAAAAPwAAAAAAAAAAAMAAAAAAAD+AAAAAAAAAAAHAAAAAAAB/gH///8AAAAADwAAAAAB////////8AAAAB+AAAP///////////4AAH//wAAf////////////B////8AAf////////////3/////AA/////////////7/////wAf////////////A////////////////////wA///////////////////8AH///////////////////AB///////////////////gAA//////////////////AA"
   }
  }
 ],
 "decor": []
};
