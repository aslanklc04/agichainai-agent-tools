// Satıcı Doğrulaması (Verified Seller): bir x402 satıcısının ödeme koşullarını yoklar, servisinden
// GERÇEK bir test alımı yapar, zincirdeki müşteri geçmişine bakar ve imzalı bir sertifika üretir.
// Ölçütler sonuç görülmeden önce yazılır (KRITER) ve sertifikaya sürümüyle konur. Para sonucu değiştirmez:
// ücreti ödeyen satıcı da denetimden kalabilir; kayıtta bunun ücretli bir denetim olduğu yazar.

export const KRITER = {
  version: "verified-seller/1",
  publishedAt: "2026-12-20",
  checks: {
    reachable: "The URL is https, public, and answers the unpaid request within 8 seconds.",
    paymentTerms: "The unpaid request returns HTTP 402 with x402 payment terms (v1 body or v2 PAYMENT-REQUIRED header).",
    usdcOnBase: "One of the offers is the exact scheme on Base (eip155:8453) in canonical USDC.",
    priceSane: "The price is above zero and at most 10 USDC per call.",
    payToClean: "The payTo address is a valid address and is not on the OFAC SDN list or our scam/rug lists.",
    fast: "The unpaid answer arrives within 3 seconds (informational below that bar: still passes up to 8 s).",
    delivered: "A real paid test purchase returns HTTP 2xx with a non-empty body that is not an error body.",
    settledOnChain: "The test purchase settles on-chain: the seller returns a payment response with a transaction hash.",
  },
  tiers: {
    FAILED: "A required check failed. The certificate says which one and why.",
    VERIFIED: "Payment terms are correct and the payee is clean, but delivery is not proven: not tested (price above our test-purchase cap) or the purchase delivered without an on-chain settlement hash.",
    VERIFIED_DELIVERY: "All checks passed, including a real paid test purchase that delivered and settled on-chain.",
    VERIFIED_PLUS: "VERIFIED_DELIVERY, and the payee also has at least 3 distinct paying customers on Base in the last 14 days (indexers excluded).",
  },
  testPurchaseCapUsdc: "0.05",
  validDays: 30,
  retest: "Delivery is re-tested with a new real purchase about every 7 days while the certificate is valid; a failed re-test downgrades the certificate immediately.",
  independence: "The fee pays for the audit, not for the result. A failed audit is still charged, with one free re-audit within 7 days after a fix.",
};

const USDC_BASE = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const AG = "eip155:8453";
const lc = (x) => String(x || "").toLowerCase();

/** Kullanıcının verdiği URL'yi doğrular: yalnız https, özel/yerel adres yok. */
export function urlGecerli(u) {
  let x;
  try { x = new URL(String(u || "")); } catch { return null; }
  if (x.protocol !== "https:") return null;
  const h = x.hostname.toLowerCase();
  if (!h.includes(".") || h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".localhost")) return null;
  if (/^(\d+\.){3}\d+$/.test(h) && /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return null;
  if (h.startsWith("[")) return null;
  if (x.username || x.password) return null;
  return x.toString();
}

/** 402 yanıtından x402 tekliflerini okur (v2 başlığı ya da v1 gövdesi). */
export async function teklifOku(r) {
  let s = null;
  const h = r.headers.get("payment-required");
  if (h) { try { s = JSON.parse(atob(h)); } catch {} }
  const govde = await r.text().catch(() => "");
  if (!s) { try { s = JSON.parse(govde.slice(0, 200000)); } catch {} }
  const accepts = s && Array.isArray(s.accepts) ? s.accepts : [];
  const bazaar = !!(s && s.extensions && s.extensions.bazaar);
  return { x402Version: s?.x402Version ?? null, accepts, bazaar };
}

const tabanAgi = (a) => a.network === AG || a.network === "base";
const miktar = (a) => { const v = a.amount ?? a.maxAmountRequired; return /^\d+$/.test(String(v ?? "")) ? BigInt(v) : null; };

/**
 * Bir satıcıyı denetler.
 * @param {object} o
 * @param {string} o.url
 * @param {"GET"|"POST"} [o.method]
 * @param {any} [o.body] POST için örnek JSON gövde
 * @param {typeof fetch} o.fetchFn ödemesiz istekler
 * @param {(s:{payTo:string,fiyat:string}, url:string, init:RequestInit)=>Promise<{yanit?:Response, odendi:boolean, hata?:string}>} [o.saticiyaOde] gerçek test alımı
 * @param {(adres:string)=>boolean} [o.yasakli] OFAC / dolandırıcılık listesi
 * @param {(adres:string)=>Promise<any>} [o.sicil] zincir kaydı (ödeyen müşteriler)
 * @param {bigint} [o.alimTavani] test alımının en yüksek fiyatı (atomik USDC)
 * @param {boolean} [o.alimYap] false → yalnız ödemesiz kontroller (lite)
 */
