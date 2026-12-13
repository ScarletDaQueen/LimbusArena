import type { CharacterDef, StatusDef } from './types';

const chars = new Map<string, CharacterDef>();
const statuses = new Map<string, StatusDef>();

export function registerStatus(def: StatusDef): void {
  statuses.set(def.id, def);
}

export function registerCharacter(def: CharacterDef): void {
  chars.set(def.id, def);
  for (const s of def.statuses ?? []) registerStatus(s);
}

export function getChar(id: string): CharacterDef {
  const c = chars.get(id);
  if (!c) throw new Error(`Personnage inconnu: ${id}`);
  return c;
}

export function hasChar(id: string): boolean {
  return chars.has(id);
}

export function allChars(): CharacterDef[] {
  return [...chars.values()];
}

export function getStatusDef(id: string): StatusDef | undefined {
  return statuses.get(id);
}

export function allStatusDefs(): StatusDef[] {
  return [...statuses.values()];
}
