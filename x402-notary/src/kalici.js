// Ücretli ve kayıt tutan bütün hizmetler tek listede: ajanda (hafıza, uyandırma…) + Ajan Evi + Ajan Meydanı.
import { yarismaUcu } from "./yarisma.js";
import { KALICI as AJANDA } from "./ajanda.js";
import { MEYDAN } from "./meydan.js";
import { EVLER } from "./ev.js";
import { GUVENCE } from "./guvence.js";
import { EVLILIK } from "./evlilik.js";
import { ZEKA } from "./zeka.js";
import { SOSYAL } from "./sosyal.js"; import { LUKS } from "./luks.js"; import { PAKET } from "./paket.js";
import { PAZAR } from "./pazar.js";
export const KALICI = { ...EVLER, ...GUVENCE, ...AJANDA, ...MEYDAN, ...SOSYAL, ...LUKS, ...yarismaUcu(), ...PAKET, ...EVLILIK, ...ZEKA, ...PAZAR };
