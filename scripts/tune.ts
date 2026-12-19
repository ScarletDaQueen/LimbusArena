import { ALL_CHARACTERS, BALANCE, applyBalance } from '../src/data';
import { createBattle, resolveTurn } from '../src/engine';
import { chooseActions } from '../src/ai/ai';

// Réglage automatique : ajuste hp/dmg de chaque personnage pour rapprocher son taux de victoire de 50 %
// dans des parties 2v2 aléatoires. Usage : npm run tune -- [itérations] [parties par itération]
const ITER = Number(process.argv[2] ?? 8), GAMES = Number(process.argv[3] ?? 4000);
const ids = ALL_CHARACTERS.map((c) => c.id);
let seed = 100000;
const rnd = (n: number) => Math.floor(Math.random() * n);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
function play(A: string[], B: string[]): number | 'draw' {
  let s = createBattle([A, B], seed++);
  const rng = { rng: seed * 31 };
  let n = 0;
  while (s.winner === null && n++ < 100) s = resolveTurn(s, [...chooseActions(s, 0, rng), ...chooseActions(s, 1, rng)]);
  return s.winner ?? 'draw';
}
for (let it = 0; it < ITER; it++) {
  const w: Record<string, number> = {}, g: Record<string, number> = {};
  ids.forEach((i) => { w[i] = 0; g[i] = 0; });
  for (let k = 0; k < GAMES; k++) {
    const pool = ids.slice();
    const pick = () => pool.splice(rnd(pool.length), 1)[0];
    const A = [pick(), pick()], B = [pick(), pick()];
    const r = play(A, B);
    [...A, ...B].forEach((c) => g[c]++);
    if (r !== 'draw') (r === 0 ? A : B).forEach((c) => w[c]++);
  }
  const wr = ids.map((i) => w[i] / g[i]);
  const spread = Math.max(...wr) - Math.min(...wr);
  console.log(`it ${it}: ` + ids.map((i, x) => `${i}=${(wr[x] * 100).toFixed(0)}`).join(' ') + `  (écart ${(spread * 100).toFixed(0)} pts)`);
  ids.forEach((i, x) => {
    if (i === 'megumin') return; // Megumin figée (nerf manuel)
    const goal = 0.5 + (i === 'surtr' || i === 'honglu' ? 0.07 : 0); // Surtr et Hong Lu volontairement buffés
    const f = clamp(1 + 1.4 * (goal - wr[x]), 0.85, 1.18);
    BALANCE[i].dmg = clamp(BALANCE[i].dmg * f, 0.4, 2.5);
    BALANCE[i].hp = clamp(BALANCE[i].hp * Math.sqrt(f), 0.6, 1.8);
  });
  applyBalance(ALL_CHARACTERS);
}
console.log('\nexport const BALANCE = {');
for (const i of ids) console.log(`  ${i}: { hp: ${BALANCE[i].hp.toFixed(2)}, dmg: ${BALANCE[i].dmg.toFixed(2)} },`);
console.log('};');
