import '../engine';
import { registerCharacter } from '../engine/registry';
import type { CharacterDef } from '../engine/types';
import { sonic } from './characters/sonic';
import { rodion } from './characters/rodion';
import { yisang } from './characters/yisang';
import { honglu } from './characters/honglu';
import { outis } from './characters/outis';
import { ryoshu } from './characters/ryoshu';
import { megumin } from './characters/megumin';
import { subaru } from './characters/subaru';
import { goku } from './characters/goku';
import { surtr } from './characters/surtr';
import { roland } from './characters/roland';
import { ragna } from './characters/ragna';
import { teto } from './characters/teto';
import { miku } from './characters/miku';
import { ironmouse } from './characters/ironmouse';
import { gilgamesh } from './characters/gilgamesh';
import { yuno } from './characters/yuno';
import { kiwi } from './characters/kiwi';
import { natsu } from './characters/natsu';
import { uryu } from './characters/uryu';
import { josuke } from './characters/josuke';
import { mahito } from './characters/mahito';
import { simon } from './characters/simon';
import { erza } from './characters/erza';
import { applyBalance } from './balance';

/** Pour ajouter un personnage : créer son fichier dans ./characters puis l'ajouter à cette liste. */
export const ALL_CHARACTERS: CharacterDef[] = [sonic, rodion, yisang, honglu, outis, ryoshu, megumin, subaru, goku, surtr, roland, ragna, teto, miku, ironmouse, gilgamesh, yuno, kiwi, natsu, uryu, josuke, mahito, simon, erza];
/** Personnages codés mais pas encore jouables (en attente de sprites) : enregistrés pour le moteur / les tests, absents du jeu. Pour les activer, les déplacer dans ALL_CHARACTERS. */
export const WIP_CHARACTERS: CharacterDef[] = [];
applyBalance(ALL_CHARACTERS);
applyBalance(WIP_CHARACTERS);
ALL_CHARACTERS.forEach(registerCharacter);
WIP_CHARACTERS.forEach(registerCharacter);
export { BALANCE, applyBalance } from './balance';
export const CHARACTER_IDS = ALL_CHARACTERS.map((c) => c.id);
