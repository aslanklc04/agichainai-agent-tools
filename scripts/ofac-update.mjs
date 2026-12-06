// OFAC SDN listesindeki EVM adreslerinin anlık görüntüsünü yeniler: src/ofac-evm.js
// Kaynak: github.com/0xB10C/ofac-sanctioned-digital-currency-addresses (MIT), OFAC'ın resmî sdn_advanced.xml
// dosyasından her gün üretilir. Kullanım: node scripts/ofac-update.mjs
import { writeFileSync } from "node:fs";
import { fetchOfacEvm } from "../src/sanctions.js";

const l = await fetchOfacEvm();
const src = `// Otomatik üretildi: node scripts/ofac-update.mjs — elle düzenlemeyin.
// OFAC SDN "Digital Currency Address" alanlarındaki EVM adresleri (ETH, USDC, USDT, ARB, BSC listeleri).
// Kaynak: ${l.source} (MIT). Resmî liste: https://sanctionslistservice.ofac.treas.gov/
export const OFAC_EVM = ${JSON.stringify({ source: l.source, fetchedAt: l.fetchedAt, addresses: [...l.addresses].sort() }, null, 1)};
`;
writeFileSync(new URL("../src/ofac-evm.js", import.meta.url), src);
console.log(`${l.addresses.size} adres yazıldı (${l.fetchedAt})`);
