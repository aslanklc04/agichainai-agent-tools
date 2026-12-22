// /token-check girdi uyumu: tokenAddress / address alanları; Solana mint'i gelirse ücret istemeden /sol/token-check'e yönlendir.
// Zincire gitmez: sahte kolaylaştırıcı, yerel istekler.
import assert from "node:assert";
import { base } from "viem/chains";
import { uygulamaKur } from "../src/app.js";
import { BASE_LP } from "../src/lplock.js";
import { TOOL_MANIFESTS } from "../src/manifests.js";

const fac = {
  getSupported: async () => ({ kinds: [{ x402Version: 2, scheme: "exact", network: "eip155:8453" }], extensions: ["bazaar"], signers: {} }),
  verify: async () => ({ isValid: false, invalidReason: "test" }),
  settle: async () => ({ success: false, errorReason: "test" }),
};
const KOK = "https://girdi.test";
const app = uygulamaKur({
  chain: base, network: "eip155:8453", rpcUrl: ["http://127.0.0.1:1"],
  privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  facilitator: fac, facilitatorName: "test", price: "$0.02",
  adres: { noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc", noterAgi: "0x246a17b76e5F3cdF960683f70D1169677488f514", usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a", router02: "0x2626664c2603336E57B271c5C0b26F421741e481" },
  lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001",
  txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: KOK,
}).app;
const al = (yol, init) => app.fetch(new Request(KOK + yol, init));
const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
let gecen = 0, kalan = 0;
const k = async (ad, fn) => { try { await fn(); gecen++; console.log("  ✔ " + ad); } catch (e) { kalan++; console.log("  ✘ " + ad + "\n      " + String(e.message).split("\n")[0]); } };
const hata = async (r) => { const j = await r.json(); return j.error || ""; };

console.log("Token Check girdi uyumu:");
await k("GET ?token=0x… → 402, hata yok (değişmedi)", async () => { const r = await al("/token-check?token=" + USDC); assert.equal(r.status, 402); assert.equal(await hata(r), ""); });
await k("POST {token} → 402, hata yok (değişmedi)", async () => { const r = await al("/token-check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: USDC }) }); assert.equal(r.status, 402); assert.equal(await hata(r), ""); });
await k("POST {tokenAddress} → 402, hata yok (yeni)", async () => { const r = await al("/token-check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tokenAddress: USDC }) }); assert.equal(r.status, 402); assert.equal(await hata(r), ""); });
await k("GET ?address=0x… → 402, hata yok (yeni)", async () => { const r = await al("/token-check?address=" + USDC); assert.equal(r.status, 402); assert.equal(await hata(r), ""); });
await k("Adres yok → 402 ve ne ekleneceğini söyler", async () => { const r = await al("/token-check"); assert.equal(r.status, 402); assert.match(await hata(r), /token=0x/); });
await k("Solana mint (ödemesiz) → 400, ücret istenmez, /sol/token-check bağlantısı", async () => { const r = await al("/token-check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tokenAddress: BONK }) }); assert.equal(r.status, 400); const j = await r.json(); assert.ok(!j.accepts); assert.equal(j.solana.full, KOK + "/sol/token-check?mint=" + BONK); assert.match(j.error, /Nothing was charged/); });
await k("Solana mint (ödeme başlığıyla) → yine 400, ödeme işlenmez", async () => { const r = await al("/token-check?token=" + BONK, { headers: { "PAYMENT-SIGNATURE": "x" } }); assert.equal(r.status, 400); });
await k("lite: Solana mint → 400 ve /sol/token-check/lite bağlantısı", async () => { const r = await al("/token-check/lite?token=" + BONK); assert.equal(r.status, 400); const j = await r.json(); assert.equal(j.solana.lite, KOK + "/sol/token-check/lite?mint=" + BONK); });
await k("lite: bozuk girdi → 400 (değişmedi)", async () => { const r = await al("/token-check/lite?token=abc"); assert.equal(r.status, 400); assert.match(await hata(r), /token=0x/); });

await k("POST /agent-check (ödemesiz) → 402, 404 değil (yeni)", async () => { const r = await al("/agent-check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q: "example.com" }) }); assert.equal(r.status, 402); });
await k("GET /agent-check (ödemesiz) → 402 (değişmedi)", async () => { const r = await al("/agent-check?q=example.com"); assert.equal(r.status, 402); });
await k("POST /sol/token-check (ödemesiz) → 402, 404 değil (yeni)", async () => { const r = await al("/sol/token-check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tokenAddress: BONK }) }); assert.equal(r.status, 402); });
await k("GET /sol/token-check?mint= (ödemesiz) → 402 (değişmedi)", async () => { const r = await al("/sol/token-check?mint=" + BONK); assert.equal(r.status, 402); });

console.log(`\n${gecen} geçti, ${kalan} kaldı`);
if (kalan) process.exit(1);
