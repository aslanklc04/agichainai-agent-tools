// Solana korumalı takas: önce Solana token kontrolü, sonra Jupiter ile imzasız işlem (base64). Tehlikelide işlem yok.
// Ücret: Jupiter platform ücreti (bps); ücret hesabı kurucunun ödeme varlığına (SOL/USDC/USDT) ait token hesabıdır.
// O hesap henüz yoksa takas ücretsiz kurulur ve yanıt bunu söyler. Saklamasız: işlemi ajanın cüzdanı imzalar.
import { karar, KURAL } from "../takas/korumali.js";
import { SOL_MINT, SOL_USDC, SOL_USDT, solMintGecerli, jupiterTeklif } from "./kontrol.js";

const JUP = "https://lite-api.jup.ag";
/** Jupiter lite-api hız sınırı (429) için tek, kısa yeniden deneme (Retry-After en fazla 2 sn). Diğer adresler aynen geçer. */
export function jupiterYenidenDene(fetchFn, bekle = (ms) => new Promise((r) => setTimeout(r, ms))) {
  return async (url, opt) => {
    const r = await fetchFn(url, opt);
    if (r.status !== 429 || !String(url).startsWith(JUP)) return r;
    const ra = Number(r.headers && r.headers.get ? r.headers.get("retry-after") : NaN);
    await bekle(Number.isFinite(ra) && ra > 0 ? Math.min(2000, ra * 1000) : 700);
    return fetchFn(url, opt);
  };
}

export const SOL_KARSILIK = { SOL: { mint: SOL_MINT, ondalik: 9 }, USDC: { mint: SOL_USDC, ondalik: 6 }, USDT: { mint: SOL_USDT, ondalik: 6 } };

/** Kurucunun bu mint için token hesabı (yoksa null). */
export async function ucretHesabi(fetchFn, rpcUrl, sahip, mint) {
  try {
    const r = await fetchFn(rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTokenAccountsByOwner", params: [sahip, { mint }, { encoding: "jsonParsed" }] }), signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    const v = j && j.result && j.result.value;
    return v && v.length ? v[0].pubkey : null;
  } catch { return null; }
}

export async function solKorumaliTakas(p, { kontrolEt, fetchFn = fetch, rpcUrl = "https://api.mainnet-beta.solana.com" }) {
  fetchFn = jupiterYenidenDene(fetchFn);
  const mint = String(p.mint || ""), taker = String(p.taker || "");
  if (!solMintGecerli(mint) || !solMintGecerli(taker)) throw Object.assign(new Error("mint and taker must be Solana addresses (base58)"), { kullanici: true });
  const yon = p.side === "sell" ? "sell" : "buy";
  const kv = String(p.with || "SOL").toUpperCase();
  const karsilik = SOL_KARSILIK[kv];
  if (!karsilik) throw Object.assign(new Error("with must be one of SOL, USDC, USDT"), { kullanici: true });
  if (karsilik.mint === mint) throw Object.assign(new Error("token and the asset you pay/receive with are the same"), { kullanici: true });
  if (!/^[0-9]{1,30}$/.test(String(p.amount || "")) || BigInt(p.amount) <= 0n) throw Object.assign(new Error("amount must be a positive integer in the smallest units"), { kullanici: true });
  const kayma = Math.min(KURAL.azamiKaymaBps, Math.max(1, Number(p.slippageBps || KURAL.varsayilanKaymaBps)));
  const kontrol = await kontrolEt(mint);
  const k = karar(kontrol, { kabulRisk: p.acceptRisk === true || p.acceptRisk === "true" });
  const ozet = { verdict: kontrol.verdict, score: kontrol.score, risks: (kontrol.risks || []).filter((r) => r.level !== "info").map((r) => ({ level: r.level, code: r.code })), ageDays: kontrol.ageDays ?? null, verified: kontrol.verified ?? null };
  const temel = { chain: "solana", decision: k.decision, reason: k.reason, side: yon, mint, with: kv, tokenCheck: ozet };
  if (!k.buildTx) return { ...temel, transaction: null };

  const inputMint = yon === "buy" ? karsilik.mint : mint, outputMint = yon === "buy" ? mint : karsilik.mint;
  const feeHesap = p.feeOwner ? await ucretHesabi(fetchFn, rpcUrl, p.feeOwner, karsilik.mint) : null;
  const teklif = await jupiterTeklif(fetchFn, inputMint, outputMint, p.amount, kayma, feeHesap ? { platformFeeBps: String(KURAL.ucretBps) } : {});
  if (teklif.yok) throw Object.assign(new Error("Swap route unavailable (Jupiter): " + teklif.hata), { rota: true });
  const r = await fetchFn(`${JUP}/swap/v1/swap`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ quoteResponse: teklif, userPublicKey: taker, wrapAndUnwrapSol: true, dynamicComputeUnitLimit: true, prioritizationFeeLamports: "auto", ...(feeHesap ? { feeAccount: feeHesap } : {}) }), signal: AbortSignal.timeout(12000) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j || !j.swapTransaction) throw Object.assign(new Error("Swap route unavailable (Jupiter swap): " + ((j && (j.error || j.errorCode)) || "HTTP " + r.status)), { rota: true });
  const etki = teklif.priceImpactPct != null ? Number(teklif.priceImpactPct) : null;
  const uyarilar = etki !== null && etki > KURAL.azamiFiyatEtkisi ? [`Price impact about ${(etki * 100).toFixed(1)}%: the pool is thin for this size.`] : [];
  return {
    ...temel,
    decision: uyarilar.length && k.decision === "ALLOW" ? "ALLOW_WITH_WARNING" : k.decision,
    warnings: uyarilar,
    fee: feeHesap ? { bps: KURAL.ucretBps, paidIn: kv, account: feeHesap, note: "Jupiter platform fee, taken inside the swap." } : { bps: 0, note: "No fee on this route yet." },
    quote: { amountIn: teklif.inAmount, amountOut: teklif.outAmount, minAmountOut: teklif.otherAmountThreshold, slippageBps: kayma, priceImpact: etki, usdValue: teklif.swapUsdValue ?? null, route: "Jupiter" },
    transaction: { encoding: "base64", serialized: j.swapTransaction, lastValidBlockHeight: j.lastValidBlockHeight ?? null, from: taker },
    expiresInSeconds: 60,
    note: "Unsigned versioned Solana transaction. Deserialize, sign with the taker wallet and send. Refetch if older than ~60 s.",
  };
}
