// AGIChainAI "Borrow without selling": a thin, non-custodial front end on Morpho Blue (Base).
// The user's cbBTC goes into Morpho as the user's own collateral; USDC comes from Morpho lenders.
// AGIChainAI never holds funds. Its only income is Morpho's built-in referral fee in BlueBundlesV1,
// taken from the borrowed USDC in the same transaction and shown to the user before signing.
import { encodeFunctionData, parseAbi, getAddress } from "viem";

export const WAD = 10n ** 18n;
export const ORACLE_SCALE = 10n ** 36n;

/** Base mainnet addresses (Morpho's own address registry, @morpho-org/morpho-ts). */
export const BASE = {
  chainId: 8453,
  morpho: "0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb",
  blueBundlesV1: "0x4D28D900e381eCE4B351302f1Abe588496793A2b",
  cbBTC: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf",
  usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  // cbBTC/USDC, LLTV 86% — the main Base market (params are read on-chain from this id).
  marketId: "0x9103c3b4e834476c9a62ea009ba2c884ee42e94e6e314a26f04d312434191836",
};

/**
 * Markets the page offers. All are Morpho Blue USDC markets with 86% LLTV, verified on-chain
 * (idToMarketParams) on 2026-12-07 (BTC) and 2026-12-15 (WETH, via the Morpho API: ~$68M borrowed, no warnings). BlueBundlesV1 addresses from Morpho's registry (@morpho-org/morpho-ts).
 */
export const PIYASALAR = {
  "base-cbbtc": {
    ag: "base", chainId: 8453, etiket: "Base · cbBTC", teminatSembol: "cbBTC", ondalik: 8, varlik: "BTC", teminat: BASE.cbBTC, usdc: BASE.usdc,
    morpho: BASE.morpho, blueBundlesV1: BASE.blueBundlesV1, marketId: BASE.marketId, gaz: "under $0.01 per step",
    rpc: ["https://mainnet.base.org", "https://base-rpc.publicnode.com"], tarayici: "https://basescan.org/tx/",
  },
  "base-weth": {
    ag: "base", chainId: 8453, etiket: "Base · ETH (WETH)", teminatSembol: "WETH", ondalik: 18, varlik: "ETH", sarmalanabilir: true,
    teminat: "0x4200000000000000000000000000000000000006", usdc: BASE.usdc, morpho: BASE.morpho, blueBundlesV1: BASE.blueBundlesV1,
    marketId: "0x8793cf302b8ffd655ab97bd1c695dbd967807e8367a65cb2f4edaf1380ba1bda", gaz: "under $0.01 per step",
    rpc: ["https://mainnet.base.org", "https://base-rpc.publicnode.com"], tarayici: "https://basescan.org/tx/",
  },
  "eth-cbbtc": {
    ag: "ethereum", chainId: 1, etiket: "Ethereum · cbBTC", teminatSembol: "cbBTC", ondalik: 8, varlik: "BTC", teminat: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf", usdc: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    morpho: "0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb", blueBundlesV1: "0x38B0C12AB81976e9417D4ebfe2A34DB6DF22e6AD",
    marketId: "0x64d65c9a2d91c36d56fbc42d69e979335320169b3df63bf92789e2c8883fcc64", gaz: "a few dollars per step",
    rpc: ["https://ethereum-rpc.publicnode.com", "https://eth.drpc.org", "https://rpc.flashbots.net", "https://eth-mainnet.public.blastapi.io", "https://cloudflare-eth.com"], tarayici: "https://etherscan.io/tx/",
  },
  "eth-wbtc": {
    ag: "ethereum", chainId: 1, etiket: "Ethereum · WBTC", teminatSembol: "WBTC", ondalik: 8, varlik: "BTC", teminat: "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599", usdc: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    morpho: "0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb", blueBundlesV1: "0x38B0C12AB81976e9417D4ebfe2A34DB6DF22e6AD",
    marketId: "0x3a85e619751152991742810df6ec69ce473daef99e28a64ab2340d7b7ccfee49", gaz: "a few dollars per step",
    rpc: ["https://ethereum-rpc.publicnode.com", "https://eth.drpc.org", "https://rpc.flashbots.net", "https://eth-mainnet.public.blastapi.io", "https://cloudflare-eth.com"], tarayici: "https://etherscan.io/tx/",
  },
};

