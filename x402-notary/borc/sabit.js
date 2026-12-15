// Fixed-rate borrowing on Morpho Midnight (Base). Pure builders and checks: no wallet, no custody.
// The borrower sells debt units to lenders' resting offers: 1 unit = 1 USDC owed on the due date. The difference between
// the units owed and the USDC received is the whole interest, known before signing.
import { encodeFunctionData, parseAbi, getAddress } from "viem";
import { WAD, ORACLE_SCALE, KURAL, BASE, MORPHO_ABI, ORACLE_ABI, islem } from "./borc.js";

export const MIDNIGHT = {
  chainId: 8453,
  midnight: "0xAdedD8ab6dE832766Fedf0FaC4992E5C4D3EA18A", // @morpho-org/morpho-ts address registry
  bundles: "0x0bF30B530f816a619C3F28a3b9f44C441122555D", // MidnightBundlesV2
  api: "https://api.morpho.org/v0/midnight",
  usdc: BASE.usdc,
};
export const SABIT_KURAL = {
  azamiLtv: KURAL.azamiLtv, // 70%, measured on the MAXIMUM debt the signature allows
  enAzLltvPayi: 7n * 10n ** 16n, // market liquidation threshold must be at least 7 points above the 70% cap
  komisyonPct: 10n ** 16n, // 1% of the USDC raised, one time (founder's decision, 15 Dec 2026; the variable-rate page stays at 2%)
  azamiKomisyon: KURAL.azamiKomisyon,
  enAzGun: 14, // nothing shorter: a one-time fee makes very short loans expensive
  kayma: 0.5, // % price slippage passed to the quote
};
const SIFIR = "0x0000000000000000000000000000000000000000";
const MAX = (1n << 256n) - 1n;
const YIL = 365n * 86400n;

const MKT = "(uint256 chainId, address midnight, address loanToken, (address token, uint256 lltv, uint256 liquidationCursor, address oracle)[] collateralParams, uint256 maturity, uint256 rcfThreshold, address enterGate, address liquidatorGate)";
const OFFER = `(${MKT} market, bool buy, address maker, uint256 start, uint256 expiry, uint256 tick, bytes32 group, address callback, bytes callbackData, address receiverIfMakerIsSeller, address ratifier, bool reduceOnly, uint128 maxUnits, uint128 maxAssets, uint256 continuousFeeCap)`;
export const MIDNIGHT_ABI = parseAbi([
  `function toMarket(bytes32 id) view returns (${MKT})`,
  "function position(bytes32 id, address user) view returns (uint128 credit, uint128 pendingFee, uint128 lastLossFactor, uint128 lastAccrual, uint128 debt, uint128 collateralBitmap)",
  "function collateral(bytes32 id, address user, uint256 index) view returns (uint128)",
  "function settlementFee(bytes32 id, uint256 timeToMaturity) view returns (uint256)",
  "function isAuthorized(address authorizer, address authorized) view returns (bool)",
  "function setIsAuthorized(address authorized, bool newIsAuthorized, address onBehalf)",
  `function liquidate(${MKT} market, uint256 collateralIndex, uint256 seizedAssets, uint256 repaidUnits, address borrower, bool postMaturityMode, address receiver, address callback, bytes data) returns (uint256, uint256)`,
]);
const FILL = `(${OFFER} offer, bytes ratifierData, uint256 units)`;
export const MIDNIGHT_BUNDLES_ABI = parseAbi([
  `function midnightBundlesV2SupplyCollateralAndSellWithAssetsTarget(${MKT} market, uint256 targetSellerAssets, uint256 maxUnits, bool reduceOnly, address receiver, (uint256 collateralIndex, uint256 assets)[] collateralSupplies, ${FILL}[] offerFills, uint256 referralFeePct, address referralFeeRecipient, uint256 deadline, address wrappedNative) payable`,
  `function midnightBundlesV2BuyWithUnitsTargetAndWithdrawCollateral(${MKT} market, uint256 targetUnits, uint256 maxBuyerAssets, bool reduceOnly, bool repayEnabled, ${FILL}[] offerFills, (uint256 collateralIndex, uint256 assets)[] collateralWithdrawals, address collateralReceiver, uint256 referralFeePct, address referralFeeRecipient, uint256 maxContinuousFee, uint256 deadline, address wrappedNative) payable`,
]);

const yukari = (a, b, c) => (a * b + c - 1n) / c;

/**
 * Midnight markets are permissionless, so a market is offered only when its on-chain parameters pass every check:
 * USDC loan, the expected collateral, the SAME price oracle as our Morpho Blue market for that asset, a liquidation
 * threshold well above our cap, no gates, and enough time left. Returns { index, lltv } or throws the reason.
 */
