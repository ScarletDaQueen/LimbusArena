import { CONFIG } from './config';
import {
  buildRuntime, canAct, checkDeath, defOf, enemiesOf, executeAttack, getAvailableSkills, getSkillDef, makeCtx,
  pushEvent, resolveClash, resolveDodge, unitById, addStatusRaw,
} from './combat';
import { nextRand, randInt, shuffle } from './rng';
import { getStatusDef, allStatusDefs } from './registry';
import type { Action, BattleState, PlayerId, SkillRuntime, Unit } from './types';
import { SINS } from './types';

// =====================================================================
//  DÉROULEMENT D'UNE PARTIE : création, début de tour, résolution, fin de tour.
//  Entièrement déterministe : (état, actions) -> nouvel état.
// =====================================================================

const emptySinCount = (): Record<(typeof SINS)[number], number> =>
  Object.fromEntries(SINS.map((s) => [s, 0])) as Record<(typeof SINS)[number], number>;

/** Toute esquive (kind 'evade') fonctionne comme Precognition : sa pièce est relancée contre chaque pièce adverse. */
const isDodge = (d: { dodge?: boolean; kind: string }): boolean => !!d.dodge || d.kind === 'evade';

export function createBattle(teams: string[][], seed: number, teamOfIn?: number[]): BattleState {
  const units: Unit[] = [];
  const teamOf = teamOfIn ?? teams.map((_, i) => i);
  teams.forEach((chars, owner) => {
    chars.forEach((charId, slot) => {
      const d = defOfId(charId);
      const res: Record<string, number> = {};
      for (const r of d.resources) res[r.key] = r.initial;
      units.push({
        uid: `p${owner}-${slot}`, charId, owner, team: teamOf[owner], slot, hp: d.hp, maxHp: d.hp, sp: d.startSp ?? 0, alive: true,
        staggered: false, staggerLeft: 0, staggerBroken: [], thresholdBonus: 0, statuses: {}, pending: {}, res,
        flags: {}, speed: 0, deck: [], hand: [], lastSkill: null, usedThisTurn: false, invulnerable: false,
        stats: { dealt: 0, taken: 0, clashWon: 0, clashLost: 0 },
      });
    });
  });
  const s: BattleState = {
    turn: 0, rng: seed >>> 0, units, winner: null, events: [], history: [],
    teams: [...new Set(teamOf)].map(() => ({ chainSin: null, chainLen: 0, sinCount: emptySinCount() })),
    teamOf,
  };
  for (const u of units) defOf(u).hooks?.onBattleStart?.(makeCtx(s, u));
  startTurn(s);
  return s;
}

import { getChar } from './registry';
const defOfId = getChar;

/** Pioche la main du tour : 2 cartes (S1/S2/S3), de tiers différents quand c'est possible.
 *  Deck = 4 S1 + 2 S2 + 2 S3 mélangés, reconstitué quand il est vide (un cycle = 4 tours). */
export function drawCard(s: BattleState, u: Unit): void {
  const D = CONFIG.SKILL_DECK;
  u.hand = [];
  if (!D.enabled) return;
  const refill = () => {
    const cards = [...Array(D.s1).fill('s1'), ...Array(D.s2).fill('s2'), ...Array(D.s3).fill('s3')] as string[];
    u.deck = shuffle(s, cards);
  };
  // Une carte n'est tirée que si une compétence de ce niveau est jouable (coût en ressource payable, condition remplie) :
  // sinon la main afficherait un S3 que le joueur ne peut pas lancer, et la compétence semblerait « invisible ».
  const usable = (tier: string): boolean => defOf(u).skills.some((sk) => sk.slot === tier
    && (!sk.available || sk.available(u, s))
    && (!sk.cost || (u.res[sk.cost.res] ?? 0) >= sk.cost.amount));
  for (let k = 0; k < D.handSize; k++) {
    if (u.deck.length === 0) refill();
    let idx = 0;
    const pickable = (c: string) => !u.hand.includes(c) && usable(c);
    let found = u.deck.findIndex(pickable);
    if (found < 0) { // aucune carte jouable dans la pioche restante : y remélanger un jeu complet pour en retrouver une
      const rest = u.deck.slice(); refill(); u.deck = rest.concat(u.deck); found = u.deck.findIndex(pickable);
    }
    if (found >= 0) idx = found;
    else if (k > 0) {
      const other = u.deck.findIndex((c) => !u.hand.includes(c));
      if (other >= 0) idx = other;
    }
    u.hand.push(u.deck.splice(idx, 1)[0]);
  }
}

