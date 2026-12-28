import { canAct, enemiesOf, getAvailableSkills, getChar, nextRand, spellReady } from '../engine';
import type { Action, BattleState, PlayerId } from '../engine';

/**
 * IA simple : choisit parmi les compétences disponibles avec une pondération
 * (ultimes préférés, cibles faibles préférées). Utilise le RNG de l'état fourni
 * sur une COPIE du holder pour ne pas perturber la partie.
 */
export function chooseActions(state: BattleState, player: PlayerId, rng: { rng: number }): Action[] {
  const acts: Action[] = [];
  for (const u of state.units) {
    if (u.owner !== player || !canAct(u)) continue;
    const skills = getAvailableSkills(state, u);
    if (!skills.length) continue;
    const weights = skills.map((s) => (s.slot === 'ex' ? 3 : s.slot === 's3' ? 1.6 : s.kind === 'evade' ? 0.6 : 1));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = nextRand(rng) * total;
    let pick = skills[0];
    for (let i = 0; i < skills.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        pick = skills[i];
        break;
      }
    }
    const foes = enemiesOf(state, u);
    // Préfère l'ennemi le plus abîmé (60 %), sinon au hasard.
    let target = foes[Math.floor(nextRand(rng) * foes.length)];
    if (nextRand(rng) < 0.6) target = [...foes].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    const spells = (getChar(u.charId).spells ?? []).filter((sp) => spellReady(u, sp.id) && nextRand(rng) < 0.5).map((sp) => sp.id);
    acts.push({ unit: u.uid, skillId: pick.id, target: pick.target === 'single' ? target?.uid ?? null : null, ...(spells.length ? { spells } : {}) });
  }
  return acts;
}
