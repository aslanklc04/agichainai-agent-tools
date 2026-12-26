// Korumalı Takas karar ve işlem kurma mantığı (ağ yok: sahte KyberSwap ve sahte Token Check).
import assert from "node:assert";
import { korumaliTakas, karar, KURAL, NATIVE } from "../takas/korumali.js";
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };
const TOKEN = "0x940181a94A35A4569E4529A3CDfB74e38FD98631", TAKER = "0x00000000000000000000000000000000000a11ce", FEE = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426";
const ROUTER = "0x6131B5fae19EA4f9D964eAc0408E4408b66337b5";
let istekler = [];
const sahteKyber = (ozel = {}) => async (url, init) => {
  istekler.push({ url, init });
  if (url.includes("/routes?")) return { ok: true, status: 200, json: async () => ({ code: 0, data: { routerAddress: ROUTER, routeSummary: { amountIn: "1000", amountOut: "5000", amountInUsd: ozel.inUsd ?? "100", amountOutUsd: ozel.outUsd ?? "99.5", gasUsd: "0.01" } } }) };
  return { ok: true, status: 200, json: async () => ({ code: 0, data: { amountIn: "1000", amountOut: "5000", data: "0xdeadbeef", routerAddress: ROUTER, transactionValue: new URL(istekler[istekler.length - 2].url).searchParams.get("tokenIn") === NATIVE ? "1000" : "0", gas: "200000", gasUsd: "0.01" } }) };
};
const okur = (izin = 0n) => ({ readContract: async () => izin });
const kontrol = (verdict, risks = []) => async () => ({ verdict, score: 50, risks });

assert.equal(karar({ verdict: "DANGER", risks: [{ level: "danger", code: "HONEYPOT" }] }).decision, "BLOCK");
assert.equal(karar({ verdict: "SAFE", risks: [] }).decision, "ALLOW");
assert.equal(karar({ verdict: "CAUTION", risks: [] }).decision, "ALLOW");
assert.equal(karar({ verdict: "UNVERIFIED", risks: [{ level: "info", code: "V4_LAUNCHPAD_POOL" }] }).decision, "ALLOW");
assert.deepEqual([karar({ verdict: "UNVERIFIED", risks: [] }).decision, karar({ verdict: "UNVERIFIED", risks: [] }).buildTx, karar({ verdict: "UNVERIFIED", risks: [] }, { kabulRisk: true }).buildTx], ["FLAG", false, true]);
ok("karar tablosu: DANGER→BLOCK, SAFE/CAUTION→ALLOW, V4 launchpad→ALLOW, doğrulanamayan→FLAG (kabulle işlem)");

