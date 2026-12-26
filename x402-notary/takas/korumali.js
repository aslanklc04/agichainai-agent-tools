// Korumalı Takas (guarded swap): ajan "şu tokenı al/sat" der; önce Token Check v2 çalışır, karar verilir, karar
// izin veriyorsa en iyi rota (KyberSwap toplayıcısı) ile imzaya hazır işlem döner. Tehlikeli tokenda işlem HİÇ ÜRETİLMEZ.
// Saklamasız: biz hiçbir şey imzalamayız ya da göndermeyiz; işlemi ajanın kendi cüzdanı imzalar.
// Ücret: KyberSwap'ın yerleşik entegratör ücreti (bps), ETH cinsinden, işlem içinde ve yanıtta açıkça yazılı.
import { getAddress, encodeFunctionData, parseAbi } from "viem";

export const NATIVE = "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE";
// Ödeme/karşılık varlığı (Base). USDT Base'de köprülenmiş sürümdür (Tether'in doğrudan çıkardığı değil).
export const KARSILIK = {
  ETH: { adres: NATIVE, ondalik: 18 },
  USDC: { adres: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", ondalik: 6 },
  USDT: { adres: "0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2", ondalik: 6 },
  CBBTC: { adres: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf", ondalik: 8 },
};
const KYBER = "https://aggregator-api.kyberswap.com/base/api/v1";
const ISTEMCI = "agichainai-guarded-swap";
const ERC20 = parseAbi(["function allowance(address,address) view returns (uint256)", "function approve(address,uint256) returns (bool)", "function decimals() view returns (uint8)"]);

export const KURAL = {
  ucretBps: 50, // %0,5 (26 Aralık 2026, kurucu kararı). Eski yol /swap/guarded yayımlanmış paketlerde %0,1 diye anlatıldığı için orada feeBps: 10 geçilir.
  eskiUcretBps: 10,
  varsayilanKaymaBps: 100, // %1
  azamiKaymaBps: 1000,
  azamiFiyatEtkisi: 0.05, // %5 üstü: işaretle
};

/** Token Check sonucundan karar. */
export function karar(kontrol, { kabulRisk = false, yon = "buy" } = {}) {
  const kodlar = new Set((kontrol.risks || []).map((r) => r.code));
  // Satış: tehlikeli tokenı elinde tutanın çıkışı engellenmez (26 Ara). Yalnız satışın kendisi denemede başarısızsa durulur: işlem boşa gaz yakar.
  if (yon === "sell") return kodlar.has("HONEYPOT") && !kabulRisk ? { decision: "BLOCK", reason: "A simulated sell of this token fails, so this transaction would only burn gas. Pass acceptRisk=true to get it anyway.", buildTx: false } : { decision: kontrol.verdict === "DANGER" ? "ALLOW_WITH_WARNING" : "ALLOW", reason: kontrol.verdict === "DANGER" ? "This token is dangerous to hold; selling is not blocked." : "Selling is not blocked by the token check.", buildTx: true };
  if (kontrol.verdict === "DANGER") return { decision: "BLOCK", reason: "Token check verdict DANGER: " + (kontrol.risks || []).filter((r) => r.level === "danger").map((r) => r.code).join(", "), buildTx: false };
  if (kontrol.verdict === "SAFE" || kontrol.verdict === "CAUTION") return { decision: "ALLOW", reason: kontrol.verdict === "SAFE" ? "Buy, transfer and sell simulate cleanly." : "No danger found; review the caution items.", buildTx: true };
  // UNVERIFIED: satış simüle edilemedi
  if (kodlar.has("V4_LAUNCHPAD_POOL")) return { decision: "ALLOW", reason: "Liquidity sits in a launchpad contract (cannot be pulled by the creator); sell was not simulated.", buildTx: true };
  return { decision: "FLAG", reason: "Could not verify that this token can be sold. Pass acceptRisk=true to get the transaction anyway.", buildTx: !!kabulRisk };
}

async function kyber(yol, init = {}, fetchFn = fetch) {
  // 403/429: KyberSwap'ın hız sınırı; kısa beklemeyle iki kez daha dene
  for (let d = 0; ; d++) {
    try { return await kyberTek(yol, init, fetchFn); }
    catch (e) { if (d >= 1 || !/429|rate/i.test(e.message)) throw e; // 403 kalıcıdır: beklemek işe yaramaz
 await new Promise((r) => setTimeout(r, 1500 * (d + 1))); }
  }
}
async function kyberTek(yol, init = {}, fetchFn = fetch) {
  const r = await fetchFn(KYBER + yol, { ...init, headers: { "x-client-id": ISTEMCI, accept: "application/json", ...(init.body ? { "content-type": "application/json" } : {}), ...(init.headers || {}) }, signal: AbortSignal.timeout(6000) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j || j.code !== 0) { const e = new Error("Swap route unavailable: " + ((j && (j.message || j.msg)) || "HTTP " + r.status) + (r.status ? ` (HTTP ${r.status}${j && j.code ? ", code " + j.code : ""})` : "")); e.rota = true; throw e; }
  return j.data;
}

/**
 * @param p { token, side: "buy"|"sell", amount (wei, string), taker, slippageBps?, acceptRisk?, feeReceiver }
 * @param kontrolEt async (token) => Token Check v2 sonucu
 */
export async function korumaliTakas(p, { okur, kontrolEt, fetchFn = fetch }) {
  const token = getAddress(p.token), taker = getAddress(p.taker);
  const yon = p.side === "sell" ? "sell" : "buy";
  const miktar = BigInt(p.amount);
  if (miktar <= 0n) throw Object.assign(new Error("amount must be a positive integer in wei"), { kullanici: true });
  const kayma = Math.min(KURAL.azamiKaymaBps, Math.max(1, Number(p.slippageBps || KURAL.varsayilanKaymaBps)));
  const kv = String(p.with || "ETH").toUpperCase();
  const karsilik = KARSILIK[kv];
  if (!karsilik) throw Object.assign(new Error("with must be one of ETH, USDC, USDT, cbBTC"), { kullanici: true });
  if (karsilik.adres.toLowerCase() === token.toLowerCase()) throw Object.assign(new Error("token and the asset you pay/receive with are the same"), { kullanici: true });
  const ucret = Number.isInteger(p.feeBps) && p.feeBps >= 0 && p.feeBps <= 100 ? p.feeBps : KURAL.ucretBps; p = { ...p, ucret };
  // Kontrol ve rota aynı anda başlar (26 Ara: sıralı yapınca ~9 sn sürüyordu). Karar olumsuzsa rota kullanılmaz ve geri verilmez.
  const tokenIn = yon === "buy" ? karsilik.adres : token, tokenOut = yon === "buy" ? token : karsilik.adres;
  const rotaSozu = rotaBul({ tokenIn, tokenOut, miktar, yon, kayma, taker, p, okur, fetchFn }).then((r) => ({ r }), (e) => ({ e }));
  const kontrol = await kontrolEt(token);
  const k = karar(kontrol, { kabulRisk: p.acceptRisk === true || p.acceptRisk === "true", yon });
  const ozet = { verdict: kontrol.verdict, score: kontrol.score, risks: (kontrol.risks || []).filter((r) => r.level !== "info").map((r) => ({ level: r.level, code: r.code })), age: kontrol.age || null };
  const temel = { decision: k.decision, reason: k.reason, side: yon, token, with: String(p.with || "ETH").toUpperCase(), tokenCheck: ozet, fee: { bps: ucret, percent: ucret / 100, receiver: p.feeReceiver } };
  if (!k.buildTx) return { ...temel, transaction: null };

  const { r, e: rotaHata } = await rotaSozu;
  if (!r) throw rotaHata;
  const insa = { amountIn: r.amountIn, amountOut: r.amountOut, data: r.data, transactionValue: r.value, gas: r.gas, gasUsd: r.gasUsd };
  const rs = { amountInUsd: r.amountInUsd, amountOutUsd: r.amountOutUsd, gasUsd: r.gasUsd };
  const etki = r.etki;
  const router = getAddress(r.to);
  let onay = null;
  if (tokenIn !== NATIVE) {
    // Giren varlık ERC-20 ise (satılan token ya da USDC/USDT/cbBTC ile alım) yönlendiriciye tam miktar onayı
    const izin = await okur.readContract({ address: tokenIn, abi: ERC20, functionName: "allowance", args: [taker, router] });
    if (izin < miktar) onay = { to: tokenIn, data: encodeFunctionData({ abi: ERC20, functionName: "approve", args: [router, miktar] }), value: "0", note: `Approve the swap router to spend exactly ${miktar} of ${tokenIn} (not unlimited). Send this first.` };
  }
  const minCikis = r.minOut != null ? BigInt(r.minOut) : (BigInt(insa.amountOut) * BigInt(10000 - kayma)) / 10000n;
  const uyarilar = [];
  if (etki !== null && etki > KURAL.azamiFiyatEtkisi) uyarilar.push(`Price impact plus fee about ${(etki * 100).toFixed(1)}%: the pool is thin for this size.`);
  return {
    ...temel,
    fee: { ...temel.fee, paidIn: r.ucretCinsi, note: r.ucretNotu },
    decision: uyarilar.length && k.decision === "ALLOW" ? "ALLOW_WITH_WARNING" : k.decision,
    warnings: uyarilar,
    quote: { amountIn: insa.amountIn, amountOut: insa.amountOut, minAmountOut: minCikis.toString(), slippageBps: kayma, amountInUsd: rs.amountInUsd ?? null, amountOutUsd: rs.amountOutUsd ?? null, priceImpactPlusFee: etki, gasUsd: insa.gasUsd ?? rs.gasUsd ?? null, route: r.ad },
    approval: onay,
    transaction: { to: router, data: insa.data, value: String(insa.transactionValue ?? (yon === "buy" ? miktar : 0n)), from: taker, gas: insa.gas ? String(Math.ceil(Number(insa.gas) * 1.3)) : null },
    expiresInSeconds: 60,
    note: "Unsigned. Sign and send from the taker wallet. Refetch if older than ~60 s. The fee is taken inside the swap by the aggregator router and shown above; nothing else is charged by us.",
  };
}

/** Sıra: Velora (canlıda çalışan) → KyberSwap → OpenOcean. Son ikisi Cloudflare Worker trafiğini 403 ile reddediyor (19 Ara); yalnız Velora cevap vermezse denenir. */
async function rotaBul({ tokenIn, tokenOut, miktar, yon, kayma, taker, p, okur, fetchFn }) {
  let sonHata = null; for (const sg of ["kyberswap", "velora", "openocean"].includes(p.provider) ? [p.provider] : ["velora", "kyberswap", "openocean"]) {
    try { return sg === "kyberswap" ? await kyberRota({ tokenIn, tokenOut, miktar, yon, kayma, taker, p, fetchFn }) : sg === "velora" ? await veloraRota({ tokenIn, tokenOut, miktar, kayma, taker, p, okur, fetchFn }) : await openOceanRota({ tokenIn, tokenOut, miktar, kayma, taker, p, okur, fetchFn }); }
    catch (e) { sonHata ||= e; if (!e.rota && !/abort|timeout|fetch/i.test(String(e.name) + e.message)) throw e; }
  }
  throw sonHata.rota ? sonHata : Object.assign(new Error("Swap route unavailable: the route service did not answer"), { rota: true });
}

async function kyberRota({ tokenIn, tokenOut, miktar, yon, kayma, taker, p, fetchFn }) {
  const q = new URLSearchParams({ tokenIn, tokenOut, amountIn: miktar.toString(), feeAmount: String(p.ucret), isInBps: "true", chargeFeeBy: yon === "buy" ? "currency_in" : "currency_out", feeReceiver: p.feeReceiver, gasInclude: "true", ...(p.excludeRFQ ? { excludeRFQSources: "true" } : {}) });
  const rota = await kyber("/routes?" + q, {}, fetchFn);
  const rs = rota.routeSummary;
  const b = await kyber("/route/build", { method: "POST", body: JSON.stringify({ routeSummary: rs, sender: taker, recipient: taker, slippageTolerance: kayma, source: ISTEMCI }) }, fetchFn);
  return { ad: "KyberSwap aggregator", to: b.routerAddress, data: b.data, value: String(b.transactionValue ?? (tokenIn === NATIVE ? miktar : 0n)), amountIn: b.amountIn, amountOut: b.amountOut, minOut: null, gas: b.gas, gasUsd: b.gasUsd ?? rs.gasUsd ?? null, amountInUsd: rs.amountInUsd ?? null, amountOutUsd: rs.amountOutUsd ?? null, etki: rs.amountInUsd && rs.amountOutUsd ? 1 - Number(rs.amountOutUsd) / Number(rs.amountInUsd) : null, ucretCinsi: "the ETH/stablecoin side of the trade", ucretNotu: "Taken inside the swap by the KyberSwap router." };
}

const OO = "https://open-api.openocean.finance/v4/base/swap";
async function openOceanRota({ tokenIn, tokenOut, miktar, kayma, taker, p, okur, fetchFn }) {
  const gaz = await okur.getGasPrice();
  const q = new URLSearchParams({ inTokenAddress: tokenIn, outTokenAddress: tokenOut, amountDecimals: miktar.toString(), gasPriceDecimals: gaz.toString(), slippage: String(kayma / 100), account: taker, referrer: p.feeReceiver, referrerFee: String(p.ucret / 100) });
  let j = null, durum = 0;
  for (let d = 0; d < 3; d++) {
    const r = await fetchFn(OO + "?" + q, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(6000) });
    durum = r.status; j = await r.json().catch(() => null);
    if (r.status !== 429) break;
    await new Promise((x) => setTimeout(x, 1200 * (d + 1)));
  }
  const v = j && j.data;
  if (!v || !v.to || !v.data || (j.code !== undefined && j.code !== 200)) { const e = new Error("Swap route unavailable (OpenOcean): " + ((j && (j.message || j.error)) || "HTTP " + durum)); e.rota = true; throw e; }
  return { ad: "OpenOcean aggregator", to: v.to, data: v.data, value: String(v.value ?? "0"), amountIn: String(v.inAmount ?? miktar), amountOut: String(v.outAmount), minOut: v.minOutAmount != null ? String(v.minOutAmount) : null, gas: v.estimatedGas != null ? String(v.estimatedGas) : null, gasUsd: null, amountInUsd: null, amountOutUsd: null, etki: v.price_impact != null ? Math.max(0, -Number(String(v.price_impact).replace("%", "")) / 100) : null, ucretCinsi: "the asset you send", ucretNotu: "Taken from the input amount inside the swap by the OpenOcean router; OpenOcean keeps 20% of this fee." };
}

const VELORA = "https://api.paraswap.io";
async function veloraRota({ tokenIn, tokenOut, miktar, kayma, taker, p, okur, fetchFn }) {
  const ondalik = async (t) => (t === NATIVE ? 18 : Number(await okur.readContract({ address: t, abi: ERC20, functionName: "decimals" })));
  const [sd, dd] = await Promise.all([ondalik(tokenIn), ondalik(tokenOut)]);
  const hata = (m) => Object.assign(new Error("Swap route unavailable (Velora): " + m), { rota: true });
  const q = new URLSearchParams({ srcToken: tokenIn, destToken: tokenOut, amount: miktar.toString(), srcDecimals: String(sd), destDecimals: String(dd), side: "SELL", network: "8453", version: "6.2", partner: ISTEMCI, userAddress: taker });
  const r1 = await fetchFn(VELORA + "/prices?" + q, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(6000) });
  const j1 = await r1.json().catch(() => null);
  if (!r1.ok || !j1 || !j1.priceRoute) throw hata((j1 && j1.error) || "HTTP " + r1.status);
  const pr = j1.priceRoute;
  const govde = { srcToken: tokenIn, destToken: tokenOut, srcAmount: miktar.toString(), srcDecimals: sd, destDecimals: dd, priceRoute: pr, slippage: kayma, userAddress: taker, partner: ISTEMCI, partnerAddress: p.feeReceiver, partnerFeeBps: String(p.ucret), isDirectFeeTransfer: true };
  const r2 = await fetchFn(VELORA + "/transactions/8453?ignoreChecks=true", { method: "POST", headers: { accept: "application/json", "content-type": "application/json" }, body: JSON.stringify(govde), signal: AbortSignal.timeout(6000) });
  const j2 = await r2.json().catch(() => null);
  if (!r2.ok || !j2 || !j2.to || !j2.data) throw hata((j2 && j2.error) || "HTTP " + r2.status);
  const cikis = BigInt(pr.destAmount);
  return { ad: "Velora (ParaSwap) aggregator", to: j2.to, data: j2.data, value: String(j2.value ?? "0"), amountIn: miktar.toString(), amountOut: ((cikis * BigInt(10000 - p.ucret)) / 10000n).toString() /* payımız düşülmüş net tutar */, minOut: ((cikis * BigInt(10000 - kayma - p.ucret)) / 10000n).toString(), gas: j2.gas != null ? String(j2.gas) : null, gasUsd: pr.gasCostUSD ?? null, amountInUsd: pr.srcUSD ?? null, amountOutUsd: pr.destUSD ? (Number(pr.destUSD) * (1 - p.ucret / 10000)).toFixed(6) : null, etki: pr.srcUSD && pr.destUSD ? 1 - (Number(pr.destUSD) * (1 - p.ucret / 10000)) / Number(pr.srcUSD) : null, ucretCinsi: "the token you receive", ucretNotu: "Taken inside the swap by the Velora (ParaSwap) router and sent directly to the fee receiver; Velora keeps 15% of it." };
}
