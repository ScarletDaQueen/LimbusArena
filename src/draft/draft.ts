import { nextRand } from '../engine/rng';
import type { PlayerId } from '../engine/types';
import { MODES } from './modes';
import type { ModeDef, ModeId } from './modes';

// =====================================================================
//  DRAFT + D20 + BAN — machine d'état pure et déterministe.
//  Sélection strictement alternée (J0, J1, J0, J1, J0, J1) :
//  à chaque pick, le joueur reçoit 3 personnages tirés au hasard parmi les disponibles.
// =====================================================================
/** Ordre des picks : tour de table, `picks` fois. */
export const PICK_ORDER: PlayerId[] = [0, 1, 0, 1, 0, 1];
export const pickOrder = (m: ModeDef): PlayerId[] => Array.from({ length: m.picks * m.players }, (_, i) => i % m.players);
export const OFFER_SIZE = 3;

export type DraftPhase = 'pick' | 'ban' | 'done';

export interface DiceRound {
  rolls: number[];
}

export interface DraftState {
  mode: ModeId;
  phase: DraftPhase;
  rng: number;
  allIds: string[];
  step: number;
  /** Propositions courantes pour le joueur qui doit choisir. */
  offers: string[];
  /** Historique des propositions (affichage). */
  offerHistory: { player: PlayerId; offers: string[]; picked: string | null }[];
  picks: string[][];
  dice: DiceRound[];
  /** Joueur qui bannit en premier (vainqueur du D20). */
  firstBanner: PlayerId | null;
  /** Ordre des bannissements (rempli après les picks). */
  banOrder: PlayerId[];
  banStep: number;
  /** bans[i] = { by, target } dans l'ordre. */
  bans: { by: PlayerId; target: string }[];
  teams: string[][] | null;
}

export function createDraft(seed: number, allIds: string[], mode: ModeId = '1v1'): DraftState {
  const d: DraftState = {
    mode, phase: 'pick', rng: seed >>> 0, allIds: allIds.slice(), step: 0, offers: [], offerHistory: [],
    picks: MODES[mode].teamOf.map(() => []), dice: [], firstBanner: null, banOrder: [], banStep: 0, bans: [], teams: null,
  };
  drawOffers(d);
  return d;
}

function pool(d: DraftState): string[] {
  const taken = new Set(d.picks.flat());
  return d.allIds.filter((id) => !taken.has(id));
}

function drawOffers(d: DraftState): void {
  const p = pool(d);
  const out: string[] = [];
  while (out.length < Math.min(OFFER_SIZE, p.length)) {
    const i = Math.floor(nextRand(d) * p.length);
    out.push(p.splice(i, 1)[0]);
  }
  d.offers = out;
  d.offerHistory.push({ player: pickOrder(MODES[d.mode])[d.step], offers: out.slice(), picked: null });
}

export function draftActor(d: DraftState): PlayerId | null {
  if (d.phase === 'pick') return pickOrder(MODES[d.mode])[d.step];
  if (d.phase === 'ban') return d.banOrder[d.banStep] ?? null;
  return null;
}

export function draftPick(d: DraftState, player: PlayerId, charId: string): string | null {
  if (d.phase !== 'pick') return 'Ce n’est pas la phase de sélection.';
  if (pickOrder(MODES[d.mode])[d.step] !== player) return 'Ce n’est pas ton tour de choisir.';
  if (!d.offers.includes(charId)) return 'Personnage non proposé.';
  if (d.picks.some((p) => p.includes(charId))) return 'Personnage déjà pris.';
  d.picks[player].push(charId);
  d.offerHistory[d.offerHistory.length - 1].picked = charId;
  d.step += 1;
  d.offers = [];
  if (d.step >= pickOrder(MODES[d.mode]).length) {
    if (MODES[d.mode].players === 2) rollDice(d);
    else d.banOrder = MODES[d.mode].teamOf.map((_, i) => i);
    d.phase = 'ban';
  } else drawOffers(d);
  return null;
}

/** Deux D20, relancés tant qu'il y a égalité. Le plus haut bannit en premier. */
function rollDice(d: DraftState): void {
  for (let guard = 0; guard < 100; guard++) {
    const a = 1 + Math.floor(nextRand(d) * 20);
    const b = 1 + Math.floor(nextRand(d) * 20);
    d.dice.push({ rolls: [a, b] });
    if (a !== b) {
      d.firstBanner = a > b ? 0 : 1;
      d.banOrder = [d.firstBanner, 1 - d.firstBanner];
      return;
    }
  }
  d.firstBanner = 0;
  d.banOrder = [0, 1];
}

export function draftBan(d: DraftState, player: PlayerId, charId: string): string | null {
  if (d.phase !== 'ban') return 'Ce n’est pas la phase de bannissement.';
  if (draftActor(d) !== player) return 'Ce n’est pas ton tour de bannir.';
  const enemy = d.picks[MODES[d.mode].banTarget(player)];
  if (!enemy.includes(charId)) return MODES[d.mode].players === 2 ? 'Tu ne peux bannir qu’un personnage de l’équipe adverse.' : 'Tu dois bannir un personnage du joueur qui t’est désigné.';
  if (d.bans.some((b) => b.target === charId)) return 'Déjà banni.';
  d.bans.push({ by: player, target: charId });
  d.banStep += 1;
  if (d.banStep >= MODES[d.mode].players) {
    const banned = new Set(d.bans.map((b) => b.target));
    d.teams = d.picks.map((pk) => pk.filter((x) => !banned.has(x)));
    d.phase = 'done';
  }
  return null;
}