export function piyasaDogrula(m, { teminat, oracle, simdi }) {
  const es = (a, b) => getAddress(a) === getAddress(b);
  if (m.chainId !== BigInt(MIDNIGHT.chainId) || !es(m.midnight, MIDNIGHT.midnight)) throw new Error("not a Base Midnight market");
  if (!es(m.loanToken, MIDNIGHT.usdc)) throw new Error("loan token is not USDC");
  if (!es(m.enterGate, SIFIR) || !es(m.liquidatorGate, SIFIR)) throw new Error("market has a gate");
  const index = m.collateralParams.findIndex((c) => es(c.token, teminat));
  if (index < 0) throw new Error("collateral not accepted");
  const c = m.collateralParams[index];
  if (!es(c.oracle, oracle)) throw new Error("unknown price oracle");
  if (c.lltv < SABIT_KURAL.azamiLtv + SABIT_KURAL.enAzLltvPayi) throw new Error("liquidation threshold too close to the 70% cap");
  if (Number(m.maturity) - simdi < SABIT_KURAL.enAzGun * 86400) throw new Error("due date too close");
  return { index, lltv: c.lltv };
}

/** API offers (snake_case) → contract structs. */
export function teklifCevir(t) {
  const o = t.offer, m = o.market, n = (x) => BigInt(x);
  const market = { chainId: n(m.chain_id), midnight: m.midnight, loanToken: m.loan_token, collateralParams: m.collaterals.map((c) => ({ token: c.token, lltv: n(c.lltv), liquidationCursor: n(c.liquidation_cursor), oracle: c.oracle })), maturity: n(m.maturity), rcfThreshold: n(m.rcf_threshold), enterGate: m.enter_gate, liquidatorGate: m.liquidator_gate };
  return {
    units: n(t.units), ratifierData: t.ratifier_data, gecerli: Number(t.valid_until),
    offer: { market, buy: o.buy, maker: o.maker, start: n(o.start), expiry: n(o.expiry), tick: n(o.tick), group: o.group, callback: o.callback, callbackData: o.callback_data, receiverIfMakerIsSeller: o.receiver_if_maker_is_seller, ratifier: o.ratifier, reduceOnly: o.reduce_only, maxUnits: n(o.max_units), maxAssets: n(o.max_assets), continuousFeeCap: n(o.continuous_fee_cap) },
  };
}

/** USDC that must be raised so the borrower receives `net` after the fee. The bundle grosses up the same way: fee = pct of the raised amount. */
export const brutHesapla = (net, komisyonPct) => (net * WAD) / (WAD - komisyonPct);

/**
 * Everything shown before signing. Prices are WAD-scaled USDC per unit; `uzlasmaUcreti` is Midnight's own settlement fee
 * (the taker pays it). `azamiBirim` is the hard on-chain ceiling on the amount owed: the transaction reverts above it.
 */
export function sabitHesap({ net, komisyonPct = SABIT_KURAL.komisyonPct, ortFiyat, enKotuFiyat, uzlasmaUcreti = 0n, vade, simdi, teminat, oraclePrice, lltv, oncekiBorc = 0n, oncekiTeminat = 0n }) {
  const brut = brutHesapla(net, komisyonPct);
  const birim = yukari(brut, WAD, ortFiyat - uzlasmaUcreti);
  const azamiBirim = yukari(brut, WAD, enKotuFiyat - uzlasmaUcreti);
  const sure = BigInt(vade - simdi);
  const teminatDegeri = ((oncekiTeminat + teminat) * oraclePrice) / ORACLE_SCALE;
  const borc = oncekiBorc + azamiBirim;
  const ltv = teminatDegeri === 0n ? MAX : yukari(borc, WAD, teminatDegeri);
  const yillik = (odenecek, eline) => ((odenecek - eline) * WAD * YIL) / (eline * sure);
  return {
    brut, komisyon: brut - net, birim, azamiBirim, ltv, teminatDegeri,
    faiz: birim - brut, // interest until the due date, USDC
    faizYillik: yillik(birim, brut), // the market rate
    toplamYillik: yillik(birim, net), // rate + our one-time fee: the honest all-in yearly cost
    tasfiyeFiyati: oncekiTeminat + teminat === 0n ? 0n : yukari(yukari(borc, WAD, lltv), ORACLE_SCALE, oncekiTeminat + teminat),
    durum: ltv > SABIT_KURAL.azamiLtv ? "BLOCK" : ltv > KURAL.uyariLtv ? "WARN" : "OK",
  };
}

