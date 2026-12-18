/** Animations de compétence (planche d'images) qui remplacent le sprite du perso pendant l'attaque. */
export interface SkillFx {
  sheet: string; cols: number; rows: number;
  /** Taille d'une image d'origine (px) — sert au ratio. */
  w: number; h: number;
  /** Durée de chaque image (ms) dans l'animation d'origine. */
  delays: number[];
  /** Position horizontale du centre du personnage dans l'image (0–1). */
  cx: number;
  /** Largeur de l'image rendue, en % de la boîte du sprite (réglage d'échelle). */
  scale: number;
}
export const SKILLFX: Record<string, SkillFx> = {
  ryoshu_s1: {
    sheet: 'skillfx/ryoshu_s1.webp', cols: 5, rows: 4, w: 1191, h: 760,
    delays: [350, 150, 200, 150, 150, 200, 150, 150, 200, 150, 150, 200, 150, 150, 200, 150, 500],
    cx: 0.306, scale: 217,
  },
};