{ await new Promise((y) => setTimeout(y, 20)); istekler = []; const r = await korumaliTakas({ token: TOKEN, side: "buy", amount: "1000", taker: TAKER, feeReceiver: FEE, provider: "kyberswap" }, { okur: okur(), kontrolEt: kontrol("DANGER", [{ level: "danger", code: "LIQUIDITY_REMOVABLE" }]), fetchFn: sahteKyber() });
  assert.equal(r.decision, "BLOCK"); assert.equal(r.transaction, null); assert.equal(r.quote, undefined); ok("tehlikeli token: alım işlemi üretilmez, rota geri verilmez"); }
{ await new Promise((y) => setTimeout(y, 20)); istekler = []; const r = await korumaliTakas({ token: TOKEN, side: "buy", amount: "1000", taker: TAKER, feeReceiver: FEE, provider: "kyberswap" }, { okur: okur(), kontrolEt: kontrol("UNVERIFIED"), fetchFn: sahteKyber() });
  assert.equal(r.decision, "FLAG"); assert.equal(r.transaction, null); ok("doğrulanamayan token, kabul yok: işlem yok"); }
{ await new Promise((y) => setTimeout(y, 20)); istekler = []; const r = await korumaliTakas({ token: TOKEN, side: "buy", amount: "1000", taker: TAKER, feeReceiver: FEE, slippageBps: 50, provider: "kyberswap" }, { okur: okur(), kontrolEt: kontrol("SAFE"), fetchFn: sahteKyber() });
  assert.equal(r.decision, "ALLOW"); assert.equal(r.transaction.to, ROUTER); assert.equal(r.transaction.value, "1000"); assert.equal(r.approval, null);
  const u = new URL(istekler[0].url); assert.equal(u.searchParams.get("tokenIn"), NATIVE); assert.equal(u.searchParams.get("feeAmount"), String(KURAL.ucretBps)); assert.equal(u.searchParams.get("chargeFeeBy"), "currency_in"); assert.equal(u.searchParams.get("feeReceiver"), FEE); assert.equal(u.searchParams.get("isInBps"), "true");
  assert.equal(JSON.parse(istekler[1].init.body).slippageTolerance, 50); assert.equal(r.quote.minAmountOut, "4975");
  ok("güvenli alım: ETH→token, ücret %0,5 ETH cinsinden alıcıya, kayma sınırlı asgari çıkış"); }
{ await new Promise((y) => setTimeout(y, 20)); istekler = []; const r = await korumaliTakas({ token: TOKEN, side: "sell", amount: "1000", taker: TAKER, feeReceiver: FEE, provider: "kyberswap" }, { okur: okur(0n), kontrolEt: kontrol("CAUTION"), fetchFn: sahteKyber() });
  const u = new URL(istekler[0].url); assert.equal(u.searchParams.get("tokenOut"), NATIVE); assert.equal(u.searchParams.get("chargeFeeBy"), "currency_out");
  assert.ok(r.approval && r.approval.to === TOKEN && r.approval.data.startsWith("0x095ea7b3")); assert.equal(r.transaction.value, "0");
  ok("satış: token→ETH, ücret çıkışta (ETH), tam miktarlık onay (sınırsız değil) önce"); }
{ const r = await korumaliTakas({ token: TOKEN, side: "sell", amount: "1000", taker: TAKER, feeReceiver: FEE, provider: "kyberswap" }, { okur: okur(10n ** 30n), kontrolEt: kontrol("SAFE"), fetchFn: sahteKyber() }); assert.equal(r.approval, null); ok("yeterli izin varsa onay işlemi yok"); }
{ const r = await korumaliTakas({ token: TOKEN, side: "buy", amount: "1000", taker: TAKER, feeReceiver: FEE, provider: "kyberswap" }, { okur: okur(), kontrolEt: kontrol("SAFE"), fetchFn: sahteKyber({ inUsd: "100", outUsd: "80" }) }); assert.equal(r.decision, "ALLOW_WITH_WARNING"); assert.equal(r.warnings.length, 1); ok("ince havuz (%20 fiyat etkisi): uyarı"); }
{ await assert.rejects(korumaliTakas({ token: TOKEN, side: "buy", amount: "0", taker: TAKER, feeReceiver: FEE, provider: "kyberswap" }, { okur: okur(), kontrolEt: kontrol("SAFE"), fetchFn: sahteKyber() }), /positive/); ok("sıfır miktar reddedilir"); }
{
  // KyberSwap 403 verirse OpenOcean'a düşer; ücret alıcı = referrer, %0,5 = referrerFee 0.5, kayma yüzde cinsinden
  const ist = [];
  const f = async (url) => { ist.push(url); if (url.includes("kyberswap")) return { ok: false, status: 403, json: async () => ({ message: "Forbidden" }) };
    return { ok: true, status: 200, json: async () => ({ code: 200, data: { to: ROUTER, data: "0xabcdef", value: "1000", inAmount: "1000", outAmount: "5000", minOutAmount: "4950", estimatedGas: "180000", price_impact: "-0.3%" } }) }; };
  const r = await korumaliTakas({ token: TOKEN, side: "buy", amount: "1000", taker: TAKER, feeReceiver: FEE, slippageBps: 100 }, { okur: { ...okur(), getGasPrice: async () => 5000000n }, kontrolEt: kontrol("SAFE"), fetchFn: f });
  const u = new URL(ist.find((x) => x.includes("openocean")));
  assert.equal(r.quote.route, "OpenOcean aggregator"); assert.equal(r.transaction.to, ROUTER); assert.equal(r.quote.minAmountOut, "4950");
  assert.equal(u.searchParams.get("referrer"), FEE); assert.equal(u.searchParams.get("referrerFee"), "0.5"); assert.equal(u.searchParams.get("slippage"), "1"); assert.equal(u.searchParams.get("account").toLowerCase(), TAKER.toLowerCase());
  assert.ok(Math.abs(r.quote.priceImpactPlusFee - 0.003) < 1e-9); assert.equal(r.fee.paidIn, "the asset you send");
  ok("KyberSwap erişilemezse OpenOcean: ücret alıcısı referrer, %0,5, kayma %1, asgari çıkış sağlayıcıdan");
}
{
  istekler = [];
  const r = await korumaliTakas({ token: TOKEN, side: "buy", with: "usdc", amount: "50000000", taker: TAKER, feeReceiver: FEE, provider: "kyberswap" }, { okur: okur(0n), kontrolEt: kontrol("SAFE"), fetchFn: sahteKyber() });
  const u = new URL(istekler[0].url);
  assert.equal(u.searchParams.get("tokenIn"), "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"); assert.equal(u.searchParams.get("tokenOut"), TOKEN);
  assert.ok(r.approval && r.approval.to === "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"); assert.equal(r.transaction.value, "0"); assert.equal(r.with, "USDC");
  ok("USDC ile alım: USDC→token, önce USDC için tam miktar onayı, ETH gönderilmez");
}
{
  istekler = [];
  await korumaliTakas({ token: TOKEN, side: "sell", with: "cbBTC", amount: "1000", taker: TAKER, feeReceiver: FEE, provider: "kyberswap" }, { okur: okur(10n ** 30n), kontrolEt: kontrol("SAFE"), fetchFn: sahteKyber() });
  assert.equal(new URL(istekler[0].url).searchParams.get("tokenOut"), "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf");
  ok("cbBTC karşılığında satış");
}
{ await assert.rejects(korumaliTakas({ token: TOKEN, side: "buy", with: "DOGE", amount: "1", taker: TAKER, feeReceiver: FEE, provider: "kyberswap" }, { okur: okur(), kontrolEt: kontrol("SAFE"), fetchFn: sahteKyber() }), /with must be/); ok("desteklenmeyen karşılık varlığı reddedilir"); }
{ // 26 Aralık: hız, %0,5 pay, tehlikeli tokendan çıkış
  const PR = { destAmount: "1000000", srcUSD: "100", destUSD: "100", gasCostUSD: "0.01" }, yol = []; let gov = null; const f = async (u, i) => { yol.push(u); if (u.includes("kyberswap")) return { ok: false, status: 403, json: async () => ({ message: "Forbidden" }) }; if (u.includes("/prices")) return { ok: true, status: 200, json: async () => ({ priceRoute: PR }) }; gov = JSON.parse(i.body); return { ok: true, status: 200, json: async () => ({ to: ROUTER, data: "0xabcd", value: "0" }) }; }, O = { readContract: async (x) => (x.functionName === "decimals" ? 18 : 10n ** 30n), getGasPrice: async () => 1n };
  const P = { token: TOKEN, side: "sell", amount: "1000", taker: TAKER, feeReceiver: FEE }; let t = Date.now(), r = await korumaliTakas(P, { okur: O, kontrolEt: kontrol("DANGER", [{ level: "danger", code: "LIQUIDITY_REMOVABLE" }]), fetchFn: f }); assert.equal(r.decision, "BLOCK"); assert.equal(r.transaction, null); r = await korumaliTakas({ ...P, acceptRisk: true }, { okur: O, kontrolEt: kontrol("DANGER", [{ level: "danger", code: "LIQUIDITY_REMOVABLE" }]), fetchFn: f }); assert.equal(r.transaction, null, "risk kabul edilse de"); r = await korumaliTakas(P, { okur: O, kontrolEt: kontrol("SAFE"), fetchFn: f }); assert.ok(r.transaction); assert.equal(gov.partnerFeeBps, "50"); assert.equal(r.fee.percent, 0.5); assert.equal(r.quote.amountOut, "995000"); assert.ok(Math.abs(r.quote.priceImpactPlusFee - 0.005) < 1e-9); assert.ok(!yol.some((x) => x.includes("kyberswap"))); ok("tehlikeli token satılamaz; %0,5 pay ve net tutar doğru");
  r = await korumaliTakas(P, { okur: O, kontrolEt: kontrol("DANGER", [{ level: "danger", code: "HONEYPOT" }]), fetchFn: f }); assert.equal(r.decision, "BLOCK"); assert.equal(r.transaction, null); ok("satışı denemede başarısız olan token: boşa gaz yaktırılmaz");
  r = await korumaliTakas({ ...P, feeBps: 10 }, { okur: O, kontrolEt: kontrol("SAFE"), fetchFn: f }); assert.equal(gov.partnerFeeBps, "10"); assert.equal(r.fee.bps, 10); ok("eski paketler anlatılan %0,1 ile kalır"); r = await korumaliTakas({ ...P, feeBps: 0 }, { okur: O, kontrolEt: kontrol("SAFE"), fetchFn: f }); assert.equal(gov.partnerFeeBps, "0"); assert.equal(r.quote.amountOut, "1000000"); ok("paketli takasta pay 0");
  const bekle = (ms, v) => new Promise((y) => setTimeout(() => y(v), ms)); t = Date.now(); await korumaliTakas({ ...P, side: "buy" }, { okur: O, kontrolEt: async () => bekle(400, { verdict: "SAFE", score: 100, risks: [] }), fetchFn: async (u, i) => { await bekle(200); return f(u, i); } }); assert.ok(Date.now() - t < 650, "kontrol ve rota aynı anda: " + (Date.now() - t)); ok("kontrol ve rota aynı anda çalışır");
  t = Date.now(); await assert.rejects(korumaliTakas({ ...P, side: "buy" }, { okur: O, kontrolEt: kontrol("SAFE"), fetchFn: async () => ({ ok: false, status: 403, json: async () => ({ message: "Forbidden" }) }) }), /unavailable/); assert.ok(Date.now() - t < 1000, "403'te beklenmez"); ok("reddeden sağlayıcıda beklenmez"); }
console.log(`korumali-takas: ${n}/${n}`);
