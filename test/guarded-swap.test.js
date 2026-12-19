// agi_guarded_swap aracı: sahte servis yanıtları ve sahte imzacıyla (ağ yok).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAgiTools } from "../src/core.js";

const TOKEN = "0x940181a94A35A4569E4529A3CDfB74e38FD98631", ME = "0x00000000000000000000000000000000000A11cE", ROUTER = "0x6A000F20005980200259B80c5102003040001068";
const yanit = (j, status = 200) => ({ status, json: async () => j });
function araclar(servis, { imzaci = true } = {}) {
  const gonderilen = [], istekler = [];
  const t = createAgiTools({
    read: async () => 18,
    fetch: async (u) => { istekler.push(u); return servis(new URL(u)); },
    ...(imzaci ? { account: async () => ME, send: async (tx) => { gonderilen.push(tx); return { hash: "0x" + String(gonderilen.length).padStart(64, "0"), status: "success" }; } } : { taker: ME }),
  });
  return { arac: t.find((x) => x.name === "agi_guarded_swap"), gonderilen, istekler };
}
const izin = (ek = {}) => ({ decision: "ALLOW", tokenCheck: { verdict: "CAUTION" }, quote: { amountOut: "5000000000000000", minAmountOut: "1" }, fee: { bps: 10 }, approval: null, transaction: { to: ROUTER, data: "0xabc", value: "5000000000000000" }, ...ek });

test("alım: servis izin verirse ajanın cüzdanı gönderir; miktar wei'ye çevrilir", async () => {
  const { arac, gonderilen, istekler } = araclar(() => yanit(izin()));
  const r = await arac.run({ token: TOKEN, side: "buy", amount: "0.005" });
  assert.equal(r.done, true);
  assert.equal(gonderilen.length, 1);
  assert.equal(gonderilen[0].value, 5000000000000000n);
  const u = new URL(istekler[0]);
  assert.equal(u.searchParams.get("amount"), "5000000000000000");
  assert.equal(u.searchParams.get("taker"), ME);
});
test("BLOCK: hiçbir işlem gönderilmez", async () => {
  const { arac, gonderilen } = araclar(() => yanit({ decision: "BLOCK", reason: "Token check verdict DANGER", transaction: null }));
  const r = await arac.run({ token: TOKEN, side: "buy", amount: "0.005" });
  assert.equal(r.done, false); assert.equal(r.decision, "BLOCK"); assert.equal(gonderilen.length, 0);
});
test("işlem başı ETH sınırı (alım) servise sormadan reddeder", async () => {
  const { arac, istekler } = araclar(() => yanit(izin()));
  await assert.rejects(arac.run({ token: TOKEN, side: "buy", amount: "0.5" }), /per-trade limit/);
  assert.equal(istekler.length, 0);
});
test("satış: önce tam miktar onayı, sonra takas; değer sınırı ETH karşılığıyla", async () => {
  const { arac, gonderilen } = araclar(() => yanit(izin({ approval: { to: TOKEN, data: "0x095ea7b3" }, transaction: { to: ROUTER, data: "0xdef", value: "0" } })));
  const r = await arac.run({ token: TOKEN, side: "sell", amount: "10" });
  assert.equal(r.done, true); assert.equal(gonderilen.length, 2); assert.equal(gonderilen[0].to, TOKEN); assert.equal(gonderilen[1].to, ROUTER);
  const b = araclar(() => yanit(izin({ quote: { amountOut: "900000000000000000" }, transaction: { to: ROUTER, data: "0xdef", value: "0" } })));
  await assert.rejects(b.arac.run({ token: TOKEN, side: "sell", amount: "10" }), /per-trade limit/);
  assert.equal(b.gonderilen.length, 0);
});
test("imzacı yoksa imzasız işlem döner", async () => {
  const { arac } = araclar(() => yanit(izin()), { imzaci: false });
  const r = await arac.run({ token: TOKEN, side: "buy", amount: "0.005" });
  assert.equal(r.done, false); assert.equal(r.unsigned, true); assert.equal(r.transaction.to, ROUTER);
});

test("USDC ile alım: 6 ondalık, USD sınırı", async () => {
  const { arac, istekler } = araclar(() => yanit(izin({ quote: { amountOut: "1", amountInUsd: "20" }, approval: { to: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", data: "0x095ea7b3" }, transaction: { to: ROUTER, data: "0xabc", value: "0" } })));
  const r = await arac.run({ token: TOKEN, side: "buy", with: "USDC", amount: "20" });
  assert.equal(r.done, true);
  const u = new URL(istekler[0]); assert.equal(u.searchParams.get("amount"), "20000000"); assert.equal(u.searchParams.get("with"), "USDC");
  await assert.rejects(arac.run({ token: TOKEN, side: "buy", with: "USDC", amount: "100" }), /25 USD/);
});