export const sabitIslem = {
  yetki: (hesap, ver = true) => ({ to: MIDNIGHT.midnight, data: encodeFunctionData({ abi: MIDNIGHT_ABI, functionName: "setIsAuthorized", args: [MIDNIGHT.bundles, ver, getAddress(hesap)] }) }),
  /** Deposit collateral and borrow `net` USDC at a fixed rate; owes at most `azamiBirim` USDC on the due date. */
  teminatVeBorc: ({ market, index, teminat, net, azamiBirim, teklifler, hesap, komisyonPct = SABIT_KURAL.komisyonPct, komisyonAlici, sonTarih }) => {
    if (komisyonPct > SABIT_KURAL.azamiKomisyon) throw new Error("fee must stay at or below 3%");
    if (azamiBirim <= 0n || azamiBirim >= 1n << 128n) throw new Error("debt ceiling missing");
    if (!teklifler.length) throw new Error("no lender offers");
    return {
      to: MIDNIGHT.bundles,
      data: encodeFunctionData({ abi: MIDNIGHT_BUNDLES_ABI, functionName: "midnightBundlesV2SupplyCollateralAndSellWithAssetsTarget", args: [market, net, azamiBirim, false, getAddress(hesap), teminat > 0n ? [{ collateralIndex: BigInt(index), assets: teminat }] : [], teklifler.map(({ offer, units, ratifierData }) => ({ offer, units, ratifierData })), komisyonPct, getAddress(komisyonAlici), sonTarih, SIFIR] }),
    };
  },
  /** Repay the whole debt at face value (any time, before or after the due date) and take all collateral back. No fee. */
  hepsiniOde: ({ market, index, azamiOdeme, hesap, sonTarih }) => ({
    to: MIDNIGHT.bundles,
    data: encodeFunctionData({ abi: MIDNIGHT_BUNDLES_ABI, functionName: "midnightBundlesV2BuyWithUnitsTargetAndWithdrawCollateral", args: [market, MAX, azamiOdeme, true, true, [], [{ collateralIndex: BigInt(index), assets: MAX }], getAddress(hesap), 0n, SIFIR, 0n, sonTarih, SIFIR] }),
  }),
};

/** Full call list for one signature (EIP-5792). The permission is taken back in the same batch. */
export function sabitCagrilari({ hesap, token, teminat, izin = 0n, yetkili = false, ...b }) {
  const c = [];
  if (teminat > 0n && izin < teminat) c.push(islem.onay(token, MIDNIGHT.bundles, teminat));
  if (!yetkili) c.push(sabitIslem.yetki(hesap, true));
  c.push(sabitIslem.teminatVeBorc({ hesap, teminat, ...b }));
  if (!yetkili) c.push(sabitIslem.yetki(hesap, false));
  return c;
}

/** The oracle our own Morpho Blue market uses for this asset (read on-chain; the trust anchor for piyasaDogrula). */
export async function bilinenOracle(okur, P) {
  const p = await okur.readContract({ address: P.morpho, abi: MORPHO_ABI, functionName: "idToMarketParams", args: [P.marketId] });
  return p[2];
}
export const fiyatOku = (okur, oracle) => okur.readContract({ address: oracle, abi: ORACLE_ABI, functionName: "price" });

/** Live books for one collateral; each market is re-read and checked on-chain before it is offered. */
export async function sabitPiyasalar(okur, P, { fetch: f = fetch, simdi = Math.floor(Date.now() / 1000), enAzLikidite = 1000 } = {}) {
  const oracle = await bilinenOracle(okur, P);
  const al = async (cursor) => (await f(`${MIDNIGHT.api}/books?chain_ids=8453&loan_tokens=${MIDNIGHT.usdc}&collateral_tokens=${P.teminat}&sort=maturity${cursor ? "&cursor=" + encodeURIComponent(cursor) : ""}`)).json();
  const hepsi = [];
  for (let c = null, i = 0; i < 20; i++) { const j = await al(c); hepsi.push(...(j.data || [])); if (!j.cursor || j.cursor === c) break; c = j.cursor; }
  const out = [], red = {};
  for (const b of hepsi) {
    const likidite = (b.bids || []).reduce((s, x) => s + Number(x.assets), 0) / 1e6;
    if (likidite < enAzLikidite) { red["too little liquidity"] = (red["too little liquidity"] || 0) + 1; continue; }
    try {
      const market = await okur.readContract({ address: MIDNIGHT.midnight, abi: MIDNIGHT_ABI, functionName: "toMarket", args: [b.market_id] });
      out.push({ id: b.market_id, market, vade: Number(market.maturity), likidite, enIyiFiyat: BigInt(b.bids[0].price), ...piyasaDogrula(market, { teminat: P.teminat, oracle, simdi }) });
    } catch (e) { const k = String(e.shortMessage || e.message).slice(0, 60); red[k] = (red[k] || 0) + 1; }
  }
  return { piyasalar: out.sort((a, b) => a.vade - b.vade), red };
}

/** Executable quote: offers to take, average and worst price. `brut` = USDC to raise including the fee. */
export async function teklifAl(id, brut, { fetch: f = fetch, hesap } = {}) {
  const r = await f(`${MIDNIGHT.api}/books/${id}/bids/quote?assets=${brut}&slippage=${SABIT_KURAL.kayma}&limit=50${hesap ? "&taker=" + hesap : ""}`);
  const j = await r.json();
  if (!r.ok || !j.data) throw new Error("No fixed-rate quote right now.");
  const d = j.data;
  if (BigInt(d.available_assets) < brut) throw new Error("Not enough lender liquidity for this amount.");
  return { ortFiyat: BigInt(d.average_best_price), enKotuFiyat: BigInt(d.average_worst_price), teklifler: d.takeable_offers.map(teklifCevir) };
}
