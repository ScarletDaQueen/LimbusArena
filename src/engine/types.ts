// =====================================================================
//  TYPES DU MOTEUR — tout l'état de combat est sérialisable (JSON) pour
//  pouvoir être synchronisé entre deux clients. Les définitions statiques
//  (personnages, compétences) vivent dans src/data et sont référencées par id.
// =====================================================================

export type Sin = 'wrath' | 'lust' | 'sloth' | 'gluttony' | 'gloom' | 'pride' | 'envy';
export const SINS: Sin[] = ['wrath', 'lust', 'sloth', 'gluttony', 'gloom', 'pride', 'envy'];
export type DamageType = 'slash' | 'pierce' | 'blunt';
export const DAMAGE_TYPES: DamageType[] = ['slash', 'pierce', 'blunt'];
/** Index de joueur (0..N-1). */
export type PlayerId = number;

/** Multiplicateurs de résistance (Fatal x2, Weak x1.5, Normal x1, Endure x0.5, Ineffective x0.25) */
export const RES = { fatal: 2, weak: 1.5, normal: 1, endure: 0.5, ineffective: 0.25 } as const;

// ---------- Statuts ----------
export interface StatusInstance {
  potency: number; // « Potency » : intensité
  count: number; // « Count » : nombre d'activations restantes
}

export type StatusKind = 'buff' | 'debuff' | 'neutral';

export interface StatusDef {
  id: string;
  name: string;
  desc: string;
  kind: StatusKind;
  usesPotency: boolean;
  usesCount: boolean;
  maxPotency?: number;
  maxCount?: number;
  /** Disparaît à la fin du tour (stat ups, haste, bind, paralyze...). */
  oneTurn?: boolean;
  icon?: string;
  /** Début de tour (après fusion des effets « prochain tour »). */
  onTurnStart?(c: Ctx, owner: Unit, s: StatusInstance): void;
  /** Fin de tour, AVANT la disparition des effets d'un tour. */
  onTurnEnd?(c: Ctx, owner: Unit, s: StatusInstance): void;
  /** Le porteur lance une pièce d'attaque (Bleed). */
  onOwnerCoinFlip?(c: Ctx, owner: Unit, s: StatusInstance): void;
  /** Le porteur est touché par une pièce d'attaque (Rupture, Sinking). */
  onOwnerHit?(c: Ctx, owner: Unit, s: StatusInstance, attacker: Unit): void;
}

// ---------- Compétences ----------
export interface CoinDef {
  /** Coin Power de cette pièce (peut être négatif). Par défaut : skill.coinPower. */
  power?: number;
  unbreakable?: boolean;
  /** Effets déclenchés lors de l'attaque (jamais pendant le clash). */
  onHead?(c: Ctx): void;
  onTails?(c: Ctx): void;
  /** Déclenché quand la pièce touche, quel que soit Head/Tails. */
  onHit?(c: Ctx): void;
  onCrit?(c: Ctx): void;
  /** Texte affiché dans l'infobulle. */
  headText?: string;
  tailsText?: string;
  /** Multiplicateur de dégâts spécifique à cette pièce (ex: +0.3 = +30%). */
  dmgBonus?: number;
}

export type CardType = 'quick' | 'arts' | 'buster';

/** Sort activable manuellement (gratuit, une fois par tour, avec temps de recharge) : activé en même temps que l'action de l'unité. */
export interface SpellDef {
  id: string;
  name: string;
  cooldown: number;
  description: string;
  /** Condition supplémentaire d'utilisation (ex : forme pas encore active). */
  available?(u: Unit): boolean;
  use(c: Ctx): void;
}

