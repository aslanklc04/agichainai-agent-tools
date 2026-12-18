// Ajan sicili (okuyucu). Kayıt her gün GitHub Actions'ta üretilir (x402-notary/sicil/gunluk.mjs) ve depodaki sicil/
// klasöründen okunur. Ajanlar bir karşı tarafa (x402 satıcısı / ajan cüzdanı / alan adı) ödeme yapmadan önce sorar.
// İlke: puanı yalnız taklidi pahalı veriler taşır (gerçek ödeyen müşteriler, geri gelen müşteriler, bizim ölçümümüz);
// kara listeler kesin "AVOID" verir; kimlik ve yorumlar yalnız bilgi olarak gösterilir.
import { OFAC_EVM } from "../../src/ofac-evm.js";

const KAYNAK = "https://raw.githubusercontent.com/aslanklc04/agichainai-agent-tools/main/sicil/ozet.json";
const TAZE_MS = 60 * 60 * 1000;
const OFAC = new Set(OFAC_EVM.addresses.map((a) => a.toLowerCase()));
let onbellek = null;

export async function sicilYukle(fetchFn = fetch, simdi = Date.now()) {
  if (onbellek && simdi - onbellek.zaman < TAZE_MS) return onbellek.veri;
  try {
    const r = await fetchFn(KAYNAK, { cf: { cacheTtl: 1800, cacheEverything: true }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error("sicil " + r.status);
    onbellek = { zaman: simdi, veri: await r.json() };
  } catch { /* eski kayıt varsa onu kullan */ }
  return onbellek ? onbellek.veri : null;
}
export function _sifirla() { onbellek = null; }

const KARAR_ACIKLAMA = {
  TRUSTED: "Real, repeat paying customers and it answers reliably. Normal payments are reasonable.",
  OK: "Has real paying customers; some signals are thin. Start with small payments.",
  WEAK: "Some paid history but weak or inconsistent signals. Pay only small amounts, verify the result.",
  UNPROVEN: "No meaningful paid history yet. Not a scam signal by itself: new or quiet services look like this too. Pay small amounts only.",
  AVOID: "On a sanctions or scam list, or linked to a proven rug pull. Do not pay.",
};
const ONERI = { TRUSTED: "pay", OK: "pay-small", WEAK: "pay-small", UNPROVEN: "pay-small", AVOID: "do-not-pay" };

/** Sorgu: 0x adres, alan adı (example.com) ya da URL. */
export function sorguCoz(q) {
  const s = String(q || "").trim();
  if (/^0x[0-9a-fA-F]{40}$/.test(s)) return { tur: "address", deger: s.toLowerCase() };
  try { const u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s); if (u.hostname.includes(".")) return { tur: "domain", deger: u.host.toLowerCase(), url: /^https?:\/\//i.test(s) ? u.href : null }; } catch {}
  return null;
}

function riskler(adres, hafiza) {
  const r = [];
  if (OFAC.has(adres)) r.push({ code: "OFAC_SANCTIONED", detail: "On the OFAC SDN sanctions list." });
  const ss = hafiza && hafiza.adresler instanceof Set ? hafiza.adresler : null;
  if (ss && ss.has(adres)) r.push({ code: "SCAM_BLACKLIST", detail: "On the ScamSniffer phishing/drainer blacklist." });
  const ceken = hafiza && hafiza.ozet && hafiza.ozet.ceken ? hafiza.ozet.ceken[adres] : 0;
  if (ceken) r.push({ code: "RUG_PULLER", detail: `Pulled liquidity from ${ceken} Base token pool(s) after outside buys (our scam memory).` });
  return r;
}

/** Tek bir adresin sicili. kayit yoksa canlı risk kontrolüyle UNPROVEN/AVOID döner. */
export function adresSicili(sicil, adres, hafiza) {
  const k = sicil && sicil.kayitlar ? sicil.kayitlar[adres] : null;
  const canliRisk = riskler(adres, hafiza);
  // Canlı listeler (bugünün OFAC/ScamSniffer/hafıza) önceliklidir; yoksa dizin günündeki risk kaydı
  const risk = canliRisk.length ? canliRisk : ((k && k.risk) || []).map((d) => ({ code: "LISTED_RISK", detail: d }));
  const karar = risk.length ? "AVOID" : k ? k.karar : "UNPROVEN";
  const puan = risk.length ? 0 : k ? k.puan : 0;
  return {
    address: adres, indexed: !!k, verdict: karar, score: puan, recommendation: ONERI[karar], meaning: KARAR_ACIKLAMA[karar],
    dimensions: {
      trust: k ? { payingCustomers: k.odeme.musteri, returningCustomers: k.odeme.geriGelen, revenueUsd: k.odeme.usd, payments: k.odeme.odeme, activeDays: k.odeme.aktifGun, windowDays: k.odeme.gun, topPayerShare: k.odeme.enBuyukPay, indexerPayers: k.odeme.tarayici } : null,
      performance: k ? { availability: k.olcum.erisilebilir, checks: k.olcum.gun, lastCheck: k.olcum.son, priceMatchesListing: k.olcum.fiyatAyni, payToMatchesListing: k.olcum.payToAyni } : null,
      speed: k ? { medianMs: k.olcum.hizMs } : null,
      expertise: k ? k.uzmanlik : [],
      record: { risks: risk, erc8004Identity: k ? k.erc8004 : null, listings: k ? k.ilan : 0, hosts: k ? k.hostlar : [] },
    },
    reasons: risk.length ? risk.map((r) => r.detail) : k ? k.gerekce.map(([v, n]) => `${v >= 0 ? "+" : ""}${v} ${n}`) : ["Not found among x402 sellers listed in Coinbase Bazaar with Base USDC payments."],
  };
}

/** Sorguyu (adres / alan adı / URL) çözer; alan adı birden çok ödeme adresine çıkabilir. */
export function sicilBak(sicil, sorgu, hafiza, ekAdresler = []) {
  const c = sorguCoz(sorgu);
  if (!c) { const e = new Error("add ?q=0x… (wallet / payTo address), a domain (example.com) or a URL"); e.kullanici = true; throw e; }
  let adresler = [];
  if (c.tur === "address") adresler = [c.deger];
  else adresler = [...((sicil && sicil.hostIndeks && sicil.hostIndeks[c.deger]) || [])];
  for (const a of ekAdresler) if (/^0x[0-9a-f]{40}$/.test(a) && !adresler.includes(a)) adresler.push(a);
  const kayitlar = adresler.map((a) => adresSicili(sicil, a, hafiza));
  const sira = ["AVOID", "UNPROVEN", "WEAK", "OK", "TRUSTED"];
  // Birden çok adres varsa en kötüsü belirleyicidir (ödemenin hangisine gideceğini 402 şartları söyler)
  const enKotu = kayitlar.length ? [...kayitlar].sort((a, b) => sira.indexOf(a.verdict) - sira.indexOf(b.verdict))[0] : null;
  return {
    query: sorgu, type: c.tur, url: c.url || null,
    verdict: enKotu ? enKotu.verdict : "UNPROVEN", score: enKotu ? enKotu.score : 0,
    recommendation: enKotu ? enKotu.recommendation : "pay-small",
    meaning: enKotu ? enKotu.meaning : `${KARAR_ACIKLAMA.UNPROVEN} This domain is not among indexed x402 sellers.`,
    records: kayitlar,
    method: "Score counts only hard-to-fake evidence: distinct paying customers and returning customers over 14 days of Base USDC settlement (wallets paying 50+ sellers are treated as indexers, not customers), our own daily unpaid checks of the seller's endpoint (answers with payment terms, price and payTo match the listing, response time), and sanctions/scam lists. ERC-8004 identity is shown but not scored: 92% of ERC-8004 feedback on Base comes from sybil reviewers (arXiv 2606.26028). Formula and daily data: https://github.com/aslanklc04/agichainai-agent-tools/tree/main/sicil",
    updatedAt: sicil ? sicil.guncelleme : null,
    coverage: sicil ? { sellers: sicil.satici, listings: sicil.katalogIlan, windowDays: sicil.pencereGun } : null,
  };
}

/** Canlı ödemesiz yoklama (tam kontrolde, URL verildiyse): şu an 402 dönüyor mu, kime ödeme istiyor, ne kadar sürede. */
export async function canliYokla(url, fetchFn = fetch) {
  const t = Date.now();
  try {
    const r = await fetchFn(url, { headers: { "user-agent": "agichainai-agent-record/1.0 (read-only, no payment)", accept: "application/json" }, redirect: "follow", signal: AbortSignal.timeout(8000) });
    const ms = Date.now() - t;
    const govde = await r.text();
    let s = null;
    const h = r.headers.get("payment-required");
    if (h) { try { s = JSON.parse(atob(h)); } catch {} }
    if (!s) { try { s = JSON.parse(govde.slice(0, 200000)); } catch {} }
    const acc = s && Array.isArray(s.accepts) ? s.accepts : [];
    return { status: r.status, ms, paymentTerms: acc.length > 0, payTo: [...new Set(acc.map((a) => String(a.payTo || "").toLowerCase()).filter(Boolean))].slice(0, 5), prices: acc.slice(0, 5).map((a) => ({ network: a.network, amount: a.maxAmountRequired ?? a.amount, asset: a.asset })) };
  } catch (e) { return { status: 0, ms: Date.now() - t, error: e.name === "TimeoutError" ? "timeout" : "unreachable" }; }
}
