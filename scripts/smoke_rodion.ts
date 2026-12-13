import '../src/engine';
import { registerCharacter } from '../src/engine/registry';
import { sonic } from '../src/data/characters/sonic';
import { rodion } from '../src/data/characters/rodion';
import { createBattle, resolveTurn } from '../src/engine';
import { chooseActions } from '../src/ai/ai';
registerCharacter(sonic);
registerCharacter(rodion);
const wins = [0, 0, 0];
const used = new Map<string, number>();
let turns = 0;
const N = 200;
for (let g = 0; g < N; g++) {
  let s = createBattle([['rodion', 'rodion'], ['sonic', 'sonic']], 1000 + g);
  const rng = { rng: 7 + g };
  let n = 0;
  while (s.winner === null && n < 80) {
    const a = [...chooseActions(s, 0, rng), ...chooseActions(s, 1, rng)];
    for (const x of a) used.set(x.skillId, (used.get(x.skillId) ?? 0) + 1);
    s = resolveTurn(s, a);
    for (const u of s.units) {
      if (u.sp < -45 || u.sp > 45 || Number.isNaN(u.hp)) throw new Error('état invalide ' + JSON.stringify(u));
    }
    n++;
  }
  turns += s.turn;
  wins[s.winner === 'draw' ? 2 : (s.winner as number)]++;
}
console.log('rodion (J1) vs sonic (J2) — victoires:', wins, 'tours moy:', (turns / N).toFixed(1));
console.log([...used.entries()].map(([k, v]) => k + '=' + v).join(' '));
