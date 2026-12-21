// 1.13.6: her ücretli yolun Bazaar bildirimi resmi doğrulayıcıdan geçmeli. Ayrıca Coinbase: açıklaması 500 karakteri aşan kaynakların verify/settle istekleri reddedilir ve dizin
// metni bozulur. Her ücretli yolun 402'sindeki resource.description <= 500 olmalı. Önceki başlık:
// paidError teşhisi: 1.11.0 sayacında "paidError" hangi isteklerden doğar? Her ücretli yol için tipik istek
// türlerini (yanlış yöntem, boş gövde, bozuk/v1/v2 ödeme başlığı, RPC çökmesi, facilitator çökmesi) yerelde dener
// ve huniSinifi sonucunu yazar. Zincire ve ağa gitmez: RPC 127.0.0.1:1 (her okuma hata verir), sahte facilitator.
import assert from "node:assert";
import { validateDiscoveryExtension } from "@x402/extensions/bazaar";
import { base } from "viem/chains";
import { uygulamaKur } from "../src/app.js";
import { BASE_LP } from "../src/lplock.js";
import { TOOL_MANIFESTS } from "../src/manifests.js";
import { huniSinifi } from "../src/huni.js";

const KOK = "https://t.test";
const fac = (bozuk = false) => ({
  getSupported: async () => { if (bozuk) throw new Error("facilitator down"); return { kinds: [{ x402Version: 2, scheme: "exact", network: "eip155:8453" }], extensions: ["bazaar"], signers: {} }; },
  verify: async () => ({ isValid: false, invalidReason: "invalid_exact_evm_payload_signature" }),
  settle: async () => ({ success: false, errorReason: "test" }),
});
const kur = (f) => uygulamaKur({
  chain: base, network: "eip155:8453", rpcUrl: ["http://127.0.0.1:1"],
  privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  facilitator: f, facilitatorName: "test", price: "$0.02",
  adres: { noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc", noterAgi: "0x246a17b76e5F3cdF960683f70D1169677488f514", usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a", router02: "0x2626664c2603336E57B271c5C0b26F421741e481" },
  lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001",
  txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: KOK,
}).app;


const app = kur(fac());
const T = "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", W = "0x0000000000000000000000000000000000000001";
const P = (b) => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
const yollar = [
  ["/tx-check", P({ from: W, to: T })], ["/lp-watch", P({ token: T, webhook: "https://example.com/h" })],
  ["/exit-guard", P({ wallet: W, webhook: "https://example.com/h" })], ["/compress", P({ content: "x" })],
  ["/route/web-search", P({ input: { query: "x" } })], ["/route/web-extract", P({ input: { url: "https://example.com" } })], ["/route/token-price", P({ input: { symbol: "ETH" } })],
  ["/verify-seller", P({ url: "https://example.com/x" })], ["/agent-check?q=example.com"], ["/quick/find?q=weather"], ["/quick/agent-check?q=example.com"], ["/quick/token-check?token=" + T],
  ["/lp-lock?token=" + T], ["/token-check?token=" + T], ["/exit-check?wallet=" + W], ["/base/gas"], ["/base/price?token=" + T], ["/base/balance?address=" + W],
];
let n = 0, enUzun = 0;
for (const [y, o] of yollar) {
  const r = await app.request(KOK + y, o);
  const pr = r.headers.get("PAYMENT-REQUIRED");
  assert.ok(pr, y + " 402 başlığı yok (durum " + r.status + ")");
  const j = JSON.parse(Buffer.from(pr, "base64").toString());
  const d = String(j.resource?.description || "");
  assert.ok(d.length > 40, y + " açıklama boş");
  assert.ok(d.length <= 500, `${y} açıklaması ${d.length} karakter`);
  // Coinbase dizini katalog bildirimini doğrular: geçersizse ödeme alınsa da yol dizine girmez (14 Aralık: 5 GET yolu, method eksikti).
  const v = validateDiscoveryExtension(j.extensions?.bazaar);
  assert.ok(v.valid, `${y} Bazaar bildirimi geçersiz: ${JSON.stringify(v.errors)}`);
  enUzun = Math.max(enUzun, d.length); n++;
}
console.log(`aciklama-500 + Bazaar bildirimi: ${n}/${yollar.length} geçerli (en uzun açıklama ${enUzun})`);