export interface SkillDef {
  id: string;
  /** Type de carte façon FGO (Quick / Arts / Buster) : sert aux combos. */
  card?: CardType;
  /** Regroupe plusieurs compétences en UN bouton qui ouvre un menu de choix (ex : Requip d'Erza). */
  pickGroup?: string;
  name: string;
  /** Emplacement logique : 's1' | 's2' | 's3' | 'ex' | 'def' ... (affichage). */
  slot: string;
  sin: Sin;
  /** 'attack' = compétence d'attaque. 'evade' = défense (esquive). */
  kind: 'attack' | 'evade';
  /** Esquive « dodge » : sa pièce est relancée contre chaque pièce adverse (efface la pièce, même Unbreakable) au lieu d'un clash classique. */
  dodge?: boolean;
  damageType: DamageType;
  basePower: number;
  coinPower: number;
  coins: CoinDef[];
  target: 'single' | 'all' | 'self';
  unclashable?: boolean;
  /** Ne peut pas provoquer de Stagger direct : si le seuil est atteint, la cible reçoit « Stagger Count Down » (Stagger au tour suivant). */
  noStagger?: boolean;
  /** Poids d'attaque (affiche + coup de zone). */
  weight?: number;
  /** Texte de description (FR). */
  description: string;
  /** Conditions d'activation (FR), pour l'infobulle. */
  conditionText?: string;
  costText?: string;
  /** Disponible dans le choix du joueur ? (défaut : oui). */
  available?(u: Unit, s: BattleState): boolean;
  /** Si renvoie true, cette compétence est la SEULE proposée (transformations). */
  forced?(u: Unit, s: BattleState): boolean;
  /** Cette compétence remplace la compétence d'id donné tant qu'elle est disponible. */
  replaces?: string;
  /** Coût : vérifié à la sélection, consommé à l'utilisation. */
  cost?: { res: string; amount: number };
  /** Appelé à l'utilisation (après le choix, avant le clash). Modifie sk.* */
  /** Affichage : toutes les pièces sont lancées d'un coup (compétences à beaucoup de pièces). */
  allAtOnce?: boolean;
  onUse?(c: Ctx, sk: SkillRuntime): void;
  /** Peut aussi viser un ALLIÉ (le skill n'attaque alors pas : seul `onUse` s'applique, avec `c.target` = l'allié). */
  allyChoice?: boolean;
  /** Agit avant tout le monde, quelle que soit la Speed. */
  priority?: boolean;
  onClashWin?(c: Ctx, sk: SkillRuntime): void;
  onClashLose?(c: Ctx, sk: SkillRuntime): void;
  /** Avant le premier coin d'attaque. Mettre sk.cancelled = true annule l'attaque. */
  beforeAttack?(c: Ctx, sk: SkillRuntime): void;
  afterAttack?(c: Ctx, sk: SkillRuntime): void;
  onKill?(c: Ctx, sk: SkillRuntime): void;
}

export interface CoinRuntime {
  index: number;
  def: CoinDef;
  /** Coin Power effectif (modifiable par onUse). */
  power: number;
  unbreakable: boolean;
  dmgBonus: number;
  /** Coin Power figé (Unbreakable qui a perdu un clash : fixé à 1). */
  fixedPower?: number;
}

/** Instance d'une compétence en cours d'utilisation (modifiable par les hooks). */
export interface SkillRuntime {
  def: SkillDef;
  owner: string; // uid
  coins: CoinRuntime[];
  base: number;
  /** Bonus de puissance appliqué à CHAQUE pièce (attaque ET clash). */
  finalPower: number;
  /** Bonus de puissance de clash uniquement. */
  clashPower: number;
  /** Bonus de puissance d'attaque uniquement (hors clash). */
  attackPower: number;
  /** Bonus de dégâts additif (0.2 = +20%). Distinct de la puissance. */
  dmgBonus: number;
  offenseLevelBonus: number;
  cancelled: boolean;
  hitsAll: boolean;
  invulnerable?: boolean;
  /** Données libres pour les hooks (réinitialisées à chaque utilisation). */
  temp: Record<string, number>;
  /** Vrai si l'attaque est déclenchée en contre/suite gratuite. */
  free?: boolean;
}

