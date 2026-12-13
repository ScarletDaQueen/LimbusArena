import { nextRand } from '../engine/rng';
import type { PlayerId } from '../engine/types';

// =====================================================================
//  DRAFT + D20 + BAN — machine d'état pure et déterministe.
//  Sélection en « serpent » (J0, J1, J1, J0, J0, J1) pour l'équité :
//  à chaque pick, le joueur reçoit 3 personnages tirés au hasard parmi les disponibles.
// =====================================================================
export const PICK_ORDER: PlayerId[] = [0, 1, 1, 0, 0, 1];
export const OFFER_SIZE = 3;

export type DraftPhase = 'pick' | 'ban' | 'done';

export interface DiceRound {
  rolls: [number, number];
}

export interface DraftState {
  phase: DraftPhase;
  rng: number;
  allIds: string[];
  step: number;
  /** Propositions courantes pour le joueur qui doit choisir. */
  offers: string[];
  /** Historique des propositions (affichage). */
  offerHistory: { player: PlayerId; offers: string[]; picked: string | null }[];
  picks: [string[], string[]];
  dice: DiceRound[];
  /** Joueur qui bannit en premier (vainqueur du D20). */
  firstBanner: PlayerId | null;
  banStep: number;
  /** bans[i] = { by, target } dans l'ordre. */
  bans: { by: PlayerId; target: string }[];
  teams: [string[], string[]] | null;
}

export function createDraft(seed: number, allIds: string[]): DraftState {
  const d: DraftState = {
    phase: 'pick', rng: seed >>> 0, allIds: allIds.slice(), step: 0, offers: [], offerHistory: [],
    picks: [[], []], dice: [], firstBanner: null, banStep: 0, bans: [], teams: null,
  };
  drawOffers(d);
  return d;
}

function pool(d: DraftState): string[] {
  const taken = new Set([...d.picks[0], ...d.picks[1]]);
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
  d.offerHistory.push({ player: PICK_ORDER[d.step], offers: out.slice(), picked: null });
}

export function draftActor(d: DraftState): PlayerId | null {
  if (d.phase === 'pick') return PICK_ORDER[d.step];
  if (d.phase === 'ban' && d.firstBanner !== null) return d.banStep === 0 ? d.firstBanner : ((1 - d.firstBanner) as PlayerId);
  return null;
}

export function draftPick(d: DraftState, player: PlayerId, charId: string): string | null {
  if (d.phase !== 'pick') return 'Ce n’est pas la phase de sélection.';
  if (PICK_ORDER[d.step] !== player) return 'Ce n’est pas ton tour de choisir.';
  if (!d.offers.includes(charId)) return 'Personnage non proposé.';
  if (d.picks[0].includes(charId) || d.picks[1].includes(charId)) return 'Personnage déjà pris.';
  d.picks[player].push(charId);
  d.offerHistory[d.offerHistory.length - 1].picked = charId;
  d.step += 1;
  d.offers = [];
  if (d.step >= PICK_ORDER.length) {
    rollDice(d);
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
      return;
    }
  }
  d.firstBanner = 0;
}

export function draftBan(d: DraftState, player: PlayerId, charId: string): string | null {
  if (d.phase !== 'ban') return 'Ce n’est pas la phase de bannissement.';
  if (draftActor(d) !== player) return 'Ce n’est pas ton tour de bannir.';
  const enemy = d.picks[1 - player];
  if (!enemy.includes(charId)) return 'Tu ne peux bannir qu’un personnage de l’équipe adverse.';
  if (d.bans.some((b) => b.target === charId)) return 'Déjà banni.';
  d.bans.push({ by: player, target: charId });
  d.banStep += 1;
  if (d.banStep >= 2) {
    const banned = new Set(d.bans.map((b) => b.target));
    d.teams = [d.picks[0].filter((x) => !banned.has(x)), d.picks[1].filter((x) => !banned.has(x))];
    d.phase = 'done';
  }
  return null;
}
