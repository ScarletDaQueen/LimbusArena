import { useState } from 'react';
import { ALL_CHARACTERS } from '../data';
import { CharModal } from './CharModal';
import { CharCard } from './Draft';
import { Screen } from './Screens';

/** Sinners (ex-Index des personnages) : lire les kits (compétences, passifs, résistances) avant de jouer. */
export function CharIndex({ onBack }: { onBack: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const list = ALL_CHARACTERS.filter((c) => `${c.name} ${c.title} ${c.franchise}`.toLowerCase().includes(q.toLowerCase()));
  const def = ALL_CHARACTERS.find((c) => c.id === open);
  return (
    <Screen title={`Sinners (${ALL_CHARACTERS.length})`} onBack={onBack} wide>
      <div className="index">
      <div className="index-head"><input className="search" style={{ marginLeft: 0 }} placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <p className="muted small">Clique sur un personnage pour lire ses statistiques, passifs, résistances et toutes ses compétences (Base Power, Coin Power, pièces, effets Head/Tails, conditions, coûts).</p>
      <div className="index-grid">
        {list.map((c, i) => <CharCard key={c.id} id={c.id} delay={i * 40} onClick={() => setOpen(c.id)} />)}
      </div>
      {def && <CharModal def={def} onClose={() => setOpen(null)} />}
      </div>
    </Screen>
  );
}