// ---------- Personnages ----------
export interface ResourceDef {
  key: string;
  label: string;
  max: number;
  initial: number;
  color: string;
  /** Texte d'aide. */
  desc?: string;
  /** Affiche aussi un compteur chiffré « x/max » à côté de la jauge. */
  counter?: boolean;
  /** Suffixe affiché derrière les valeurs (ex. « % »). */
  suffix?: string;
  /** Jauge en forme de balles (chargeur). */
  bullets?: boolean;
  /** Ressource sans limite : affichée comme un simple nombre. */
  unbounded?: boolean;
}

export interface PassiveDef {
  id: string;
  name: string;
  description: string;
  /** Image du passif (public/passives/<icon>), sinon une pastille « P ». */
  icon?: string;
}

export interface CharacterHooks {
  onBattleStart?(c: Ctx): void;
  /** Début de tour, AVANT le tirage de la vitesse. */
  onTurnStart?(c: Ctx): void;
  onTurnEnd?(c: Ctx): void;
  /** Après le tirage de vitesse : permet un override (ex: Super Sonic = 12). */
  speedOverride?(u: Unit, s: BattleState): number | null;
  onSkillUsed?(c: Ctx, sk: SkillRuntime): void;
  /** Un allié vient de terminer une attaque : le porteur peut enchaîner (Assist Attack). `c.target` = cible de l'allié. */
  onAllyAttack?(c: Ctx, ally: Unit, sk: SkillRuntime): void;
  /** Un ENNEMI vient de prendre le porteur pour cible (début de son attaque, avant le clash). `c.target` = l'attaquant. Mettre sk.cancelled = true annule l'attaque. */
  onTargeted?(c: Ctx, attacker: Unit, sk: SkillRuntime): void;
  /** Le porteur a gagné / perdu un clash. */
  onClashResult?(c: Ctx, sk: SkillRuntime, won: boolean): void;
  /** Esquive automatique (passif) : id de la compétence d'esquive utilisée d'office quand l'unité est attaquée sans en avoir choisi. */
  autoEvade?(s: BattleState, u: Unit): string | undefined;
  /** Le porteur subit des dégâts de HP (après réduction). */
  onDamaged?(c: Ctx, amount: number, attacker: Unit | null, sk: SkillRuntime | null): void;
  /** Le porteur inflige une pièce qui touche. */
  onHitDealt?(c: Ctx, amount: number, victim: Unit, sk: SkillRuntime): void;
  /** Le porteur tue un ennemi. */
  onKill?(c: Ctx, victim: Unit, sk: SkillRuntime | null): void;
  /** N'importe quelle unité meurt (alliée ou ennemie). */
  onAnyDeath?(c: Ctx, dead: Unit): void;
  /** Le porteur va mourir : renvoyer true pour annuler la mort (résurrection). */
  onLethal?(c: Ctx, attacker: Unit | null): boolean;
  onStagger?(c: Ctx): void;
  /** Modifie les dégâts subis (multiplicateur additif ex: -0.2). */
  damageTakenMod?(c: Ctx, attacker: Unit | null, sk: SkillRuntime | null): number;
  /** Modifie les dégâts infligés (multiplicateur additif). */
  damageDealtMod?(c: Ctx, victim: Unit, sk: SkillRuntime): number;
  /** Modifie le Coin Power de cette pièce juste avant son lancer (attaque ou clash). */
  coinPowerMod?(c: Ctx, sk: SkillRuntime, coin: CoinRuntime, isClash: boolean): number;
}

