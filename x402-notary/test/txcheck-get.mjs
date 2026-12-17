// 1.14.3: GET/HEAD /tx-check → 402 with payment terms (query-string input) instead of 405.
import assert from "node:assert";
import { base } from "viem/chains";
import { uygulamaKur } from "../src/app.js";
import { BASE_LP } from "../src/lplock.js";
import { TOOL_MANIFESTS } from "../src/manifests.js";
import { huniSinifi } from "../src/huni.js";
const KOK = "https://t.test";
const app = uygulamaKur({
  chain: base, network: "eip155:8453", rpcUrl: ["http://127.0.0.1:1"],
  privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  facilitator: { getSupported: async () => ({ kinds: [{ x402Version: 2, scheme: "exact", network: "eip155:8453" }], extensions: ["bazaar"], signers: {} }), verify: async () => ({ isValid: false, invalidReason: "invalid_exact_evm_payload_signature" }), settle: async () => ({ success: false, errorReason: "test" }) },
  facilitatorName: "test", price: "$0.02",
  adres: { noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc", noterAgi: "0x246a17b76e5F3cdF960683f70D1169677488f514", usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a", router02: "0x2626664c2603336E57B271c5C0b26F421741e481" },
  lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001",
  txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: KOK,
}).app;
let n = 0;
for (const u of ["/tx-check", "/tx-check?from=0x0000000000000000000000000000000000000001&to=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913&data=0x095ea7b3"]) {
  const r = await app.request(KOK + u, { method: "GET" });
  assert.equal(r.status, 402, u); assert.ok(r.headers.get("payment-required"), u);
  const b = await r.json(); assert.ok(b.accepts?.length, u); assert.equal(huniSinifi({ path: "/tx-check", status: 402 }), "paywall402"); n++;
}
assert.equal((await app.request(KOK + "/tx-check", { method: "HEAD" })).status, 402); n++;
assert.equal((await app.request(KOK + "/tx-check", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status, 402); n++;
console.log(`txcheck-get: ${n}/4`);
