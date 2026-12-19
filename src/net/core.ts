import '../data';
import { CHARACTER_IDS } from '../data';
import { SKINS } from '../data/skins';
import { createBattle, eliminatePlayer, hashSeed, resolveTurn, validateActions } from '../engine';
import type { Action, BattleEvent, BattleState, PlayerId } from '../engine';
import { createDraft, draftBan, draftPick } from '../draft/draft';
import type { DraftState } from '../draft/draft';
import { MODES } from '../draft/modes';
import type { ModeDef, ModeId } from '../draft/modes';
import { randomHex, sha256 } from './sha256';

// =====================================================================
//  GameCore — protocole de partie SYMÉTRIQUE.
//  Aucun état n'est transmis : seuls des messages signés par leur ordre (seq) circulent.
//  Chaque client recalcule la partie et valide chaque message de l'adversaire :
//   - graine commune par engagement/révélation (aucun joueur ne peut truquer le RNG),
//   - draft / bans validés par les deux clients,
//   - actions de combat par commit–reveal (impossible d'adapter son choix à celui de l'autre),
//   - hash d'état à chaque tour pour détecter toute désynchronisation ou triche.
// =====================================================================
/** Ne garde que des skins connus et cohérents avec le personnage (donnée du pair = non fiable). */
function cleanSkins(sk: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!sk || typeof sk !== 'object') return out;
  for (const [c, k] of Object.entries(sk as Record<string, unknown>)) if (typeof k === 'string' && SKINS[k]?.char === c) out[c] = k;
  return out;
}
export type Msg =
  | { t: 'seedCommit'; h: string; sk?: Record<string, string> }
  | { t: 'seedReveal'; part: number; nonce: string }
  | { t: 'pick'; c: string }
  | { t: 'ban'; c: string }
  | { t: 'commit'; turn: number; h: string; prev: string }
  | { t: 'reveal'; turn: number; actions: Action[]; nonce: string }
  | { t: 'forfeit'; turn?: number };

export interface Envelope {
  from: PlayerId;
  n: number;
  msg: Msg;
}

export type Phase = 'seed' | 'draft' | 'battle' | 'over';

export const hashState = (b: BattleState): string => sha256(JSON.stringify({ ...b, history: [], events: [] }));
const actionsHash = (turn: number, actions: Action[], nonce: string) => sha256(`${turn}|${JSON.stringify(actions)}|${nonce}`);

export class GameCore {
  phase: Phase = 'seed';
  seed: number | null = null;
  draft: DraftState | null = null;
  battle: BattleState | null = null;
  /** Événements du dernier tour résolu (pour l'animation). */
  lastEvents: BattleEvent[] = [];
  /** État juste avant le dernier tour résolu (sert à rejouer l'animation). */
  prevBattle: BattleState | null = null;
  /** Nombre de tours résolus (change à chaque résolution : sert de déclencheur d'animation). */
  resolved = 0;
  fault: string | null = null;
  forfeited: PlayerId | null = null;
  /** Mode multi-joueurs : tour à partir duquel un joueur a abandonné. */
  forfeitTurn = new Map<PlayerId, number>();
  readonly mode: ModeDef;
  /** Nombre de joueurs. */
  readonly n: number;

  readonly sent: Envelope[] = [];
  outbox: Envelope[] = [];
  /** Prochain n attendu de chaque joueur. */
  nextRecv: number[];
  onChange: (() => void) | null = null;

  /** Skins cosmétiques : les miens (annoncés au pair) et ceux du pair (jamais utilisés par les règles). */
  mySkins: Record<string, string> = {};
  /** Skins annoncés par chaque autre joueur (index = joueur). */
  skinsOf: Record<number, Record<string, string>> = {};
  private seedCommit: (string | null)[];
  private seedPart: (number | null)[];
  private myPart = 0;
  private myNonce = '';
  private commits = new Map<number, (string | null)[]>();
  private reveals = new Map<number, (Action[] | null)[]>();
  private myPlan = new Map<number, { actions: Action[]; nonce: string }>();
  private revealed = new Set<number>();
  private busy = false;
  /** Journal ordonné de TOUS les messages appliqués (les miens et ceux reçus) : permet de reprendre après un rechargement. */
  readonly journal: Envelope[] = [];
  private restoring = false;

