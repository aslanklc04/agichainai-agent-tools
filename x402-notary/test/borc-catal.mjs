// Fork test on real Base state (anvil): (A) one-signature variable loans on Morpho Blue, (B) fixed-rate loans on Morpho Midnight.
// Run in GitHub Actions: .github/workflows/fork-test.yml. Nothing is sent to the real network.
import assert from "node:assert";
import { writeFileSync } from "node:fs";
import { createPublicClient, http, parseAbi, maxUint256, encodeFunctionData, formatUnits } from "viem";
import { base } from "viem/chains";
import { PIYASALAR, BASE, KURAL, WAD, hesapla, bundleMaxLtv, islem, pozisyonOku, ERC20_ABI, MORPHO_ABI } from "../borc/borc.js";
import { topluDestek, borcCagrilari, odemeCagrilari, topluGonder, topluDene } from "../borc/tekimza.js";
import { MIDNIGHT, MIDNIGHT_ABI, SABIT_KURAL, sabitPiyasalar, teklifAl, sabitHesap, brutHesapla, sabitIslem, sabitCagrilari, piyasaDogrula, fiyatOku } from "../borc/sabit.js";
import { akilliCuzdan } from "./cekirdek-cuzdan.mjs";

const RPC = process.env.FORK_RPC || "http://127.0.0.1:8545";
const okur = createPublicClient({ chain: base, transport: http(RPC, { timeout: 120000 }), pollingInterval: 200 });
const rpc = (method, params = []) => okur.request({ method, params });
const KURUCU = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426";
const sonuc = { at: new Date().toISOString(), testler: [], olcum: {} };
let hata = 0;
const k = async (ad, f) => {
  const s = await rpc("evm_snapshot");
  try { const not = await f(); sonuc.testler.push({ ad, ok: true, not }); console.log("  ✔ " + ad + (not ? " — " + not : "")); }
  catch (e) { hata++; sonuc.testler.push({ ad, ok: false, hata: String(e.shortMessage || e.message).slice(0, 400) }); console.log("  ✘ " + ad + "\n" + String(e.stack || e).slice(0, 1500)); }
  await rpc("evm_revert", [s]);
};
const bal = (t, a) => okur.readContract({ address: t, abi: ERC20_ABI, functionName: "balanceOf", args: [a] });
const USDC = BASE.usdc, CB = BASE.cbBTC;
const usd = (x) => formatUnits(x, 6);
const simdiZincir = async () => Number((await okur.getBlock()).timestamp);
const kim = (n) => "0x" + (0xA61C00000000n + BigInt(n)).toString(16).padStart(40, "c");
async function gonder(from, tx) {
  const h = await rpc("eth_sendTransaction", [{ from, to: tx.to, data: tx.data, value: "0x" + (tx.value || 0n).toString(16), gas: "0x5b8d80" }]);
  const r = await okur.waitForTransactionReceipt({ hash: h });
  if (r.status !== "success") { await okur.call({ account: from, ...tx }); throw new Error("reverted"); }
  return r;
}
const TR = parseAbi(["function transfer(address,uint256) returns (bool)"]);
/** New account with ETH; cbBTC/USDC taken from Morpho Blue's own fork balance (impersonated). */
async function hesapKur(n, { cb = 0n, usdc = 0n, eth = 10n ** 18n } = {}) {
  const a = kim(n);
  await rpc("anvil_impersonateAccount", [a]); await rpc("anvil_setBalance", [a, "0x" + eth.toString(16)]);
  await ver(a, CB, cb); await ver(a, USDC, usdc);
  return a;
}
async function ver(a, t, m) {
  if (!m) return;
  await rpc("anvil_impersonateAccount", [BASE.morpho]); await rpc("anvil_setBalance", [BASE.morpho, "0x8ac7230489e80000"]);
  await gonder(BASE.morpho, { to: t, data: encodeFunctionData({ abi: TR, functionName: "transfer", args: [a, m] }) });
}
const sure = async () => BigInt(await simdiZincir()) + 600n;

