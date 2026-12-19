import { ALL_CHARACTERS } from '../src/data';
import { createBattle, resolveTurn } from '../src/engine';
import { chooseActions } from '../src/ai/ai';

// Usage : npm run simulate -- [parties par duel] [parties aléatoires]
const PER_PAIR = Number(process.argv[2] ?? 300);
const RANDOM_GAMES = Number(process.argv[3] ?? 20000);
const ids = ALL_CHARACTERS.map((c) => c.id);

function play(t0: string[], t1: string[], seed: number): { winner: number | 'draw'; turns: number } {
  let s = createBattle([t0, t1], seed);
  const rng = { rng: seed ^ 0x9e3779b9 };
  let n = 0;
  while (s.winner === null && n++ < 100) s = resolveTurn(s, [...chooseActions(s, 0, rng), ...chooseActions(s, 1, rng)]);
  return { winner: s.winner ?? 'draw', turns: s.turn };
}

// 1) Matrice : équipe [a,a] contre [b,b] (miroir de personnage pour isoler chaque kit).
const wr: Record<string, Record<string, number>> = {};
let seed = 1;
const t0 = Date.now();
for (const a of ids) {
  wr[a] = {};
  for (const b of ids) {
    if (a === b) { wr[a][b] = 0.5; continue; }
    let w = 0;
    for (let i = 0; i < PER_PAIR; i++) {
      // On alterne les côtés pour annuler tout biais de position.
      const side = i % 2;
      const r = side === 0 ? play([a, a], [b, b], seed++) : play([b, b], [a, a], seed++);
      if (r.winner === 'draw') w += 0.5;
      else if ((r.winner === 0) === (side === 0)) w += 1;
    }
    wr[a][b] = w / PER_PAIR;
  }
}
// 2) Parties aléatoires 2v2 : taux de victoire par personnage + durée moyenne.
const wins: Record<string, number> = {}, games: Record<string, number> = {};
let tot = 0, draws = 0;
ids.forEach((i) => { wins[i] = 0; games[i] = 0; });
const rnd = (n: number) => Math.floor(Math.random() * n);
for (let g = 0; g < RANDOM_GAMES; g++) {
  const pool = ids.slice();
  const pick = () => pool.splice(rnd(pool.length), 1)[0];
  const A = [pick(), pick()], B = [pick(), pick()];
  const r = play(A, B, seed++);
  tot += r.turns;
  A.concat(B).forEach((c) => games[c]++);
  if (r.winner === 'draw') { draws++; continue; }
  (r.winner === 0 ? A : B).forEach((c) => wins[c]++);
}
const pad = (s: string, n: number) => s.padEnd(n).slice(0, n);
console.log(`\n== Taux de victoire (équipe [X,X] contre [Y,Y], ${PER_PAIR} duels par case) ==`);
console.log(pad('', 9) + ids.map((i) => pad(i, 8)).join(''));
for (const a of ids) console.log(pad(a, 9) + ids.map((b) => pad(a === b ? '  --' : (wr[a][b] * 100).toFixed(0) + '%', 8)).join(''));
console.log(`\n== 2v2 aléatoire (${RANDOM_GAMES} parties, durée moyenne ${(tot / RANDOM_GAMES).toFixed(1)} tours, ${draws} nuls) ==`);
const rows = ids.map((i) => ({ id: i, wr: wins[i] / Math.max(1, games[i]), matrix: ids.filter((x) => x !== i).reduce((s, x) => s + wr[i][x], 0) / (ids.length - 1) })).sort((a, b) => b.wr - a.wr);
for (const r of rows) console.log(`${pad(r.id, 9)} ${(r.wr * 100).toFixed(1)}%   (moyenne duels ${(r.matrix * 100).toFixed(1)}%)`);
console.log(`\nTemps : ${((Date.now() - t0) / 1000).toFixed(1)} s`);
