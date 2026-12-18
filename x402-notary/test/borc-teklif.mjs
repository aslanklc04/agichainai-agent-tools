// 1.15.0: free borrow quote + loan health (read-only). Pure math with real-looking numbers, a mocked chain,
// and the Worker routes' error paths. No network.
import assert from "node:assert";
import { teklifHesapla, saglikHesapla, teklifVer, saglikVer, apyYuzde, baglanti } from "../borc/teklif.js";
import { hesapla, WAD } from "../borc/borc.js";

let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };
const LLTV = 86n * 10n ** 16n;
const btcFiyat = (usd) => BigInt(usd) * 10n ** 6n * 10n ** 36n / 10n ** 8n; // oracle scale for cbBTC(8)/USDC(6)

// 1) 0.5 BTC at $44,000 → collateral $22,000, cap 70% → $15,400; default 50% → $11,000, fee 2% = $220
{
  const t = teklifHesapla({ piyasa: "base-cbbtc", teminat: 50_000_000n, oraclePrice: btcFiyat(44000), lltv: LLTV, saniyeOrani: 1_500_000_000n });
  assert.equal(t.collateral.valueUsd, 22000); assert.equal(t.maxBorrowUsd, 15400); assert.equal(t.borrowUsd, 11000);
  assert.equal(t.feeUsd, 220); assert.equal(t.youReceiveUsd, 10780); assert.equal(t.loanToValuePct, 50); assert.equal(t.status, "OK");
  // liquidation when 11000 > value*0.86 → price 11000/0.86/0.5 ≈ 25,581
  assert.ok(Math.abs(t.liquidationPriceUsd - 25581.4) < 1, String(t.liquidationPriceUsd));
  assert.ok(t.priceCanFallPct > 41 && t.priceCanFallPct < 42.2, String(t.priceCanFallPct));
  assert.ok(t.borrowApyPct > 4.8 && t.borrowApyPct < 4.9, String(t.borrowApyPct)); // 1.5e9/s ≈ 4.85% APY
  ok("0.5 BTC @ $44k: cap $15,400, default $11,000, fee $220, liquidation ≈ $25,581, APY ≈ 4.85%");
}
// 2) asking above the cap → ABOVE_CAP with the max; 65% → WARN
{
  const a = teklifHesapla({ piyasa: "base-cbbtc", teminat: 50_000_000n, borc: 20_000_000_000n, oraclePrice: btcFiyat(44000), lltv: LLTV });
  assert.equal(a.status, "ABOVE_CAP"); assert.ok(a.statusNote.includes("15,400"));
  const w = teklifHesapla({ piyasa: "base-cbbtc", teminat: 50_000_000n, borc: 14_300_000_000n, oraclePrice: btcFiyat(44000), lltv: LLTV });
  assert.equal(w.status, "WARN");
  ok("above 70% → ABOVE_CAP (shows the max), 65% → WARN");
}
// 3) ETH market uses 18 decimals
{
  const fiyat = 1425n * 10n ** 6n * 10n ** 36n / 10n ** 18n;
  const t = teklifHesapla({ piyasa: "base-weth", teminat: 2n * 10n ** 18n, oraclePrice: fiyat, lltv: LLTV });
  assert.equal(t.collateral.valueUsd, 2850); assert.equal(t.borrowUsd, 1425); assert.equal(t.collateral.token, "WETH");
  ok("2 ETH @ $1,425 → $1,425 at 50%");
}
// 4) health levels and repay-to-60% amount
{
  const p = (borcUsd, btc, fiyatUsd) => { const teminat = BigInt(Math.round(btc * 1e8)); const borc = BigInt(borcUsd) * 10n ** 6n; const oraclePrice = btcFiyat(fiyatUsd);
    return { marketParams: { lltv: LLTV }, fiyat: oraclePrice, borc, teminat, ...hesapla({ teminat: 0n, borc: 0n, oraclePrice, lltv: LLTV, oncekiBorc: borc, oncekiTeminat: teminat }) }; };
  assert.equal(saglikHesapla("base-cbbtc", p(0, 0, 44000)).hasPosition, false);
  const s = saglikHesapla("base-cbbtc", p(17600, 0.5, 44000)); // 80% → high
  assert.equal(s.level, "high"); assert.equal(s.loanToValuePct, 80); assert.equal(s.repayToReach60PctUsd, 4400);
  assert.equal(saglikHesapla("base-cbbtc", p(18500, 0.5, 44000)).level, "critical");
  assert.equal(saglikHesapla("base-cbbtc", p(5000, 0.5, 44000)).level, "ok");
  assert.equal(saglikHesapla("base-cbbtc", p(0, 0.5, 44000)).level, "no-debt");
  ok("health: none / no-debt / ok / high (repay $4,400 to reach 60%) / critical");
}
// 5) link: only safe params, ref must be an address
{
  const l = baglanti({ piyasa: "base-weth", teminat: "2", borc: "1425", ref: "0x0000000000000000000000000000000000000001" });
  assert.equal(l, "https://agichainai.com/borrow/?market=base-weth&collateral=2&borrow=1425&ref=0x0000000000000000000000000000000000000001");
  assert.ok(!baglanti({ piyasa: "base-cbbtc", teminat: "1", ref: "<script>" }).includes("ref="));
  assert.equal(apyYuzde(0n), 0);
  ok("prefilled link; bad ref dropped");
}
// 6) teklifVer / saglikVer with a mocked chain
{
  const sahte = {
    readContract: async ({ functionName }) => {
      if (functionName === "idToMarketParams") return ["0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf", "0x0000000000000000000000000000000000000011", "0x0000000000000000000000000000000000000022", LLTV];
      if (functionName === "market") return [10n ** 15n, 10n ** 15n, 5n * 10n ** 14n, 5n * 10n ** 14n, 0n, 0n];
      if (functionName === "position") return [0n, 4n * 10n ** 11n * 10n ** 6n / 10n ** 6n * 0n + 0n, 0n];
      if (functionName === "price") return btcFiyat(44000);
      if (functionName === "borrowRateView") return 1_500_000_000n;
      throw new Error("unexpected " + functionName);
    },
  };
  const t = await teklifVer(sahte, { piyasa: "base-cbbtc", collateral: "0.5" });
  assert.equal(t.borrowUsd, 11000); assert.ok(t.openOnPage.endsWith("market=base-cbbtc&collateral=0.5&borrow=11000"));
  assert.ok(t.risk.includes("86%") && t.risk.includes("never holds funds"));
  await assert.rejects(teklifVer(sahte, { piyasa: "base-cbbtc" }), /collateral/);
  await assert.rejects(teklifVer(sahte, { piyasa: "base-cbbtc", collateral: "-1" }), /positive/);
  await assert.rejects(teklifVer(sahte, { piyasa: "base-cbbtc", collateral: "1", ltv: "90" }), /ltv/);
  await assert.rejects(teklifVer(sahte, { piyasa: "nope", collateral: "1" }), /market/);
  const s = await saglikVer(() => sahte, { adres: "0x0000000000000000000000000000000000000001", piyasa: "base-cbbtc" });
  assert.equal(s.positions[0].hasPosition, false); assert.equal(s.worst, null);
  await assert.rejects(saglikVer(() => sahte, { adres: "abc" }), /address/);
  ok("mocked chain: quote with link, input errors, health with no position");
}
// 7) Worker routes: 400 on bad input, 503 when the chain is unreachable, counted in the funnel
{
  const { base } = await import("viem/chains");
  const { uygulamaKur } = await import("../src/app.js");
  const { BASE_LP } = await import("../src/lplock.js");
  const { TOOL_MANIFESTS } = await import("../src/manifests.js");
  const { huniSinifi } = await import("../src/huni.js");
  const KOK = "https://t.test";
  const app = uygulamaKur({ chain: base, network: "eip155:8453", rpcUrl: ["http://127.0.0.1:1"], privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
    facilitator: { getSupported: async () => ({ kinds: [{ x402Version: 2, scheme: "exact", network: "eip155:8453" }], extensions: [], signers: {} }), verify: async () => ({ isValid: false }), settle: async () => ({ success: false }) },
    facilitatorName: "test", price: "$0.02", adres: { noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc", noterAgi: "0x246a17b76e5F3cdF960683f70D1169677488f514", usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a", router02: "0x2626664c2603336E57B271c5C0b26F421741e481" },
    lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001", txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: KOK }).app;
  const r1 = await app.request(KOK + "/borrow/quote?market=base-cbbtc"); assert.equal(r1.status, 400); assert.ok((await r1.json()).example);
  const r2 = await app.request(KOK + "/borrow/health?address=nope"); assert.equal(r2.status, 400);
  const r3 = await app.request(KOK + "/borrow/quote?market=base-cbbtc&collateral=0.5"); assert.equal(r3.status, 503);
  assert.equal(huniSinifi({ path: "/borrow/quote", status: 200 }), "borrowQuote");
  assert.equal(huniSinifi({ path: "/borrow/health", status: 400 }), "borrowHealthError");
  ok("routes: 400 with example, 503 when the chain is down, funnel classes");
}
console.log(`borc-teklif: ${n}/7`);
