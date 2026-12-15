import { useEffect, useState } from 'react';
import { getVol, isMuted, onMuteChange, setMuted, setVol } from './sfx';

/** Contrôle du son : icône (coupe / rétablit tout) + deux barres de réglage (musique et effets). */
export function Volume({ className = '' }: { className?: string }) {
  const [, force] = useState(0);
  useEffect(() => { onMuteChange(() => force((n) => n + 1)); }, []);
  const m = isMuted();
  const mv = getVol('music'), sv = getVol('sfx');
  const icon = m || (mv === 0 && sv === 0) ? '🔇' : Math.max(mv, sv) < 0.5 ? '🔉' : '🔊';
  return (
    <div className={`vol ${className}`}>
      <button className="vol-btn" title={m ? 'Rétablir le son' : 'Couper le son'} onClick={() => setMuted(!m)}>{icon}</button>
      <div className="vol-panel">
        <label>Musique<input type="range" min={0} max={100} value={Math.round(mv * 100)} onChange={(e) => { if (m) setMuted(false); setVol('music', +e.target.value / 100); }} /></label>
        <label>Effets<input type="range" min={0} max={100} value={Math.round(sv * 100)} onChange={(e) => { if (m) setMuted(false); setVol('sfx', +e.target.value / 100); }} /></label>
      </div>
    </div>
  );
}
