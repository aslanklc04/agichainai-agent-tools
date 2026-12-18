// Free "borrow quote" and "loan health" for AI agents and people (agichainai.com/borrow).
// Read-only: reads Morpho Blue on-chain, never touches funds, never signs. The owner signs on the page.
// Agents call these to answer "how much can I borrow against my BTC/ETH without selling?" and
// "is my Morpho loan safe?", and hand the owner a prefilled link. Our only income stays the disclosed
// one-time referral fee taken when a loan is actually opened on the page.
import { parseAbi, parseUnits, formatUnits, getAddress } from "viem";
import { PIYASALAR, KURAL, WAD, MORPHO_ABI, hesapla, pozisyonOku } from "./borc.js";

export const SAYFA = "https://agichainai.com/borrow/";
const YIL_SN = 365 * 24 * 3600;
const IRM_ABI = parseAbi([
  "function borrowRateView((address loanToken, address collateralToken, address oracle, address irm, uint256 lltv) marketParams, (uint128 totalSupplyAssets, uint128 totalSupplyShares, uint128 totalBorrowAssets, uint128 totalBorrowShares, uint128 lastUpdate, uint128 fee) market) view returns (uint256)",
]);

export const RISK = "Variable rate. Morpho liquidates the position if its loan-to-value passes 86% (part of the collateral is sold with a penalty). This page never opens a loan above 70%. Repay any time; no fixed term. Non-custodial: the owner signs every transaction; AGIChainAI never holds funds. Not financial advice.";

const yuzdeSayi = (w) => Number((w * 10000n) / WAD) / 100; // WAD → percent (2 decimals)
const usd6 = (u) => Number(formatUnits(u, 6));
const birimFiyat = (oraclePrice, ondalik) => Number(formatUnits((oraclePrice * 10n ** BigInt(ondalik)) / 10n ** 36n, 6)); // USDC per 1 collateral unit

/** Per-second borrow rate (WAD) → yearly APY in percent. */
export function apyYuzde(saniyeOrani) {
  const r = Number(saniyeOrani) / 1e18;
  return Math.round((Math.expm1(r * YIL_SN)) * 10000) / 100;
}

/** Parses a positive decimal amount; returns base units or throws a user error. */
function miktar(s, ondalik, ad) {
  const t = String(s ?? "").trim();
  if (!t) return null;
  if (!/^\d{1,15}(\.\d{1,18})?$/.test(t)) throw kullaniciHatasi(`${ad} must be a positive number like 0.5`);
  const v = parseUnits(t, ondalik);
  if (v === 0n) throw kullaniciHatasi(`${ad} must be above zero`);
  return v;
}
function kullaniciHatasi(m) { const e = new Error(m); e.kullanici = true; return e; }

/** Prefilled page link: the owner opens it, checks the numbers and signs. */
export function baglanti({ piyasa, teminat, borc, ref }) {
  const q = new URLSearchParams({ market: piyasa });
  if (teminat) q.set("collateral", teminat);
  if (borc) q.set("borrow", borc);
  if (ref && /^0x[0-9a-fA-F]{40}$/.test(ref)) q.set("ref", ref);
  return SAYFA + "?" + q.toString();
}

/**
 * Pure quote from on-chain numbers (testable without a chain).
 * teminat: collateral in base units; borc: wanted USDC (base units) or null → suggest at hedefLtv.
 */
