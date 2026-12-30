// =====================================================================
//  CONFIGURATION CENTRALISÉE — tout l'équilibrage global se règle ici.
//  Les statistiques propres à chaque personnage sont dans src/data/characters.
// =====================================================================

export const CONFIG = {
  /** Deck de compétences : 4 S1, 2 S2, 2 S3 mélangés ; 2 cartes sont tirées par tour et par unité (2 choix de tier). */
  SKILL_DECK: { enabled: true as boolean, s1: 4, s2: 2, s3: 2, handSize: 2 } as { enabled: boolean; s1: number; s2: number; s3: number; handSize: number },
  // ---- Sanity ----
  SP_MIN: -45,
  SP_MAX: 45,
  /** Chance de Head = 50 % + Sanity (clampée 5–95 % par construction). */
  HEAD_BASE: 50,
  /** Événements de Sanity configurables. */
  SP_EVENTS: {
    clashWin: 8,
    clashLose: -6,
    killEnemy: 12,
    allyDeath: -15,
    staggered: -10,
    /** Prendre un coup ne coûte plus de Sanity : seule la perte d'un clash en coûte (clashLose). */
    hitTakenPerHit: 0,
    turnEnd: 0,
    resonance: 4,
    absoluteResonance: 8,
  },

  // ---- Dégâts ----
  /** Niveau d'attaque/défense : mult = 1 + d/(|d|+LEVEL_K). */
  LEVEL_K: 25,
  /** Dégâts bonus subis par une unité en Stagger. */
  STAGGER_DMG_MULT: 1.25,
  /** Durée du Stagger en tours (incluant le tour courant restant). */
  STAGGER_TURNS: 1,
  CRIT_MULT: 1.2,
  POISE_CRIT_PER_POTENCY: 0.05,
  /** Statuts à pourcentage : bonus par point de Potency. */
  DAMAGE_UP_PER_POTENCY: 0.1,
  FRAGILE_PER_POTENCY: 0.1,
  PROTECTION_PER_POTENCY: 0.1,
  PROTECTION_MAX: 0.5,
  FRAGILE_MAX: 1.0,
  CRIT_DAMAGE_UP_PER_POTENCY: 0.1,
  // ---- Burn / Bleed ----
  /** Burn : le Count perd 1/3 à chaque fin de tour (arrondi inférieur de 2/3). */
  BURN_DECAY: (count: number) => Math.floor((count * 2) / 3),
  BLEED_MAX_POTENCY: 99,
  // ---- Tremor ----
  /** Tremor Burst : +X% de seuil de Stagger par point de Potency (plafonné). */
  TREMOR_BURST_PER_POTENCY: 1.5,
  TREMOR_BURST_CAP: 20,
  TREMOR_THRESHOLD_TURN_CAP: 40,
  // ---- Vitesse ----
  SPEED_MIN: 1,
  /** Plafond de l'avantage de vitesse pris en compte par les compétences de Sonic. */
  SPEED_ADVANTAGE_CAP: 4,
  // ---- Clash ----
  /** Nombre max de relances en cas d'égalité avant arbitrage (évite toute boucle). */
  CLASH_TIE_REROLL_MAX: 8,
  CLASH_MAX_ROUNDS: 40,
  /** Manches max d'un clash où un camp n'a plus que des pièces Unbreakable (elles restent clashables, Coin Power figé à 1). */
  CLASH_UNBREAKABLE_ROUNDS: 8,
  // ---- Résonance ----
  RESONANCE: {
    chain2: { clashPower: 1, dmg: 0.05 },
    chain3: { clashPower: 2, coinPower: 1, dmg: 0.1 },
  },
  // ---- Partie ----
  MAX_TURNS: 70,
  /** Dégâts de fin de partie (mort subite) à partir de ce tour. */
  SUDDEN_DEATH_TURN: 45,
  SUDDEN_DEATH_PCT: 0.08,
} as const;

export function headChance(sp: number): number {
  const c = Math.max(CONFIG.SP_MIN, Math.min(CONFIG.SP_MAX, sp));
  return (CONFIG.HEAD_BASE + c) / 100;
}