/** Début de tour : fusion des effets « prochain tour », hooks, tirage de Speed. */
export function startTurn(s: BattleState): void {
  s.turn += 1;
  pushEvent(s, 'turn', `─── TOUR ${s.turn} ───`, { turn: s.turn });
  s.teams.forEach((t) => (t.sinCount = emptySinCount()));
  for (const u of s.units) {
    if (!u.alive) continue;
    u.invulnerable = false;
    u.usedThisTurn = false;
    for (const id of Object.keys(u.pending)) {
      const p = u.pending[id];
      addStatusRaw(s, u, id, p.potency, p.count, { silent: true });
    }
    u.pending = {};
  }
  for (const u of s.units) {
    if (!u.alive) continue;
    defOf(u).hooks?.onTurnStart?.(makeCtx(s, u));
    for (const id of Object.keys(u.statuses)) {
      const st = u.statuses[id];
      getStatusDef(id)?.onTurnStart?.(makeCtx(s, u), u, st);
    }
  }
  // Deck de compétences : une carte par unité et par tour (deck mélangé de 8 cartes, rempli quand il est vide).
  for (const u of s.units) {
    if (!u.alive) continue;
    drawCard(s, u);
  }
  // Vitesse : tirage + Haste - Bind, puis éventuel override (Super Sonic).
  for (const u of s.units) {
    if (!u.alive) continue;
    const d = defOf(u);
    const base = randInt(s, d.speed[0], d.speed[1]);
    const haste = u.statuses['haste']?.potency ?? 0;
    const bind = u.statuses['bind']?.potency ?? 0;
    let sp = Math.max(CONFIG.SPEED_MIN, base + haste - bind);
    const ov = d.hooks?.speedOverride?.(u, s);
    if (ov !== null && ov !== undefined) sp = ov;
    u.speed = sp;
    pushEvent(s, 'speed', `${d.name} : Speed ${sp}${haste ? ` (Haste +${haste})` : ''}${bind ? ` (Bind -${bind})` : ''}`, { uid: u.uid, speed: sp, base, haste, bind });
  }
}

// ---------------------------------------------------------------------
//  Validation des actions (côté joueur ET côté adversaire / hôte)
// ---------------------------------------------------------------------
export function validateAction(s: BattleState, player: PlayerId, a: Action): string | null {
  if (s.winner !== null) return 'Partie terminée.';
  const u = s.units.find((x) => x.uid === a.unit);
  if (!u) return 'Unité inconnue.';
  if (u.owner !== player) return "Cette unité ne t'appartient pas.";
  if (!canAct(u)) return 'Cette unité ne peut pas agir.';
  const avail = getAvailableSkills(s, u);
  const sk = avail.find((x) => x.id === a.skillId);
  if (!sk) return "Compétence indisponible.";
  if (sk.target === 'single') {
    const t = s.units.find((x) => x.uid === a.target);
    const allyOk = !!sk.allyChoice && !!t && t.team === u.team && t.uid !== u.uid;
    if (!t || !t.alive || (t.team === u.team && !allyOk)) return 'Cible invalide.';
  }
  if (a.spells?.length) {
    if (new Set(a.spells).size !== a.spells.length) return 'Sort utilisé deux fois.';
    for (const id of a.spells) if (!spellReady(u, id)) return 'Sort indisponible.';
  }
  return null;
}

/** Le sort existe pour cette unité et son temps de recharge est écoulé. */
export function spellReady(u: Unit, id: string): boolean {
  const sp = defOf(u).spells?.find((x) => x.id === id);
  return !!sp && (Number(u.flags['cd_' + id] ?? 0) <= 0) && (!sp.available || sp.available(u));
}

