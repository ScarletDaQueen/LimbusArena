// =====================================================================
//  MODES DE JEU (en ligne). Le 1v1 est le mode historique (2 persos par joueur).
// =====================================================================
export type ModeId = '1v1' | 'ffa3' | 'ffa4' | '2v2';

export interface ModeDef {
  id: ModeId;
  label: string;
  short: string;
  players: number;
  /** Personnages draftés par joueur (avant bannissement). */
  picks: number;
  /** teamOf[joueur] = équipe. */
  teamOf: number[];
  /** Le joueur p bannit un personnage parmi les picks du joueur banTarget(p). */
  banTarget: (p: number) => number;
  desc: string;
}

export const MODES: Record<ModeId, ModeDef> = {
  '1v1': { id: '1v1', label: '1v1', short: '1v1', players: 2, picks: 3, teamOf: [0, 1], banTarget: (p) => 1 - p, desc: '2 joueurs, 2 persos chacun. Le mode classique.' },
  ffa3: { id: 'ffa3', label: '1v1v1', short: '1v1v1', players: 3, picks: 3, teamOf: [0, 1, 2], banTarget: (p) => (p + 1) % 3, desc: '3 joueurs chacun pour soi, 2 persos chacun. Le dernier debout gagne.' },
  ffa4: { id: 'ffa4', label: '1v1v1v1', short: '1v1v1v1', players: 4, picks: 3, teamOf: [0, 1, 2, 3], banTarget: (p) => (p + 1) % 4, desc: '4 joueurs chacun pour soi, 2 persos chacun. Le dernier debout gagne.' },
  '2v2': { id: '2v2', label: '2v2', short: '2v2', players: 4, picks: 2, teamOf: [0, 0, 1, 1], banTarget: (p) => (p + 2) % 4, desc: '2 équipes de 2 joueurs (J1+J2 contre J3+J4), 1 perso chacun.' },
};
export const MODE_LIST: ModeDef[] = [MODES['1v1'], MODES['2v2'], MODES.ffa3, MODES.ffa4];
export const isModeId = (x: unknown): x is ModeId => typeof x === 'string' && x in MODES;