  constructor(readonly me: PlayerId, private ids: string[] = CHARACTER_IDS, modeId: ModeId = '1v1') {
    this.mode = MODES[modeId];
    this.n = this.mode.players;
    this.nextRecv = Array(this.n).fill(0);
    this.seedCommit = Array(this.n).fill(null);
    this.seedPart = Array(this.n).fill(null);
  }

  /** Joueurs dont on attend encore un commit à ce tour (vivants et n'ayant pas abandonné). */
  private active(b: BattleState): PlayerId[] {
    const out: PlayerId[] = [];
    for (let p = 0; p < this.n; p++) {
      const ft = this.forfeitTurn.get(p);
      if (ft !== undefined && ft <= b.turn) continue;
      if (b.units.some((u) => u.owner === p && u.alive)) out.push(p);
    }
    return out;
  }

  // ---------- Émission / réception ----------
  private emit(msg: Msg): void {
    const env: Envelope = { from: this.me, n: this.sent.length, msg };
    this.sent.push(env);
    this.outbox.push(env);
    this.journal.push(env);
    this.apply(msg, this.me);
  }

  /** Reçoit une enveloppe de l'adversaire. Renvoie 'gap' si des messages manquent (demander une resynchro). */
  receive(env: Envelope): 'ok' | 'dup' | 'gap' | 'invalid' {
    if (env.from === this.me || !(env.from >= 0 && env.from < this.n)) return 'invalid';
    const exp = this.nextRecv[env.from];
    if (env.n < exp) return 'dup';
    if (env.n > exp) return 'gap';
    this.nextRecv[env.from] = exp + 1;
    this.journal.push(env);
    this.apply(env.msg, env.from);
    return 'ok';
  }

  drainOutbox(): Envelope[] {
    const o = this.outbox;
    this.outbox = [];
    return o;
  }

  /** Messages que le pair n'a pas encore reçus (reconnexion). */
  sentSince(n: number): Envelope[] {
    return this.sent.slice(n);
  }

  /** MODE TEST (entraînement hors ligne uniquement) : saute graine et draft et lance directement le combat. */
  devStart(teams: string[][], seed: number): void {
    this.seed = seed >>> 0;
    // Draft factice déjà terminé : l'interface lit les équipes dedans.
    const d = createDraft(hashSeed(`draft:${this.seed}`), this.ids, this.mode.id);
    d.phase = 'done'; d.picks = teams.map((x) => x.slice()); d.teams = teams.map((x) => x.slice()); d.offers = [];
    this.draft = d;
    this.battle = createBattle(teams, hashSeed(`battle:${this.seed}`), this.mode.teamOf);
    this.phase = 'battle';
    this.onChange?.();
  }

  // ---------- Actions du joueur local ----------
  start(): void {
    if (this.sent.length) return;
    this.myPart = (parseInt(randomHex(4), 16) >>> 0) || 1;
    this.myNonce = randomHex(8);
    this.emit({ t: 'seedCommit', h: sha256(`${this.myPart}:${this.myNonce}`), sk: this.mySkins });
  }

  pick(c: string): string | null {
    if (this.phase !== 'draft' || !this.draft) return 'Pas en phase de draft.';
    const probe = structuredClone(this.draft);
    const err = draftPick(probe, this.me, c);
    if (err) return err;
    this.emit({ t: 'pick', c });
    return null;
  }

  ban(c: string): string | null {
    if (this.phase !== 'draft' || !this.draft) return 'Pas en phase de draft.';
    const probe = structuredClone(this.draft);
    const err = draftBan(probe, this.me, c);
    if (err) return err;
    this.emit({ t: 'ban', c });
    return null;
  }

  /** Engage les actions du tour courant (puis les révèle automatiquement quand l'adversaire a aussi engagé). */
  submitActions(actions: Action[]): string | null {
    if (this.phase !== 'battle' || !this.battle) return 'Pas en combat.';
    const turn = this.battle.turn;
    if (this.myPlan.has(turn)) return 'Actions déjà envoyées.';
    const err = validateActions(this.battle, this.me, actions);
    if (err) return err;
    const nonce = randomHex(8);
    this.myPlan.set(turn, { actions, nonce });
    this.emit({ t: 'commit', turn, h: actionsHash(turn, actions, nonce), prev: hashState(this.battle) });
    return null;
  }

