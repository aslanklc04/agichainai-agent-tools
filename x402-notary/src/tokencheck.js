// Ön-alım (pre-trade) token kontrolü: honeypot/vergi simülasyonu + sahip yetkileri + proxy + LP kilidi.
// Simülasyon, AlimSatimSim bayt kodunu eth_call içinde state override ile rastgele bir adrese koyarak yapılır;
// zincirde hiçbir şey dağıtılmaz ve para harcanmaz.
import { encodeFunctionData, decodeFunctionResult, toFunctionSelector, getAddress, zeroAddress, parseEther, formatEther } from "viem";
import { SIM_CODE, SIM_ABI } from "./sim-bytecode.js";
import { lpKilitAnalizi, agHatasi } from "./lplock.js";
import { hafizaDegerlendir } from "./hafiza.js";
import { tokenYasi, v4HavuzBul, hookSinifi } from "./yas-v4.js"; import { lpTam } from "./kilit-derin.js"; import { v3AlSat, denenir } from "./v3sim.js"; import { DERIN, derinFiyat, v4Var } from "./derin.js";
import { vekilBul, buyukSahip } from "./vekil.js";
import * as yasModul from "./yas-v4.js";

const SIM_ADRES = "0x5100000000000000000000000000000000005e11";
const SIM_GONDEREN = "0x5100000000000000000000000000000000c0ffee";
const WETH = "0x4200000000000000000000000000000000000006";
const DEAD = ["0x0000000000000000000000000000000000000000", "0x000000000000000000000000000000000000dead"];

