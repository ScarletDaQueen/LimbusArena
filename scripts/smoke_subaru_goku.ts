import '../src/data';
import { registerCharacter, createBattle, resolveTurn, makeCtx } from '../src/engine';
import { subaru } from '../src/data/characters/subaru';
import { goku } from '../src/data/characters/goku';
import { chooseActions } from '../src/ai/ai';
registerCharacter(subaru);
registerCharacter(goku);

// --- Test explicite de la résurrection ---
{
  const s = createBattle([['subaru', 'sonic'], ['sonic', 'sonic']], 7);
  const u = s.units[0];
  const c = makeCtx(s, u);
  u.res.info = 6;
  c.damageFixed(u, 9999, null, 'test');
  console.log('1re mort -> alive', u.alive, 'hp', u.hp, '/', u.maxHp, 'sp', u.sp, 'info', u.res.info, 'trauma', JSON.stringify(u.statuses.trauma), 'invuln', u.invulnerable);
  if (!u.alive || u.hp !== Math.round(u.maxHp * 0.35)) throw new Error('resurrection KO');
  const hpBefore = u.hp;
  c.damageFixed(u, 9999, null, 'test2 (invulnérable)');
  if (u.hp !== hpBefore) throw new Error('invulnerabilite KO');
  u.invulnerable = false;
  c.damageFixed(u, 9999, null, 'test3');
  console.log('2e mort -> alive', u.alive, 'hp', u.hp);
  if (u.alive) throw new Error('2e resurrection !');
}

// --- Parties complètes ---
function run(teams: [string[], string[]], seed: number) {
  let s = createBattle(teams, seed);
  const rng = { rng: seed * 31 + 1 };
  let n = 0;
  while (s.winner === null && n < 80) {
    s = resolveTurn(s, [...chooseActions(s, 0, rng), ...chooseActions(s, 1, rng)]);
    n++;
  }
  return s;
}
const stats: Record<string, { w: number; l: number; d: number; revive: number; ssj: number; kame: number }> = {};
for (const [label, teams] of [
  ['subaru+subaru vs sonic+sonic', [['subaru', 'subaru'], ['sonic', 'sonic']]],
  ['goku+goku vs sonic+sonic', [['goku', 'goku'], ['sonic', 'sonic']]],
  ['subaru+goku vs sonic+sonic', [['subaru', 'goku'], ['sonic', 'sonic']]],
] as [string, [string[], string[]]][]) {
  const st = (stats[label] = { w: 0, l: 0, d: 0, revive: 0, ssj: 0, kame: 0 });
  for (let seed = 1; seed <= 200; seed++) {
    const s = run(teams, seed);
    if (s.winner === 0) st.w++; else if (s.winner === 1) st.l++; else st.d++;
    const revs = s.history.filter((e) => e.kind === 'revive');
    const byUid: Record<string, number> = {};
    revs.forEach((e) => { const k = String(e.data?.uid); byUid[k] = (byUid[k] ?? 0) + 1; });
    if (Object.values(byUid).some((v) => v > 1)) throw new Error('double résurrection seed ' + seed);
    st.revive += revs.length;
    st.ssj += s.history.filter((e) => e.kind === 'transform' && e.data?.ssj === true).length;
    st.kame += s.history.filter((e) => e.kind === 'ultimate').length;
  }
}
console.log(stats);
