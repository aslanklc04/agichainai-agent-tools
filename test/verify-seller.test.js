// Verified Seller araçları: ücretsiz sorgu, ücretsiz öz-kontrol ve 1 USDC'lik denetimin harcama sınırı (ağ yok).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAgiTools } from "../src/core.js";

const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
function kur(yanit, ek = {}) {
  const istekler = [];
  const t = createAgiTools({ read: async () => 0, account: async () => "0x00000000000000000000000000000000000A11cE", signTypedData: async () => "0x", send: async () => ({ hash: "0x", status: "success" }), fetch: async (u, i) => { istekler.push([u, i]); return yanit(u, i); }, ...ek });
  return { t: Object.fromEntries(t.map((x) => [x.name, x])), istekler };
}
const j = (o, status = 200) => ({ status, json: async () => o });

test("certificate lookup is free and passes url and payTo", async () => {
  const { t, istekler } = kur(() => j({ verified: true, status: "VERIFIED_DELIVERY" }));
  const r = await t.agi_seller_certificate.run({ url: "https://api.example.com/x", payTo: "0x1111111111111111111111111111111111111111" });
  assert.equal(r.status, "VERIFIED_DELIVERY");
  const u = new URL(istekler[0][0]);
  assert.equal(u.pathname, "/verified");
  assert.equal(u.searchParams.get("url"), "https://api.example.com/x");
  await assert.rejects(t.agi_seller_certificate.run({}), /url or payTo/);
});

test("lite self-check calls the free endpoint", async () => {
  const { t, istekler } = kur(() => j({ tier: "VERIFIED" }));
  assert.equal((await t.agi_verify_seller_lite.run({ url: "https://api.example.com/x", method: "POST" })).tier, "VERIFIED");
  assert.match(istekler[0][0], /\/verify-seller\/lite\?url=.*&method=POST/);
});

test("the 1 USDC audit is refused under the default 0.05 USDC limit, and nothing is signed", async () => {
  let imza = 0;
  const { t } = kur(() => j({ x402Version: 2, accepts: [{ scheme: "exact", network: "eip155:8453", asset: USDC, amount: "1000000", payTo: "0x36FBcbB32E384F147919ffbAA918314D9b0C04B6" }] }, 402), { signTypedData: async () => { imza++; return "0x"; } });
  await assert.rejects(t.agi_verify_seller.run({ url: "https://api.example.com/x" }), /above this agent's x402 limit/);
  assert.equal(imza, 0);
  await assert.rejects(t.agi_verify_seller.run({ url: "http://api.example.com/x" }), /https/);
});