  forfeit(): void {
    if (this.phase === 'over') return;
    const turn = this.battle ? this.battle.turn + (this.myPlan.has(this.battle.turn) ? 1 : 0) : 0;
    this.emit({ t: 'forfeit', turn });
  }

  hasCommitted(): boolean {
    return !!this.battle && this.myPlan.has(this.battle.turn);
  }
  /** Tous les autres joueurs encore en jeu ont-ils engagé leurs actions ? */
  opponentCommitted(): boolean {
    if (!this.battle) return false;
    const c = this.commits.get(this.battle.turn);
    return this.active(this.battle).filter((p) => p !== this.me).every((p) => !!c && c[p] !== null);
  }
  /** Joueurs dont on attend encore l'engagement. */
  waitingFor(): PlayerId[] {
    if (!this.battle) return [];
    const c = this.commits.get(this.battle.turn);
    return this.active(this.battle).filter((p) => p !== this.me && (!c || c[p] === null));
  }

  // ---------- Application (identique chez les deux joueurs) ----------
  private fail(reason: string): void {
    this.fault = reason;
    this.onChange?.();
  }

  private apply(msg: Msg, from: PlayerId): void {
    if (this.fault) return;
    switch (msg.t) {
      case 'seedCommit': {
        if (this.phase !== 'seed' || this.seedCommit[from] !== null) return this.fail('Engagement de graine invalide.');
        this.seedCommit[from] = msg.h;
        if (from !== this.me) this.skinsOf[from] = cleanSkins(msg.sk);
        break;
      }
      case 'seedReveal': {
        if (this.phase !== 'seed' || this.seedCommit[from] === null || this.seedPart[from] !== null) return this.fail('Révélation de graine invalide.');
        if (sha256(`${msg.part}:${msg.nonce}`) !== this.seedCommit[from]) return this.fail('Triche détectée : la graine ne correspond pas à l’engagement.');
        this.seedPart[from] = msg.part >>> 0;
        if (this.seedPart.every((x) => x !== null)) {
          this.seed = hashSeed(this.seedPart.join(':'));
          this.draft = createDraft(hashSeed(`draft:${this.seed}`), this.ids, this.mode.id);
          this.phase = 'draft';
        }
        break;
      }
      case 'pick':
      case 'ban': {
        if (this.phase !== 'draft' || !this.draft) return this.fail('Message de draft hors phase.');
        const err = msg.t === 'pick' ? draftPick(this.draft, from, msg.c) : draftBan(this.draft, from, msg.c);
        if (err) return this.fail(`Action de draft invalide de J${from + 1} : ${err}`);
        if (this.draft.phase === 'done' && this.draft.teams) {
          this.battle = createBattle(this.draft.teams, hashSeed(`battle:${this.seed}`), this.mode.teamOf);
          this.phase = 'battle';
        }
        break;
      }
      case 'commit': {
        if (this.phase !== 'battle' || !this.battle) return this.fail('Commit hors combat.');
        if (msg.turn < this.battle.turn && this.n > 2) break; // retardataire (joueur éliminé ou parti)
        if (msg.turn !== this.battle.turn) return this.fail('Commit pour un mauvais tour.');
        const c = this.commits.get(msg.turn) ?? Array(this.n).fill(null);
        if (c[from] !== null) return this.fail('Double commit.');
        if (msg.prev !== hashState(this.battle)) return this.fail('DÉSYNCHRONISATION : les états de partie diffèrent (triche ou bug).');
        c[from] = msg.h;
        this.commits.set(msg.turn, c);
        break;
      }
      case 'reveal': {
        if (this.phase !== 'battle' || !this.battle) return this.fail('Reveal hors combat.');
        if (msg.turn < this.battle.turn && this.n > 2 && !this.commits.get(msg.turn)?.[from]) break;
        const c = this.commits.get(msg.turn);
        if (!c || c[from] === null) return this.fail('Reveal sans commit.');
        if (actionsHash(msg.turn, msg.actions, msg.nonce) !== c[from]) return this.fail(`Triche détectée : les actions de J${from + 1} ne correspondent pas à son engagement.`);
        const r = this.reveals.get(msg.turn) ?? Array(this.n).fill(null);
        if (r[from] !== null) return this.fail('Double reveal.');
        r[from] = msg.actions;
        this.reveals.set(msg.turn, r);
        if (from === this.me) this.revealed.add(msg.turn);
        break;
      }
      case 'forfeit': {
        if (this.n === 2 || !this.battle) {
          this.forfeited = from;
          this.phase = 'over';
        } else if (this.phase === 'battle' && !this.forfeitTurn.has(from)) {
          this.forfeitTurn.set(from, Math.max(this.battle.turn, Number(msg.turn) || 0));
        }
        break;
      }
      default:
        return this.fail('Message inconnu.');
    }
    this.progress();
    this.onChange?.();
  }

