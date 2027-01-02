import { useMemo } from 'react';

/** Cinématique de l'ultime de Simon (Giga Drill Breaker, Galaxy Drill, Core Drill) : spirale, foreuse qui fonce, flash, titre. Pur CSS, ~3 s. */
export type SimonUltKind = 'gex' | 'tex' | 'core';
export const SIMON_ULTS: Record<string, { kind: SimonUltKind; quote: string }> = {
  sim_gex: { kind: 'gex', quote: 'Qui crois-tu que je suis ?!' },
  sim_tex: { kind: 'tex', quote: 'Perce les cieux avec ta foreuse !' },
  sim_core: { kind: 'core', quote: 'Le forage de l\'impossible !' },
};

function spiralPath(turns: number): string {
  const pts: string[] = [];
  const steps = turns * 48;
  for (let i = 0; i <= steps; i++) {
    const a = (i / 48) * Math.PI * 2, r = 4 + (i / steps) * 150;
    pts.push(`${i ? 'L' : 'M'}${(160 + Math.cos(a) * r).toFixed(1)} ${(160 + Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(' ');
}

export function SimonUltimate({ kind, title, quote }: { kind: SimonUltKind; title: string; quote: string }) {
  const d = useMemo(() => spiralPath(7), []);
  const sparks = useMemo(() => Array.from({ length: 22 }, (_, i) => ({ a: (i / 22) * 360 + (i % 3) * 7, l: 90 + (i * 37) % 160, dl: (i * 53) % 400 })), []);
  return (
    <div className={`stage banner sim-ult su-${kind}`}>
      <div className="su-bg" />
      <svg className="su-spiral s1" viewBox="0 0 320 320"><path d={d} /></svg>
      <svg className="su-spiral s2" viewBox="0 0 320 320"><path d={d} /></svg>
      <div className="su-lines" />
      <svg className="su-drill" viewBox="0 0 420 200" aria-hidden>
        <defs>
          <clipPath id={`su-cone-${kind}`}><polygon points="0,30 0,170 70,170 420,100 70,30" /></clipPath>
          <linearGradient id={`su-g-${kind}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: 'var(--su-c1)' }} /><stop offset=".5" style={{ stopColor: 'var(--su-c2)' }} /><stop offset="1" style={{ stopColor: 'var(--su-c1)' }} /></linearGradient>
        </defs>
        <polygon points="0,30 0,170 70,170 420,100 70,30" fill={`url(#su-g-${kind})`} />
        <g clipPath={`url(#su-cone-${kind})`}>
          <g className="su-grooves">
            {Array.from({ length: 16 }, (_, i) => <polygon key={i} points={`${i * 34 - 40},20 ${i * 34 - 20},20 ${i * 34 + 30},180 ${i * 34 + 10},180`} fill="#0008" />)}
          </g>
        </g>
        <polygon points="0,30 0,170 70,170 420,100 70,30" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2" />
      </svg>
      <div className="su-flash" />
      <div className="su-ring r1" /><div className="su-ring r2" /><div className="su-ring r3" />
      <div className="su-sparks">{sparks.map((s, i) => <i key={i} style={{ ['--a' as string]: `${s.a}deg`, ['--l' as string]: `${s.l}px`, animationDelay: `${1300 + s.dl}ms` }} />)}</div>
      <div className="su-title"><b>{title}</b><small>« {quote} »</small></div>
    </div>
  );
}