// ---------- A) variable rate, one signature ----------
for (const [ad, teminatAl] of [["base-cbbtc", 1_000_000n], ["base-weth", 5n * 10n ** 17n]]) {
  const P = PIYASALAR[ad];
  await k(`A ${ad}: 1 signature opens the loan; founder gets exactly 2%; no permission or allowance is left`, async () => {
    const u = await hesapKur(1, { cb: ad === "base-cbbtc" ? teminatAl : 0n, eth: 2n * 10n ** 18n });
    const w = await akilliCuzdan(rpc, u);
    assert.equal(await topluDestek(w, u, 8453), "supported");
    const m = await pozisyonOku(okur, { morpho: P.morpho, marketId: P.marketId, kullanici: u });
    const borc = 100_000_000n, r = hesapla({ teminat: teminatAl, borc, oraclePrice: m.fiyat, lltv: m.marketParams.lltv });
    assert.equal(r.durum, "OK");
    const c = borcCagrilari({ P, marketParams: m.marketParams, teminat: teminatAl, borc, maxLtv: bundleMaxLtv(r.ltv), komisyonAlici: KURUCU, sonTarih: await sure(), eksikWeth: P.sarmalanabilir ? teminatAl : 0n });
    const k0 = await bal(USDC, KURUCU), denendi = await topluDene(okur, u, c);
    const s = await topluGonder(w, { hesap: u, chainId: 8453, cagrilar: c, bekle: 300 });
    const rec = await okur.getTransactionReceipt({ hash: s.hash });
    assert.equal(w.sayac.imza, 1);
    assert.equal((await bal(USDC, KURUCU)) - k0, 2_000_000n); assert.equal(await bal(USDC, u), 98_000_000n);
    const p = await pozisyonOku(okur, { morpho: P.morpho, marketId: P.marketId, kullanici: u });
    assert.equal(p.teminat, teminatAl); assert.ok(p.borc >= borc && p.borc <= borc + 10n);
    assert.equal(await okur.readContract({ address: P.morpho, abi: MORPHO_ABI, functionName: "isAuthorized", args: [u, P.blueBundlesV1] }), false);
    assert.equal(await okur.readContract({ address: P.teminat, abi: ERC20_ABI, functionName: "allowance", args: [u, P.blueBundlesV1] }), 0n);
    // repay all with one signature
    await ver(u, USDC, 10_000_000n);
    const azami = p.borc + p.borc / 1000n + 10n ** 6n;
    const s2 = await topluGonder(w, { hesap: u, chainId: 8453, bekle: 300, cagrilar: odemeCagrilari({ P, marketParams: m.marketParams, azamiOdeme: azami, teminatCek: p.teminat, sonTarih: await sure() }) });
    const q = await pozisyonOku(okur, { morpho: P.morpho, marketId: P.marketId, kullanici: u });
    assert.equal(q.borc, 0n); assert.equal(q.teminat, 0n); assert.equal(await bal(P.teminat, u), teminatAl);
    assert.equal(await okur.readContract({ address: USDC, abi: ERC20_ABI, functionName: "allowance", args: [u, P.blueBundlesV1] }), 0n);
    const r2 = await okur.getTransactionReceipt({ hash: s2.hash });
    sonuc.olcum["gas " + ad] = { ac: Number(rec.gasUsed), kapat: Number(r2.gasUsed), onDeneme: denendi };
    return `${c.length} calls, ${rec.gasUsed} gas; repay ${r2.gasUsed} gas; dry run ${denendi ? "ran" : "not available"}`;
  });
}
await k("A atomic: when the borrow step fails, the approval and permission are rolled back too", async () => {
  const P = PIYASALAR["base-cbbtc"], u = await hesapKur(2, { cb: 1_000_000n }), w = await akilliCuzdan(rpc, u);
  const m = await pozisyonOku(okur, { morpho: P.morpho, marketId: P.marketId, kullanici: u });
  const c = borcCagrilari({ P, marketParams: m.marketParams, teminat: 1_000_000n, borc: 100_000_000n, maxLtv: 10n ** 16n, komisyonAlici: KURUCU, sonTarih: await sure() });
  await assert.rejects(topluDene(okur, u, c), /Step 3/);
  await assert.rejects(topluGonder(w, { hesap: u, chainId: 8453, cagrilar: c, bekle: 300 }), /reverted/);
  assert.equal(await bal(CB, u), 1_000_000n);
  assert.equal(await okur.readContract({ address: CB, abi: ERC20_ABI, functionName: "allowance", args: [u, P.blueBundlesV1] }), 0n);
  assert.equal(await okur.readContract({ address: P.morpho, abi: MORPHO_ABI, functionName: "isAuthorized", args: [u, P.blueBundlesV1] }), false);
});