/** Product rules. */
export const KURAL = {
  komisyonPct: 2n * 10n ** 16n, // 2% of the borrowed USDC, one time, WAD-scaled (Coinbase charges about the same)
  azamiLtv: 70n * 10n ** 16n, // never open or keep a position above 70% LTV through this page (market LLTV is 86%)
  uyariLtv: 60n * 10n ** 16n, // warn above 60%
  azamiKomisyon: 3n * 10n ** 16n, // hard ceiling for the encoder
  tampon: 5n * 10n ** 15n, // maxLtv sent to the bundle = chosen LTV + 0.5 pt (price can move before inclusion), capped by azamiLtv
};

export const MORPHO_ABI = parseAbi([
  "function idToMarketParams(bytes32 id) view returns (address loanToken, address collateralToken, address oracle, address irm, uint256 lltv)",
  "function market(bytes32 id) view returns (uint128 totalSupplyAssets, uint128 totalSupplyShares, uint128 totalBorrowAssets, uint128 totalBorrowShares, uint128 lastUpdate, uint128 fee)",
  "function position(bytes32 id, address user) view returns (uint256 supplyShares, uint128 borrowShares, uint128 collateral)",
  "function isAuthorized(address authorizer, address authorized) view returns (bool)",
  "function setAuthorization(address authorized, bool newIsAuthorized)",
]);
export const ORACLE_ABI = parseAbi(["function price() view returns (uint256)"]);
export const ERC20_ABI = parseAbi([
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
]);
export const WETH_ABI = parseAbi(["function deposit() payable"]);

const MP = "(address loanToken, address collateralToken, address oracle, address irm, uint256 lltv)";
const PERMIT = "(uint8 kind, bytes data)";
const SIGAUTH = "((uint8 v, bytes32 r, bytes32 s) signature, uint256 nonce, uint256 deadline)";
const PA = `(address vault, address adapter, ${MP} marketParams, bool fromIdle, address sourceAdapter, ${MP} sourceMarketParams, uint128 assets, uint64 penalty)`;
export const BUNDLES_ABI = parseAbi([
  `function blueBundlesV1SupplyCollateralAndBorrow(${MP} marketParams, uint256 collateralAssets, uint256 borrowAssets, uint256 maxLtv, ${PERMIT} collateralPermit, ${SIGAUTH} signedAuthorization, ${PA}[] reallocations, uint256 referralFeePct, address referralFeeRecipient, uint256 deadline) payable`,
  `function blueBundlesV1RepayAndWithdrawCollateral(${MP} marketParams, uint256 repayAssets, uint256 repayShares, uint256 maxRepayAssets, uint256 collateralAssets, uint256 maxLtv, ${PERMIT} loanTokenPermit, ${SIGAUTH} signedAuthorization, uint256 referralFeePct, address referralFeeRecipient, uint256 deadline) payable`,
]);

const BOS_PERMIT = { kind: 0, data: "0x" };
const BOS_IMZA = { signature: { v: 0, r: "0x" + "00".repeat(32), s: "0x" + "00".repeat(32) }, nonce: 0n, deadline: 0n };
const MAX = (1n << 256n) - 1n;

const mulDivDown = (a, b, c) => (a * b) / c;
const mulDivUp = (a, b, c) => (a * b + c - 1n) / c;
const toAssetsUp = (shares, totalAssets, totalShares) => mulDivUp(shares, totalAssets + 1n, totalShares + 10n ** 6n);

/**
 * Numbers shown to the user before signing. All amounts in token base units
 * (cbBTC 8 decimals, USDC 6), oraclePrice scaled 1e36 as Morpho returns it.
 * debtBefore/collateralBefore let the page add to an existing position.
 */
export function hesapla({ teminat, borc, oraclePrice, lltv, komisyonPct = KURAL.komisyonPct, oncekiBorc = 0n, oncekiTeminat = 0n }) {
  const toplamTeminat = oncekiTeminat + teminat;
  const toplamBorc = oncekiBorc + borc;
  const teminatDegeri = mulDivDown(toplamTeminat, oraclePrice, ORACLE_SCALE); // in USDC base units
  const ltv = teminatDegeri === 0n ? (toplamBorc === 0n ? 0n : MAX) : mulDivUp(toplamBorc, WAD, teminatDegeri);
  const komisyon = mulDivDown(borc, komisyonPct, WAD);
  // Liquidation when debt > collateral value * LLTV  →  liquidation price (USDC per 1 whole collateral unit, scaled 1e36 like the oracle)
  const tasfiyeFiyati = toplamTeminat === 0n || lltv === 0n ? 0n : mulDivUp(mulDivUp(toplamBorc, WAD, lltv), ORACLE_SCALE, toplamTeminat);
  const dususPayi = oraclePrice === 0n || tasfiyeFiyati >= oraclePrice ? 0n : WAD - mulDivUp(tasfiyeFiyati, WAD, oraclePrice); // how far price can fall, WAD
  const durum = ltv > KURAL.azamiLtv ? "BLOCK" : ltv > KURAL.uyariLtv ? "WARN" : "OK";
  return { ltv, teminatDegeri, komisyon, net: borc - komisyon, tasfiyeFiyati, dususPayi, durum, azamiBorc: mulDivDown(teminatDegeri, KURAL.azamiLtv, WAD) - oncekiBorc };
}

