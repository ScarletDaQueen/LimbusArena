import '../src/data';
import { createBattle, resolveTurn } from '../src/engine';
import { chooseActions } from '../src/ai/ai';
let s = createBattle([['sonic', 'sonic'], ['sonic', 'sonic']], 12345);
const rng = { rng: 99 };
for (let n = 0; n < 6; n++) {
  s = resolveTurn(s, [...chooseActions(s, 0, rng), ...chooseActions(s, 1, rng)]);
  console.log('--- after turn', s.turn, 'winner', s.winner);
  console.log(s.events.map((e) => e.text).join('\n'));
}
