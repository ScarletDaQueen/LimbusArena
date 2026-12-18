/** Skins animés (apparences Limbus). Généré à partir des GIF : chemins, dimensions (px) et durée (ms) de chaque animation. */
import type { SkillDef } from '../engine/types';

export interface SkinClip { f: string; w: number; h: number; ms: number }
export interface SkinSet {
  char: string; name: string;
  idle: SkinClip; move: SkinClip; damaged: SkinClip; guard: SkinClip; evade: SkinClip;
  /** Animations de compétence : s1, s2, s3, s4… ; chaque entrée est une suite de parties jouées dans l'ordre. */
  skills: Record<string, SkinClip[]>;
}
export const SKINS: Record<string, SkinSet> = {
 "thumb": {
  "char": "rodion",
  "name": "Thumb Father",
  "idle": {
   "f": "skins/Thumb_Father/Thumb_Father_Animation_Copy07.webp",
   "w": 214,
   "h": 207,
   "ms": 30
  },
  "move": {
   "f": "skins/Thumb_Father/Thumb_Father_Animation_Copy07.webp",
   "w": 214,
   "h": 207,
   "ms": 30
  },
  "damaged": {
   "f": "skins/Thumb_Father/Thumb_Father_Animation.webp",
   "w": 247,
   "h": 288,
   "ms": 30
  },
  "guard": {
   "f": "skins/Thumb_Father/Thumb_Father_Animation_Copy05.webp",
   "w": 210,
   "h": 290,
   "ms": 30
  },
  "evade": {
   "f": "skins/Thumb_Father/Thumb_Father_Animation_Copy03.webp",
   "w": 217,
   "h": 248,
   "ms": 30
  },
  "skills": {
   "s1": [
    {
     "f": "skins/Thumb_Father/Thumb_Father_1.webp",
     "w": 390,
     "h": 344,
     "ms": 1360
    }
   ],
   "s2": [
    {
     "f": "skins/Thumb_Father/Thumb_Father_2.webp",
     "w": 683,
     "h": 254,
     "ms": 3100
    }
   ],
   "s3": [
    {
     "f": "skins/Thumb_Father/Thumb_Father_3.webp",
     "w": 662,
     "h": 464,
     "ms": 5470
    }
   ],
   "s4": [
    {
     "f": "skins/Thumb_Father/Thumb_Father_4.webp",
     "w": 514,
     "h": 464,
     "ms": 2580
    }
   ]
  }
 },
 "ring": {
  "char": "honglu",
  "name": "Ring Finger Father",
  "idle": {
   "f": "skins/Ring_Finger_Father/Ring_Finger_Father_Animation_Copy09.webp",
   "w": 545,
   "h": 377,
   "ms": 2680
  },
  "move": {
   "f": "skins/Ring_Finger_Father/Ring_Finger_Father_Animation_Copy07.webp",
   "w": 651,
   "h": 258,
   "ms": 30
  },
  "damaged": {
   "f": "skins/Ring_Finger_Father/Ring_Finger_Father_Animation.webp",
   "w": 481,
   "h": 296,
   "ms": 30
  },
  "guard": {
   "f": "skins/Ring_Finger_Father/Ring_Finger_Father_Animation_Copy05.webp",
   "w": 261,
   "h": 567,
   "ms": 30
  },
  "evade": {
   "f": "skins/Ring_Finger_Father/Ring_Finger_Father_Animation_Copy03.webp",
   "w": 503,
   "h": 297,
   "ms": 30
  },
  "skills": {
   "s1": [
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_1.webp",
     "w": 954,
     "h": 489,
     "ms": 850
    }
   ],
   "s2": [
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_2.webp",
     "w": 1168,
     "h": 448,
     "ms": 2020
    }
   ],
   "s3": [
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_3.webp",
     "w": 1542,
     "h": 1165,
     "ms": 1430
    }
   ],
   "s4": [
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_4_Part01.webp",
     "w": 1084,
     "h": 326,
     "ms": 4400
    },
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_4_Part02.webp",
     "w": 713,
     "h": 930,
     "ms": 1500
    },
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_4_Part03.webp",
     "w": 1234,
     "h": 1162,
     "ms": 890
    },
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_4_Part04.webp",
     "w": 1542,
     "h": 905,
     "ms": 2210
    }
   ]
  }
 },
 "middle": {
  "char": "outis",
  "name": "Middle Finger Father",
  "idle": {
   "f": "skins/Middle_Finger_Father/Middle_Finger_Father_Animation_Copy10.webp",
   "w": 257,
   "h": 339,
   "ms": 30
  },
  "move": {
   "f": "skins/Middle_Finger_Father/Middle_Finger_Father_Animation_Copy26.webp",
   "w": 297,
   "h": 289,
   "ms": 30
  },
  "damaged": {
   "f": "skins/Middle_Finger_Father/Middle_Finger_Father_Animation.webp",
   "w": 248,
   "h": 350,
   "ms": 30
  },
  "guard": {
   "f": "skins/Middle_Finger_Father/Middle_Finger_Father_Animation_Copy18.webp",
   "w": 255,
   "h": 283,
   "ms": 30
  },
  "evade": {
   "f": "skins/Middle_Finger_Father/Middle_Finger_Father_Animation_Copy18.webp",
   "w": 255,
   "h": 283,
   "ms": 30
  },
  "skills": {
   "s1": [
    {
     "f": "skins/Middle_Finger_Father/Middle_Finger_Father_1.webp",
     "w": 374,
     "h": 325,
     "ms": 740
    }
   ],
   "s2": [
    {
     "f": "skins/Middle_Finger_Father/Middle_Finger_Father_2.webp",
     "w": 447,
     "h": 351,
     "ms": 830
    }
   ],
   "s3": [
    {
     "f": "skins/Middle_Finger_Father/Middle_Finger_Father_3.webp",
     "w": 639,
     "h": 486,
     "ms": 750
    }
   ]
  }
 },
 "index2": {
  "char": "yisang",
  "name": "Index Father (Phase 2)",
  "idle": {
   "f": "skins/Index_Father_Phase2/Index_Father_Phase2_Animation_Copy03.webp",
   "w": 125,
   "h": 279,
   "ms": 30
  },
  "move": {
   "f": "skins/Index_Father_Phase2/Index_Father_Phase2_Animation_Copy09.webp",
   "w": 184,
   "h": 174,
   "ms": 30
  },
  "damaged": {
   "f": "skins/Index_Father_Phase2/Index_Father_Phase2_Animation.webp",
   "w": 196,
   "h": 231,
   "ms": 30
  },
  "guard": {
   "f": "skins/Index_Father_Phase2/Index_Father_Phase2_Animation_Copy07.webp",
   "w": 213,
   "h": 245,
   "ms": 30
  },
  "evade": {
   "f": "skins/Index_Father_Phase2/Index_Father_Phase2_Animation_Copy05.webp",
   "w": 129,
   "h": 225,
   "ms": 30
  },
  "skills": {
   "s1": [
    {
     "f": "skins/Index_Father_Phase2/Index_Father_Phase2_1.webp",
     "w": 455,
     "h": 386,
     "ms": 2130
    }
   ],
   "s2": [
    {
     "f": "skins/Index_Father_Phase2/Index_Father_Phase2_2.webp",
     "w": 385,
     "h": 289,
     "ms": 830
    }
   ],
   "s3": [
    {
     "f": "skins/Index_Father_Phase2/Index_Father_Phase2_3.webp",
     "w": 776,
     "h": 589,
     "ms": 1310
    }
   ],
   "s4": [
    {
     "f": "skins/Index_Father_Phase2/Index_Father_Phase2_4.webp",
     "w": 572,
     "h": 401,
     "ms": 1230
    }
   ],
   "special": [
    {
     "f": "skins/Index_Father_Phase2/Index_Father_Phase2_Animation_Copy11.webp",
     "w": 135,
     "h": 237,
     "ms": 780
    }
   ]
  }
 },
 "pinky": {
  "char": "ryoshu",
  "name": "Pinky Father",
  "idle": {
   "f": "skins/Pinky_Father/Pinky_Father_Animation_Copy07.webp",
   "w": 282,
   "h": 189,
   "ms": 30
  },
  "move": {
   "f": "skins/Pinky_Father/Pinky_Father_Animation_Copy07.webp",
   "w": 282,
   "h": 189,
   "ms": 30
  },
  "damaged": {
   "f": "skins/Pinky_Father/Pinky_Father_Animation.webp",
   "w": 356,
   "h": 285,
   "ms": 30
  },
  "guard": {
   "f": "skins/Pinky_Father/Pinky_Father_Animation_Copy05.webp",
   "w": 225,
   "h": 263,
   "ms": 30
  },
  "evade": {
   "f": "skins/Pinky_Father/Pinky_Father_Animation_Copy03.webp",
   "w": 311,
   "h": 252,
   "ms": 30
  },
  "skills": {
   "s1": [
    {
     "f": "skins/Pinky_Father/Pinky_Father_1.webp",
     "w": 457,
     "h": 267,
     "ms": 900
    }
   ],
   "s2": [
    {
     "f": "skins/Pinky_Father/Pinky_Father_2.webp",
     "w": 461,
     "h": 382,
     "ms": 3000
    }
   ],
   "s3": [
    {
     "f": "skins/Pinky_Father/Pinky_Father_3.webp",
     "w": 532,
     "h": 268,
     "ms": 8140
    }
   ]
  }
 },
 "vergilius": {
  "char": "surtr",
  "name": "Vergilius",
  "idle": {
   "f": "skins/Vergilius/Vergilius_Vergilius_idle_animation.webp",
   "w": 219,
   "h": 378,
   "ms": 2680
  },
  "move": {
   "f": "skins/Vergilius/Vergilius_Animation_Copy07.webp",
   "w": 181,
   "h": 221,
   "ms": 30
  },
  "damaged": {
   "f": "skins/Vergilius/Vergilius_Animation.webp",
   "w": 192,
   "h": 234,
   "ms": 30
  },
  "guard": {
   "f": "skins/Vergilius/Vergilius_Animation_Copy05.webp",
   "w": 126,
   "h": 242,
   "ms": 30
  },
  "evade": {
   "f": "skins/Vergilius/Vergilius_Animation_Copy03.webp",
   "w": 126,
   "h": 242,
   "ms": 30
  },
  "skills": {
   "s1": [
    {
     "f": "skins/Vergilius/Vergilius_1.webp",
     "w": 395,
     "h": 286,
     "ms": 4290
    }
   ],
   "s2": [
    {
     "f": "skins/Vergilius/Vergilius_2_Part01.webp",
     "w": 309,
     "h": 284,
     "ms": 600
    },
    {
     "f": "skins/Vergilius/Vergilius_2_Part02.webp",
     "w": 252,
     "h": 284,
     "ms": 220
    },
    {
     "f": "skins/Vergilius/Vergilius_2_Part03.webp",
     "w": 292,
     "h": 222,
     "ms": 1130
    }
   ],
   "s3": [
    {
     "f": "skins/Vergilius/Vergilius_3_Part01.webp",
     "w": 278,
     "h": 235,
     "ms": 480
    },
    {
     "f": "skins/Vergilius/Vergilius_3_Part02.webp",
     "w": 310,
     "h": 220,
     "ms": 1100
    },
    {
     "f": "skins/Vergilius/Vergilius_3_Part03.webp",
     "w": 233,
     "h": 257,
     "ms": 590
    }
   ],
   "s4": [
    {
     "f": "skins/Vergilius/Vergilius_4_Part01.webp",
     "w": 368,
     "h": 285,
     "ms": 720
    },
    {
     "f": "skins/Vergilius/Vergilius_4_Part02.webp",
     "w": 306,
     "h": 225,
     "ms": 570
    },
    {
     "f": "skins/Vergilius/Vergilius_4_Part03.webp",
     "w": 378,
     "h": 226,
     "ms": 1650
    },
    {
     "f": "skins/Vergilius/Vergilius_4_Part04.webp",
     "w": 210,
     "h": 228,
     "ms": 800
    }
   ]
  }
 }
};

/** Id de l'objet (table shop_items) → clé du skin. */
export const SKIN_ITEMS: Record<string, string> = {
  skin_thumb: 'thumb', skin_ring: 'ring', skin_middle: 'middle', skin_index2: 'index2', skin_pinky: 'pinky', skin_vergilius: 'vergilius',
};

/** Quelle animation de compétence jouer pour cette compétence : clé 's1'…'s4' (ou null). */
export function skinSkillKey(set: SkinSet, charId: string, sk: SkillDef | undefined): string | null {
  if (!sk || sk.kind === 'evade') return null;
  const has = (k: string) => !!set.skills[k];
  if (charId === 'rodion') { // Disposal = anim. 3, Sezionatura di Elefante = anim. 4
    if (sk.id === 'rodion_disposal') return 's3';
    if (sk.id === 'rodion_s3') return 's4';
  }
  const slot = sk.slot === 'ex' ? 's4' : sk.slot === 'hidden' ? 's1' : sk.slot;
  if (has(slot)) return slot;
  const n = Number(slot.slice(1));
  for (let i = n; i >= 1; i--) if (has('s' + i)) return 's' + i;
  return has('s1') ? 's1' : null;
}
