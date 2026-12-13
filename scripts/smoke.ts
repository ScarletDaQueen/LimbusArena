import '../src/data';
import { createBattle, resolveTurn } from '../src/engine';
import { chooseActions } from '../src/ai/ai';

const s0 = createBattle([['sonic', 'sonic'], ['sonic', 'sonic']], 12345);
let s = s0;
const rng = { rng: 99 };
let n = 0;
while (s.winner === null && n < 60) {
  const a = [...chooseActions(s, 0, rng), ...chooseActions(s, 1, rng)];
  s = resolveTurn(s, a);
  n++;
}
console.log('tours', s.turn, 'vainqueur', s.winner);
console.log(s.units.map((u) => `${u.uid} hp=${u.hp} sp=${u.sp} em=${u.res.emeralds}`).join(' | '));
console.log(s.history.slice(-25).map((e) => e.text).join('\n'));
