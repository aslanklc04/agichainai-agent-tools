// 1.13.6: GET/HEAD /route/<görev> artık 404 (paidError) değil 405 + örnek gövde. Önceki başlık:
// paidError teşhisi: 1.11.0 sayacında "paidError" hangi isteklerden doğar? Her ücretli yol için tipik istek
// türlerini (yanlış yöntem, boş gövde, bozuk/v1/v2 ödeme başlığı, RPC çökmesi, facilitator çökmesi) yerelde dener
// ve huniSinifi sonucunu yazar. Zincire ve ağa gitmez: RPC 127.0.0.1:1 (her okuma hata verir), sahte facilitator.
import assert from "node:assert";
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
let n = 0;
// 1.14.2: GET/HEAD no longer 405 — unpaid GET returns 402 with payment terms, input read from the query string.
for (const g of ["web-search", "web-extract", "token-price"]) {
  const r = await app.request(KOK + "/route/" + g, { method: "GET" });
  assert.equal(r.status, 402, g); assert.ok(r.headers.get("payment-required"), g);
  const b = await r.json(); assert.ok(Array.isArray(b.accepts) && b.accepts.length, g);
  assert.ok(b.error, "missing input is explained: " + g);
  assert.equal(huniSinifi({ path: "/route/" + g, status: r.status }), "paywall402"); n++;
}
{ const r = await app.request(KOK + "/route/token-price?symbol=ETH", { method: "GET" }); assert.equal(r.status, 402); const b = await r.json(); assert.ok(!b.error, "valid query input: no error text"); n++; }
{ const r = await app.request(KOK + "/route/web-search?query=base", { method: "HEAD" }); assert.equal(r.status, 402); n++; }
{ // paid GET with a bad signature: verify fails → 402 again, nothing settled
  const r = await app.request(KOK + "/route/token-price?symbol=ETH", { method: "GET", headers: { "PAYMENT-SIGNATURE": Buffer.from(JSON.stringify({ x402Version: 2, accepted: { scheme: "exact", network: "eip155:8453" }, payload: {} })).toString("base64") } });
  assert.equal(r.status, 402); n++; }
assert.equal((await app.request(KOK + "/route/yok", { method: "GET" })).status, 404); n++;
assert.equal((await app.request(KOK + "/route/selftest")).status, 200); n++;
assert.equal((await app.request(KOK + "/route/token-price", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ input: { symbol: "ETH" } }) })).status, 402); n++;
console.log(`route-get: ${n}/9`);