// ---------- B) fixed rate (Midnight) ----------
const PB = PIYASALAR["base-cbbtc"];
let vitrin = {};
for (const ad of ["base-cbbtc", "base-weth"]) {
  try {
    const { piyasalar, red } = await sabitPiyasalar(okur, PIYASALAR[ad], { simdi: await simdiZincir() });
    vitrin[ad] = piyasalar;
    const simdi = await simdiZincir();
    sonuc.olcum["midnight " + ad] = { gecen: piyasalar.map((p) => ({ id: p.id, vade: new Date(p.vade * 1000).toISOString().slice(0, 10), gun: Math.round((p.vade - simdi) / 86400), likidite: Math.round(p.likidite), lltv: formatUnits(p.lltv, 18), index: p.index, teminatlar: p.market.collateralParams.length })), elenen: red };
  } catch (e) { sonuc.olcum["midnight " + ad] = String(e.message).slice(0, 300); vitrin[ad] = []; }
}
console.log(JSON.stringify(sonuc.olcum, null, 1));

async function sabitAc(n, mk, { net = 100_000_000n, teminat = 500_000n, komisyonPct = SABIT_KURAL.komisyonPct, degistir = (x) => x } = {}) {
  const u = await hesapKur(n, { cb: teminat }), w = await akilliCuzdan(rpc, u), simdi = await simdiZincir();
  const t = await teklifAl(mk.id, brutHesapla(net, komisyonPct), { hesap: u });
  const oraclePrice = await fiyatOku(okur, mk.market.collateralParams[mk.index].oracle);
  const ucret = await okur.readContract({ address: MIDNIGHT.midnight, abi: MIDNIGHT_ABI, functionName: "settlementFee", args: [mk.id, BigInt(mk.vade - simdi)] });
  const h = sabitHesap({ net, komisyonPct, ortFiyat: t.ortFiyat, enKotuFiyat: t.enKotuFiyat, uzlasmaUcreti: ucret, vade: mk.vade, simdi, teminat, oraclePrice, lltv: mk.lltv });
  const cagrilar = sabitCagrilari(degistir({ hesap: u, token: CB, teminat, market: mk.market, index: mk.index, net, azamiBirim: h.azamiBirim, teklifler: t.teklifler, komisyonPct, komisyonAlici: KURUCU, sonTarih: await sure() }));
  return { u, w, h, t, cagrilar, ucret, simdi, net };
}
const poz = async (mk, u) => {
  const [, , , , borc] = await okur.readContract({ address: MIDNIGHT.midnight, abi: MIDNIGHT_ABI, functionName: "position", args: [mk.id, u] });
  return { borc, teminat: await okur.readContract({ address: MIDNIGHT.midnight, abi: MIDNIGHT_ABI, functionName: "collateral", args: [mk.id, u, BigInt(mk.index)] }) };
};
const yuz = (w) => (Number((w * 100000n) / WAD) / 1000).toFixed(2) + "%";

