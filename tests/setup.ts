import { CONFIG } from '../src/engine/config';
// Les tests de mécaniques choisissent librement leurs compétences : le deck est désactivé par défaut
// (il est testé explicitement dans tests/deck.test.ts).
CONFIG.SKILL_DECK.enabled = false;
(globalThis as any).__BUILD__ = 'test';