  /** Révélations automatiques et résolution de tour. */
  private progress(): void {
    if (this.busy) return;
    this.busy = true;
    try {
      // Révélation de graine dès que les deux engagements sont connus.
      if (!this.restoring && this.phase === 'seed' && this.seedCommit.every((x) => x) && this.seedPart[this.me] === null && !this.fault) {
        this.emit({ t: 'seedReveal', part: this.myPart, nonce: this.myNonce });
      }
      // Combat : révélation puis résolution.
      while (this.phase === 'battle' && this.battle && !this.fault) {
        const turn = this.battle.turn;
        const act = this.active(this.battle);
        const c = this.commits.get(turn);
        if (!this.restoring && c && act.every((p) => c[p]) && this.myPlan.has(turn) && !this.revealed.has(turn)) {
          this.revealed.add(turn);
          const plan = this.myPlan.get(turn)!;
          this.emit({ t: 'reveal', turn, actions: plan.actions, nonce: plan.nonce });
        }
        const r = this.reveals.get(turn);
        if (!r || !act.every((p) => r[p])) break;
        for (const p of act) {
          const err = validateActions(this.battle, p, r[p]!);
          if (err) return this.fail(`Actions invalides de J${p + 1} : ${err}`);
        }
        this.prevBattle = this.battle;
        let cur = this.battle;
        // Joueurs ayant abandonné : leurs unités sont éliminées avant la résolution (déterministe chez tous).
        const gone = [...this.forfeitTurn].filter(([p, ft]) => ft <= turn && cur.units.some((u) => u.owner === p && u.alive)).map(([p]) => p).sort((a, b) => a - b);
        if (gone.length) {
          cur = structuredClone(cur);
          for (const p of gone) eliminatePlayer(cur, p);
        }
        this.battle = cur.winner !== null ? cur : resolveTurn(cur, act.flatMap((p) => r[p]!));
        this.lastEvents = this.battle.events;
        this.resolved += 1;
        this.myPlan.delete(turn);
        if (this.battle.winner !== null) this.phase = 'over';
      }
    } finally {
      this.busy = false;
    }
  }

  /** Rejoue des enveloppes reçues (reconnexion). */
  replay(envs: Envelope[]): void {
    for (const e of envs) this.receive(e);
  }

  /** Secrets locaux à conserver pour pouvoir révéler après un rechargement de page. */
  exportSecrets(): { part: number; nonce: string; plans: [number, { actions: Action[]; nonce: string }][] } {
    return { part: this.myPart, nonce: this.myNonce, plans: [...this.myPlan] };
  }

  /** Reconstruit la partie depuis le journal sauvegardé. */
  restore(saved: { journal: Envelope[]; secrets: ReturnType<GameCore['exportSecrets']> }): void {
    this.myPart = saved.secrets.part;
    this.myNonce = saved.secrets.nonce;
    this.restoring = true;
    // Les plans sont rechargés avant le rejeu pour que la résolution soit identique.
    for (const [t, p] of saved.secrets.plans) this.myPlan.set(t, p);
    for (const e of saved.journal) {
      if (e.from === this.me) {
        this.sent.push(e);
        this.journal.push(e);
        this.apply(e.msg, this.me);
      } else this.receive(e);
    }
    this.restoring = false;
    this.progress();
  }
}
