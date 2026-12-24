import { CONFIG } from './config';
import { registerStatus } from './registry';
import { SINS, DAMAGE_TYPES, type StatusDef } from './types';

// =====================================================================
//  STATUTS GÉNÉRIQUES DE LIMBUS COMPANY
//  Potency = intensité ; Count = nombre d'activations / durée.
// =====================================================================

const oneTurn = (
  id: string,
  name: string,
  desc: string,
  kind: 'buff' | 'debuff' | 'neutral',
  extra: Partial<StatusDef> = {},
): StatusDef => ({ id, name, desc, kind, usesPotency: true, usesCount: false, oneTurn: true, maxPotency: 99, ...extra });

export const GENERIC_STATUSES: StatusDef[] = [
  // ---- Dégâts sur la durée ----
  {
    id: 'bleed', name: 'Bleed', kind: 'debuff', usesPotency: true, usesCount: true, maxPotency: 99, maxCount: 99,
    desc: "Quand le porteur lance une pièce d'une compétence d'attaque : dégâts fixes = Potency, puis Count -1.",
    onOwnerCoinFlip(c, owner, s) {
      c.damageFixed(owner, s.potency, null, 'Bleed');
      c.removeStatus(owner, 'bleed', 0, 1);
    },
  },
  {
    id: 'burn', name: 'Burn', kind: 'debuff', usesPotency: true, usesCount: true, maxPotency: 99, maxCount: 99,
    desc: 'Fin de tour : dégâts fixes = Potency, puis le Count diminue (-1/3).',
    onTurnEnd(c, owner, s) {
      c.damageFixed(owner, s.potency, null, 'Burn');
      const st = owner.statuses['burn'];
      if (!st) return;
      st.count = CONFIG.BURN_DECAY(st.count);
      if (st.count <= 0) c.clearStatus(owner, 'burn');
    },
  },
  {
    id: 'rupture', name: 'Rupture', kind: 'debuff', usesPotency: true, usesCount: true, maxPotency: 99, maxCount: 99,
    desc: "Quand le porteur subit une attaque : dégâts fixes = Potency, puis Count -1.",
    onOwnerHit(c, owner, s) {
      c.damageFixed(owner, s.potency, null, 'Rupture');
      c.removeStatus(owner, 'rupture', 0, 1);
    },
  },
  {
    id: 'tremor', name: 'Tremor', kind: 'debuff', usesPotency: true, usesCount: true, maxPotency: 99, maxCount: 99,
    desc: "Tremor Burst : augmente le seuil de Stagger (la cible est plus facile à Stagger) selon la Potency. Le Count diminue de 1 par tour.",
    onTurnEnd(c, owner) {
      c.removeStatus(owner, 'tremor', 0, 1);
    },
  },
  {
    id: 'sinking', name: 'Sinking', kind: 'debuff', usesPotency: true, usesCount: true, maxPotency: 99, maxCount: 99,
    desc: 'Quand le porteur est touché : dégâts de Sanity = Potency, puis Count -1.',
    onOwnerHit(c, owner, s) {
      c.changeSp(owner, -s.potency, 'Sinking');
      c.removeStatus(owner, 'sinking', 0, 1);
    },
  },
  {
    id: 'poise', name: 'Poise', kind: 'buff', usesPotency: true, usesCount: true, maxPotency: 99, maxCount: 99,
    desc: "Chance de coup critique = 5 % × Potency (max 100 %). Chaque critique consomme 1 Count.",
  },
  {
    id: 'charge', name: 'Charge', kind: 'buff', usesPotency: true, usesCount: true, maxPotency: 99, maxCount: 99,
    desc: "Ressource : certaines compétences l'accumulent ou la consomment. Count = réserve, Potency = niveau.",
  },
  // ---- Vitesse ----
  oneTurn('haste', 'Haste', "+Potency à la Speed ce tour.", 'buff', { maxPotency: 20 }),
  oneTurn('stunned', 'Étourdi', "Ne peut pas agir ce tour.", 'debuff', { maxPotency: 1 }),
  oneTurn('bind', 'Bind', "-Potency à la Speed ce tour.", 'debuff', { maxPotency: 20 }),
  // ---- Puissance ----
  oneTurn('base_power_up', 'Base Power Up', 'Base Power +Potency des compétences.', 'buff'),
  oneTurn('base_power_down', 'Base Power Down', 'Base Power -Potency des compétences.', 'debuff'),
  oneTurn('coin_power_up', 'Coin Power Up', 'Coin Power +Potency (chaque pièce).', 'buff'),
  oneTurn('coin_power_down', 'Coin Power Down', 'Coin Power -Potency (chaque pièce).', 'debuff'),
  oneTurn('plus_coin_boost', 'Plus Coin Boost', "Coin Power +Potency, uniquement sur les pièces à Coin Power positif.", 'buff'),
  oneTurn('plus_coin_drop', 'Plus Coin Drop', "Coin Power -Potency, uniquement sur les pièces à Coin Power positif.", 'debuff'),
  oneTurn('clash_power_up', 'Clash Power Up', 'Puissance de clash +Potency (jamais les dégâts).', 'buff'),
  oneTurn('clash_power_down', 'Clash Power Down', 'Puissance de clash -Potency.', 'debuff'),
  oneTurn('power_up', 'Power Up', 'Final Power +Potency (clash ET attaque).', 'buff'),
  oneTurn('power_down', 'Power Down', 'Final Power -Potency (clash ET attaque).', 'debuff'),
  oneTurn('attack_power_up', 'Attack Power Up', "Puissance d'attaque +Potency (pas le clash).", 'buff'),
  oneTurn('attack_power_down', 'Attack Power Down', "Puissance d'attaque -Potency (pas le clash).", 'debuff'),
  oneTurn('defense_power_up', 'Defense Power Up', 'Puissance des compétences de défense +Potency.', 'buff'),
  oneTurn('defense_power_down', 'Defense Power Down', 'Puissance des compétences de défense -Potency.', 'debuff'),
  oneTurn('offense_level_up', 'Offense Level Up', "Niveau d'attaque +Potency.", 'buff'),
  oneTurn('offense_level_down', 'Offense Level Down', "Niveau d'attaque -Potency.", 'debuff'),
  oneTurn('defense_level_up', 'Defense Level Up', 'Niveau de défense +Potency.', 'buff'),
  oneTurn('defense_level_down', 'Defense Level Down', 'Niveau de défense -Potency.', 'debuff'),
  // ---- Dégâts ----
  oneTurn('damage_up', 'Damage Up', 'Dégâts infligés +10 % par Potency.', 'buff'),
  oneTurn('damage_down', 'Damage Down', 'Dégâts infligés -10 % par Potency.', 'debuff'),
  oneTurn('fragile', 'Fragile', 'Dégâts subis +10 % par Potency.', 'debuff'),
  oneTurn('protection', 'Protection', 'Dégâts subis -10 % par Potency (max -50 %).', 'buff'),
  oneTurn('crit_damage_up', 'Crit Damage Up', 'Dégâts des coups critiques +10 % par Potency.', 'buff'),
  // ---- Contrôle / ressources ----
  oneTurn('paralyze', 'Paralyze', "Verrouille le Coin Power des N premières pièces de chaque compétence (ramené à son minimum) pendant 1 tour.", 'debuff', { maxPotency: 9 }),
  oneTurn('aggro', 'Aggro', "Les attaques ennemies à cible unique sont redirigées vers ce porteur (1 redirection par Potency).", 'neutral', { maxPotency: 9 }),
  oneTurn('shield', 'Shield', 'Absorbe les dégâts de HP avant les PV. Disparaît en fin de tour.', 'buff', { maxPotency: 9999 }),
  {
    id: 'stagger_countdown', name: 'Stagger Count Down', kind: 'debuff', usesPotency: true, usesCount: false, maxPotency: 1,
    desc: 'Le seuil de Stagger a été atteint par une attaque qui ne peut pas Stagger : le porteur est Stagger au début du prochain tour.',
    onTurnStart(c, owner) {
      c.clearStatus(owner, 'stagger_countdown');
      if (!owner.alive || owner.staggered) return;
      c.forceStagger(owner);
      owner.staggerLeft = CONFIG.STAGGER_TURNS;
    },
  },
  { id: 'ammo', name: 'Ammo', kind: 'neutral', usesPotency: true, usesCount: false, maxPotency: 99, desc: "Munitions : consommées par certaines pièces. Reload les remet à leur maximum." },
];

for (const t of DAMAGE_TYPES) {
  GENERIC_STATUSES.push(
    oneTurn(`${t}_damage_up`, `${t[0].toUpperCase() + t.slice(1)} Damage Up`, `Dégâts ${t} infligés +10 % par Potency.`, 'buff'),
    oneTurn(`${t}_fragility`, `${t[0].toUpperCase() + t.slice(1)} Fragility`, `Dégâts ${t} subis +10 % par Potency.`, 'debuff'),
  );
}
for (const s of SINS) {
  const n = s[0].toUpperCase() + s.slice(1);
  GENERIC_STATUSES.push(
    oneTurn(`${s}_damage_up`, `${n} Damage Up`, `Dégâts des compétences ${n} +10 % par Potency.`, 'buff'),
    oneTurn(`${s}_fragility`, `${n} Fragility`, `Dégâts ${n} subis +10 % par Potency.`, 'debuff'),
  );
}

export function registerGenericStatuses(): void {
  for (const s of GENERIC_STATUSES) registerStatus(s);
}
