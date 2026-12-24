// Ücretli ve kayıt tutan bütün hizmetler tek listede: ajanda (hafıza, uyandırma…) + Ajan Evi + Ajan Meydanı.
import { KALICI as AJANDA } from "./ajanda.js";
import { MEYDAN } from "./meydan.js";
import { EVLER } from "./ev.js";
export const KALICI = { ...EVLER, ...AJANDA, ...MEYDAN };
