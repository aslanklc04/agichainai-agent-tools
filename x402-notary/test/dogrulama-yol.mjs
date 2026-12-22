import assert from "node:assert";
import { base } from "viem/chains";
import { uygulamaKur } from "../src/app.js";
import { BASE_LP } from "../src/lplock.js";
import { TOOL_MANIFESTS } from "../src/manifests.js";
const fac = { getSupported: async () => ({ kinds: [{ x402Version: 2, scheme: "exact", network: "eip155:8453" }], extensions: ["bazaar"], signers: {} }), verify: async () => ({ isValid: false, invalidReason: "x" }), settle: async () => ({ success: false }) };
const app = uygulamaKur({ chain: base, network: "eip155:8453", rpcUrl: ["http://127.0.0.1:1"], privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d", facilitator: fac, facilitatorName: "t", price: "$0.02",
  adres: { noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc", noterAgi: "0x246a17b76e5F3cdF960683f70D1169677488f514", usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a", router02: "0x2626664c2603336E57B271c5C0b26F421741e481" },
  lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001", txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: "https://t.test" }).app;
const r = await app.request("/verify-seller", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: "https://example.com/x" }) });
const j = await r.json();
assert.equal(r.status, 402); assert.equal(j.accepts[0].amount, "1000000"); assert.equal(j.holderAccess, undefined);
console.log("  ✔ unpaid POST /verify-seller: 402 for exactly 1 USDC, no AGI-holder bypass");
const g = await app.request("/verify-seller"); assert.equal(g.status, 200); assert.equal((await g.json()).criteria.version, "verified-seller/1");
const v = await app.request("/verified?url=https://example.com/x"); assert.equal((await v.json()).status, "UNKNOWN");
const cr = await app.request("/verified/criteria"); assert.equal(cr.status, 200);
const b = await app.request("/verified/00000000-0000-0000-0000-000000000000/badge.svg"); assert.equal(b.headers.get("content-type"), "image/svg+xml");
const p = await app.request("/verified/00000000-0000-0000-0000-000000000000"); assert.equal(p.status, 404);
const bad = await app.request("/verify-seller", { method: "POST", headers: { "content-type": "application/json", "PAYMENT-SIGNATURE": "x" }, body: JSON.stringify({ url: "http://localhost/x" }) }); assert.equal(bad.status, 400);
console.log("  ✔ info, criteria, lookup, badge and 404 routes; paid call with a private URL is refused before charging");
const mr = await app.request("/mcp-ready"); assert.equal(mr.status, 200); assert.equal((await app.request("/mcp-ready/check")).status, 400); assert.equal((await app.request("/mcp-ready/check?url=http://localhost")).status, 400);
console.log("  ✔ MCP Ready page and input checks");
console.log("dogrulama-yol: 2/2");