export function teklifHesapla({ piyasa, teminat, borc = null, oraclePrice, lltv, saniyeOrani = null, hedefLtv = 50n * 10n ** 16n }) {
  const P = PIYASALAR[piyasa];
  const bos = hesapla({ teminat, borc: 0n, oraclePrice, lltv });
  const azami = bos.azamiBorc > 0n ? bos.azamiBorc : 0n; // at the 70% product cap
  let istenen = borc;
  if (istenen === null) istenen = (bos.teminatDegeri * hedefLtv) / WAD;
  const r = hesapla({ teminat, borc: istenen, oraclePrice, lltv });
  const ust = istenen > azami;
  return {
    market: piyasa,
    marketName: P.etiket,
    collateral: { amount: formatUnits(teminat, P.ondalik), token: P.teminatSembol, asset: P.varlik, valueUsd: usd6(bos.teminatDegeri) },
    priceUsd: birimFiyat(oraclePrice, P.ondalik),
    maxBorrowUsd: usd6(azami),
    maxBorrowNote: "70% loan-to-value product cap (the market liquidates at 86%)",
    borrowUsd: usd6(istenen),
    feeUsd: usd6(r.komisyon),
    feePct: yuzdeSayi(KURAL.komisyonPct),
    youReceiveUsd: usd6(r.net),
    loanToValuePct: yuzdeSayi(r.ltv),
    liquidationPriceUsd: istenen === 0n ? null : birimFiyat(r.tasfiyeFiyati, P.ondalik),
    priceCanFallPct: istenen === 0n ? null : yuzdeSayi(r.dususPayi),
    borrowApyPct: saniyeOrani === null ? null : apyYuzde(saniyeOrani),
    rateType: "variable",
    status: ust ? "ABOVE_CAP" : r.durum,
    statusNote: ust ? `Above the 70% cap: at most ${usd6(azami).toLocaleString("en-US")} USDC for this collateral.` : r.durum === "WARN" ? "Allowed but above 60%: a smaller loan leaves more room before liquidation." : "Within the safe range of this page.",
  };
}

/** Pure health view of an existing position (from pozisyonOku output). */
export function saglikHesapla(piyasa, p) {
  const P = PIYASALAR[piyasa];
  if (p.borc === 0n && p.teminat === 0n) return { market: piyasa, marketName: P.etiket, hasPosition: false };
  const ltv = yuzdeSayi(p.ltv);
  const seviye = p.borc === 0n ? "no-debt" : ltv >= 82 ? "critical" : ltv >= 78 ? "high" : ltv >= 72 ? "watch" : "ok";
  const oneri = {
    "no-debt": "Collateral only, no loan: nothing can be liquidated.",
    ok: "Healthy. Turn on free phone alerts so you hear early if the price falls.",
    watch: `Loan-to-value ${ltv}%. Consider adding ${P.teminatSembol} or repaying part of the loan to get back under 70%.`,
    high: `Loan-to-value ${ltv}%: liquidation starts at 86%. Add ${P.teminatSembol} or repay part of the loan soon.`,
    critical: `Loan-to-value ${ltv}%: liquidation is close (86%). Add collateral or repay now.`,
  }[seviye];
  // USDC to repay to get back to 60% LTV (0 if already below)
  const hedef = (p.teminatDegeri * 60n * 10n ** 16n) / WAD;
  const geriOde = p.borc > hedef ? p.borc - hedef : 0n;
  return {
    market: piyasa,
    marketName: P.etiket,
    hasPosition: true,
    collateral: { amount: formatUnits(p.teminat, P.ondalik), token: P.teminatSembol, valueUsd: usd6(p.teminatDegeri) },
    debtUsd: usd6(p.borc),
    loanToValuePct: p.borc === 0n ? 0 : ltv,
    liquidationAtPct: yuzdeSayi(p.marketParams.lltv),
    priceUsd: birimFiyat(p.fiyat, P.ondalik),
    liquidationPriceUsd: p.borc === 0n ? null : birimFiyat(p.tasfiyeFiyati, P.ondalik),
    priceCanFallPct: p.borc === 0n ? null : yuzdeSayi(p.dususPayi),
    level: seviye,
    advice: oneri,
    repayToReach60PctUsd: usd6(geriOde),
  };
}

