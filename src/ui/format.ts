import { getStatusDef } from '../engine';
import type { Sin, Unit } from '../engine';

export const SIN_COLOR: Record<Sin, string> = {
  wrath: '#e2412b', lust: '#e5702b', sloth: '#e8c32e', gluttony: '#7fc23a', gloom: '#2f9fd6', pride: '#3a5fd6', envy: '#a63bd1',
};
export const SIN_FR: Record<Sin, string> = {
  wrath: 'Wrath', lust: 'Lust', sloth: 'Sloth', gluttony: 'Gluttony', gloom: 'Gloom', pride: 'Pride', envy: 'Envy',
};
export const DMG_FR = { slash: 'Slash', pierce: 'Pierce', blunt: 'Blunt' } as const;

export function resLabel(m: number): { label: string; cls: string } {
  if (m >= 3) return { label: `OverKill ×${m}`, cls: 'res-fatal' };
  if (m >= 2) return { label: 'Fatal ×2', cls: 'res-fatal' };
  if (m >= 1.5) return { label: 'Weak ×1.5', cls: 'res-weak' };
  if (m >= 1) return { label: 'Normal ×1', cls: 'res-normal' };
  if (m >= 0.5) return { label: 'Endure ×0.5', cls: 'res-endure' };
  return { label: 'Ineffective ×0.25', cls: 'res-ineff' };
}

export const headPct = (sp: number): number => Math.round(Math.max(5, Math.min(95, 50 + sp)));

export function statusList(u: Unit): { id: string; name: string; text: string; desc: string; kind: string; next: boolean }[] {
  const out: { id: string; name: string; text: string; desc: string; kind: string; next: boolean }[] = [];
  const add = (src: Unit['statuses'], next: boolean) => {
    for (const [id, st] of Object.entries(src)) {
      const d = getStatusDef(id);
      const parts: string[] = [];
      if (d?.usesPotency !== false && st.potency) parts.push(`${st.potency}`);
      if (d?.usesCount && st.count) parts.push(`/${st.count}`);
      out.push({
        id, name: d?.name ?? id, text: parts.join('') || '•', desc: (d?.desc ?? '') + (d?.usesPotency !== false && d?.usesCount ? ' (Potency/Count)' : ''),
        kind: d?.kind ?? 'neutral', next,
      });
    }
  };
  add(u.statuses, false);
  add(u.pending, true);
  return out;
}
