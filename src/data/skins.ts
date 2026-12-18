/** Skins animés (apparences Limbus). Généré à partir des GIF, recadrés sur le personnage : chemins, dimensions (px), durée (ms)
 *  et cx = position horizontale du perso (0–1) au début de l'animation, utilisée comme point d'ancrage. */
import type { SkillDef } from '../engine/types';

export interface SkinClip { f: string; w: number; h: number; ms: number; cx: number }
export interface SkinSet {
  char: string; name: string;
  idle: SkinClip; move: SkinClip; damaged: SkinClip; guard: SkinClip; evade: SkinClip;
  /** Attente alternative quand l'unité est sous Sizzling Wound (si fournie). */
  idleBurn?: SkinClip;
  /** Échelle (px d'écran pour 1 px d'image, dans une case de 230 px). */
  k: number;
  /** L'animation d'attente (hors combat) regarde vers la gauche à l'origine : on inverse son orientation. */
  rev?: boolean;
  /** Animations de compétence : s1, s2, s3, s4… ; chaque entrée est une suite de parties jouées dans l'ordre. */
  skills: Record<string, SkinClip[]>;
}
export const SKINS: Record<string, SkinSet> = {
 "thumb": {
  "char": "rodion",
  "name": "Valencina",
  "idle": {
   "f": "skins/Thumb_Father/Thumb_Father_1_still.webp",
   "w": 191,
   "h": 239,
   "ms": 170,
   "cx": 0.5
  },
  "move": {
   "f": "skins/Thumb_Father/Thumb_Father_Animation_Copy07.webp",
   "w": 209,
   "h": 198,
   "ms": 30,
   "cx": 0.5
  },
  "damaged": {
   "f": "skins/Thumb_Father/Thumb_Father_Animation.webp",
   "w": 192,
   "h": 233,
   "ms": 30,
   "cx": 0.5
  },
  "evade": {
   "f": "skins/Thumb_Father/Thumb_Father_Animation_Copy03.webp",
   "w": 212,
   "h": 242,
   "ms": 30,
   "cx": 0.5
  },
  "guard": {
   "f": "skins/Thumb_Father/Thumb_Father_Animation_Copy05.webp",
   "w": 205,
   "h": 285,
   "ms": 30,
   "cx": 0.5
  },
  "k": 0.837,
  "skills": {
   "s1": [
    {
     "f": "skins/Thumb_Father/Thumb_Father_1.webp",
     "w": 383,
     "h": 337,
     "ms": 1360,
     "cx": 0.615
    }
   ],
   "s2": [
    {
     "f": "skins/Thumb_Father/Thumb_Father_2.webp",
     "w": 676,
     "h": 249,
     "ms": 3100,
     "cx": 0.449
    }
   ],
   "s3": [
    {
     "f": "skins/Thumb_Father/Thumb_Father_3.webp",
     "w": 647,
     "h": 457,
     "ms": 5470,
     "cx": 0.469
    }
   ],
   "s4": [
    {
     "f": "skins/Thumb_Father/Thumb_Father_4.webp",
     "w": 509,
     "h": 457,
     "ms": 2580,
     "cx": 0.63
    }
   ]
  }
 },
 "ring": {
  "char": "honglu",
  "name": "Callisto",
  "idle": {
   "f": "skins/Ring_Finger_Father/Ring_Finger_Father_Animation_Copy09.webp",
   "w": 541,
   "h": 373,
   "ms": 2680,
   "cx": 0.5
  },
  "move": {
   "f": "skins/Ring_Finger_Father/Ring_Finger_Father_Animation_Copy07.webp",
   "w": 644,
   "h": 253,
   "ms": 30,
   "cx": 0.5
  },
  "damaged": {
   "f": "skins/Ring_Finger_Father/Ring_Finger_Father_Animation.webp",
   "w": 475,
   "h": 291,
   "ms": 30,
   "cx": 0.5
  },
  "evade": {
   "f": "skins/Ring_Finger_Father/Ring_Finger_Father_Animation_Copy03.webp",
   "w": 497,
   "h": 293,
   "ms": 30,
   "cx": 0.5
  },
  "guard": {
   "f": "skins/Ring_Finger_Father/Ring_Finger_Father_Animation_Copy05.webp",
   "w": 254,
   "h": 561,
   "ms": 30,
   "cx": 0.5
  },
  "k": 0.536,
  "skills": {
   "s1": [
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_1.webp",
     "w": 945,
     "h": 482,
     "ms": 850,
     "cx": 0.431
    }
   ],
   "s2": [
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_2.webp",
     "w": 1158,
     "h": 439,
     "ms": 2020,
     "cx": 0.302
    }
   ],
   "s3": [
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_3.webp",
     "w": 1529,
     "h": 1155,
     "ms": 1430,
     "cx": 0.495
    }
   ],
   "s4": [
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_4_Part01.webp",
     "w": 1073,
     "h": 322,
     "ms": 4400,
     "cx": 0.486
    },
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_4_Part02.webp",
     "w": 705,
     "h": 921,
     "ms": 1500,
     "cx": 0.529
    },
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_4_Part03.webp",
     "w": 1225,
     "h": 1151,
     "ms": 890,
     "cx": 0.763
    },
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_4_Part04.webp",
     "w": 1530,
     "h": 898,
     "ms": 2210,
     "cx": 0.292
    }
   ]
  },
  "rev": true
 },
 "middle": {
  "char": "outis",
  "name": "Matthias",
  "idle": {
   "f": "skins/Middle_Finger_Father/Middle_Finger_Father_Animation_Copy10.webp",
   "w": 202,
   "h": 283,
   "ms": 30,
   "cx": 0.5
  },
  "move": {
   "f": "skins/Middle_Finger_Father/Middle_Finger_Father_Animation_Copy26.webp",
   "w": 283,
   "h": 285,
   "ms": 30,
   "cx": 0.5
  },
  "damaged": {
   "f": "skins/Middle_Finger_Father/Middle_Finger_Father_Animation.webp",
   "w": 192,
   "h": 294,
   "ms": 30,
   "cx": 0.5
  },
  "guard": {
   "f": "skins/Middle_Finger_Father/Middle_Finger_Father_Animation_Copy18.webp",
   "w": 251,
   "h": 278,
   "ms": 30,
   "cx": 0.5
  },
  "evade": {
   "f": "skins/Middle_Finger_Father/Middle_Finger_Father_Animation_Copy18.webp",
   "w": 251,
   "h": 278,
   "ms": 30,
   "cx": 0.5
  },
  "k": 0.813,
  "skills": {
   "s1": [
    {
     "f": "skins/Middle_Finger_Father/Middle_Finger_Father_1.webp",
     "w": 369,
     "h": 318,
     "ms": 740,
     "cx": 0.633
    }
   ],
   "s2": [
    {
     "f": "skins/Middle_Finger_Father/Middle_Finger_Father_2.webp",
     "w": 442,
     "h": 345,
     "ms": 830,
     "cx": 0.572
    }
   ],
   "s3": [
    {
     "f": "skins/Middle_Finger_Father/Middle_Finger_Father_3.webp",
     "w": 633,
     "h": 480,
     "ms": 750,
     "cx": 0.476
    }
   ]
  }
 },
 "index2": {
  "char": "yisang",
  "name": "Rien",
  "idle": {
   "f": "skins/Index_Father_Phase2/Index_Father_Phase2_Animation_Copy11.webp",
   "w": 129,
   "h": 233,
   "ms": 780,
   "cx": 0.643
  },
  "idleBurn": {
   "f": "skins/Index_Father_Phase2/Index_Father_Phase2_Animation_Copy03.webp",
   "w": 70,
   "h": 223,
   "ms": 30,
   "cx": 0.5
  },
  "move": {
   "f": "skins/Index_Father_Phase2/Index_Father_Phase2_Animation_Copy09.webp",
   "w": 179,
   "h": 169,
   "ms": 30,
   "cx": 0.5
  },
  "damaged": {
   "f": "skins/Index_Father_Phase2/Index_Father_Phase2_Animation.webp",
   "w": 191,
   "h": 226,
   "ms": 30,
   "cx": 0.5
  },
  "evade": {
   "f": "skins/Index_Father_Phase2/Index_Father_Phase2_Animation_Copy05.webp",
   "w": 125,
   "h": 220,
   "ms": 30,
   "cx": 0.5
  },
  "guard": {
   "f": "skins/Index_Father_Phase2/Index_Father_Phase2_Animation_Copy07.webp",
   "w": 202,
   "h": 239,
   "ms": 30,
   "cx": 0.5
  },
  "k": 0.858,
  "skills": {
   "s1": [
    {
     "f": "skins/Index_Father_Phase2/Index_Father_Phase2_1.webp",
     "w": 447,
     "h": 381,
     "ms": 2130,
     "cx": 0.53
    }
   ],
   "s2": [
    {
     "f": "skins/Index_Father_Phase2/Index_Father_Phase2_2.webp",
     "w": 380,
     "h": 282,
     "ms": 830,
     "cx": 0.543
    }
   ],
   "s3": [
    {
     "f": "skins/Index_Father_Phase2/Index_Father_Phase2_3.webp",
     "w": 771,
     "h": 583,
     "ms": 1310,
     "cx": 0.581
    }
   ],
   "s4": [
    {
     "f": "skins/Index_Father_Phase2/Index_Father_Phase2_4.webp",
     "w": 566,
     "h": 395,
     "ms": 1230,
     "cx": 0.447
    }
   ]
  }
 },
 "pinky": {
  "char": "ryoshu",
  "name": "Shiomi Yoru",
  "idle": {
   "f": "skins/Pinky_Father/Pinky_Father_1_still.webp",
   "w": 250,
   "h": 232,
   "ms": 380,
   "cx": 0.5
  },
  "move": {
   "f": "skins/Pinky_Father/Pinky_Father_Animation_Copy07.webp",
   "w": 278,
   "h": 184,
   "ms": 30,
   "cx": 0.5
  },
  "damaged": {
   "f": "skins/Pinky_Father/Pinky_Father_Animation.webp",
   "w": 300,
   "h": 230,
   "ms": 30,
   "cx": 0.5
  },
  "evade": {
   "f": "skins/Pinky_Father/Pinky_Father_Animation_Copy03.webp",
   "w": 306,
   "h": 246,
   "ms": 30,
   "cx": 0.5
  },
  "guard": {
   "f": "skins/Pinky_Father/Pinky_Father_Animation_Copy05.webp",
   "w": 219,
   "h": 258,
   "ms": 30,
   "cx": 0.5
  },
  "k": 0.862,
  "skills": {
   "s1": [
    {
     "f": "skins/Pinky_Father/Pinky_Father_1.webp",
     "w": 452,
     "h": 262,
     "ms": 900,
     "cx": 0.321
    }
   ],
   "s2": [
    {
     "f": "skins/Pinky_Father/Pinky_Father_2.webp",
     "w": 456,
     "h": 377,
     "ms": 3000,
     "cx": 0.317
    }
   ],
   "s3": [
    {
     "f": "skins/Pinky_Father/Pinky_Father_3.webp",
     "w": 528,
     "h": 262,
     "ms": 8140,
     "cx": 0.377
    }
   ]
  }
 },
 "vergilius": {
  "char": "surtr",
  "name": "Vergilius",
  "idle": {
   "f": "skins/Vergilius/Vergilius_Vergilius_idle_animation.webp",
   "w": 215,
   "h": 374,
   "ms": 2680,
   "cx": 0.484
  },
  "move": {
   "f": "skins/Vergilius/Vergilius_Animation_Copy07.webp",
   "w": 176,
   "h": 216,
   "ms": 30,
   "cx": 0.5
  },
  "damaged": {
   "f": "skins/Vergilius/Vergilius_Animation.webp",
   "w": 185,
   "h": 229,
   "ms": 30,
   "cx": 0.5
  },
  "evade": {
   "f": "skins/Vergilius/Vergilius_Animation_Copy03.webp",
   "w": 121,
   "h": 238,
   "ms": 30,
   "cx": 0.5
  },
  "guard": {
   "f": "skins/Vergilius/Vergilius_Animation_Copy05.webp",
   "w": 121,
   "h": 237,
   "ms": 30,
   "cx": 0.5
  },
  "k": 0.535,
  "skills": {
   "s1": [
    {
     "f": "skins/Vergilius/Vergilius_1.webp",
     "w": 382,
     "h": 279,
     "ms": 4290,
     "cx": 0.435
    }
   ],
   "s2": [
    {
     "f": "skins/Vergilius/Vergilius_2_Part01.webp",
     "w": 300,
     "h": 279,
     "ms": 600,
     "cx": 0.343
    },
    {
     "f": "skins/Vergilius/Vergilius_2_Part02.webp",
     "w": 245,
     "h": 279,
     "ms": 220,
     "cx": 0.431
    },
    {
     "f": "skins/Vergilius/Vergilius_2_Part03.webp",
     "w": 280,
     "h": 215,
     "ms": 1130,
     "cx": 0.282
    }
   ],
   "s3": [
    {
     "f": "skins/Vergilius/Vergilius_3_Part01.webp",
     "w": 265,
     "h": 230,
     "ms": 480,
     "cx": 0.274
    },
    {
     "f": "skins/Vergilius/Vergilius_3_Part02.webp",
     "w": 303,
     "h": 215,
     "ms": 1100,
     "cx": 0.564
    },
    {
     "f": "skins/Vergilius/Vergilius_3_Part03.webp",
     "w": 219,
     "h": 249,
     "ms": 590,
     "cx": 0.29
    }
   ],
   "s4": [
    {
     "f": "skins/Vergilius/Vergilius_4_Part01.webp",
     "w": 361,
     "h": 279,
     "ms": 720,
     "cx": 0.454
    },
    {
     "f": "skins/Vergilius/Vergilius_4_Part02.webp",
     "w": 292,
     "h": 220,
     "ms": 570,
     "cx": 0.26
    },
    {
     "f": "skins/Vergilius/Vergilius_4_Part03.webp",
     "w": 372,
     "h": 221,
     "ms": 1650,
     "cx": 0.621
    },
    {
     "f": "skins/Vergilius/Vergilius_4_Part04.webp",
     "w": 190,
     "h": 224,
     "ms": 800,
     "cx": 0.5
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