/** Reads market + rate and quotes. okur: a viem public client for the market's chain. */
export async function teklifVer(okur, { piyasa = "base-cbbtc", collateral, borrow, ltv, ref }) {
  const P = PIYASALAR[piyasa];
  if (!P) throw kullaniciHatasi("market must be one of: " + Object.keys(PIYASALAR).join(", "));
  const teminat = miktar(collateral, P.ondalik, "collateral");
  if (teminat === null) throw kullaniciHatasi(`add ?collateral=<amount of ${P.teminatSembol}>, e.g. collateral=0.5`);
  const borc = miktar(borrow, 6, "borrow");
  let hedef = 50n * 10n ** 16n;
  if (ltv !== undefined && ltv !== null && ltv !== "") {
    const l = Number(ltv);
    if (!(l > 0 && l <= 70)) throw kullaniciHatasi("ltv must be between 1 and 70 (percent)");
    hedef = BigInt(Math.round(l * 100)) * 10n ** 14n;
  }
  const p = await pozisyonOku(okur, { morpho: P.morpho, marketId: P.marketId });
  let oran = null;
  try {
    const m = await okur.readContract({ address: P.morpho, abi: MORPHO_ABI, functionName: "market", args: [P.marketId] });
    oran = await okur.readContract({ address: p.marketParams.irm, abi: IRM_ABI, functionName: "borrowRateView", args: [p.marketParams, { totalSupplyAssets: m[0], totalSupplyShares: m[1], totalBorrowAssets: m[2], totalBorrowShares: m[3], lastUpdate: m[4], fee: m[5] }] });
  } catch { oran = null; }
  const t = teklifHesapla({ piyasa, teminat, borc, oraclePrice: p.fiyat, lltv: p.marketParams.lltv, saniyeOrani: oran, hedefLtv: hedef });
  const borcYazi = String(Math.floor(t.borrowUsd));
  return {
    ...t,
    openOnPage: baglanti({ piyasa, teminat: String(collateral).trim(), borc: t.status === "ABOVE_CAP" ? String(Math.floor(t.maxBorrowUsd)) : borcYazi, ref }),
    howItWorks: "The owner opens the link, connects their own wallet and signs. With a smart wallet everything is one signature. AGIChainAI never holds funds.",
    risk: RISK,
    alerts: "Free liquidation alerts by phone: POST /borrow/alerts {address, market} or the button on the page.",
    source: "Morpho Blue on-chain (market " + P.marketId + "), read now.",
  };
}

/** Health for one market or all markets of a chain group. okurAl(piyasa) → client. */
export async function saglikVer(okurAl, { adres, piyasa }) {
  let a;
  try { a = getAddress(String(adres || "").trim()); } catch { throw kullaniciHatasi("add ?address=0x… (the wallet that holds the Morpho loan)"); }
  const liste = piyasa ? [piyasa] : Object.keys(PIYASALAR);
  for (const k of liste) if (!PIYASALAR[k]) throw kullaniciHatasi("market must be one of: " + Object.keys(PIYASALAR).join(", "));
  const sonuc = await Promise.all(liste.map(async (k) => {
    try { const P = PIYASALAR[k]; const p = await pozisyonOku(okurAl(k), { morpho: P.morpho, marketId: P.marketId, kullanici: a }); return saglikHesapla(k, p); }
    catch { return { market: k, error: "could not read this market right now" }; }
  }));
  const acik = sonuc.filter((x) => x.hasPosition);
  const enKotu = acik.reduce((m, x) => (x.loanToValuePct > (m?.loanToValuePct ?? -1) ? x : m), null);
  return {
    address: a,
    positions: sonuc,
    worst: enKotu ? { market: enKotu.market, level: enKotu.level, loanToValuePct: enKotu.loanToValuePct } : null,
    manageOnPage: SAYFA + (enKotu ? "?market=" + enKotu.market : ""),
    note: "Works for any Morpho Blue position in these markets, whichever app opened it (positions are public on-chain). Read-only.",
    alerts: "Free liquidation alerts by phone: POST /borrow/alerts {address, market}.",
  };
}