export interface CharacterDef {
  /** Sorts manuels (un seul bouton dans le HUD) : nom, icône et description du bouton. */
  spells?: SpellDef[];
  spellButton?: { name: string; iconId: string; description: string };
  /** Groupes de compétences à menu : id du groupe -> nom, id d'icône et description du bouton. */
  pickGroups?: Record<string, { name: string; iconId: string; description: string }>;
  /** Si vrai, toutes les pièces de ses compétences sont Unbreakable (ex. Domaine). */
  unbreakableCoins?: (u: Unit) => boolean;
  id: string;
  name: string;
  title: string;
  franchise: string;
  color: string;
  /** Source (fiche Prydwen, ou « Création originale »). */
  source: string;
  description: string;
  official: boolean;
  hp: number;
  speed: [number, number];
  /** Niveau de défense (Limbus : ~60). */
  defense: number;
  offense: number;
  /** Seuils de Stagger en % des HP max (ex: [50]). */
  staggerThresholds: number[];
  res: Record<DamageType, number>;
  /** Résistances dynamiques (ex. selon la forme) : prioritaires sur `res` quand elles existent. */
  resFor?(u: Unit): Record<DamageType, number>;
  sinRes: Record<Sin, number>;
  skills: SkillDef[];
  passives: PassiveDef[];
  resources: ResourceDef[];
  /** Statuts uniques ajoutés au registre (affichage + effets). */
  statuses?: StatusDef[];
  hooks?: CharacterHooks;
  /** Statuts auxquels ce personnage est immunisé (jamais appliqués). */
  immune?: string[];
  /** Plafond de la puissance totale lancée en clash (toutes pièces comprises). */
  clashCap?: number;
  /** Sanity de départ (défaut 0). */
  startSp?: number;
  /** Plancher de Sanity propre au personnage (défaut CONFIG.SP_MIN). */
  spMin?: number;
  /** Multiplicateur global de dégâts infligés (équilibrage centralisé, voir src/data/balance.ts). */
  dmgMult?: number;
  /** Texte libre pour le panneau de détails. */
  notes?: string[];
}

// ---------- État de combat ----------
export interface Unit {
  uid: string;
  charId: string;
  owner: PlayerId;
  /** Équipe (alliés = même équipe). En chacun-pour-soi, équipe = joueur. */
  team: number;
  slot: number;
  hp: number;
  maxHp: number;
  sp: number;
  alive: boolean;
  staggered: boolean;
  /** Nombre de tours de Stagger restants (>=1 tant que sonné). */
  staggerLeft: number;
  /** Index des seuils déjà franchis. */
  staggerBroken: number[];
  thresholdBonus: number;
  statuses: Record<string, StatusInstance>;
  /** Effets appliqués au PROCHAIN tour (« next turn »). */
  pending: Record<string, StatusInstance>;
  res: Record<string, number>;
  flags: Record<string, number | boolean | string>;
  speed: number;
  /** Deck de compétences restant (cartes 's1' | 's2' | 's3') et cartes tirées ce tour. */
  deck: string[];
  /** Main du tour : 2 cartes de compétence (tiers 's1' | 's2' | 's3'), de préférence différentes. */
  hand: string[];
  /** Compétence utilisée précédemment / ce tour (pour passifs). */
  lastSkill: string | null;
  usedThisTurn: boolean;
  invulnerable: boolean;
  /** Statistiques du match (pour résumé/équilibrage). */
  stats: { dealt: number; taken: number; clashWon: number; clashLost: number };
}

export interface TeamState {
  /** Résonance : chaîne de même affinité (par équipe, persistante entre tours). */
  chainSin: Sin | null;
  chainLen: number;
  /** Nombre de compétences utilisées par affinité ce tour. */
  sinCount: Record<Sin, number>;
}

export type EventKind =
  | 'turn'
  | 'info'
  | 'skill'
  | 'speed'
  | 'coin'
  | 'clash'
  | 'clashRound'
  | 'damage'
  | 'status'
  | 'sanity'
  | 'heal'
  | 'stagger'
  | 'death'
  | 'transform'
  | 'ultimate'
  | 'resonance'
  | 'revive'
  | 'win';

export interface BattleEvent {
  kind: EventKind;
  text: string;
  /** Données d'animation (typées librement). */
  data?: Record<string, unknown>;
}

