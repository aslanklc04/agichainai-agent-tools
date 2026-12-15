// Offline tests of the one-signature flow's decisions (mock EIP-1193 wallet) and of the fixed-rate numbers.
// The same code is run against real contracts in test/borc-catal.mjs and in a real browser in test/sayfa-catal.mjs.
import assert from "node:assert";
import { topluDestek, topluGonder, borcCagrilari } from "../borc/tekimza.js";
import { SABIT_KURAL, sabitHesap, sabitIslem, brutHesapla, teklifCevir } from "../borc/sabit.js";
import { PIYASALAR, WAD } from "../borc/borc.js";
let n = 0; const k = async (ad, f) => { await f(); n++; console.log("  ✔ " + ad); };
const A = "0x000000000000000000000000000000000000dEaD", ks = (o) => ({ request: async ({ method }) => { const v = o[method]; if (v instanceof Error) throw v; return typeof v === "function" ? v() : v; } });
const kodlu = (code) => Object.assign(new Error("x"), { code });
await k("capabilities: supported / ready / per-chain / all-chains / missing / error", async () => {
  const d = (c) => topluDestek(ks({ wallet_getCapabilities: c }), A, 8453);
  assert.equal(await d({ "0x2105": { atomic: { status: "supported" } } }), "supported");
  assert.equal(await d({ "0x2105": { atomic: { status: "ready" } } }), "ready");
  assert.equal(await d({ "0x0": { atomic: { status: "supported" } } }), "supported");
  assert.equal(await d({ "0x1": { atomic: { status: "supported" } } }), null);
  assert.equal(await d({ "0x2105": { atomic: { status: "unsupported" } } }), null);
  assert.equal(await d(kodlu(-32601)), null); assert.equal(await d(null), null);
});
const g = (o) => topluGonder(ks(o), { hesap: A, chainId: 8453, cagrilar: [{ to: A }], bekle: 1, azamiMs: 40 });
await k("falls back to separate steps only when nothing was sent", async () => {
  for (const c of [5700, 5740, 5750, 5760, -32601, 4200]) assert.deepEqual(await g({ wallet_sendCalls: kodlu(c) }), { adimAdim: true });
  for (const c of [4001, -32603, -32000]) await assert.rejects(g({ wallet_sendCalls: kodlu(c) }));
  await assert.rejects(g({ wallet_sendCalls: {} }), /no batch id/);
});
await k("status codes: confirmed, rejected, reverted, partial, pending too long", async () => {
  const s = (status, receipts) => g({ wallet_sendCalls: { id: "0x1" }, wallet_getCallsStatus: { status, receipts } });
  assert.deepEqual(await s(200, [{ status: "0x1", transactionHash: "0xab" }]), { hash: "0xab" });
  await assert.rejects(s(200, [{ status: "0x0" }]), /failed/); await assert.rejects(s(400), /could not submit/);
  await assert.rejects(s(500), /reverted/); await assert.rejects(s(600), /part/); await assert.rejects(s(100), /do not send twice/);
});
await k("batch leaves an existing permission alone and skips an approval that is already enough", async () => {
  const b = { P: PIYASALAR["base-cbbtc"], marketParams: { loanToken: A, collateralToken: A, oracle: A, irm: A, lltv: 1n }, teminat: 5n, borc: 1n, maxLtv: 1n, komisyonAlici: A, sonTarih: 1n };
  assert.equal(borcCagrilari(b).length, 4); assert.equal(borcCagrilari({ ...b, yetkili: true, izin: 5n }).length, 1); assert.equal(borcCagrilari({ ...b, eksikWeth: 1n }).length, 5);
});
await k("fixed rate: fee is a share of the raised amount, all-in yearly cost includes it, ceiling drives the 70% cap", async () => {
  const b = { net: 100_000000n, ortFiyat: 98n * 10n ** 16n, enKotuFiyat: 97n * 10n ** 16n, vade: 100 * 86400, simdi: 0, teminat: 10n ** 6n, oraclePrice: 45_000n * 10n ** 34n, lltv: 86n * 10n ** 16n };
  assert.equal(brutHesapla(100_000000n, 2n * 10n ** 16n), 102_040816n);
  assert.equal(SABIT_KURAL.komisyonPct, 10n ** 16n);
  const r = sabitHesap({ ...b, komisyonPct: 2n * 10n ** 16n }), bir = sabitHesap(b);
  assert.ok(r.azamiBirim > r.birim && r.toplamYillik > r.faizYillik && bir.toplamYillik < r.toplamYillik); assert.equal(r.durum, "OK");
  assert.equal(sabitHesap({ ...b, oraclePrice: b.oraclePrice / 4n }).durum, "BLOCK");
  console.log("    all-in yearly cost, 100 days, 2.04% interest: fee 2% →", Number(r.toplamYillik * 10000n / WAD) / 100 + "%", "· fee 1% →", Number(bir.toplamYillik * 10000n / WAD) / 100 + "%");
  assert.throws(() => sabitIslem.teminatVeBorc({ market: {}, teklifler: [{}], azamiBirim: 1n, komisyonPct: 4n * 10n ** 16n }), /3%/);
  assert.throws(() => sabitIslem.teminatVeBorc({ market: {}, teklifler: [], azamiBirim: 1n }), /offers/);
});
// Optional: byte-for-byte comparison with Morpho's own SDK (npm i --no-save @morpho-org/morpho-sdk).
let sdk = null; try { sdk = await import("@morpho-org/morpho-sdk"); } catch {}
if (sdk) await k("calldata is identical to @morpho-org/morpho-sdk", async () => {
  const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", CB = "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf", O = "0x663BECd10daE6C4A3Dcd89F1d76c1174199639B9", Z = "0x0000000000000000000000000000000000000000", H = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426";
  const ham = { chain_id: 8453, midnight: "0xAdedD8ab6dE832766Fedf0FaC4992E5C4D3EA18A", loan_token: USDC, collaterals: [{ token: CB, lltv: "860000000000000000", liquidation_cursor: "300000000000000000", oracle: O }], maturity: 1806048000, rcf_threshold: "0", enter_gate: Z, liquidator_gate: Z };
  const t = teklifCevir({ units: "200000000", ratifier_data: "0x12", valid_until: 1, offer: { market: ham, buy: true, maker: A, max_units: "0", start: 1, expiry: 1806000000, tick: 4988, group: "0x" + "11".repeat(32), callback: A, callback_data: "0x", receiver_if_maker_is_seller: Z, ratifier: A, reduce_only: false, max_assets: "1000000000", continuous_fee_cap: "0" } });
  const market = t.offer.market, takeableOffers = [{ offer: t.offer, units: t.units, ratifierData: t.ratifierData }];
  const s = sdk.midnightSupplyCollateralTakeBorrow({ chainId: 8453, market, target: { type: "assets", assets: 100_000000n, maxUnits: 110_000000n }, receiver: H, collateralSupplies: [{ collateralIndex: 0n, assets: 5n }], takeableOffers, deadline: 99n, referralFeePct: SABIT_KURAL.komisyonPct, referralFeeRecipient: H });
  const b = sabitIslem.teminatVeBorc({ market, index: 0, teminat: 5n, net: 100_000000n, azamiBirim: 110_000000n, teklifler: [t], hesap: H, komisyonAlici: H, sonTarih: 99n });
  assert.equal(b.data.toLowerCase(), s.data.toLowerCase()); assert.equal(b.to, s.to);
  const s2 = sdk.midnightRepayWithdrawCollateral({ chainId: 8453, market, repay: { type: "full", maxBuyerAssets: 7n }, collateralWithdrawals: [{ collateralIndex: 0n, assets: (1n << 256n) - 1n }], collateralReceiver: H, deadline: 99n });
  assert.equal(sabitIslem.hepsiniOde({ market, index: 0, azamiOdeme: 7n, hesap: H, sonTarih: 99n }).data.toLowerCase(), s2.data.toLowerCase());
});
console.log(`tekimza: ${n}${sdk ? "" : " (SDK comparison skipped)"}`);
