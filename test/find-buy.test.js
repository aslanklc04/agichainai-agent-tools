// Bul ve Al araçları: ücretsiz arama ve garantili alım (ağ yok).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAgiTools } from "../src/core.js";
import { createAgiAiSdkTools, MARKET_TOOLS } from "../src/ai-sdk.js";

const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
function kur(yanit, ek = {}) {
  const istekler = [];
  const t = createAgiTools({ read: async () => 0, account: async () => "0x00000000000000000000000000000000000A11cE", send: async () => ({ hash: "0x", status: "success" }), signTypedData: async () => "0x", fetch: async (u, i) => { istekler.push([u, i]); return yanit(u, i); }, ...ek });
  return { t: Object.fromEntries(t.map((x) => [x.name, x])), istekler, liste: t };
}
const j = (o, status = 200) => ({ status, json: async () => o });

test("agi_find is free and passes the query and filters", async () => {
  const { t, istekler } = kur(() => j({ results: [{ url: "https://w.example.com/f", youPayUsd: 0.0023 }] }));
  const r = await t.agi_find.run({ q: "weather forecast", maxUsd: 0.01, limit: 3 });
  assert.equal(r.results.length, 1);
  const u = new URL(istekler[0][0]);
  assert.equal(u.pathname, "/find"); assert.equal(u.searchParams.get("q"), "weather forecast"); assert.equal(u.searchParams.get("maxUsd"), "0.01");
  await assert.rejects(t.agi_find.run({ q: " " }), /describe/);
});

test("agi_buy posts url/method/input and is capped by the x402 limit before signing", async () => {
  let imza = 0;
  const { t, istekler } = kur((u, i) => j({ x402Version: 2, accepts: [{ scheme: "exact", network: "eip155:8453", asset: USDC, amount: "200000", payTo: "0x36FBcbB32E384F147919ffbAA918314D9b0C04B6" }] }, 402), { signTypedData: async () => { imza++; return "0x"; } });
  await assert.rejects(t.agi_buy.run({ url: "https://w.example.com/f", method: "GET", input: { query: { city: "Paris" } } }), /above this agent's x402 limit/);
  assert.equal(imza, 0);
  const [u, i] = istekler[0];
  assert.equal(new URL(u).pathname, "/buy"); assert.equal(i.method, "POST");
  assert.deepEqual(JSON.parse(i.body), { url: "https://w.example.com/f", method: "GET", input: { query: { city: "Paris" } } });
  await assert.rejects(t.agi_buy.run({ url: "http://w.example.com/f" }), /seller url/);
});

test("market preset for the AI SDK", () => {
  const { liste } = kur(() => j({}));
  assert.deepEqual(Object.keys(createAgiAiSdkTools({ agiTools: liste, tools: "market" })), MARKET_TOOLS);
});