for (const mk of vitrin["base-cbbtc"]) {
  const g = new Date(mk.vade * 1000).toISOString().slice(0, 10);
  await k(`B ${g}: borrow 100 USDC fixed with 1 signature; fee exactly 1% of the raised amount; debt within the ceiling; repay early`, async () => {
    const x = await sabitAc(10, mk); const k0 = await bal(USDC, KURUCU);
    assert.equal(x.h.durum === "BLOCK", false, "ltv " + yuz(x.h.ltv));
    const s = await topluGonder(x.w, { hesap: x.u, chainId: 8453, cagrilar: x.cagrilar, bekle: 300 });
    assert.equal(x.w.sayac.imza, 1);
    const kom = (await bal(USDC, KURUCU)) - k0, p = await poz(mk, x.u);
    const gas = (await okur.getTransactionReceipt({ hash: s.hash })).gasUsed;
    assert.equal(await bal(USDC, x.u), 100_000_000n); assert.ok(kom === x.h.komisyon || kom === x.h.komisyon + 1n, `${kom} vs ${x.h.komisyon}`);
    assert.equal(p.teminat, 500_000n); assert.ok(p.borc <= x.h.azamiBirim && p.borc > 100_000_000n);
    assert.equal(await okur.readContract({ address: MIDNIGHT.midnight, abi: MIDNIGHT_ABI, functionName: "isAuthorized", args: [x.u, MIDNIGHT.bundles] }), false);
    sonuc.olcum["kredi " + g] = { eline: "100", komisyon: usd(kom), borc: usd(p.borc), tahmin: usd(x.h.birim), tavan: usd(x.h.azamiBirim), faizYillik: yuz(x.h.faizYillik), toplamYillik: yuz(x.h.toplamYillik), uzlasmaUcretiPct: formatUnits(x.ucret, 16), gun: Math.round((mk.vade - x.simdi) / 86400), gas: Number(gas) };
    // early repayment at face value
    await ver(x.u, USDC, 20_000_000n);
    const azami = p.borc, c = [islem.onay(USDC, MIDNIGHT.bundles, azami), sabitIslem.yetki(x.u, true), sabitIslem.hepsiniOde({ market: mk.market, index: mk.index, azamiOdeme: azami, hesap: x.u, sonTarih: await sure() }), sabitIslem.yetki(x.u, false)];
    const once = await bal(USDC, x.u);
    await topluGonder(x.w, { hesap: x.u, chainId: 8453, cagrilar: c, bekle: 300 });
    const q = await poz(mk, x.u);
    assert.equal(q.borc, 0n); assert.equal(q.teminat, 0n); assert.equal(await bal(CB, x.u), 500_000n);
    assert.equal(once - (await bal(USDC, x.u)), p.borc); // early = full face value: no interest is given back
    return JSON.stringify(sonuc.olcum["kredi " + g]);
  });
}
const M1 = vitrin["base-cbbtc"].sort((a, b) => b.likidite - a.likidite)[0];
if (M1) {
  await k("B separate steps (ordinary wallet): 3 signatures give the same loan", async () => {
    const x = await sabitAc(11, M1); await rpc("anvil_setCode", [x.u, "0x"]);
    for (const c of x.cagrilar.slice(0, 3)) await gonder(x.u, c);
    assert.equal(await bal(USDC, x.u), 100_000_000n);
  });
  await k("B price moved / stale quote: a debt ceiling below the live price reverts, nothing is borrowed", async () => {
    const x = await sabitAc(12, M1, { degistir: (o) => ({ ...o, azamiBirim: brutHesapla(o.net, SABIT_KURAL.komisyonPct) + 1000n }) });
    await assert.rejects(topluGonder(x.w, { hesap: x.u, chainId: 8453, cagrilar: x.cagrilar, bekle: 300 }), /reverted/);
    assert.equal(await bal(CB, x.u), 500_000n); assert.equal(await bal(USDC, x.u), 0n);
  });
  await k("B expired quote (deadline passed) reverts", async () => {
    const x = await sabitAc(13, M1); await rpc("evm_increaseTime", [700]); await rpc("evm_mine");
    await assert.rejects(topluGonder(x.w, { hesap: x.u, chainId: 8453, cagrilar: x.cagrilar, bekle: 300 }), /reverted/);
    assert.equal((await poz(M1, x.u)).borc, 0n);
  });
  await k("B without the permission the bundle cannot borrow for the user", async () => {
    const x = await sabitAc(14, M1, { degistir: (o) => ({ ...o, yetkili: true }) });
    await assert.rejects(topluGonder(x.w, { hesap: x.u, chainId: 8453, cagrilar: x.cagrilar, bekle: 300 }), /reverted/);
  });
  await k("B on the due date: repay all and withdraw works", async () => {
    const x = await sabitAc(15, M1); await topluGonder(x.w, { hesap: x.u, chainId: 8453, cagrilar: x.cagrilar, bekle: 300 });
    await rpc("evm_setNextBlockTimestamp", [M1.vade]); await rpc("evm_mine");
    await ver(x.u, USDC, 20_000_000n); const p = await poz(M1, x.u);
    await topluGonder(x.w, { hesap: x.u, chainId: 8453, bekle: 300, cagrilar: [islem.onay(USDC, MIDNIGHT.bundles, p.borc), sabitIslem.yetki(x.u), sabitIslem.hepsiniOde({ market: M1.market, index: M1.index, azamiOdeme: p.borc, hesap: x.u, sonTarih: maxUint256 - 1n }), sabitIslem.yetki(x.u, false)] });
    assert.equal((await poz(M1, x.u)).borc, 0n); assert.equal(await bal(CB, x.u), 500_000n);
  });
  for (const dk of [1, 60]) await k(`B ${dk} min AFTER the due date: anyone can liquidate even a healthy loan (measured loss)`, async () => {
    const x = await sabitAc(16, M1); await topluGonder(x.w, { hesap: x.u, chainId: 8453, cagrilar: x.cagrilar, bekle: 300 });
    const p = await poz(M1, x.u), l = await hesapKur(17, { usdc: p.borc });
    await rpc("evm_setNextBlockTimestamp", [M1.vade + dk * 60]); await rpc("evm_mine");
    await gonder(l, islem.onay(USDC, MIDNIGHT.midnight, p.borc));
    await gonder(l, { to: MIDNIGHT.midnight, data: encodeFunctionData({ abi: MIDNIGHT_ABI, functionName: "liquidate", args: [M1.market, BigInt(M1.index), 0n, p.borc, x.u, true, l, "0x0000000000000000000000000000000000000000", "0x"] }) });
    const fiyat = await fiyatOku(okur, M1.market.collateralParams[M1.index].oracle), alinan = await bal(CB, l);
    const deger = (alinan * fiyat) / 10n ** 36n, kayip = Number(((deger - p.borc) * 1_000_000n) / p.borc) / 10000;
    assert.equal((await poz(M1, x.u)).borc, 0n);
    sonuc.olcum[`vade sonrasi ${dk} dk`] = { borc: usd(p.borc), alinanTeminatDegeri: usd(deger), kayipPct: kayip };
    return `penalty ${kayip}% of the debt`;
  });
  await k("B market filter rejects a look-alike market with another oracle, a gate, or a near due date", async () => {
    const o = M1.market.collateralParams[M1.index].oracle, simdi = await simdiZincir(), d = { teminat: CB, oracle: o, simdi };
    assert.equal(piyasaDogrula(M1.market, d).index, M1.index);
    assert.throws(() => piyasaDogrula(M1.market, { ...d, oracle: KURUCU }), /oracle/);
    assert.throws(() => piyasaDogrula({ ...M1.market, enterGate: KURUCU }, d), /gate/);
    assert.throws(() => piyasaDogrula(M1.market, { ...d, simdi: M1.vade - 86400 }), /due date/);
  });
}
const gecti = sonuc.testler.filter((t) => t.ok).length;
console.log(`\nfork: ${gecti}/${sonuc.testler.length}`);
writeFileSync(process.env.CIKTI || "fork-sonuc.json", JSON.stringify(sonuc, (_, v) => (typeof v === "bigint" ? v.toString() : v), 1));
if (hata || !M1) process.exit(1);
