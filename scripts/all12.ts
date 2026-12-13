import { ALL_CHARACTERS, CHARACTER_IDS } from '../src/data';
import { createBattle, resolveTurn } from '../src/engine';
import { chooseActions } from '../src/ai/ai';
console.log(CHARACTER_IDS.join(','));
let errors = 0, games = 0, turns = 0;
const errs = new Map<string, string>();
for (const a of CHARACTER_IDS) for (const b of CHARACTER_IDS) for (let seed = 1; seed <= 6; seed++) {
  try {
    let s = createBattle([[a, b], [b, a]], seed * 7919);
    const rng = { rng: seed };
    let n = 0;
    while (s.winner === null && n++ < 80) s = resolveTurn(s, [...chooseActions(s, 0, rng), ...chooseActions(s, 1, rng)]);
    games++; turns += s.turn;
  } catch (e) { errors++; errs.set(`${a}/${b}`, String((e as Error).stack).split('\n').slice(0, 3).join(' | ')); }
}
console.log({ games, errors, avgTurns: (turns / games).toFixed(1) });
for (const [k, v] of [...errs].slice(0, 8)) console.log(k, v);