export async function saticiDenetle(o) {
  const url = urlGecerli(o.url);
  if (!url) { const e = new Error("url must be a public https URL"); e.kullanici = true; throw e; }
  const method = o.method === "POST" ? "POST" : "GET";
  const govde = method === "POST" ? JSON.stringify(o.body ?? {}) : undefined;
  const init = () => ({ method, headers: { "user-agent": "agichainai-verified-seller/1 (audit)", accept: "application/json", ...(govde ? { "content-type": "application/json" } : {}) }, ...(govde ? { body: govde } : {}), redirect: "follow" });
  const tavan = o.alimTavani ?? 50000n;
  const checks = [];
  let fiyat = null, payTo = null, purchase = null, record = null;
  const ekle = (id, ok, detail, zorunlu = true) => checks.push({ id, ok, required: zorunlu, detail });

  // 1) Ödemesiz istek
  const t0 = Date.now();
  let r;
  try { r = await o.fetchFn(url, { ...init(), signal: AbortSignal.timeout(8000) }); }
  catch (e) { ekle("reachable", false, e?.name === "TimeoutError" ? "no answer within 8 s" : "unreachable"); return sonuc(); }
  const ms = Date.now() - t0;
  ekle("reachable", true, `HTTP ${r.status} in ${ms} ms`);
  const t = await teklifOku(r);
  const odemeVar = r.status === 402 && t.accepts.length > 0;
  ekle("paymentTerms", odemeVar, odemeVar ? `x402 v${t.x402Version ?? "?"}, ${t.accepts.length} offer(s)` : `expected 402 with x402 terms, got HTTP ${r.status}${t.accepts.length ? "" : " without offers"}`);
  const usdc = t.accepts.find((a) => a.scheme === "exact" && tabanAgi(a) && lc(a.asset) === USDC_BASE && miktar(a) != null);
  ekle("usdcOnBase", !!usdc, usdc ? "exact / Base / USDC" : "no exact-scheme USDC offer on Base");
  fiyat = usdc ? miktar(usdc) : null;
  ekle("priceSane", fiyat != null && fiyat > 0n && fiyat <= 10_000_000n, fiyat == null ? "no price" : `${(Number(fiyat) / 1e6).toFixed(6)} USDC per call`);
  payTo = usdc ? lc(usdc.payTo) : null;
  const payGecerli = !!payTo && /^0x[0-9a-f]{40}$/.test(payTo);
  const yasak = payGecerli && o.yasakli ? o.yasakli(payTo) : false;
  ekle("payToClean", payGecerli && !yasak, !payGecerli ? "missing or invalid payTo" : yasak ? "payTo is on a sanctions or scam list" : "not on OFAC SDN or scam lists");
  ekle("fast", ms <= 3000, `${ms} ms`, false);
  ekle("bazaarDiscovery", t.bazaar, t.bazaar ? "Bazaar discovery extension present" : "no Bazaar discovery extension (agents find you less easily)", false);

  const temelOk = checks.filter((c) => c.required).every((c) => c.ok);
  if (temelOk && o.alimYap !== false && o.saticiyaOde) {
    if (fiyat > tavan) {
      purchase = { attempted: false, reason: `price above the ${(Number(tavan) / 1e6).toFixed(2)} USDC test-purchase cap` };
    } else {
      const t1 = Date.now();
      const s = await o.saticiyaOde({ id: "verify:" + payTo, payTo, fiyat: String(fiyat), url }, url, init());
      const dms = Date.now() - t1;
      // Bizden kaynaklanan engel (kasa, günlük bütçe): alım yapılmadı sayılır, satıcı bundan dolayı kalmaz.
      if (s.atlandi) { purchase = { attempted: false, reason: s.neden }; }
      else {
      purchase = { attempted: true, paid: !!s.odendi, priceUsdc: (Number(fiyat) / 1e6).toFixed(6), ms: dms };
      if (s.hata || !s.yanit) {
        purchase.error = s.hata || "no response";
        ekle("delivered", false, `test purchase failed: ${purchase.error}`);
      } else {
        const y = s.yanit;
        purchase.status = y.status;
        let metin = "";
        try { metin = await y.text(); } catch {}
        purchase.bytes = metin.length;
        let hataGovdesi = false;
        try { const j = JSON.parse(metin); hataGovdesi = !!(j && typeof j === "object" && (j.error || j.errors) && Object.keys(j).length <= 2); } catch {}
        const teslim = y.status >= 200 && y.status < 300 && metin.trim().length > 0 && !hataGovdesi;
        ekle("delivered", teslim, teslim ? `HTTP ${y.status}, ${metin.length} bytes in ${dms} ms` : `HTTP ${y.status}${hataGovdesi ? ", error body" : metin.trim() ? "" : ", empty body"}`);
        let tx = null;
        const pr = y.headers.get("payment-response") || y.headers.get("x-payment-response");
        if (pr) { try { const j = JSON.parse(atob(pr)); tx = j.transaction || j.txHash || null; } catch {} }
        purchase.transaction = tx && /^0x[0-9a-fA-F]{64}$/.test(tx) ? tx : null;
        ekle("settledOnChain", !!purchase.transaction, purchase.transaction ? `settled: ${purchase.transaction}` : "no payment response with a transaction hash", false);
      }
      }
    }
  }

  if (payGecerli && o.sicil) { try { record = await o.sicil(payTo); } catch {} }
  return sonuc();

  function sonuc() {
    const zorunluOk = checks.filter((c) => c.required).every((c) => c.ok);
    let tier = "FAILED";
    if (zorunluOk) {
      const teslim = checks.find((c) => c.id === "delivered")?.ok && checks.find((c) => c.id === "settledOnChain")?.ok;
      if (!teslim) tier = "VERIFIED";
      else tier = (record && (record.payingCustomers ?? 0) >= 3 && record.verdict !== "AVOID") ? "VERIFIED_PLUS" : "VERIFIED_DELIVERY";
      if (record && record.verdict === "AVOID") tier = "FAILED";
    }
    return {
      url, method, tier,
      payTo: payTo || null, network: AG, priceUsdc: fiyat != null ? (Number(fiyat) / 1e6).toFixed(6) : null,
      checks, purchase, record,
      criteria: KRITER.version,
    };
  }
}