export function validateActions(s: BattleState, player: PlayerId, actions: Action[]): string | null {
  const seen = new Set<string>();
  for (const a of actions) {
    if (seen.has(a.unit)) return 'Unité utilisée deux fois.';
    seen.add(a.unit);
    const err = validateAction(s, player, a);
    if (err) return err;
  }
  return null;
}

/** Actions manquantes : première compétence disponible, première cible vivante. */
export function fillMissing(s: BattleState, player: PlayerId, actions: Action[]): Action[] {
  const out = actions.slice();
  for (const u of s.units) {
    if (u.owner !== player || !canAct(u) || out.some((a) => a.unit === u.uid)) continue;
    const sk = getAvailableSkills(s, u)[0];
    if (!sk) continue;
    const t = enemiesOf(s, u)[0];
    out.push({ unit: u.uid, skillId: sk.id, target: sk.target === 'single' ? t?.uid ?? null : null });
  }
  return out;
}

// ---------------------------------------------------------------------
//  Résolution d'un tour
// ---------------------------------------------------------------------
export function resolveTurn(prev: BattleState, actions: Action[]): BattleState {
  const s = structuredClone(prev) as BattleState;
  s.events = [];
  if (s.winner !== null) return s;

  const plans = new Map<string, Action>();
  for (const a of actions) {
    const u = s.units.find((x) => x.uid === a.unit);
    if (u && canAct(u)) plans.set(a.unit, a);
  }
  for (const p of s.teamOf.map((_, i) => i)) {
    for (const a of fillMissing(s, p, [...plans.values()].filter((x) => unitById(s, x.unit).owner === p))) {
      if (!plans.has(a.unit)) plans.set(a.unit, a);
    }
  }

  // Sorts manuels : gratuits, appliqués avant la résolution du tour.
  for (const a of plans.values()) {
    const u = unitById(s, a.unit);
    for (const id of a.spells ?? []) {
      const sp = defOf(u).spells?.find((x) => x.id === id);
      if (!sp || !u.alive || !spellReady(u, id)) continue;
      u.flags['cd_' + id] = sp.cooldown;
      pushEvent(s, 'info', `${defOf(u).name} active le sort ${sp.name} !`, { uid: u.uid, spell: id });
      sp.use(makeCtx(s, u));
    }
    // Un sort peut changer de forme : si la compétence choisie n'est plus disponible, on prend sa version
    // de la nouvelle forme (même emplacement), avec une cible valide.
    if (a.spells?.length && u.alive) {
      const avail = getAvailableSkills(s, u);
      if (!avail.some((x) => x.id === a.skillId)) {
        const old = getSkillDef(u, a.skillId);
        const nw = avail.find((x) => x.replaces === a.skillId) ?? avail.find((x) => x.slot === old.slot) ?? avail[0];
        if (nw) {
          const t = nw.target === 'single' && !(a.target && s.units.some((x) => x.uid === a.target && x.alive && x.team !== u.team)) ? enemiesOf(s, u)[0]?.uid ?? null : a.target;
          plans.set(a.unit, { ...a, skillId: nw.id, target: nw.target === 'self' ? null : t });
          pushEvent(s, 'info', `${defOf(u).name} : ${old.name} devient ${nw.name}.`, { uid: u.uid });
        }
      }
    }
  }

  const done = new Set<string>();
  const rts = new Map<string, SkillRuntime>();
  const evades = new Map<string, SkillRuntime>();

  // Ordre : Speed décroissante, égalités tranchées au hasard (déterministe).
  const order = s.units
    .filter((u) => u.alive && canAct(u) && plans.has(u.uid))
    .map((u) => ({ u, k: u.speed + nextRand(s) * 0.5 + (getSkillDef(u, plans.get(u.uid)!.skillId).priority ? 1000 : 0) }))
    .sort((a, b) => b.k - a.k)
    .map((x) => x.u);

  // « Combat Start » : les défenses (esquives) sont mises en place avant les attaques.
  for (const u of order) {
    const def = getSkillDef(u, plans.get(u.uid)!.skillId);
    if (def.kind === 'evade') {
      const rt = buildRuntime(s, u, def, null);
      evades.set(u.uid, rt);
    }
  }

  const teamsAlive = () => new Set(s.units.filter((u) => u.alive).map((u) => u.team)).size;

  for (const u of order) {
    if (teamsAlive() < 2) break;
    runUnit(u.uid);
  }

  function resolveTarget(u: Unit, plan: Action, targetKind: 'single' | 'all' | 'self', allyChoice = false): Unit | null {
    if (targetKind === 'self') return null;
    if (allyChoice && plan.target) {
      const al = s.units.find((x) => x.uid === plan.target);
      if (al && al.alive && al.team === u.team && al.uid !== u.uid) return al;
    }
    let t = plan.target ? s.units.find((x) => x.uid === plan.target) ?? null : null;
    if (!t || !t.alive || t.team === u.team) t = enemiesOf(s, u)[0] ?? null;
    if (targetKind === 'single' && t) {
      // Aggro : redirige les attaques à cible unique.
      const agg = enemiesOf(s, u).find((e) => (e.statuses['aggro']?.potency ?? 0) > 0);
      if (agg && agg.uid !== t.uid) {
        pushEvent(s, 'info', `AGGRO : l'attaque de ${defOf(u).name} est redirigée vers ${defOf(agg).name}.`, { uid: agg.uid });
        if (t.team === agg.team && t.uid !== agg.uid) agg.flags['cv_' + u.uid] = 1; // couverture : Kiwi sait qui elle protège
        t = agg;
      }
    }
    return t;
  }

  function runUnit(uid: string): void {
    const u = unitById(s, uid);
    if (!u.alive || done.has(uid)) return;
    const plan = plans.get(uid)!;
    const def = getSkillDef(u, plan.skillId);
    if (u.staggered) {
      // Staggered avant d'avoir agi : la compétence est perdue (et on le dit, pour que ça ne ressemble pas à un bug).
      if (def.kind !== 'evade') pushEvent(s, 'info', `${defOf(u).name} est en Stagger avant d'avoir agi : ${def.name} est annulée.`, { uid: u.uid, cancelled: def.id });
      return;
    }
    if (def.kind === 'evade') return;
    done.add(uid);
    const target = resolveTarget(u, plan, def.target, !!def.allyChoice);
    const rt = rts.get(uid) ?? buildRuntime(s, u, def, target);
    rts.set(uid, rt);
    if (def.target === 'self' || (!target && def.target !== 'all') || (def.allyChoice && target && target.team === u.team)) {
      def.afterAttack?.(makeCtx(s, u, { sk: rt, attacking: true }), rt);
      return;
    }
    const mainTarget = target ?? enemiesOf(s, u)[0];
    attackFlow(u, rt, mainTarget);
    // Assist Attack : les alliés dotés du hook enchaînent derrière cette attaque.
    for (const al of s.units) {
      if (al.uid === u.uid || al.team !== u.team || !al.alive || al.staggered) continue;
      const h = defOf(al).hooks?.onAllyAttack;
      if (h && mainTarget && mainTarget.alive) h(makeCtx(s, al, { target: mainTarget, sk: rt }), u, rt);
    }
  }

  function attackFlow(A: Unit, rt: SkillRuntime, main: Unit | undefined): void {
    if (!main) return;
    // « Pris pour cible » : les défenseurs ennemis réagissent AVANT le clash (ex. la Calamité de Wonder of U).
    if (rt.def.kind === 'attack' && rt.def.target !== 'self') {
      const hit = [main, ...(rt.hitsAll ? enemiesOf(s, A).filter((e) => e.uid !== main.uid) : [])];
      for (const t of hit) {
        const h = defOf(t).hooks?.onTargeted;
        if (h && t.alive && A.alive && t.team !== A.team) h(makeCtx(s, t, { target: A, attacker: A, sk: rt }), A, rt);
      }
      if (!A.alive || rt.cancelled) {
        if (A.alive) pushEvent(s, 'info', `${defOf(A).name} : l'attaque ${rt.def.name} est ANNULÉE !`, { uid: A.uid, cancelled: true });
        return;
      }
    }
    const full = rt.coins.slice();
    const others = rt.hitsAll ? enemiesOf(s, A).filter((e) => e.uid !== main.uid) : [];
    let attackMain = true;
    let attackCoins = full;
    // Unbreakable du perdant du clash : elles attaquent APRÈS avoir été touchées (Coin Power figé à 1).
    let followUp: (() => void) | null = null;
    // Compétence de zone : les effets « après l'attaque » (épuisement, Stagger…) ne s'appliquent qu'après la dernière cible.
    const deferAfter = rt.hitsAll && others.length > 0;
    if (deferAfter) rt.temp['deferAfter'] = 1;

    if (!rt.def.unclashable && main.alive) {
      let ev = evades.get(main.uid);
      const dplan = plans.get(main.uid);
      if (!ev && main.alive && !main.staggered) {
        // Esquive passive (ex. Eye of Precognition de Rodion) : sans clash possible, elle s'active d'office ; si l'unité clashe, elle ne s'active qu'APRÈS avoir perdu le clash (voir plus bas).
        const autoId = defOf(main).hooks?.autoEvade?.(s, main);
        const dd = dplan && canAct(main) && !done.has(main.uid) ? getSkillDef(main, dplan.skillId) : null;
        const canClashBack = !!dd && dd.kind === 'attack' && !dd.unclashable && dd.target !== 'self';
        if (autoId && !canClashBack) {
          ev = buildRuntime(s, main, getSkillDef(main, autoId), null);
          evades.set(main.uid, ev);
          pushEvent(s, 'info', `${defOf(main).name} : Precognition se déclenche automatiquement !`, { uid: main.uid, autoEvade: true });
        }
      }
      if (ev) {
        const r = (isDodge(ev.def) ? resolveDodge : resolveClash)(s, { u: A, rt }, { u: main, rt: ev });
        if (ev.coins.length === 0 || r.winner === 'a') {
          evades.delete(main.uid);
          done.add(main.uid);
        }
        if (r.winner === 'b') {
          pushEvent(s, 'info', `${defOf(main).name} ESQUIVE ${rt.def.name} !`, { uid: main.uid, evade: true });
          attackMain = false;
          // l'esquive peut déclencher des effets (contre) via onClashWin déjà appelé
        } else if (r.winner === 'a') attackCoins = rt.coins.slice();
        else attackMain = false;
      } else if (dplan && main.alive && !main.staggered && canAct(main) && !done.has(main.uid)) {
        const ddef = getSkillDef(main, dplan.skillId);
        if (ddef.kind === 'attack' && !ddef.unclashable && ddef.target !== 'self') {
          const drt = rts.get(main.uid) ?? buildRuntime(s, main, ddef, A);
          rts.set(main.uid, drt);
          done.add(main.uid);
          const r = resolveClash(s, { u: A, rt }, { u: main, rt: drt });
          if (r.winner === 'b') {
            // Le défenseur gagne : il frappe l'attaquant avec ses pièces restantes.
            executeAttack(s, main, drt, A, drt.coins);
            attackMain = false;
            if (rt.coins.length > 0 && rt.def.kind === 'attack') followUp = () => { if (A.alive && !A.staggered && main.alive) executeAttack(s, A, rt, main, rt.coins.slice()); };
          } else if (r.winner === 'a') {
            attackCoins = rt.coins.slice();
            // Clash perdu : l'esquive passive (Precognition) se déclenche alors contre les pièces restantes.
            const autoId = main.alive && !main.staggered ? defOf(main).hooks?.autoEvade?.(s, main) : undefined;
            if (autoId && rt.coins.length > 0) {
              const ev2 = buildRuntime(s, main, getSkillDef(main, autoId), null);
              pushEvent(s, 'info', `${defOf(main).name} perd le clash : Precognition se déclenche !`, { uid: main.uid, autoEvade: true });
              const r2 = (isDodge(ev2.def) ? resolveDodge : resolveClash)(s, { u: A, rt }, { u: main, rt: ev2 });
              if (r2.winner === 'b') { pushEvent(s, 'info', `${defOf(main).name} ESQUIVE ${rt.def.name} !`, { uid: main.uid, evade: true }); attackMain = false; }
              else if (r2.winner === 'a') attackCoins = rt.coins.slice();
              else attackMain = false;
            }
            if (drt.coins.length > 0 && drt.def.kind === 'attack') followUp = () => { if (main.alive && !main.staggered && A.alive) executeAttack(s, main, drt, A, drt.coins.slice()); };
          } else attackMain = false;
        }
      }
    }
    if (attackMain && main.alive) executeAttack(s, A, rt, main, attackCoins);
    followUp?.();
    for (const o of others) if (o.alive && A.alive) executeAttack(s, A, rt, o, full);
    if (deferAfter && rt.temp['deferAfter']) {
      rt.temp['deferAfter'] = 0;
      if (A.alive) rt.def.afterAttack?.(makeCtx(s, A, { target: main, sk: rt, attacking: true }), rt);
    }
  }

  endTurn(s);
  if (s.winner === null) startTurn(s);
  return s;
}

