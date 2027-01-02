/** Rôles / utilités des personnages (affichés dans Sinners, la draft et la fiche perso). Données d'affichage uniquement. */
export type RoleId = 'dps' | 'burst' | 'support' | 'stacker' | 'cond' | 'tank' | 'control' | 'sustain' | 'speed';

export const ROLES: Record<RoleId, { label: string; color: string; desc: string }> = {
  dps: { label: 'DPS', color: '#e5534b', desc: 'Dégâts réguliers, efficace tour après tour.' },
  burst: { label: 'Burst', color: '#ff9b3d', desc: 'Gros dégâts concentrés sur un ou deux tours (ultime, one-shot).' },
  support: { label: 'Support', color: '#4fc38a', desc: 'Renforce ses alliés (buffs, protection, vitesse).' },
  stacker: { label: 'Stackeur', color: '#b07cf0', desc: 'Empile des statuts (Burn, Bleed, Rupture, Sinking…) et les fait exploser.' },
  cond: { label: 'Conditionnel', color: '#e3c13b', desc: 'Kit qui change selon une jauge, une forme ou une condition précise.' },
  tank: { label: 'Tank', color: '#5aa7e8', desc: 'Encaisse, protège ou couvre ses alliés.' },
  control: { label: 'Contrôle', color: '#4cc9d6', desc: 'Ralentit, bloque ou paralyse l\'ennemi (Bind, Paralyze, Aggro).' },
  sustain: { label: 'Sustain', color: '#8fd35a', desc: 'Soin, boucliers ou récupération de ressources.' },
  speed: { label: 'Rapide', color: '#d7dbe0', desc: 'Joue avant les autres (Haste, grande vitesse).' },
};

export const CHAR_ROLES: Record<string, RoleId[]> = {
  sonic: ['speed', 'dps', 'cond'],
  rodion: ['stacker', 'dps'],
  yisang: ['stacker', 'cond'],
  honglu: ['speed', 'stacker', 'support'],
  outis: ['control', 'stacker', 'tank'],
  ryoshu: ['stacker', 'burst', 'cond'],
  megumin: ['burst', 'cond'],
  subaru: ['cond', 'stacker'],
  goku: ['cond', 'dps'],
  surtr: ['stacker', 'dps'],
  roland: ['tank', 'cond', 'dps'],
  ragna: ['cond', 'dps'],
  teto: ['support', 'sustain', 'cond'],
  miku: ['burst', 'stacker', 'sustain'],
  ironmouse: ['stacker', 'cond'],
  gilgamesh: ['stacker', 'burst', 'cond'],
  yuno: ['dps', 'speed', 'cond'],
  kiwi: ['support', 'tank', 'dps'],
  natsu: ['stacker', 'dps'],
  josuke: ['dps', 'support', 'cond'],
  uryu: ['dps', 'support', 'cond'],
  mahito: ['dps', 'cond'],
  simon: ['stacker', 'burst'],
  erza: ['dps', 'cond', 'tank'],
  zani: ['dps', 'cond'],
  tooru: ['tank', 'cond'],
  tooruh: ['tank', 'cond'],
  wou: ['cond', 'support'],
  wutooru: ['tank', 'cond'],
  jeannealter: ['dps', 'cond'],
  jeannedarc: ['tank', 'support'],
};

export const rolesOf = (id: string): RoleId[] => CHAR_ROLES[id] ?? [];