/** maxLtv for the bundle: chosen LTV + small buffer, never above the product cap. */
export function bundleMaxLtv(ltv) {
  const m = ltv + KURAL.tampon;
  return m > KURAL.azamiLtv ? KURAL.azamiLtv : m;
}

const mp = (p) => ({ loanToken: getAddress(p.loanToken), collateralToken: getAddress(p.collateralToken), oracle: getAddress(p.oracle), irm: getAddress(p.irm), lltv: BigInt(p.lltv) });

export const islem = {
  /** One-time: let BlueBundlesV1 act on the user's own Morpho position (only ever for msg.sender). */
  yetki: (morpho, bundles, ver = true) => ({ to: getAddress(morpho), data: encodeFunctionData({ abi: MORPHO_ABI, functionName: "setAuthorization", args: [getAddress(bundles), ver] }) }),
  /** Exact-amount approval (never unlimited). */
  onay: (token, spender, miktar) => ({ to: getAddress(token), data: encodeFunctionData({ abi: ERC20_ABI, functionName: "approve", args: [getAddress(spender), miktar] }) }),
  /** Supply cbBTC and borrow USDC in one transaction; the referral fee is cut from the borrowed USDC. */
  teminatVeBorc: ({ bundles, marketParams, teminat, borc, maxLtv, komisyonPct = KURAL.komisyonPct, komisyonAlici, sonTarih }) => {
    if (maxLtv > KURAL.azamiLtv) throw new Error("maxLtv above the 70% product cap");
    if (komisyonPct > KURAL.azamiKomisyon) throw new Error("fee must stay at or below 3%");
    return {
      to: getAddress(bundles),
      data: encodeFunctionData({ abi: BUNDLES_ABI, functionName: "blueBundlesV1SupplyCollateralAndBorrow", args: [mp(marketParams), teminat, borc, maxLtv, BOS_PERMIT, BOS_IMZA, [], komisyonPct, getAddress(komisyonAlici), sonTarih] }),
    };
  },
  /** Repay (all debt when tumu=true) and withdraw collateral. No fee on repayment. */
  odeVeCek: ({ bundles, marketParams, odeme = 0n, tumu = false, azamiOdeme, teminatCek = 0n, sonTarih }) => ({
    to: getAddress(bundles),
    data: encodeFunctionData({
      abi: BUNDLES_ABI,
      functionName: "blueBundlesV1RepayAndWithdrawCollateral",
      args: [mp(marketParams), tumu ? 0n : odeme, tumu ? MAX : 0n, azamiOdeme, teminatCek, tumu ? MAX : KURAL.azamiLtv, BOS_PERMIT, BOS_IMZA, 0n, "0x0000000000000000000000000000000000000000", sonTarih],
    }),
  }),
};

/** Reads everything the page and the health monitor need. */
export async function pozisyonOku(okur, { morpho = BASE.morpho, marketId = BASE.marketId, kullanici }) {
  const [p, m, poz] = await Promise.all([
    okur.readContract({ address: morpho, abi: MORPHO_ABI, functionName: "idToMarketParams", args: [marketId] }),
    okur.readContract({ address: morpho, abi: MORPHO_ABI, functionName: "market", args: [marketId] }),
    kullanici ? okur.readContract({ address: morpho, abi: MORPHO_ABI, functionName: "position", args: [marketId, kullanici] }) : [0n, 0n, 0n],
  ]);
  const marketParams = { loanToken: p[0], collateralToken: p[1], oracle: p[2], irm: p[3], lltv: p[4] };
  const fiyat = await okur.readContract({ address: marketParams.oracle, abi: ORACLE_ABI, functionName: "price" });
  const [, , totalBorrowAssets, totalBorrowShares] = m;
  const borc = toAssetsUp(BigInt(poz[1]), BigInt(totalBorrowAssets), BigInt(totalBorrowShares));
  const teminat = BigInt(poz[2]);
  const sonuc = hesapla({ teminat: 0n, borc: 0n, oraclePrice: fiyat, lltv: marketParams.lltv, oncekiBorc: borc, oncekiTeminat: teminat });
  return { marketParams, fiyat, borc, teminat, ...sonuc };
}