// ---------------------------------------------------------------------
//  Fin de tour
// ---------------------------------------------------------------------
/** Élimine toutes les unités d'un joueur (abandon en partie à plusieurs). */
export function eliminatePlayer(s: BattleState, player: PlayerId): void {
  for (const u of s.units) {
    if (u.owner !== player || !u.alive) continue;
    u.hp = 0; u.alive = false; u.staggered = false;
    pushEvent(s, 'death', `${defOf(u).name} quitte la partie (abandon).`, { uid: u.uid });
  }
  checkWinner(s);
}

export function checkWinner(s: BattleState): void {
  if (s.winner !== null) return;
  const alive = [...new Set(s.units.filter((u) => u.alive).map((u) => u.team))];
  if (alive.length > 1) return;
  s.winner = alive.length === 1 ? alive[0] : 'draw';
  pushEvent(s, 'win', s.winner === 'draw' ? 'ÉGALITÉ !' : `${s.teamOf.filter((t) => t === s.winner).length > 1 ? 'ÉQUIPE' : 'JOUEUR'} ${s.winner + 1} REMPORTE LA PARTIE !`, { winner: s.winner });
}

export function endTurn(s: BattleState): void {
  const priority = ['burn', 'tremor'];
  for (const u of s.units) {
    if (!u.alive) continue;
    const ids = Object.keys(u.statuses).sort((a, b) => priority.indexOf(b) - priority.indexOf(a));
    for (const id of ids) {
      const st = u.statuses[id];
      if (!st || !u.alive) continue;
      getStatusDef(id)?.onTurnEnd?.(makeCtx(s, u), u, st);
    }
    if (u.alive) defOf(u).hooks?.onTurnEnd?.(makeCtx(s, u));
  }
  for (const u of s.units) {
    if (!u.alive) continue;
    for (const id of Object.keys(u.statuses)) {
      if (getStatusDef(id)?.oneTurn) delete u.statuses[id];
    }
    u.thresholdBonus = 0;
    u.invulnerable = false;
    delete u.flags['scorch'];
    if (u.staggered) {
      u.staggerLeft -= 1;
      if (u.staggerLeft <= 0) {
        u.staggered = false;
        u.staggerLeft = 0;
        pushEvent(s, 'stagger', `${defOf(u).name} se remet du Stagger.`, { uid: u.uid, recover: true });
      }
    }
  }
  // Mort subite : évite les parties infinies.
  if (s.turn >= CONFIG.SUDDEN_DEATH_TURN) {
    for (const u of s.units) {
      if (!u.alive) continue;
      const d = Math.ceil(u.maxHp * CONFIG.SUDDEN_DEATH_PCT);
      u.hp = Math.max(0, u.hp - d);
      pushEvent(s, 'damage', `MORT SUBITE : ${defOf(u).name} perd ${d} PV.`, { uid: u.uid, amount: d, hp: u.hp });
      checkDeath(s, u, null);
    }
  }
  checkWinner(s);
  if (s.winner === null && s.turn >= CONFIG.MAX_TURNS) {
    const hp = s.teams.map((_, tm) => s.units.filter((u) => u.team === tm).reduce((a, u) => a + u.hp, 0));
    const best = Math.max(...hp);
    const top = hp.map((h, i) => (h === best ? i : -1)).filter((i) => i >= 0);
    s.winner = top.length === 1 ? top[0] : 'draw';
    pushEvent(s, 'win', 'Limite de tours atteinte : victoire aux PV restants.', { winner: s.winner });
  }
}

/** Liste des statuts connus (pour l'UI). */
export const listStatusDefs = allStatusDefs;