/** Sertifikaya sonradan eklenen, imzalanmayan alanlar (yanıt sarmalayıcıları). */
export const IMZASIZ = ["signature", "payment", "note", "statusNow", "live", "verifySignature", "access"];
/** İmzalanacak kanonik metin: anahtarlar sıralı JSON; imza ve yanıt sarmalayıcı alanları hariç. */
export function kanonik(obj) {
  const sirali = (v) => Array.isArray(v) ? v.map(sirali) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sirali(v[k])])) : v;
  const geri = Object.fromEntries(Object.entries(obj).filter(([k]) => !IMZASIZ.includes(k)));
  return JSON.stringify(sirali(geri));
}

const RENK = { VERIFIED_PLUS: "#15803d", VERIFIED_DELIVERY: "#16a34a", VERIFIED: "#ca8a04", FAILED: "#dc2626", EXPIRED: "#6b7280", FAILING: "#dc2626" };
const ETIKET = { VERIFIED_PLUS: "verified+ delivery", VERIFIED_DELIVERY: "verified delivery", VERIFIED: "verified terms", FAILED: "failed", EXPIRED: "expired", FAILING: "failing now" };
export function rozetSvg(durum) {
  const sag = ETIKET[durum] || "unknown", sol = "AGIChainAI";
  const ws = sol.length * 7 + 12, wd = sag.length * 7 + 12, w = ws + wd;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="${sol}: ${sag}"><title>${sol}: ${sag}</title><rect width="${ws}" height="20" fill="#24292f"/><rect x="${ws}" width="${wd}" height="20" fill="${RENK[durum] || "#6b7280"}"/><g fill="#fff" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11"><text x="6" y="14">${sol}</text><text x="${ws + 6}" y="14">${sag}</text></g></svg>`;
}

/**
 * Tarayıcı cüzdanıyla x402 v2 ödeme başlığı kurar (satıcı sayfası bunu kaynak metniyle gömer; bağımlılık yok).
 * @param {any} pr 402 gövdesi (x402Version 2: accepts, resource, extensions)
 * @param {string} from cüzdan adresi
 * @param {(typedData:any)=>Promise<string>} imzala eth_signTypedData_v4 çağrısı
 * @param {{nonce?:string, now?:number}} [o]
 * @returns {Promise<string>} PAYMENT-SIGNATURE başlık değeri (base64 JSON)
 */
export async function odemeBasligiKur(pr, from, imzala, o = {}) {
  const USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
  const req = (pr.accepts || []).find((a) => a.scheme === "exact" && a.network === "eip155:8453" && String(a.asset).toLowerCase() === USDC);
  if (!req) throw new Error("no USDC-on-Base offer in the payment terms");
  const now = o.now ?? Math.floor(Date.now() / 1000);
  let nonce = o.nonce;
  if (!nonce) { const b = new Uint8Array(32); crypto.getRandomValues(b); nonce = "0x" + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join(""); }
  const authorization = { from, to: req.payTo, value: String(req.amount), validAfter: String(now - 600), validBefore: String(now + (req.maxTimeoutSeconds || 300)), nonce };
  const typedData = {
    types: {
      EIP712Domain: [{ name: "name", type: "string" }, { name: "version", type: "string" }, { name: "chainId", type: "uint256" }, { name: "verifyingContract", type: "address" }],
      TransferWithAuthorization: [{ name: "from", type: "address" }, { name: "to", type: "address" }, { name: "value", type: "uint256" }, { name: "validAfter", type: "uint256" }, { name: "validBefore", type: "uint256" }, { name: "nonce", type: "bytes32" }],
    },
    primaryType: "TransferWithAuthorization",
    domain: { name: (req.extra && req.extra.name) || "USD Coin", version: (req.extra && req.extra.version) || "2", chainId: 8453, verifyingContract: req.asset },
    message: authorization,
  };
  const signature = await imzala(typedData);
  const payload = { x402Version: 2, payload: { authorization, signature }, extensions: pr.extensions, resource: pr.resource, accepted: req };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let bin = ""; for (const x of bytes) bin += String.fromCharCode(x);
  return btoa(bin);
}
