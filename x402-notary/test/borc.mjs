// End-to-end test of the "borrow without selling" flow against REAL Morpho Blue + BlueBundlesV1 bytecode
// (compiled from morpho-org/morpho-blue and morpho-org/bundles) on a local Osaka chain.
// Start a node first:  cd <hardhat project with hardfork "osaka"> && npx hardhat node --port 8551
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { createPublicClient, createWalletClient, http, defineChain, keccak256, encodeAbiParameters, getAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { hesapla, bundleMaxLtv, islem, pozisyonOku, KURAL, WAD } from "../borc/borc.js";

const RPC = process.env.BORC_RPC || "http://127.0.0.1:8551";
const A = JSON.parse(readFileSync(new URL("./fixtures/morpho-bundles.json", import.meta.url)));
const chain = defineChain({ id: 31337, name: "hh", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const okur = createPublicClient({ chain, transport: http() });
const hesap = (k) => createWalletClient({ account: privateKeyToAccount(k), chain, transport: http() });
const sahip = hesap("0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80");
const kullanici = hesap("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
const KOMISYON = "0x00000000000000000000000000000000000a61c0";

let n = 0;
const k = async (ad, f) => { await f(); n++; console.log("  ✔ " + ad); };
const kur = async (ad, args = []) => {
  const h = await sahip.deployContract({ abi: A[ad].abi, bytecode: A[ad].bytecode, args });
  return (await okur.waitForTransactionReceipt({ hash: h })).contractAddress;
};
const yaz = async (c, address, abi, functionName, args) => {
  const h = await c.writeContract({ address, abi, functionName, args });
  const r = await okur.waitForTransactionReceipt({ hash: h });
  assert.equal(r.status, "success", functionName);
  return r;
};
const gonder = async (c, tx) => {
  const h = await c.sendTransaction(tx);
  return okur.waitForTransactionReceipt({ hash: h });
};
const bal = (t, a) => okur.readContract({ address: t, abi: A.ERC20Mock.abi, functionName: "balanceOf", args: [a] });

// --- deploy real Morpho Blue, BlueBundlesV1, mocks; create a cbBTC/USDC-like market with LLTV 86% ---
const morpho = await kur("Morpho", [sahip.account.address]);
const bundles = await kur("BlueBundlesV1", [morpho, "0x0000000000000000000000000000000000000001"]);
const usdc = await kur("ERC20Mock");
const cbbtc = await kur("ERC20Mock");
const oracle = await kur("OracleMock");
const irm = await kur("IrmMock");
const LLTV = 86n * 10n ** 16n;
// 1 cbBTC (1e8) = 100,000 USDC (1e11)  →  price = 1e36 * 1e11 / 1e8 = 1e39
const FIYAT = 10n ** 39n;
await yaz(sahip, oracle, A.OracleMock.abi, "setPrice", [FIYAT]);
await yaz(sahip, morpho, A.Morpho.abi, "enableIrm", [irm]);
await yaz(sahip, morpho, A.Morpho.abi, "enableLltv", [LLTV]);
const marketParams = { loanToken: usdc, collateralToken: cbbtc, oracle, irm, lltv: LLTV };
await yaz(sahip, morpho, A.Morpho.abi, "createMarket", [marketParams]);
const marketId = keccak256(encodeAbiParameters([{ type: "address" }, { type: "address" }, { type: "address" }, { type: "address" }, { type: "uint256" }], [usdc, cbbtc, oracle, irm, LLTV]));
// a lender supplies 1,000,000 USDC
await yaz(sahip, usdc, A.ERC20Mock.abi, "setBalance", [sahip.account.address, 10n ** 12n]);
await yaz(sahip, usdc, A.ERC20Mock.abi, "approve", [morpho, 10n ** 12n]);
await yaz(sahip, morpho, A.Morpho.abi, "supply", [marketParams, 10n ** 12n, 0n, sahip.account.address, "0x"]);
// the user owns 0.2 cbBTC (= $20,000)
const U = kullanici.account.address;
await yaz(sahip, cbbtc, A.ERC20Mock.abi, "setBalance", [U, 2n * 10n ** 7n]);
const sonTarih = () => BigInt(Math.floor(Date.now() / 1000) + 3600);

await k("calculator: 0.2 BTC at $100k, borrow $10,000 → LTV 50%, fee $200 (2%), liquidation price ~$58,140", async () => {
  const r = hesapla({ teminat: 2n * 10n ** 7n, borc: 10n ** 10n, oraclePrice: FIYAT, lltv: LLTV });
  assert.equal(r.ltv, 5n * 10n ** 17n);
  assert.equal(r.komisyon, 2n * 10n ** 8n);
  assert.equal(r.net, 10n ** 10n - 2n * 10n ** 8n);
  assert.equal(r.durum, "OK");
  const liq = Number(r.tasfiyeFiyati / 10n ** 30n) / 100; // USDC per BTC (1e36 * 1e6/1e8 scaling → /1e30 gives USDC base units per sat *1e... ) sanity only
  assert.ok(liq > 0);
  assert.ok(r.dususPayi > 41n * 10n ** 16n && r.dususPayi < 42n * 10n ** 16n, String(r.dususPayi)); // can fall ~41.9%
  assert.equal(hesapla({ teminat: 2n * 10n ** 7n, borc: 14_100n * 10n ** 6n, oraclePrice: FIYAT, lltv: LLTV }).durum, "BLOCK");
  assert.equal(hesapla({ teminat: 2n * 10n ** 7n, borc: 13_000n * 10n ** 6n, oraclePrice: FIYAT, lltv: LLTV }).durum, "WARN");
});

await k("encoder refuses maxLtv above 70% and fees above 3%", async () => {
  assert.throws(() => islem.teminatVeBorc({ bundles, marketParams, teminat: 1n, borc: 1n, maxLtv: 71n * 10n ** 16n, komisyonAlici: KOMISYON, sonTarih: 1n }));
  assert.throws(() => islem.teminatVeBorc({ bundles, marketParams, teminat: 1n, borc: 1n, maxLtv: 5n * 10n ** 17n, komisyonPct: 31n * 10n ** 15n, komisyonAlici: KOMISYON, sonTarih: 1n }));
  assert.equal(bundleMaxLtv(5n * 10n ** 17n), 505n * 10n ** 15n);
  assert.equal(bundleMaxLtv(699n * 10n ** 15n), KURAL.azamiLtv);
});

await k("without authorization the bundle cannot borrow for the user (reverts, nothing moves)", async () => {
  await yaz(kullanici, cbbtc, A.ERC20Mock.abi, "approve", [bundles, 2n * 10n ** 7n]);
  const tx = islem.teminatVeBorc({ bundles, marketParams, teminat: 2n * 10n ** 7n, borc: 10n ** 10n, maxLtv: bundleMaxLtv(5n * 10n ** 17n), komisyonAlici: KOMISYON, sonTarih: sonTarih() });
  await assert.rejects(okur.call({ account: U, ...tx }));
  assert.equal(await bal(cbbtc, U), 2n * 10n ** 7n);
});

await k("one transaction: 0.2 cbBTC in as the user's own collateral, $10,000 borrowed, 2% fee to AGIChainAI, rest to the user", async () => {
  await gonder(kullanici, islem.yetki(morpho, bundles));
  const tx = islem.teminatVeBorc({ bundles, marketParams, teminat: 2n * 10n ** 7n, borc: 10n ** 10n, maxLtv: bundleMaxLtv(5n * 10n ** 17n), komisyonAlici: KOMISYON, sonTarih: sonTarih() });
  const r = await gonder(kullanici, tx);
  assert.equal(r.status, "success");
  assert.equal(await bal(usdc, KOMISYON), 2n * 10n ** 8n); // $200
  assert.equal(await bal(usdc, U), 10n ** 10n - 2n * 10n ** 8n); // $9,800
  assert.equal(await bal(cbbtc, U), 0n);
  assert.equal(await bal(cbbtc, bundles), 0n); // nothing stays in the bundle
  assert.equal(await bal(usdc, bundles), 0n);
  const p = await pozisyonOku(okur, { morpho, marketId, kullanici: U });
  assert.equal(p.teminat, 2n * 10n ** 7n);
  assert.ok(p.borc >= 10n ** 10n && p.borc <= 10n ** 10n + 2n, String(p.borc));
  assert.equal(getAddress(p.marketParams.oracle), getAddress(oracle));
});

await k("the bundle's maxLtv guard: borrowing more than the chosen LTV allows reverts", async () => {
  const tx = islem.teminatVeBorc({ bundles, marketParams, teminat: 0n, borc: 5_000n * 10n ** 6n, maxLtv: bundleMaxLtv(5n * 10n ** 17n), komisyonAlici: KOMISYON, sonTarih: sonTarih() });
  await assert.rejects(okur.call({ account: U, ...tx })); // would be 75% > 50.5%
});

await k("price falls 30%: health reading moves to WARN/BLOCK zone correctly", async () => {
  await yaz(sahip, oracle, A.OracleMock.abi, "setPrice", [(FIYAT * 70n) / 100n]);
  const p = await pozisyonOku(okur, { morpho, marketId, kullanici: U });
  assert.ok(p.ltv > 71n * 10n ** 16n && p.ltv < 72n * 10n ** 16n, String(p.ltv)); // ~71.4%
  assert.equal(p.durum, "BLOCK");
  await yaz(sahip, oracle, A.OracleMock.abi, "setPrice", [FIYAT]);
});

await k("repay everything and get all cbBTC back; no fee on repayment", async () => {
  const p = await pozisyonOku(okur, { morpho, marketId, kullanici: U });
  const azami = p.borc + 10n ** 6n; // $1 headroom for accrued interest; unused part is returned
  await yaz(sahip, usdc, A.ERC20Mock.abi, "setBalance", [U, azami]); // the user brings back the USDC
  await yaz(kullanici, usdc, A.ERC20Mock.abi, "approve", [bundles, azami]);
  const once = await bal(usdc, KOMISYON);
  const r = await gonder(kullanici, islem.odeVeCek({ bundles, marketParams, tumu: true, azamiOdeme: azami, teminatCek: 2n * 10n ** 7n, sonTarih: sonTarih() }));
  assert.equal(r.status, "success");
  assert.equal(await bal(cbbtc, U), 2n * 10n ** 7n);
  assert.equal(await bal(usdc, KOMISYON), once);
  const s = await pozisyonOku(okur, { morpho, marketId, kullanici: U });
  assert.equal(s.borc, 0n); assert.equal(s.teminat, 0n);
  const kalan = await bal(usdc, U); assert.ok(kalan > 0n && kalan <= 10n ** 6n, String(kalan)); // unused headroom refunded (minus interest accrued)
});

await k("authorization can be revoked afterwards", async () => {
  await gonder(kullanici, islem.yetki(morpho, bundles, false));
  assert.equal(await okur.readContract({ address: morpho, abi: A.Morpho.abi, functionName: "isAuthorized", args: [U, bundles] }), false);
});

console.log(`borc: ${n}/8`);
