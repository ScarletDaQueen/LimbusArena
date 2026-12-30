/** Skins animés (apparences Limbus). Généré à partir des GIF, recadrés sur le personnage : chemins, dimensions (px), durée (ms)
 *  et cx = position horizontale du perso (0–1) au début de l'animation, sc = facteur d'échelle propre au clip (images exportées à une autre résolution), fy = hauteur de ses pieds (0–1, depuis le haut) : points d'ancrage. */
import type { SkillDef } from '../engine/types';

export interface SkinClip { f: string; w: number; h: number; ms: number; cx: number; fy: number; sc?: number }
export interface SkinSet {
  char: string; name: string;
  idle: SkinClip; move: SkinClip; damaged: SkinClip; guard: SkinClip; evade: SkinClip;
  /** Compétence (id) → animation (clé de `skills`), prioritaire sur la correspondance par emplacement. */
  map?: Record<string, string>;
  /** Attente alternative quand l'unité est sous Sizzling Wound (si fournie). */
  idleBurn?: SkinClip;
  /** Échelle (px d'écran pour 1 px d'image, dans une case de 230 px). */
  k: number;
  /** Pixel art : affichage net (sans lissage). */
  pixel?: boolean;
  /** Agrandissement appliqué seulement pendant les clashs. */
  cs?: number;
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
   "cx": 0.5,
   "fy": 0.983
  },
  "move": {
   "f": "skins/Thumb_Father/Thumb_Father_Animation_Copy07.webp",
   "w": 209,
   "h": 198,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.909
  },
  "damaged": {
   "f": "skins/Thumb_Father/Thumb_Father_Animation.webp",
   "w": 192,
   "h": 233,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.987
  },
  "evade": {
   "f": "skins/Thumb_Father/Thumb_Father_Animation_Copy03.webp",
   "w": 212,
   "h": 242,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.921
  },
  "guard": {
   "f": "skins/Thumb_Father/Thumb_Father_Animation_Copy05.webp",
   "w": 205,
   "h": 285,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.993
  },
  "k": 0.986,
  "skills": {
   "s1": [
    {
     "f": "skins/Thumb_Father/Thumb_Father_1.webp",
     "w": 383,
     "h": 337,
     "ms": 1360,
     "cx": 0.615,
     "fy": 0.979
    }
   ],
   "s2": [
    {
     "f": "skins/Thumb_Father/Thumb_Father_2.webp",
     "w": 676,
     "h": 249,
     "ms": 3100,
     "cx": 0.449,
     "fy": 0.984
    }
   ],
   "s3": [
    {
     "f": "skins/Thumb_Father/Thumb_Father_3.webp",
     "w": 647,
     "h": 457,
     "ms": 5470,
     "cx": 0.469,
     "fy": 0.722
    }
   ],
   "s4": [
    {
     "f": "skins/Thumb_Father/Thumb_Father_4.webp",
     "w": 509,
     "h": 457,
     "ms": 2580,
     "cx": 0.63,
     "fy": 0.702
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
   "cx": 0.5,
   "fy": 0.973
  },
  "move": {
   "f": "skins/Ring_Finger_Father/Ring_Finger_Father_Animation_Copy07.webp",
   "w": 644,
   "h": 253,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.941
  },
  "damaged": {
   "f": "skins/Ring_Finger_Father/Ring_Finger_Father_Animation.webp",
   "w": 475,
   "h": 291,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.99
  },
  "evade": {
   "f": "skins/Ring_Finger_Father/Ring_Finger_Father_Animation_Copy03.webp",
   "w": 497,
   "h": 293,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.997
  },
  "guard": {
   "f": "skins/Ring_Finger_Father/Ring_Finger_Father_Animation_Copy05.webp",
   "w": 254,
   "h": 561,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.998
  },
  "k": 0.635,
  "skills": {
   "s1": [
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_1.webp",
     "w": 945,
     "h": 482,
     "ms": 850,
     "cx": 0.431,
     "fy": 0.938
    }
   ],
   "s2": [
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_2.webp",
     "w": 1158,
     "h": 439,
     "ms": 2020,
     "cx": 0.302,
     "fy": 0.991
    }
   ],
   "s3": [
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_3.webp",
     "w": 1529,
     "h": 1155,
     "ms": 1430,
     "cx": 0.495,
     "fy": 0.784
    }
   ],
   "s4": [
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_4_Part01.webp",
     "w": 1073,
     "h": 322,
     "ms": 4400,
     "cx": 0.486,
     "fy": 0.947
    },
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_4_Part02.webp",
     "w": 705,
     "h": 921,
     "ms": 1500,
     "cx": 0.529,
     "fy": 0.997
    },
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_4_Part03.webp",
     "w": 1225,
     "h": 1151,
     "ms": 890,
     "cx": 0.763,
     "fy": 0.797
    },
    {
     "f": "skins/Ring_Finger_Father/Ring_Finger_Father_4_Part04.webp",
     "w": 1530,
     "h": 898,
     "ms": 2210,
     "cx": 0.292,
     "fy": 0.901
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
   "cx": 0.5,
   "fy": 0.993
  },
  "move": {
   "f": "skins/Middle_Finger_Father/Middle_Finger_Father_Animation_Copy26.webp",
   "w": 283,
   "h": 285,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.849
  },
  "damaged": {
   "f": "skins/Middle_Finger_Father/Middle_Finger_Father_Animation.webp",
   "w": 192,
   "h": 294,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.983
  },
  "guard": {
   "f": "skins/Middle_Finger_Father/Middle_Finger_Father_Animation_Copy18.webp",
   "w": 251,
   "h": 278,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.924
  },
  "evade": {
   "f": "skins/Middle_Finger_Father/Middle_Finger_Father_Animation_Copy18.webp",
   "w": 251,
   "h": 278,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.924
  },
  "k": 0.833,
  "skills": {
   "s1": [
    {
     "f": "skins/Middle_Finger_Father/Middle_Finger_Father_1.webp",
     "w": 369,
     "h": 318,
     "ms": 740,
     "cx": 0.633,
     "fy": 0.95
    }
   ],
   "s2": [
    {
     "f": "skins/Middle_Finger_Father/Middle_Finger_Father_2.webp",
     "w": 442,
     "h": 345,
     "ms": 830,
     "cx": 0.572,
     "fy": 0.878
    }
   ],
   "s3": [
    {
     "f": "skins/Middle_Finger_Father/Middle_Finger_Father_3.webp",
     "w": 633,
     "h": 480,
     "ms": 750,
     "cx": 0.476,
     "fy": 0.902
    }
   ]
  }
 },
 "index2": {
  "char": "yisang",
  "name": "Rien",
  "k": 1.052,
  "idle": {
   "f": "skins/Index_Father/idle.webp",
   "w": 116,
   "h": 372,
   "ms": 2680,
   "cx": 0.504,
   "fy": 1.0,
   "sc": 0.605
  },
  "move": {
   "f": "skins/Index_Father/move.webp",
   "w": 180,
   "h": 170,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.906
  },
  "damaged": {
   "f": "skins/Index_Father/damaged.webp",
   "w": 191,
   "h": 225,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.973
  },
  "guard": {
   "f": "skins/Index_Father/guard.webp",
   "w": 206,
   "h": 239,
   "ms": 30,
   "cx": 0.5,
   "fy": 1.0
  },
  "evade": {
   "f": "skins/Index_Father/evade.webp",
   "w": 125,
   "h": 220,
   "ms": 30,
   "cx": 0.5,
   "fy": 1.0,
   "sc": 0.605
  },
  "skills": {
   "s1": [
    {
     "f": "skins/Index_Father/s1.webp",
     "w": 447,
     "h": 381,
     "ms": 2130,
     "cx": 0.529,
     "fy": 0.919
    }
   ],
   "s2": [
    {
     "f": "skins/Index_Father/s2.webp",
     "w": 380,
     "h": 282,
     "ms": 830,
     "cx": 0.543,
     "fy": 0.996
    }
   ],
   "s3": [
    {
     "f": "skins/Index_Father/s3.webp",
     "w": 771,
     "h": 583,
     "ms": 1310,
     "cx": 0.581,
     "fy": 0.864
    }
   ],
   "s4": [
    {
     "f": "skins/Index_Father/s4.webp",
     "w": 566,
     "h": 395,
     "ms": 1230,
     "cx": 0.447,
     "fy": 0.992
    }
   ],
   "s5": [
    {
     "f": "skins/Index_Father/s5.webp",
     "w": 511,
     "h": 270,
     "ms": 1090,
     "cx": 0.451,
     "fy": 0.859
    }
   ],
   "s6": [
    {
     "f": "skins/Index_Father/s6.webp",
     "w": 727,
     "h": 270,
     "ms": 1090,
     "cx": 0.422,
     "fy": 0.859
    }
   ],
   "s7": [
    {
     "f": "skins/Index_Father/s7.webp",
     "w": 413,
     "h": 354,
     "ms": 830,
     "cx": 0.58,
     "fy": 1.0
    }
   ],
   "s8": [
    {
     "f": "skins/Index_Father/s8.webp",
     "w": 666,
     "h": 395,
     "ms": 2050,
     "cx": 0.514,
     "fy": 0.886
    }
   ],
   "s9": [
    {
     "f": "skins/Index_Father/s9.webp",
     "w": 1247,
     "h": 411,
     "ms": 1310,
     "cx": 0.584,
     "fy": 0.8
    }
   ]
  },
  "map": {
   "yisang_s1": "s7",
   "yisang_s2": "s4",
   "yisang_s3": "s3",
   "yisang_furioso": "s8"
  },
  "rev": true
 },
 "pinky": {
  "char": "ryoshu",
  "name": "Shiomi Yoru",
  "idle": {
   "f": "skins/Pinky_Father/Pinky_Father_1_still.webp",
   "w": 250,
   "h": 232,
   "ms": 380,
   "cx": 0.5,
   "fy": 0.97
  },
  "move": {
   "f": "skins/Pinky_Father/Pinky_Father_Animation_Copy07.webp",
   "w": 278,
   "h": 184,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.962
  },
  "damaged": {
   "f": "skins/Pinky_Father/Pinky_Father_Animation.webp",
   "w": 300,
   "h": 230,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.952
  },
  "evade": {
   "f": "skins/Pinky_Father/Pinky_Father_Animation_Copy03.webp",
   "w": 306,
   "h": 246,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.935
  },
  "guard": {
   "f": "skins/Pinky_Father/Pinky_Father_Animation_Copy05.webp",
   "w": 219,
   "h": 258,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.915
  },
  "k": 1.016,
  "skills": {
   "s1": [
    {
     "f": "skins/Pinky_Father/Pinky_Father_1.webp",
     "w": 452,
     "h": 262,
     "ms": 900,
     "cx": 0.321,
     "fy": 0.973
    }
   ],
   "s2": [
    {
     "f": "skins/Pinky_Father/Pinky_Father_2.webp",
     "w": 456,
     "h": 377,
     "ms": 3000,
     "cx": 0.317,
     "fy": 0.976
    }
   ],
   "s3": [
    {
     "f": "skins/Pinky_Father/Pinky_Father_3.webp",
     "w": 528,
     "h": 262,
     "ms": 8140,
     "cx": 0.377,
     "fy": 0.977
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
   "cx": 0.484,
   "fy": 1.0
  },
  "move": {
   "f": "skins/Vergilius/Vergilius_Animation_Copy07.webp",
   "w": 176,
   "h": 216,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.935
  },
  "damaged": {
   "f": "skins/Vergilius/Vergilius_Animation.webp",
   "w": 185,
   "h": 229,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.996
  },
  "evade": {
   "f": "skins/Vergilius/Vergilius_Animation_Copy03.webp",
   "w": 121,
   "h": 238,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.996
  },
  "guard": {
   "f": "skins/Vergilius/Vergilius_Animation_Copy05.webp",
   "w": 121,
   "h": 237,
   "ms": 30,
   "cx": 0.5,
   "fy": 0.996
  },
  "k": 0.465,
  "skills": {
   "s1": [
    {
     "f": "skins/Vergilius/Vergilius_1.webp",
     "w": 382,
     "h": 279,
     "ms": 4290,
     "cx": 0.435,
     "fy": 1.0
    }
   ],
   "s2": [
    {
     "f": "skins/Vergilius/Vergilius_2_Part01.webp",
     "w": 300,
     "h": 279,
     "ms": 600,
     "cx": 0.343,
     "fy": 0.996
    },
    {
     "f": "skins/Vergilius/Vergilius_2_Part02.webp",
     "w": 245,
     "h": 279,
     "ms": 220,
     "cx": 0.431,
     "fy": 0.996
    },
    {
     "f": "skins/Vergilius/Vergilius_2_Part03.webp",
     "w": 280,
     "h": 215,
     "ms": 1130,
     "cx": 0.282,
     "fy": 0.995
    }
   ],
   "s3": [
    {
     "f": "skins/Vergilius/Vergilius_3_Part01.webp",
     "w": 265,
     "h": 230,
     "ms": 480,
     "cx": 0.274,
     "fy": 0.996
    },
    {
     "f": "skins/Vergilius/Vergilius_3_Part02.webp",
     "w": 303,
     "h": 215,
     "ms": 1100,
     "cx": 0.564,
     "fy": 0.991
    },
    {
     "f": "skins/Vergilius/Vergilius_3_Part03.webp",
     "w": 219,
     "h": 249,
     "ms": 590,
     "cx": 0.29,
     "fy": 1.0
    }
   ],
   "s4": [
    {
     "f": "skins/Vergilius/Vergilius_4_Part01.webp",
     "w": 361,
     "h": 279,
     "ms": 720,
     "cx": 0.454,
     "fy": 0.996
    },
    {
     "f": "skins/Vergilius/Vergilius_4_Part02.webp",
     "w": 292,
     "h": 220,
     "ms": 570,
     "cx": 0.26,
     "fy": 1.0
    },
    {
     "f": "skins/Vergilius/Vergilius_4_Part03.webp",
     "w": 372,
     "h": 221,
     "ms": 1650,
     "cx": 0.621,
     "fy": 1.0
    },
    {
     "f": "skins/Vergilius/Vergilius_4_Part04.webp",
     "w": 190,
     "h": 224,
     "ms": 800,
     "cx": 0.5,
     "fy": 0.996
    }
   ]
  },
  "cs": 1.35
 },
 "miku_cooking": {
  "char": "miku",
  "name": "Cooking Miku",
  "idle": {
   "f": "skins/Miku/miku_cooking.webp",
   "w": 81,
   "h": 135,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "move": {
   "f": "skins/Miku/miku_cooking.webp",
   "w": 81,
   "h": 135,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "damaged": {
   "f": "skins/Miku/miku_cooking.webp",
   "w": 81,
   "h": 135,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "guard": {
   "f": "skins/Miku/miku_cooking.webp",
   "w": 81,
   "h": 135,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "evade": {
   "f": "skins/Miku/miku_cooking.webp",
   "w": 81,
   "h": 135,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "k": 1.759,
  "pixel": true,
  "skills": {
   "s1": [
    {
     "f": "skins/Miku/miku_cooking.webp",
     "w": 81,
     "h": 135,
     "ms": 500,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s2": [
    {
     "f": "skins/Miku/miku_cooking.webp",
     "w": 81,
     "h": 135,
     "ms": 500,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s3": [
    {
     "f": "skins/Miku/miku_cooking.webp",
     "w": 81,
     "h": 135,
     "ms": 500,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s4": [
    {
     "f": "skins/Miku/miku_cooking.webp",
     "w": 81,
     "h": 135,
     "ms": 500,
     "cx": 0.5,
     "fy": 1.0
    }
   ]
  }
 },
 "miku_crazy": {
  "char": "miku",
  "name": "Crazy Miku",
  "idle": {
   "f": "skins/Miku/miku_crazy.webp",
   "w": 81,
   "h": 135,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "move": {
   "f": "skins/Miku/miku_crazy.webp",
   "w": 81,
   "h": 135,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "damaged": {
   "f": "skins/Miku/miku_crazy.webp",
   "w": 81,
   "h": 135,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "guard": {
   "f": "skins/Miku/miku_crazy.webp",
   "w": 81,
   "h": 135,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "evade": {
   "f": "skins/Miku/miku_crazy.webp",
   "w": 81,
   "h": 135,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "k": 1.759,
  "pixel": true,
  "skills": {
   "s1": [
    {
     "f": "skins/Miku/miku_crazy.webp",
     "w": 81,
     "h": 135,
     "ms": 500,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s2": [
    {
     "f": "skins/Miku/miku_crazy.webp",
     "w": 81,
     "h": 135,
     "ms": 500,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s3": [
    {
     "f": "skins/Miku/miku_crazy.webp",
     "w": 81,
     "h": 135,
     "ms": 500,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s4": [
    {
     "f": "skins/Miku/miku_crazy.webp",
     "w": 81,
     "h": 135,
     "ms": 500,
     "cx": 0.5,
     "fy": 1.0
    }
   ]
  }
 },
 "miku_white": {
  "char": "miku",
  "name": "White Miku",
  "idle": {
   "f": "skins/Miku/miku_white.webp",
   "w": 99,
   "h": 131,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "move": {
   "f": "skins/Miku/miku_white.webp",
   "w": 99,
   "h": 131,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "damaged": {
   "f": "skins/Miku/miku_white.webp",
   "w": 99,
   "h": 131,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "guard": {
   "f": "skins/Miku/miku_white.webp",
   "w": 99,
   "h": 131,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "evade": {
   "f": "skins/Miku/miku_white.webp",
   "w": 99,
   "h": 131,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "k": 1.812,
  "pixel": true,
  "skills": {
   "s1": [
    {
     "f": "skins/Miku/miku_white.webp",
     "w": 99,
     "h": 131,
     "ms": 500,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s2": [
    {
     "f": "skins/Miku/miku_white.webp",
     "w": 99,
     "h": 131,
     "ms": 500,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s3": [
    {
     "f": "skins/Miku/miku_white.webp",
     "w": 99,
     "h": 131,
     "ms": 500,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s4": [
    {
     "f": "skins/Miku/miku_white.webp",
     "w": 99,
     "h": 131,
     "ms": 500,
     "cx": 0.5,
     "fy": 1.0
    }
   ]
  }
 },
 "miku_bunny": {
  "char": "miku",
  "name": "Bunny Miku",
  "idle": {
   "f": "skins/Miku/miku_bunny.webp",
   "w": 52,
   "h": 143,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "move": {
   "f": "skins/Miku/miku_bunny.webp",
   "w": 52,
   "h": 143,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "damaged": {
   "f": "skins/Miku/miku_bunny.webp",
   "w": 52,
   "h": 143,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "guard": {
   "f": "skins/Miku/miku_bunny.webp",
   "w": 52,
   "h": 143,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "evade": {
   "f": "skins/Miku/miku_bunny.webp",
   "w": 52,
   "h": 143,
   "ms": 500,
   "cx": 0.5,
   "fy": 1.0
  },
  "k": 1.651,
  "pixel": true,
  "skills": {
   "s1": [
    {
     "f": "skins/Miku/miku_bunny.webp",
     "w": 52,
     "h": 143,
     "ms": 500,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s2": [
    {
     "f": "skins/Miku/miku_bunny.webp",
     "w": 52,
     "h": 143,
     "ms": 500,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s3": [
    {
     "f": "skins/Miku/miku_bunny.webp",
     "w": 52,
     "h": 143,
     "ms": 500,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s4": [
    {
     "f": "skins/Miku/miku_bunny.webp",
     "w": 52,
     "h": 143,
     "ms": 500,
     "cx": 0.5,
     "fy": 1.0
    }
   ]
  }
 },
 "teto_synth": {
  "char": "teto",
  "name": "Synth V Teto",
  "idle": {
   "f": "skins/Teto/synth_idle.webp",
   "w": 81,
   "h": 124,
   "ms": 924,
   "cx": 0.5,
   "fy": 1.0
  },
  "move": {
   "f": "skins/Teto/synth_idle.webp",
   "w": 81,
   "h": 124,
   "ms": 924,
   "cx": 0.5,
   "fy": 1.0
  },
  "damaged": {
   "f": "skins/Teto/synth_s4.webp",
   "w": 81,
   "h": 124,
   "ms": 504,
   "cx": 0.5,
   "fy": 1.0
  },
  "guard": {
   "f": "skins/Teto/synth_s3.webp",
   "w": 81,
   "h": 124,
   "ms": 504,
   "cx": 0.5,
   "fy": 1.0
  },
  "evade": {
   "f": "skins/Teto/synth_s4.webp",
   "w": 81,
   "h": 124,
   "ms": 504,
   "cx": 0.5,
   "fy": 1.0
  },
  "k": 2.0,
  "pixel": true,
  "skills": {
   "s1": [
    {
     "f": "skins/Teto/synth_s1.webp",
     "w": 81,
     "h": 124,
     "ms": 504,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s2": [
    {
     "f": "skins/Teto/synth_s2.webp",
     "w": 81,
     "h": 124,
     "ms": 504,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s3": [
    {
     "f": "skins/Teto/synth_s3.webp",
     "w": 81,
     "h": 124,
     "ms": 504,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s4": [
    {
     "f": "skins/Teto/synth_s4.webp",
     "w": 81,
     "h": 124,
     "ms": 504,
     "cx": 0.5,
     "fy": 1.0
    }
   ]
  }
 },
 "teto_plush": {
  "char": "teto",
  "name": "Teto Plush",
  "idle": {
   "f": "skins/Teto/plush.webp",
   "w": 100,
   "h": 112,
   "ms": 1000,
   "cx": 0.5,
   "fy": 1.0
  },
  "move": {
   "f": "skins/Teto/plush.webp",
   "w": 100,
   "h": 112,
   "ms": 1000,
   "cx": 0.5,
   "fy": 1.0
  },
  "damaged": {
   "f": "skins/Teto/plush.webp",
   "w": 100,
   "h": 112,
   "ms": 1000,
   "cx": 0.5,
   "fy": 1.0
  },
  "guard": {
   "f": "skins/Teto/plush.webp",
   "w": 100,
   "h": 112,
   "ms": 1000,
   "cx": 0.5,
   "fy": 1.0
  },
  "evade": {
   "f": "skins/Teto/plush.webp",
   "w": 100,
   "h": 112,
   "ms": 1000,
   "cx": 0.5,
   "fy": 1.0
  },
  "k": 2.1,
  "pixel": true,
  "skills": {
   "s1": [
    {
     "f": "skins/Teto/plush.webp",
     "w": 100,
     "h": 112,
     "ms": 1000,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s2": [
    {
     "f": "skins/Teto/plush.webp",
     "w": 100,
     "h": 112,
     "ms": 1000,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s3": [
    {
     "f": "skins/Teto/plush.webp",
     "w": 100,
     "h": 112,
     "ms": 1000,
     "cx": 0.5,
     "fy": 1.0
    }
   ],
   "s4": [
    {
     "f": "skins/Teto/plush.webp",
     "w": 100,
     "h": 112,
     "ms": 1000,
     "cx": 0.5,
     "fy": 1.0
    }
   ]
  }
 },
 "gilgamesh_alter": {
  "char": "gilgamesh",
  "name": "Gilgamesh Alter",
  "idle": {
   "f": "skins/GilAlter/idle.webp",
   "w": 170,
   "h": 122,
   "ms": 600,
   "cx": 0.412,
   "fy": 0.967
  },
  "move": {
   "f": "skins/GilAlter/move.webp",
   "w": 170,
   "h": 122,
   "ms": 990,
   "cx": 0.412,
   "fy": 0.967
  },
  "damaged": {
   "f": "skins/GilAlter/damaged.webp",
   "w": 170,
   "h": 122,
   "ms": 420,
   "cx": 0.412,
   "fy": 0.967
  },
  "guard": {
   "f": "skins/GilAlter/guard.webp",
   "w": 170,
   "h": 122,
   "ms": 1210,
   "cx": 0.412,
   "fy": 0.967
  },
  "evade": {
   "f": "skins/GilAlter/evade.webp",
   "w": 170,
   "h": 122,
   "ms": 720,
   "cx": 0.412,
   "fy": 0.967
  },
  "k": 3.997,
  "pixel": true,
  "skills": {
   "s1": [
    {
     "f": "skins/GilAlter/s1.webp",
     "w": 170,
     "h": 122,
     "ms": 600,
     "cx": 0.412,
     "fy": 0.967
    }
   ],
   "s2": [
    {
     "f": "skins/GilAlter/s2.webp",
     "w": 170,
     "h": 122,
     "ms": 600,
     "cx": 0.412,
     "fy": 0.967
    }
   ],
   "s3": [
    {
     "f": "skins/GilAlter/s3.webp",
     "w": 170,
     "h": 122,
     "ms": 1080,
     "cx": 0.412,
     "fy": 0.967
    }
   ],
   "s4": [
    {
     "f": "skins/GilAlter/s4.webp",
     "w": 170,
     "h": 122,
     "ms": 1890,
     "cx": 0.412,
     "fy": 0.967
    }
   ]
  }
 },
 "saber_alter": {
  "char": "ragna",
  "name": "Saber Alter",
  "idle": {
   "f": "skins/SaberAlter/idle.webp",
   "w": 170,
   "h": 122,
   "ms": 150,
   "cx": 0.412,
   "fy": 0.967
  },
  "move": {
   "f": "skins/SaberAlter/move.webp",
   "w": 170,
   "h": 122,
   "ms": 110,
   "cx": 0.412,
   "fy": 0.967
  },
  "damaged": {
   "f": "skins/SaberAlter/damaged.webp",
   "w": 170,
   "h": 122,
   "ms": 420,
   "cx": 0.412,
   "fy": 0.967
  },
  "guard": {
   "f": "skins/SaberAlter/guard.webp",
   "w": 170,
   "h": 122,
   "ms": 110,
   "cx": 0.412,
   "fy": 0.967
  },
  "evade": {
   "f": "skins/SaberAlter/evade.webp",
   "w": 170,
   "h": 122,
   "ms": 270,
   "cx": 0.412,
   "fy": 0.967
  },
  "k": 4.372,
  "pixel": true,
  "skills": {
   "s1": [
    {
     "f": "skins/SaberAlter/s1.webp",
     "w": 170,
     "h": 122,
     "ms": 440,
     "cx": 0.412,
     "fy": 0.967
    }
   ],
   "s2": [
    {
     "f": "skins/SaberAlter/s2.webp",
     "w": 170,
     "h": 122,
     "ms": 440,
     "cx": 0.412,
     "fy": 0.967
    }
   ],
   "s3": [
    {
     "f": "skins/SaberAlter/s3.webp",
     "w": 170,
     "h": 122,
     "ms": 600,
     "cx": 0.412,
     "fy": 0.967
    }
   ],
   "s4": [
    {
     "f": "skins/SaberAlter/s4.webp",
     "w": 170,
     "h": 122,
     "ms": 1100,
     "cx": 0.412,
     "fy": 0.967
    }
   ]
  }
 },
 "gilgamesh_alpha": {
  "char": "gilgamesh",
  "name": "Gilgamesh Alpha",
  "idle": {
   "f": "skins/GilAlpha/idle.webp",
   "w": 170,
   "h": 122,
   "ms": 600,
   "cx": 0.412,
   "fy": 0.967
  },
  "move": {
   "f": "skins/GilAlpha/move.webp",
   "w": 170,
   "h": 122,
   "ms": 990,
   "cx": 0.412,
   "fy": 0.967
  },
  "damaged": {
   "f": "skins/GilAlpha/damaged.webp",
   "w": 170,
   "h": 122,
   "ms": 420,
   "cx": 0.412,
   "fy": 0.967
  },
  "guard": {
   "f": "skins/GilAlpha/guard.webp",
   "w": 170,
   "h": 122,
   "ms": 1210,
   "cx": 0.412,
   "fy": 0.967
  },
  "evade": {
   "f": "skins/GilAlpha/evade.webp",
   "w": 170,
   "h": 122,
   "ms": 720,
   "cx": 0.412,
   "fy": 0.967
  },
  "k": 4.058,
  "pixel": true,
  "skills": {
   "s1": [
    {
     "f": "skins/GilAlpha/s1.webp",
     "w": 170,
     "h": 122,
     "ms": 500,
     "cx": 0.412,
     "fy": 0.967
    }
   ],
   "s2": [
    {
     "f": "skins/GilAlpha/s2.webp",
     "w": 170,
     "h": 122,
     "ms": 600,
     "cx": 0.412,
     "fy": 0.967
    }
   ],
   "s3": [
    {
     "f": "skins/GilAlpha/s3.webp",
     "w": 170,
     "h": 122,
     "ms": 1080,
     "cx": 0.412,
     "fy": 0.967
    }
   ],
   "s4": [
    {
     "f": "skins/GilAlpha/s4.webp",
     "w": 170,
     "h": 122,
     "ms": 1890,
     "cx": 0.412,
     "fy": 0.967
    }
   ]
  }
 },
 "ja_shadow": {
  "char": "jeannealter",
  "name": "Shadow Armor",
  "idle": {"f":"skins/JeanneAlter/ja_shadow_idle.webp","w":222,"h":218,"ms":180,"cx":0.5,"fy":0.954},
  "move": {"f":"skins/JeanneAlter/ja_shadow_idle.webp","w":222,"h":218,"ms":180,"cx":0.5,"fy":0.954},
  "damaged": {"f":"skins/JeanneAlter/ja_shadow_damaged.webp","w":222,"h":218,"ms":420,"cx":0.5,"fy":0.954},
  "guard": {"f":"skins/JeanneAlter/ja_shadow_idle.webp","w":222,"h":218,"ms":180,"cx":0.5,"fy":0.954},
  "evade": {"f":"skins/JeanneAlter/ja_shadow_evade.webp","w":222,"h":218,"ms":400,"cx":0.5,"fy":0.954},
  "k": 1.361,
  "skills": {"s1":[{"f":"skins/JeanneAlter/ja_shadow_s.webp","w":222,"h":218,"ms":720,"cx":0.5,"fy":0.954}],"s2":[{"f":"skins/JeanneAlter/ja_shadow_s.webp","w":222,"h":218,"ms":720,"cx":0.5,"fy":0.954}],"s3":[{"f":"skins/JeanneAlter/ja_shadow_s.webp","w":222,"h":218,"ms":720,"cx":0.5,"fy":0.954}],"s4":[{"f":"skins/JeanneAlter/ja_shadow_s.webp","w":222,"h":218,"ms":720,"cx":0.5,"fy":0.954}]}
 },
 "ja_violet": {
  "char": "jeannealter",
  "name": "Violet Regalia",
  "idle": {"f":"skins/JeanneAlter/ja_violet_idle.webp","w":222,"h":218,"ms":180,"cx":0.5,"fy":0.954},
  "move": {"f":"skins/JeanneAlter/ja_violet_idle.webp","w":222,"h":218,"ms":180,"cx":0.5,"fy":0.954},
  "damaged": {"f":"skins/JeanneAlter/ja_violet_damaged.webp","w":222,"h":218,"ms":420,"cx":0.5,"fy":0.954},
  "guard": {"f":"skins/JeanneAlter/ja_violet_idle.webp","w":222,"h":218,"ms":180,"cx":0.5,"fy":0.954},
  "evade": {"f":"skins/JeanneAlter/ja_violet_evade.webp","w":222,"h":218,"ms":400,"cx":0.5,"fy":0.954},
  "k": 1.359,
  "skills": {"s1":[{"f":"skins/JeanneAlter/ja_violet_s.webp","w":222,"h":218,"ms":720,"cx":0.5,"fy":0.954}],"s2":[{"f":"skins/JeanneAlter/ja_violet_s.webp","w":222,"h":218,"ms":720,"cx":0.5,"fy":0.954}],"s3":[{"f":"skins/JeanneAlter/ja_violet_s.webp","w":222,"h":218,"ms":720,"cx":0.5,"fy":0.954}],"s4":[{"f":"skins/JeanneAlter/ja_violet_s.webp","w":222,"h":218,"ms":720,"cx":0.5,"fy":0.954}]}
 },
 "ja_crimson": {
  "char": "jeannealter",
  "name": "Crimson Summer",
  "idle": {"f":"skins/JeanneAlter/ja_crimson_idle.webp","w":222,"h":218,"ms":180,"cx":0.5,"fy":0.954},
  "move": {"f":"skins/JeanneAlter/ja_crimson_idle.webp","w":222,"h":218,"ms":180,"cx":0.5,"fy":0.954},
  "damaged": {"f":"skins/JeanneAlter/ja_crimson_damaged.webp","w":222,"h":218,"ms":420,"cx":0.5,"fy":0.954},
  "guard": {"f":"skins/JeanneAlter/ja_crimson_idle.webp","w":222,"h":218,"ms":180,"cx":0.5,"fy":0.954},
  "evade": {"f":"skins/JeanneAlter/ja_crimson_evade.webp","w":222,"h":218,"ms":400,"cx":0.5,"fy":0.954},
  "k": 1.197,
  "skills": {"s1":[{"f":"skins/JeanneAlter/ja_crimson_s.webp","w":222,"h":218,"ms":720,"cx":0.5,"fy":0.954}],"s2":[{"f":"skins/JeanneAlter/ja_crimson_s.webp","w":222,"h":218,"ms":720,"cx":0.5,"fy":0.954}],"s3":[{"f":"skins/JeanneAlter/ja_crimson_s.webp","w":222,"h":218,"ms":720,"cx":0.5,"fy":0.954}],"s4":[{"f":"skins/JeanneAlter/ja_crimson_s.webp","w":222,"h":218,"ms":720,"cx":0.5,"fy":0.954}]}
 },
 "jd_halo": {
  "char": "jeannedarc",
  "name": "Halo Dress",
  "idle": {"f":"skins/JeanneDarc/jd_halo_idle.webp","w":299,"h":198,"ms":180,"cx":0.5,"fy":0.97},
  "move": {"f":"skins/JeanneDarc/jd_halo_idle.webp","w":299,"h":198,"ms":180,"cx":0.5,"fy":0.97},
  "damaged": {"f":"skins/JeanneDarc/jd_halo_damaged.webp","w":299,"h":198,"ms":420,"cx":0.5,"fy":0.97},
  "guard": {"f":"skins/JeanneDarc/jd_halo_idle.webp","w":299,"h":198,"ms":180,"cx":0.5,"fy":0.97},
  "evade": {"f":"skins/JeanneDarc/jd_halo_evade.webp","w":299,"h":198,"ms":400,"cx":0.5,"fy":0.97},
  "k": 1.26,
  "skills": {"s1":[{"f":"skins/JeanneDarc/jd_halo_s.webp","w":299,"h":198,"ms":720,"cx":0.5,"fy":0.97}],"s2":[{"f":"skins/JeanneDarc/jd_halo_s.webp","w":299,"h":198,"ms":720,"cx":0.5,"fy":0.97}],"s3":[{"f":"skins/JeanneDarc/jd_halo_s.webp","w":299,"h":198,"ms":720,"cx":0.5,"fy":0.97}],"s4":[{"f":"skins/JeanneDarc/jd_halo_s.webp","w":299,"h":198,"ms":720,"cx":0.5,"fy":0.97}]}
 },
 "jd_seaside": {
  "char": "jeannedarc",
  "name": "Seaside Swimsuit",
  "idle": {"f":"skins/JeanneDarc/jd_seaside_idle.webp","w":259,"h":204,"ms":180,"cx":0.5,"fy":0.971},
  "move": {"f":"skins/JeanneDarc/jd_seaside_idle.webp","w":259,"h":204,"ms":180,"cx":0.5,"fy":0.971},
  "damaged": {"f":"skins/JeanneDarc/jd_seaside_damaged.webp","w":259,"h":204,"ms":420,"cx":0.5,"fy":0.971},
  "guard": {"f":"skins/JeanneDarc/jd_seaside_idle.webp","w":259,"h":204,"ms":180,"cx":0.5,"fy":0.971},
  "evade": {"f":"skins/JeanneDarc/jd_seaside_evade.webp","w":259,"h":204,"ms":400,"cx":0.5,"fy":0.971},
  "k": 1.221,
  "skills": {"s1":[{"f":"skins/JeanneDarc/jd_seaside_s.webp","w":259,"h":204,"ms":720,"cx":0.5,"fy":0.971}],"s2":[{"f":"skins/JeanneDarc/jd_seaside_s.webp","w":259,"h":204,"ms":720,"cx":0.5,"fy":0.971}],"s3":[{"f":"skins/JeanneDarc/jd_seaside_s.webp","w":259,"h":204,"ms":720,"cx":0.5,"fy":0.971}],"s4":[{"f":"skins/JeanneDarc/jd_seaside_s.webp","w":259,"h":204,"ms":720,"cx":0.5,"fy":0.971}]}
 },
 "jd_beach": {
  "char": "jeannedarc",
  "name": "Beach Braid",
  "idle": {"f":"skins/JeanneDarc/jd_beach_idle.webp","w":248,"h":202,"ms":180,"cx":0.5,"fy":0.97},
  "move": {"f":"skins/JeanneDarc/jd_beach_idle.webp","w":248,"h":202,"ms":180,"cx":0.5,"fy":0.97},
  "damaged": {"f":"skins/JeanneDarc/jd_beach_damaged.webp","w":248,"h":202,"ms":420,"cx":0.5,"fy":0.97},
  "guard": {"f":"skins/JeanneDarc/jd_beach_idle.webp","w":248,"h":202,"ms":180,"cx":0.5,"fy":0.97},
  "evade": {"f":"skins/JeanneDarc/jd_beach_evade.webp","w":248,"h":202,"ms":400,"cx":0.5,"fy":0.97},
  "k": 1.225,
  "skills": {"s1":[{"f":"skins/JeanneDarc/jd_beach_s.webp","w":248,"h":202,"ms":720,"cx":0.5,"fy":0.97}],"s2":[{"f":"skins/JeanneDarc/jd_beach_s.webp","w":248,"h":202,"ms":720,"cx":0.5,"fy":0.97}],"s3":[{"f":"skins/JeanneDarc/jd_beach_s.webp","w":248,"h":202,"ms":720,"cx":0.5,"fy":0.97}],"s4":[{"f":"skins/JeanneDarc/jd_beach_s.webp","w":248,"h":202,"ms":720,"cx":0.5,"fy":0.97}]}
 },
 "jd_bridal": {
  "char": "jeannedarc",
  "name": "Bridal White",
  "idle": {"f":"skins/JeanneDarc/jd_bridal_idle.webp","w":258,"h":202,"ms":180,"cx":0.5,"fy":0.97},
  "move": {"f":"skins/JeanneDarc/jd_bridal_idle.webp","w":258,"h":202,"ms":180,"cx":0.5,"fy":0.97},
  "damaged": {"f":"skins/JeanneDarc/jd_bridal_damaged.webp","w":258,"h":202,"ms":420,"cx":0.5,"fy":0.97},
  "guard": {"f":"skins/JeanneDarc/jd_bridal_idle.webp","w":258,"h":202,"ms":180,"cx":0.5,"fy":0.97},
  "evade": {"f":"skins/JeanneDarc/jd_bridal_evade.webp","w":258,"h":202,"ms":400,"cx":0.5,"fy":0.97},
  "k": 1.23,
  "skills": {"s1":[{"f":"skins/JeanneDarc/jd_bridal_s.webp","w":258,"h":202,"ms":720,"cx":0.5,"fy":0.97}],"s2":[{"f":"skins/JeanneDarc/jd_bridal_s.webp","w":258,"h":202,"ms":720,"cx":0.5,"fy":0.97}],"s3":[{"f":"skins/JeanneDarc/jd_bridal_s.webp","w":258,"h":202,"ms":720,"cx":0.5,"fy":0.97}],"s4":[{"f":"skins/JeanneDarc/jd_bridal_s.webp","w":258,"h":202,"ms":720,"cx":0.5,"fy":0.97}]}
 },
 "jd_banner": {
  "char": "jeannedarc",
  "name": "Pure Banner",
  "idle": {"f":"skins/JeanneDarc/jd_banner_idle.webp","w":394,"h":376,"ms":180,"cx":0.5,"fy":0.984},
  "move": {"f":"skins/JeanneDarc/jd_banner_idle.webp","w":394,"h":376,"ms":180,"cx":0.5,"fy":0.984},
  "damaged": {"f":"skins/JeanneDarc/jd_banner_damaged.webp","w":394,"h":376,"ms":420,"cx":0.5,"fy":0.984},
  "guard": {"f":"skins/JeanneDarc/jd_banner_idle.webp","w":394,"h":376,"ms":180,"cx":0.5,"fy":0.984},
  "evade": {"f":"skins/JeanneDarc/jd_banner_evade.webp","w":394,"h":376,"ms":400,"cx":0.5,"fy":0.984},
  "k": 1.74,
  "skills": {"s1":[{"f":"skins/JeanneDarc/jd_banner_s.webp","w":394,"h":376,"ms":720,"cx":0.5,"fy":0.984}],"s2":[{"f":"skins/JeanneDarc/jd_banner_s.webp","w":394,"h":376,"ms":720,"cx":0.5,"fy":0.984}],"s3":[{"f":"skins/JeanneDarc/jd_banner_s.webp","w":394,"h":376,"ms":720,"cx":0.5,"fy":0.984}],"s4":[{"f":"skins/JeanneDarc/jd_banner_s.webp","w":394,"h":376,"ms":720,"cx":0.5,"fy":0.984}]}
 },
 "jd_violet": {
  "char": "jeannedarc",
  "name": "Violet Banner",
  "idle": {"f":"skins/JeanneDarc/jd_violet_idle.webp","w":394,"h":376,"ms":180,"cx":0.5,"fy":0.984},
  "move": {"f":"skins/JeanneDarc/jd_violet_idle.webp","w":394,"h":376,"ms":180,"cx":0.5,"fy":0.984},
  "damaged": {"f":"skins/JeanneDarc/jd_violet_damaged.webp","w":394,"h":376,"ms":420,"cx":0.5,"fy":0.984},
  "guard": {"f":"skins/JeanneDarc/jd_violet_idle.webp","w":394,"h":376,"ms":180,"cx":0.5,"fy":0.984},
  "evade": {"f":"skins/JeanneDarc/jd_violet_evade.webp","w":394,"h":376,"ms":400,"cx":0.5,"fy":0.984},
  "k": 1.74,
  "skills": {"s1":[{"f":"skins/JeanneDarc/jd_violet_s.webp","w":394,"h":376,"ms":720,"cx":0.5,"fy":0.984}],"s2":[{"f":"skins/JeanneDarc/jd_violet_s.webp","w":394,"h":376,"ms":720,"cx":0.5,"fy":0.984}],"s3":[{"f":"skins/JeanneDarc/jd_violet_s.webp","w":394,"h":376,"ms":720,"cx":0.5,"fy":0.984}],"s4":[{"f":"skins/JeanneDarc/jd_violet_s.webp","w":394,"h":376,"ms":720,"cx":0.5,"fy":0.984}]}
 },
 "jd_cloak": {
  "char": "jeannedarc",
  "name": "Crusader Cloak",
  "idle": {"f":"skins/JeanneDarc/jd_cloak_idle.webp","w":364,"h":342,"ms":180,"cx":0.5,"fy":0.982},
  "move": {"f":"skins/JeanneDarc/jd_cloak_idle.webp","w":364,"h":342,"ms":180,"cx":0.5,"fy":0.982},
  "damaged": {"f":"skins/JeanneDarc/jd_cloak_damaged.webp","w":364,"h":342,"ms":420,"cx":0.5,"fy":0.982},
  "guard": {"f":"skins/JeanneDarc/jd_cloak_idle.webp","w":364,"h":342,"ms":180,"cx":0.5,"fy":0.982},
  "evade": {"f":"skins/JeanneDarc/jd_cloak_evade.webp","w":364,"h":342,"ms":400,"cx":0.5,"fy":0.982},
  "k": 1.652,
  "skills": {"s1":[{"f":"skins/JeanneDarc/jd_cloak_s.webp","w":364,"h":342,"ms":720,"cx":0.5,"fy":0.982}],"s2":[{"f":"skins/JeanneDarc/jd_cloak_s.webp","w":364,"h":342,"ms":720,"cx":0.5,"fy":0.982}],"s3":[{"f":"skins/JeanneDarc/jd_cloak_s.webp","w":364,"h":342,"ms":720,"cx":0.5,"fy":0.982}],"s4":[{"f":"skins/JeanneDarc/jd_cloak_s.webp","w":364,"h":342,"ms":720,"cx":0.5,"fy":0.982}]}
 },
 "jd_holy": {
  "char": "jeannedarc",
  "name": "Holy Night",
  "idle": {"f":"skins/JeanneDarc/jd_holy_idle.webp","w":447,"h":213,"ms":180,"cx":0.5,"fy":0.972},
  "move": {"f":"skins/JeanneDarc/jd_holy_idle.webp","w":447,"h":213,"ms":180,"cx":0.5,"fy":0.972},
  "damaged": {"f":"skins/JeanneDarc/jd_holy_damaged.webp","w":447,"h":213,"ms":420,"cx":0.5,"fy":0.972},
  "guard": {"f":"skins/JeanneDarc/jd_holy_idle.webp","w":447,"h":213,"ms":180,"cx":0.5,"fy":0.972},
  "evade": {"f":"skins/JeanneDarc/jd_holy_evade.webp","w":447,"h":213,"ms":400,"cx":0.5,"fy":0.972},
  "k": 1.247,
  "skills": {"s1":[{"f":"skins/JeanneDarc/jd_holy_s.webp","w":447,"h":213,"ms":720,"cx":0.5,"fy":0.972}],"s2":[{"f":"skins/JeanneDarc/jd_holy_s.webp","w":447,"h":213,"ms":720,"cx":0.5,"fy":0.972}],"s3":[{"f":"skins/JeanneDarc/jd_holy_s.webp","w":447,"h":213,"ms":720,"cx":0.5,"fy":0.972}],"s4":[{"f":"skins/JeanneDarc/jd_holy_s.webp","w":447,"h":213,"ms":720,"cx":0.5,"fy":0.972}]}
 }
};

/** Id de l'objet (table shop_items) → clé du skin. */
export const SKIN_ITEMS: Record<string, string> = {
  skin_thumb: 'thumb', skin_ring: 'ring', skin_middle: 'middle', skin_index2: 'index2', skin_pinky: 'pinky', skin_vergilius: 'vergilius',
  skin_miku_cooking: 'miku_cooking', skin_miku_crazy: 'miku_crazy', skin_miku_white: 'miku_white', skin_miku_bunny: 'miku_bunny', skin_teto_synth: 'teto_synth', skin_teto_plush: 'teto_plush',
  skin_gilgamesh_alter: 'gilgamesh_alter', skin_saber_alter: 'saber_alter', skin_gilgamesh_alpha: 'gilgamesh_alpha',
  skin_ja_shadow: 'ja_shadow', skin_ja_violet: 'ja_violet', skin_ja_crimson: 'ja_crimson',
  skin_jd_halo: 'jd_halo', skin_jd_seaside: 'jd_seaside', skin_jd_beach: 'jd_beach', skin_jd_bridal: 'jd_bridal', skin_jd_banner: 'jd_banner', skin_jd_violet: 'jd_violet', skin_jd_cloak: 'jd_cloak', skin_jd_holy: 'jd_holy',
};

/** Quelle animation de compétence jouer pour cette compétence : clé 's1'…'s4' (ou null). */
export function skinSkillKey(set: SkinSet, charId: string, sk: SkillDef | undefined): string | null {
  if (!sk || sk.kind === 'evade') return null;
  const has = (k: string) => !!set.skills[k];
  const forced = set.map?.[sk.id]; if (forced && has(forced)) return forced;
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

/** Distance (px d'écran, dans une case de 230 px) que l'animation d'attaque atteint devant le perso : sert à l'amener au contact de sa cible. */
export function skinAttackReach(set: SkinSet, charId: string, sk: SkillDef | undefined): number | null {
  const k = skinSkillKey(set, charId, sk);
  const parts = k ? set.skills[k] : undefined;
  if (!parts) return null;
  return Math.max(...parts.map((c) => (1 - c.cx) * c.w * set.k * (c.sc ?? 1)));
}
