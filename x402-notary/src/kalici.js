// Ücretli ve kayıt tutan bütün hizmetler tek listede: ajanda (hafıza, uyandırma…) + Ajan Meydanı.
import { KALICI as AJANDA } from "./ajanda.js";
import { MEYDAN } from "./meydan.js";
export const KALICI = { ...AJANDA, ...MEYDAN };
