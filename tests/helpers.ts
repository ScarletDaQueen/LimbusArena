import '../src/data';
import { registerCharacter } from '../src/engine/registry';
import type { CharacterDef, SkillDef } from '../src/engine/types';

export const baseDef = (id: string, skills: SkillDef[], over: Partial<CharacterDef> = {}): CharacterDef => ({
  id, name: id, title: 'test', franchise: 'test', color: '#fff', source: 'test', official: false, description: '',
  hp: 1000, speed: [5, 5], defense: 60, offense: 60, staggerThresholds: [],
  res: { slash: 1, pierce: 1, blunt: 1 },
  sinRes: { wrath: 1, lust: 1, sloth: 1, gluttony: 1, gloom: 1, pride: 1, envy: 1 },
  skills, passives: [], resources: [], ...over,
});

export const mkSkill = (id: string, over: Partial<SkillDef> = {}): SkillDef => ({
  id, name: id, slot: 's1', sin: 'wrath', kind: 'attack', damageType: 'slash', basePower: 10, coinPower: 0,
  target: 'single', coins: [{}, {}], description: '', ...over,
});

let n = 0;
export function dummy(skills: SkillDef[], over: Partial<CharacterDef> = {}): string {
  const id = `t${++n}`;
  registerCharacter(baseDef(id, skills, over));
  return id;
}