export interface Action {
  unit: string; // uid
  skillId: string;
  target: string | null; // uid ennemi (null pour 'all'/'self')
  /** Sorts activés ce tour (ids de CharacterDef.spells). */
  spells?: string[];
}

export interface BattleState {
  turn: number;
  rng: number;
  units: Unit[];
  /** Résonance par équipe. */
  teams: TeamState[];
  /** teamOf[joueur] = équipe. */
  teamOf: number[];
  /** Équipe gagnante (= joueur en chacun-pour-soi). */
  winner: number | 'draw' | null;
  /** Événements du DERNIER tour résolu (pour l'animation). */
  events: BattleEvent[];
  /** Historique complet (textes). */
  history: BattleEvent[];
}

// ---------- Contexte passé aux hooks ----------
export interface Ctx {
  state: BattleState;
  self: Unit;
  /** Cible principale (si applicable). */
  target: Unit | null;
  attacker: Unit | null;
  sk: SkillRuntime | null;
  coin: CoinRuntime | null;
  /** Dernier lancer : true = Head. */
  head: boolean;
  crit: boolean;
  /** Valeur numérique générique (dégâts, etc.). */
  amount: number;
  /** Vrai pendant l'exécution de l'attaque (pas pendant le clash). */
  attacking: boolean;

  log(text: string, kind?: EventKind, data?: Record<string, unknown>): void;
  rand(): number;
  randInt(min: number, max: number): number;
  def(u: Unit): CharacterDef;
  enemiesOf(u: Unit): Unit[];
  alliesOf(u: Unit): Unit[];

  // --- statuts ---
  status(u: Unit, id: string): StatusInstance | undefined;
  potency(u: Unit, id: string): number;
  count(u: Unit, id: string): number;
  /** Ajoute potency/count. opts.next = s'applique au prochain tour. opts.set = remplace. */
  addStatus(
    u: Unit,
    id: string,
    potency: number,
    count?: number,
    opts?: { next?: boolean; set?: boolean; capPotency?: number; capCount?: number },
  ): void;
  /** Retire (ou diminue) un statut. */
  removeStatus(u: Unit, id: string, potency?: number, count?: number): void;
  clearStatus(u: Unit, id: string): void;
  /** Consomme jusqu'à n de Count ; renvoie la quantité réellement consommée. */
  consumeCount(u: Unit, id: string, n: number): number;
  consumePotency(u: Unit, id: string, n: number): number;

  // --- ressources / jauges ---
  getRes(u: Unit, key: string): number;
  setRes(u: Unit, key: string, v: number): void;
  addRes(u: Unit, key: string, delta: number): number;
  flag(u: Unit, key: string): number | boolean | string | undefined;
  setFlag(u: Unit, key: string, v: number | boolean | string): void;

  // --- PV / SP ---
  heal(u: Unit, amount: number): void;
  /** Dégâts fixes (ignore résistances), appliquent Shield/Protection si opts.shield. */
  damageFixed(u: Unit, amount: number, source?: Unit | null, label?: string, opts?: { type?: DamageType; ignoreShield?: boolean; noStagger?: boolean }): number;
  changeSp(u: Unit, delta: number, reason?: string): void;
  forceStagger(u: Unit): void;
  triggerTremorBurst(u: Unit): void;
  /** Active Burn / Bleed sur la cible (dégâts immédiats) en réduisant le Count de 1. */
  activateStatus(u: Unit, id: 'burn' | 'bleed'): void;
  /** Utilise gratuitement une compétence (suite / contre). */
  useFree(owner: Unit, skillId: string, target: Unit | null): void;
  /** Tue (réduit à 0 PV) en passant par les hooks de mort. */
  kill(u: Unit, source?: Unit | null): void;
  skillOf(skillId: string, owner?: Unit): SkillDef | undefined;
  /** Recharge (Reload) : remet la Potency d'Ammo à `to` (défaut : ressource ammoMax, sinon max du statut). */
  reload(u: Unit, id?: string, to?: number): void;
}
