import { describe, it, expect } from 'vitest';
import { createBattle } from '../src/engine/turn';
import { getChar } from '../src/engine/registry';
import '../src/data';
import { drawCard } from '../src/engine/turn';
import { CONFIG } from '../src/engine/config';

describe('main du tour : jamais de carte injouable si une autre existe', () => {
  it('Outis sans Grudge ni Tattoo ne reçoit jamais S3 (Stamp of Vengeance verrouillée)', () => {
    const was = CONFIG.SKILL_DECK.enabled; CONFIG.SKILL_DECK.enabled = true;
    try {
    for (let seed = 1; seed <= 300; seed++) {
      const s = createBattle([['outis', 'sonic'], ['yisang', 'honglu']], seed);
      const o = s.units.find((u) => u.charId === 'outis')!;
      o.res['grudge'] = 0; o.res['tattoo'] = 0;
      for (let t = 0; t < 12; t++) {
        drawCard(s, o);
        expect(o.hand.includes('s3'), `seed ${seed} tour ${t}`).toBe(false);
      }
    }
    } finally { CONFIG.SKILL_DECK.enabled = was; }
    expect(getChar('outis')).toBeTruthy();
  });
});