// Riskli yetki imzaları: bayt kodunda seçici (PUSH4) olarak aranır.
const YETKILER = {
  mint: ["mint(address,uint256)", "mint(uint256)", "_mint(address,uint256)", "mintTo(address,uint256)"],
  blacklist: ["blacklist(address)", "addToBlacklist(address)", "setBlacklist(address,bool)", "blacklistAddress(address,bool)", "setBots(address[],bool)", "addBots(address[])", "setBot(address,bool)", "blockBots(address[])", "setIsBlacklisted(address,bool)"],
  pause: ["pause()", "setPaused(bool)", "pauseTrading()"],
  feeChange: ["setFee(uint256)", "setFees(uint256,uint256)", "setTaxFeePercent(uint256)", "setBuyFee(uint256)", "setSellFee(uint256)", "setTaxes(uint256,uint256)", "updateFees(uint256,uint256)", "setBuyTax(uint256)", "setSellTax(uint256)", "updateBuyFees(uint256,uint256,uint256)", "updateSellFees(uint256,uint256,uint256)"],
  maxTx: ["setMaxTxAmount(uint256)", "setMaxWalletSize(uint256)", "setMaxTxPercent(uint256)", "updateMaxTxnAmount(uint256)", "updateMaxWalletAmount(uint256)"],
  tradingToggle: ["enableTrading()", "openTrading()", "setTradingEnabled(bool)", "setTrading(bool)", "startTrading()"],
};
const SECICI = Object.fromEntries(Object.entries(YETKILER).map(([k, l]) => [k, l.map((s) => ({ s, h: toFunctionSelector(s).slice(2) }))]));
const OWNER_ABI = [
  { type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "getOwner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
];

function yetkiTara(kod) {
  const k = kod.toLowerCase();
  const out = {};
  for (const [ad, l] of Object.entries(SECICI)) {
    const bulunan = l.filter(({ h }) => k.includes("63" + h)).map(({ s }) => s);
    if (bulunan.length) out[ad] = bulunan;
  }
  return out;
}

async function sahipBul(okur, token) {
  for (const fn of ["owner", "getOwner"]) {
    try { return await okur.readContract({ address: token, abi: OWNER_ABI, functionName: fn }); } catch {}
  }
  return null;
}

const yuzde = (pay, payda) => (payda > 0n ? Math.round(Number(10000n - (pay * 10000n) / payda)) / 100 : null);

async function simule(okur, havuz, token, weth) {
  const rW = parseEther(String(havuz.reserves.WETH));
  if (rW === 0n) return { simulated: false, reason: "pool has no WETH" };
  let girdi = rW / 200n; // havuzun %0,5'i: fiyat etkisi düşük kalsın
  const ust = parseEther("0.005");
  if (girdi > ust) girdi = ust;
  if (girdi === 0n) return { simulated: false, reason: "pool too small" };
  const data = encodeFunctionData({ abi: SIM_ABI, functionName: "calistir", args: [havuz.pair, token, weth, havuz.dex.startsWith("aerodrome")] });
  let r;
  try {
    r = await okur.call({ account: SIM_GONDEREN, to: SIM_ADRES, data, value: girdi, gas: 8_000_000n, stateOverride: [{ address: SIM_ADRES, code: SIM_CODE }, { address: SIM_GONDEREN, balance: parseEther("10") }] });
  } catch (e) {
    return { simulated: true, pool: havuz.pair, dex: havuz.dex, buyOk: false, sellOk: false, error: "simulation reverted: " + String(e.shortMessage || e.message).split("\n")[0].slice(0, 160) };
  }
  const s = decodeFunctionResult({ abi: SIM_ABI, functionName: "calistir", data: r.data });
  return {
    simulated: true, pool: havuz.pair, dex: havuz.dex, tradeSizeEth: formatEther(girdi),
    buyOk: s.alimOk, transferOk: s.transferGiden > 0n ? s.transferOk : null, sellOk: s.satimOk,
    buyTaxPct: s.alimOk ? Math.max(0, yuzde(s.alinan, s.beklenenAlim)) : null,
    transferTaxPct: s.transferGiden > 0n && s.transferOk ? Math.max(0, yuzde(s.transferUlasan, s.transferGiden)) : null,
    sellTaxPct: s.satimGiden > 0n && s.havuzaUlasan > 0n ? Math.max(0, yuzde(s.havuzaUlasan, s.satimGiden)) : null,
    roundTripLossPct: s.satimOk ? Math.max(0, yuzde(s.gelenWeth, girdi)) : null,
    error: s.hata || null,
  };
}

export async function tokenKontrol(okur, ay, token, simdi, hafiza = null, { arsiv = null, yasReferans, yasBellek = null } = {}) {
  token = getAddress(token);
  // Hız: yaş ve derin fiyat, kilit analiziyle aynı anda başlar.
  const blokSozu = okur.getBlockNumber(), derinSozu = derinFiyat(okur, ay, token); derinSozu.catch(() => {});
  const yasSozu = blokSozu.then(async (b) => { let g = okur, y = await tokenYasi(okur, token, b, yasReferans, yasBellek); if (!y && arsiv) { g = arsiv; y = await tokenYasi(arsiv, token, b, yasReferans, yasBellek); } return { y, g }; }); yasSozu.catch(() => {});
  const kodSozu = okur.getCode({ address: token }); kodSozu.catch(() => {});
  let [lp, kod, vekil, sahip] = await Promise.all([
    lpKilitAnalizi(okur, ay, token, simdi),
    kodSozu,
    vekilBul(okur, token, kodSozu).catch(() => null),
    sahipBul(okur, token),
  ]);
  const proxy = vekil ? getAddress(vekil.adres) : null;
  let yetki = yetkiTara(kod || "0x");
  if (proxy) { try { yetki = { ...yetki, ...yetkiTara(await okur.getCode({ address: proxy })) }; } catch {} }
  const renounced = sahip ? DEAD.includes(sahip.toLowerCase()) : null;

  // Ana havuz V3/V4'teyse (26 Ara): likidite hükmü ve deneme oradan yapılır; boş bir V2 havuzundaki deneme "güvenli" sayılmaz.
  const enDerin = (await derinSozu.catch(() => null))?.source?.dex, v2Degil = !!enDerin && /^(uniswap-v[34]|pancakeswap-v3|aerodrome-slipstream)/.test(enDerin); // 31 Ara: yan V2 havuzunun kilidi, ana havuz başka türdeyse tokenın hükmü sayılmaz
  let derin = null, derinNeden = null; if (v2Degil || ["MAIN_LIQUIDITY_IN_V3", "NO_POOL"].includes(lp.verdict)) { try { derin = await lpTam(okur, ay, token, { arsiv, lp, derin: derinSozu, yas: yasSozu.then((x) => x.y) }); } catch (e) { if (e.kod === "not_assessed") { derinNeden = e.message; derin = { ...lp, mainPool: e.ek.partial.mainPool, rugRisk: "NOT_ASSESSED" }; } else if (!e.kullanici && agHatasi(e)) throw e; } }
  const anaHavuz = derin?.mainPool || null, v2Ana = !anaHavuz || /^(uniswap-v2|agichainai|aerodrome-(volatile|stable))$/.test(anaHavuz.dex); if (derin) lp = { ...lp, verdict: derin.verdict, rugRisk: derin.rugRisk, interpretation: derin.interpretation || lp.interpretation, mainPool: anaHavuz, ...(derin.v3Positions ? { v3Positions: derin.v3Positions } : {}), ...(derin.lockedBy ? { lockedBy: derin.lockedBy } : {}) };
  const wethHavuz = (lp.v2Pools || []).filter((p) => p.quote === "WETH" && p.dex !== "aerodrome-stable").sort((a, b) => Number(b.reserves.WETH) - Number(a.reserves.WETH))[0];
  let v3s = null; if (!v2Ana && denenir(anaHavuz) && token.toLowerCase() !== DERIN.karsi[0][1]) { try { v3s = await v3AlSat(okur, token, anaHavuz); } catch (e) { if (agHatasi(e)) throw e; } }
  const sim = v3s?.simulated ? v3s : wethHavuz ? await simule(okur, wethHavuz, token, getAddress(ay.weth || WETH)) : { simulated: false, reason: "no WETH or USDC pool of a type we can simulate (V4-only, or paired with another token)" };
  const inceHavuz = !v2Ana && !v3s?.simulated && sim.simulated; // ana havuz denenemedi, deneme ince bir yan havuzda

  // Hüküm
  const riskler = [];
  const ekle = (seviye, kod_, metin) => riskler.push({ level: seviye, code: kod_, detail: metin });
  if (sim.simulated) {
    if (!sim.buyOk) ekle("danger", "BUY_FAILS", "A simulated buy failed: " + (sim.error || "reverted"));
    else if (!sim.sellOk) ekle("danger", "HONEYPOT", "A simulated sell failed after a successful buy: " + (sim.error || "reverted"));
    if (sim.sellTaxPct !== null && sim.sellTaxPct >= 30) ekle("danger", "SELL_TAX_EXTREME", `Sell tax ${sim.sellTaxPct}%.`);
    else if (sim.sellTaxPct !== null && sim.sellTaxPct > 10) ekle("caution", "SELL_TAX_HIGH", `Sell tax ${sim.sellTaxPct}%.`);
    if (sim.buyTaxPct !== null && sim.buyTaxPct >= 30) ekle("danger", "BUY_TAX_EXTREME", `Buy tax ${sim.buyTaxPct}%.`);
    else if (sim.buyTaxPct !== null && sim.buyTaxPct > 10) ekle("caution", "BUY_TAX_HIGH", `Buy tax ${sim.buyTaxPct}%.`);
    if (sim.transferOk === false) ekle("caution", "TRANSFER_BLOCKED", "Wallet-to-wallet transfer failed in the simulation.");
  } else ekle("info", "NOT_SIMULATED", sim.reason);
  // İnce havuz (31 Ara 2026): kendi tokenımız 32 $'lık havuzla "SAFE 100" alıyordu. Denemenin geçmesi, gerçek miktarda satılabileceği anlamına gelmez.
  const pazar = await derinSozu.then((x) => (x.source?.pool ? { dex: x.source.dex, pool: x.source.pool, priceUsd: x.priceUsd, liquidityUsd: x.source.liquidityUsd, usdToMovePrice2Pct: x.usdToMovePrice2Pct } : null), () => null), derinlik = pazar ? pazar.usdToMovePrice2Pct : null; if (typeof derinlik === "number" && derinlik < 5) ekle("caution", "VERY_THIN_POOL", `About $${derinlik < 0.01 ? "0.01" : derinlik} of trading moves the price by 2%. The test trade passed because it was tiny; a normal amount can hardly be sold near this price.`);
  // Yaş ve V4 (B2 ölçümü, 18 Ara): kilitsiz likidite yeni tokenda rug işaretidir, eski tokenda değildir;
  // V2/V3 havuzu olmayan tokenın likiditesi çoğunlukla Uniswap V4'tedir ve "likidite yok" sayılmamalıdır.
  // Yaş ve V4 araması geçmiş blok okur: varsa arşiv destekli istemci kullanılır (blok numarası aynı zincirden)
  // Önce ana RPC (arşiv tutuyorsa en hızlısı), okuyamazsa arşiv istemcisi; hangisi okuduysa V4 araması da onunla
  const sonBlok = await blokSozu, { y: yas, g: gecmis } = await yasSozu;
  const yeni = yas ? !yas.eski && yas.yasGun < 30 : null; // null: yaş okunamadı
  let v4 = null;
  if (lp.rugRisk === "NO_LIQUIDITY" && yas && !yas.eski) {
    try { v4 = await v4HavuzBul(gecmis, token, yas.olusturmaBlok, sonBlok); } catch { v4 = null; }
  }
  const hookIst = hafiza && hafiza.ozet ? hafiza.ozet.hooklar : null;
  if (lp.rugRisk === "HIGH") {
    if (yeni === true) ekle("danger", "LIQUIDITY_REMOVABLE", lp.interpretation + ` The token is ${yas.yasGun} days old: on new Base tokens, unlocked liquidity was pulled after buyers came in for 141 of 149 scams we measured.`);
    else ekle("caution", "LIQUIDITY_REMOVABLE", lp.interpretation + (yas && yas.eski ? " The token is older than 30 days, which makes a sudden pull less likely but not impossible." : " Token age could not be read."));
  } else if (lp.rugRisk === "MEDIUM") ekle(derin && yas?.eski ? "info" : "caution", derin && yas?.eski ? "LIQUIDITY_NOT_LOCKED" : "LIQUIDITY_PARTLY_LOCKED", lp.interpretation);
  else if (lp.rugRisk === "NOT_ASSESSED") ekle(yeni === false ? "info" : "caution", "LIQUIDITY_NOT_ASSESSED", derinNeden || lp.interpretation);
  if (inceHavuz) ekle("info", "SIMULATED_ON_SIDE_POOL", `The main pool (${anaHavuz.dex}) could not be simulated; the test trade ran on a smaller pool.`);
  else if (lp.rugRisk === "NO_LIQUIDITY") {
    // Launchpad havuzu varsa ana havuz odur (likidite launchpad sözleşmesinde); yoksa en likit havuz
    const sirali = v4 && v4.length ? [...v4].sort((a, b) => (BigInt(b.liquidity) > BigInt(a.liquidity) ? 1 : -1)) : [];
    const enIyi = sirali.find((h) => hookSinifi(h.hooks, hookIst).sinif === "LAUNCHPAD") || sirali[0] || null;
    const bekleyen = enIyi ? null : (await v4Var(okur, token).catch(() => [])).map((x) => ({ ...x, s: hookSinifi(x.hook, hookIst) })).find((x) => ["LAUNCHPAD", "WITHDRAWN_BEFORE"].includes(x.s.sinif));
    if (bekleyen) ekle(bekleyen.s.sinif === "LAUNCHPAD" ? "info" : "danger", bekleyen.s.sinif === "LAUNCHPAD" ? "V4_POOL_NO_BUYERS_YET" : "V4_LIQUIDITY_REMOVABLE", `A Uniswap V4 pool against ${bekleyen.quote} is open but has no liquidity at the current price: usually nobody has bought yet, and you could not sell into it right now. In our records the opening liquidity was withdrawn in ${bekleyen.s.rug} of ${bekleyen.s.havuz} pools with this hook.`);
    else if (!enIyi) ekle("info", "NO_POOL_FOUND", "No WETH/USDC pool on Uniswap V2/V3 or Aerodrome, and no ETH/WETH Uniswap V4 pool opened with the token was found. Liquidity may be elsewhere; this check could not verify it.");
    else {
      const sinif = hookSinifi(enIyi.hooks, hookIst);
      const ayrinti = `Main pool is Uniswap V4 (${enIyi.quote}, hook ${enIyi.hooks}).`;
      if (sinif.sinif === "LAUNCHPAD") ekle("info", "V4_LAUNCHPAD_POOL", `${ayrinti} This hook belongs to a launchpad that keeps the liquidity in its contract; in our records ${sinif.rug} of ${sinif.havuz} such pools had liquidity pulled. Buy/sell is not simulated for V4.`);
      else if (yeni !== false) ekle("danger", "V4_LIQUIDITY_REMOVABLE", `${ayrinti} ${sinif.sinif === "NO_HOOK" ? "A plain pool: whoever added the liquidity can withdraw it." : sinif.sinif === "WITHDRAWN_BEFORE" ? `In our records the opening liquidity was withdrawn in ${sinif.rug} of ${sinif.havuz} pools with this hook.` : "Unknown hook: not a launchpad we can verify, so the liquidity may be withdrawable."} Token is ${yas ? yas.yasGun : "?"} days old.`);
      else ekle("caution", "V4_LIQUIDITY_REMOVABLE", `${ayrinti} Not a verified launchpad hook.`);
    }
  }
  // Havuzların karşı parası (USDC…): çıkaranı bellidir; yetkileri söylenir ama uyarı sayılmaz.
  const karsiPara = DERIN.karsi.some((k) => k[1] === token.toLowerCase()), yetkiSeviye = karsiPara ? "info" : "caution";
  if (!renounced) {
    if (yetki.mint) ekle(yetkiSeviye, "OWNER_CAN_MINT", "Owner-callable mint function present: " + yetki.mint.join(", "));
    if (yetki.blacklist) ekle(yetkiSeviye, "OWNER_CAN_BLACKLIST", "Blacklist function present: " + yetki.blacklist.join(", "));
    if (yetki.pause) ekle(yetkiSeviye, "OWNER_CAN_PAUSE", "Pause function present: " + yetki.pause.join(", "));
    if (yetki.feeChange) ekle(yetkiSeviye, "OWNER_CAN_CHANGE_FEES", "Fee-change function present: " + yetki.feeChange.join(", "));
    if (yetki.tradingToggle) ekle("info", "TRADING_TOGGLE", "Owner-controlled trading switch present: " + yetki.tradingToggle.join(", "));
    if (yetki.maxTx) ekle("info", "MAX_TX_LIMITS", "Max transaction/wallet limits can be set: " + yetki.maxTx.join(", "));
  }
  if (vekil?.degisir) ekle(yetkiSeviye, "UPGRADEABLE_PROXY", `${vekil.ne[0].toUpperCase() + vekil.ne.slice(1)}: the logic (${proxy}) can be replaced by its admin.`);
  // Dolandırıcılık hafızası: yalnız risk ekler (aynı şablondan önceki rug'lar, rug çekmiş sahip, kara liste)
  const b20 = /^0xb20{18}[0-9a-f]{20}$/i.test(token); // B20: Base'in yerleşik standardı (Beryl). Hepsinin kodu aynıdır, bu yüzden "bilinen dolandırıcı kodu" eşleşmesi anlamsızdır (31 Ara 2026: AMZNc, NVDAc yanlış işaretleniyordu).
  if (b20) ekle("caution", "B20_ISSUER_CONTROLS", "This is a B20 token, Base's built-in standard. Depending on its settings the issuer can pause it, block wallets, take tokens back or create more. This check cannot read those settings; ask the issuer or read the token's roles.");
  const hf = hafizaDegerlendir(hafiza, b20 ? "0x" : kod, { owner: sahip, token });
  // Havuzların karşı parası (USDC, WETH…) ya da derin havuzu olan eski token, bir başkasının havuzu boşaltıldı diye dolandırıcı sayılmaz (26 Ara: USDC "DANGER" çıkıyordu).
  const yerlesik = karsiPara || (yas?.eski && (lp.liquidityUsd?.v2Style || 0) + (lp.liquidityUsd?.v3 || 0) >= 250_000);
  for (const r of hf.risks) if (yerlesik && r.code === "LIQUIDITY_PULLED_AFTER_BUYS") { if (!karsiPara) ekle("info", "ONE_POOL_WAS_PULLED", "One of this token's pools was emptied once after outside buys. The token still has deep liquidity elsewhere, so this is not counted as a scam sign."); } else ekle(r.level, r.code, r.detail);

  // Tek cüzdandaki büyük pay: sahip ya da ilk basımı alan cüzdan toptan satabilir.
  const buyuk = karsiPara ? null : await buyukSahip(okur, token, { sahip, blok: yas && !yas.eski ? yas.olusturmaBlok : null, gecmis }), enBuyuk = buyuk?.[0];
  if (enBuyuk?.percentOfSupply >= 20) ekle("caution", "ONE_WALLET_HOLDS_MUCH", `The ${enBuyuk.role === "owner" ? "owner" : "wallet that got the first tokens"} (${enBuyuk.address}) still holds ${enBuyuk.percentOfSupply}% of the supply and can sell it at any time.`);

  const danger = riskler.filter((r) => r.level === "danger").length;
  const caution = riskler.filter((r) => r.level === "caution").length;
  const verdict = danger ? "DANGER" : caution ? "CAUTION" : sim.simulated && !inceHavuz ? "SAFE" : "UNVERIFIED";
  const puan = Math.max(0, 100 - danger * 45 - caution * 12 - (riskler.some((r) => r.code === "LIQUIDITY_NOT_ASSESSED" && r.level === "info") ? 10 : 0)); // Doğrulanamayan token yüksek puan almaz.
  const score = verdict === "UNVERIFIED" ? Math.min(50, puan) : puan;

  return {
    token: lp.token,
    verdict, score,
    ...(pazar ? { market: pazar } : {}),
    summary: verdict === "DANGER" ? riskler.filter((r) => r.level === "danger").map((r) => r.detail).join(" ") : verdict === "CAUTION" ? riskler.filter((r) => r.level === "caution").map((r) => r.code).join(", ") : verdict === "SAFE" ? karsiPara ? "Buy, transfer and sell simulate cleanly. A widely used coin; its issuer keeps the powers listed under risks." : riskler.some((r) => /^LIQUIDITY_NOT/.test(r.code)) ? "Buy, transfer and sell simulate cleanly and no major owner powers were found. Liquidity is not proven to be locked; see risks." : "Buy, transfer and sell simulate cleanly; no major owner powers or removable liquidity found." : "Not enough to call it safe: the main pool could not be simulated; see the liquidity details.",
    risks: riskler,
    simulation: sim,
    owner: { address: sahip, renounced, powers: yetki, proxyImplementation: proxy, ...(vekil ? { proxyType: vekil.ne } : {}), ...(buyuk?.length ? { bigWallets: buyuk } : {}) },
    liquidity: { verdict: lp.verdict, rugRisk: lp.rugRisk, protectedPctWeightedByLiquidity: lp.protectedPctWeightedByLiquidity, liquidityUsd: lp.liquidityUsd, v2Pools: lp.v2Pools, v3Pools: lp.v3Pools, notes: lp.notes, ...(lp.mainPool ? { mainPool: lp.mainPool } : {}), ...(lp.v3Positions ? { v3Positions: lp.v3Positions } : {}) },
    ...(hf.memory ? { scamMemory: hf.memory } : {}),
    age: yas ? { olderThan30Days: yas.eski, days: yas.yasGun, createdBlock: yas.olusturmaBlok !== null && yas.olusturmaBlok !== undefined ? String(yas.olusturmaBlok) : null } : { unknown: true, reason: yasModul.sonYasHatasi },
    ...(v4 && v4.length ? { v4Pools: v4 } : {}),
    checkedAt: lp.checkedAt,
    method: "Buy → wallet transfer → sell simulated in an eth_call against the main pool: Uniswap V2 or V3, Aerodrome or PancakeSwap (no transaction is sent; V4 pools are not simulated); owner powers from function selectors in the bytecode (and behind proxies and copies); share of the owner and of the first holders; LP lock from on-chain LP balances of burn addresses and known lockers. Heuristics, not an audit.",
  };
}
