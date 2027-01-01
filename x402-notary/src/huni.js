// Huni sayacı: günlük, toplu, kişisel veri içermeyen istek sayıları (IP, adres, gövde ya da ödeme adresi YOK).
// Amaç: ücretsiz (lite) çağrı → 402 (ödeme koşulu) → ücretli çağrı dönüşümünü ölçmek.
// Kendi canlı kontrolümüz (User-Agent "agichainai-live-check") ayrı sayılır, müşteri sayılmaz.
// Kayıtlar artık Durable Object deposunda (depo.js; KV'nin 1.000 yazma sınırı yok): sayaç günde en çok YAZMA_TAVANI yazma yapar, sonra "capped" olur.
// Eşzamanlı isteklerde birkaç sayım kaybolabilir (oku-yaz); sayılar alt sınırdır. Ödeme basamakları (1.14.4) ayrı anahtarlara anında yazılır ve kaybolmaz.

import { ALETLER } from "./aletler.js";
import { KALICI } from "./kalici.js";
export const YAZMA_TAVANI = 3000; // was 300 under the KV limit; on 24 Dec the day filled up by evening

export const UCRETLI = new Set(["/token-card", "/compress", "/shop/buy", "/shop/call", "/jobs/search", "/jobs/company", "/company/profile", "/agent-check", "/verify-seller", "/buy", "/x402-test", "/quick/find", "/quick/agent-check", "/quick/token-check", "/sol/token-check", "/route/web-search", "/route/web-extract", "/route/token-price", "/tx-check", "/token-check", "/exit-check", "/exit-guard", "/notarize", "/lp-lock", "/lp-watch", "/base/gas", "/base/price", "/base/balance", ...Object.keys(ALETLER), ...Object.keys(KALICI)]);
const LITE = new Set(["/agent-check/lite", "/sol/token-check/lite", "/tx-check/lite", "/token-check/lite", "/exit-check/lite", "/mcp-ready/check", "/x402-test/check", "/jobs/check", "/company/check"]);
const KESIF = new Set(["/route", "/", "/openapi.json", "/llms.txt", "/.well-known/x402", "/registry", "/borrow/alerts", "/mcp-ready", "/platform", "/catalog.json", "/mcp", "/agent", "/ask", "/.well-known/api-catalog", "/.well-known/agent-card.json", "/a2a"]);

// Bir yanıtı huni basamağına çevirir; sayılmayacaksa null.
// 1.20.1: guarded swaps (free; our fee is taken inside the swap) were not counted at all. Now counted by decision.
export const TAKAS = new Set(["/swap/guarded", "/sol/swap/guarded"]);
export function huniSinifi({ path, status, odemeli, karar }) {
  if (TAKAS.has(path)) {
    if (status === 429) return "swapLimited";
    if (status === 400) return "swapInvalid";
    if (status >= 500) return "swapError";
    if (status !== 200) return null;
    const d = String(karar || "");
    return d === "BLOCK" ? "swapBlock" : d === "FLAG" ? "swapFlag" : /^ALLOW/.test(d) ? "swapAllow" : "swapOther";
  }
  if (path === "/borrow/quote") return status < 400 ? "borrowQuote" : "borrowQuoteError";
  if (path === "/borrow/health") return status < 400 ? "borrowHealth" : "borrowHealthError";
  if (LITE.has(path)) return status === 429 ? "liteLimited" : status === 200 ? "lite" : "liteError";
  if (UCRETLI.has(path)) {
    if (status === 402) return odemeli ? "paymentRejected" : "paywall402";
    if (status >= 200 && status < 300) return odemeli ? "paid" : "free";
    if (status === 400) return "invalidInput";
    if (status === 404 && (path.startsWith("/jobs/") || path === "/shop/call" || path === "/company/profile" || Object.hasOwn(ALETLER, path))) return "noMatch"; // nothing to sell, not charged
    if (status === 405) return "wrongMethod"; // GET/HEAD on a POST-only tool (crawlers, indexers): not a failure
    if (!odemeli && status === 409) return "invalidInput"; // no payment was sent: a probe with a recorded hash, not a failed payment
    return "paidError";
  }
  if (KESIF.has(path) && status < 400) return "discovery";
  return null;
}

const gun = (ms) => new Date(ms).toISOString().slice(0, 10);

// Coarse client class from the User-Agent (counted only in aggregate; the UA itself is never stored).
export function uaSinifi(ua) {
  const u = String(ua || "");
  if (!u) return "none";
  if (/x402|agentcash|agentkit|coinbase|cdp/i.test(u)) return "x402Client";
  if (/bot|crawl|spider|scan|monitor|uptime|preview|headless/i.test(u)) return "crawler";
  if (/python|httpx|aiohttp|requests|node|undici|axios|got\/|okhttp|go-http|curl|wget|java|ruby|rust|deno|bun/i.test(u)) return "script";
  if (/mozilla/i.test(u)) return "browser";
  return "other";
}

// Tek bir olayı bellekteki günlük özete ekler (KV'ye dokunmaz). Saklanan yalnız sabit kelimeler ve sayılardır.
/** Ödeme neden reddedildi? Serbest metin saklanmaz, yalnız sabit kelime. */
export const redNedeni = (h) => { const t = String(h || "").toLowerCase(); return !t ? "" : /must match one of|\(400\)/.test(t) ? "format" : /insufficient|balance|funds/.test(t) ? "funds" : /invalid payment header|decode|parse/.test(t) ? "badHeader" : /signature/.test(t) ? "signature" : /recipient|pay_?to|payto/.test(t) ? "recipient" : /value|amount/.test(t) ? "amount" : /valid_?(after|before)|expir|time/.test(t) ? "time" : /nonce|already|used/.test(t) ? "nonce" : /network|scheme|asset|version|requirements/.test(t) ? "terms" : /payload|schema|request|400|bad/.test(t) ? "badPayload" : /settle/.test(t) ? "settle" : "other"; };
function olayEkle(k, { path, status, odemeli, ua, method, asama, karar, usd, red }, w = 1) {
  const sinif = huniSinifi({ path, status, odemeli, karar });
  if (!sinif) return false;
  const kendi = /agichainai-live-check/i.test(ua || "");
  if (kendi) { k.self[sinif] = (k.self[sinif] || 0) + w; return true; }
  k.steps[sinif] = (k.steps[sinif] || 0) + w;
  // Non-success steps keep method and status, so a 404 from a GET on a POST-only tool is not mistaken for a failed payment.
  // Error stage (chain / facilitator / internal, from our own X-Error-Stage header) and whether a payment header was sent
  // ("pay"): tells a real payment attempt apart from a probe. Only fixed words are stored, never header contents.
  const hata = sinif === "paidError" || sinif === "liteError" || sinif === "invalidInput";
  const asamaTemiz = /^(chain|facilitator|internal)$/.test(String(asama || "")) ? " " + asama : "";
  const ayrinti = hata ? ` ${method || "?"} ${status}${asamaTemiz}${odemeli ? " pay" : ""}` : sinif === "paymentRejected" && redNedeni(red) ? " " + redNedeni(red) : "";
  const p = path + " " + sinif + ayrinti;
  k.paths[p] = (k.paths[p] || 0) + w;
  const us = sinif + " " + uaSinifi(ua);
  k.clients = k.clients || {};
  k.clients[us] = (k.clients[us] || 0) + w;
  // Quoted (not executed) USD size of allowed guarded swaps, per path, rounded to cents. Executed volume is read on chain.
  const u = Number(usd);
  if (sinif === "swapAllow" && Number.isFinite(u) && u > 0 && u < 1e9) { k.quotedUsd = k.quotedUsd || {}; k.quotedUsd[path] = Math.round(((k.quotedUsd[path] || 0) + u * w) * 100) / 100; }
  return true;
}

const tampon = { gunler: new Map(), soz: null, adet: 0, bilinenYazma: new Map() };
const bosOzet = () => ({ writes: 0, events: 0, steps: {}, paths: {}, self: {}, clients: {}, quotedUsd: {} });
function topla(hedef, kaynak) {
  if (kaynak.sampled) hedef.sampled = true;
  for (const alan of ["steps", "paths", "self", "clients", "quotedUsd"]) {
    hedef[alan] = hedef[alan] || {};
    for (const [a, v] of Object.entries(kaynak[alan] || {})) hedef[alan][a] = (hedef[alan][a] || 0) + v;
  }
}

// Bir özeti (bir ya da çok olay) KV'deki günlük kayda tek okuma + tek yazmayla ekler. Tavan dolunca bir kez "capped" yazar.
async function ozetYaz(kv, gunAnahtar, ozet, olaySayisi) {
  let k;
  try { k = JSON.parse((await kv.get(gunAnahtar)) || "null"); } catch { k = null; }
  if (!k || typeof k !== "object") k = bosOzet();
  if (k.writes >= YAZMA_TAVANI) {
    if (k.capped) return false;
    k.capped = true;
  } else topla(k, ozet);
  k.writes = (k.writes || 0) + 1;
  k.events = (k.events || 0) + olaySayisi;
  await kv.put(gunAnahtar, JSON.stringify(k), { expirationTtl: 120 * 86400 });
  tampon.bilinenYazma.set(gunAnahtar, k.writes);
  return true;
}

// Eski yol: her olay için bir okuma + bir yazma (testler ve geri dönüş için duruyor).
export async function huniSay(kv, olay, simdiMs = Date.now()) {
  if (!kv) return false;
  const ozet = bosOzet();
  if (!olayEkle(ozet, olay)) return false;
  return ozetYaz(kv, "f:" + gun(simdiMs), ozet, 1);
}

// 1.13.6: KV yazmasını azaltan toplu sayaç. Aynı isolate'teki olaylar bellekte toplanır ve TOPLU_BEKLE_MS
// sonra (ya da TOPLU_ESIK olaya ulaşınca hemen) tek okuma + tek yazmayla KV'ye eklenir. Dönen söz, yanıt
// gittikten sonra ctx.waitUntil ile beklenir (Workers waitUntil ~30 sn tanır). Isolate bu süre dolmadan
// kapanırsa bekleyen birkaç olay kaybolabilir: sayılar yine alt sınırdır.
export const TOPLU_BEKLE_MS = 20_000;
export const TOPLU_ESIK = 50;
const uyu = (ms) => new Promise((r) => setTimeout(r, ms));

export async function huniBosalt(kv) {
  const gunler = tampon.gunler;
  tampon.gunler = new Map(); tampon.soz = null; tampon.adet = 0;
  let yazilan = 0;
  for (const [g, { ozet, n }] of gunler) { try { if (await ozetYaz(kv, "f:" + g, ozet, n)) yazilan++; } catch {} }
  return yazilan;
}

// Yoğun ve sıradan basamaklar (402 duvarı, keşif, yanlış yöntem) günün yazma sayısı arttıkça örneklenir:
// olasılık 1/R ile alınır ve R ağırlığıyla sayılır (beklenen değer doğru kalır; sayılar "≈" olur ve sampled: true işaretlenir).
// Nadir ve önemli basamaklar (lite, ücretli, reddedilen ödeme, ödeme başlıklı hatalar, geçersiz girdi) HER ZAMAN tam sayılır;
// ödeme başlığı olmayan paidError (GET ile yoklayan botlar) yoğun basamak gibi örneklenir.
export const ORNEKLENEN = new Set(["paywall402", "discovery", "wrongMethod"]);
export function ornekOrani(yazma) { return yazma < 600 ? 1 : yazma < 1500 ? 4 : yazma < 2400 ? 16 : 64; }

// A fresh isolate does not know how many writes the day already has and would count everything at full weight, so the cap
// filled up by morning (15 Dec 2026: 301 writes by 07:19 UTC). It now learns the number once, with one KV read, before sampling.
async function yazmaOgren(kv, anahtar) {
  if (tampon.bilinenYazma.has(anahtar)) return;
  let w = 0;
  try { w = JSON.parse((await kv.get(anahtar)) || "null")?.writes || 0; } catch {}
  if (!tampon.bilinenYazma.has(anahtar)) tampon.bilinenYazma.set(anahtar, w);
}

export async function huniTopla(kv, olay, simdiMs = Date.now(), { bekleMs = TOPLU_BEKLE_MS, esik = TOPLU_ESIK, bekle = uyu, rastgele = Math.random } = {}) {
  if (!kv) return false;
  const sinif = huniSinifi(olay);
  if (!sinif) return false;
  const g = gun(simdiMs);
  if (ANINDA.has(sinif) || (sinif === "paidError" && olay.odemeli)) return odemeOlayiYaz(kv, g, olay, simdiMs);
  await yazmaOgren(kv, "f:" + g);
  let w = 1;
  const yoklama = sinif === "paidError" && !olay.odemeli; // error on a paid tool with no payment header = a probe, not a failed payment
  if ((ORNEKLENEN.has(sinif) || yoklama) && !/agichainai-live-check/i.test(olay.ua || "")) {
    const R = ornekOrani(tampon.bilinenYazma.get("f:" + g) || 0);
    if (R > 1) { if (rastgele() >= 1 / R) return false; w = R; }
  }
  let kayit = tampon.gunler.get(g);
  if (!kayit) { kayit = { ozet: bosOzet(), n: 0 }; tampon.gunler.set(g, kayit); }
  olayEkle(kayit.ozet, olay, w);
  if (w > 1) kayit.ozet.sampled = true;
  kayit.n++; tampon.adet++;
  if (tampon.adet >= esik) return huniBosalt(kv);
  if (!tampon.soz) tampon.soz = bekle(bekleMs).then(() => (tampon.soz ? huniBosalt(kv) : 0));
  return tampon.soz;
}

// 1.14.4: payment steps (paid, paymentRejected, paidError with a payment header) are rare and are the numbers that matter.
// Batched, they waited ~20 s in memory and were merged into the shared day record with read-modify-write, so parallel
// isolates could overwrite each other and the day's write cap dropped them (17 Dec: an on-chain x402 payment, no "paid").
// They are now written at once, each to its own key fx:<day>:<id> (no shared record, no race), with their own daily cap.
export const ANINDA = new Set(["paid", "paymentRejected"]);
export const ODEME_TAVANI = 400;
const odemeSayac = new Map();
async function odemeOlayiYaz(kv, g, olay, simdiMs) {
  const n = (odemeSayac.get(g) || 0) + 1; odemeSayac.set(g, n);
  if (n > ODEME_TAVANI) return false;
  const ozet = bosOzet();
  if (!olayEkle(ozet, olay)) return false;
  const id = simdiMs.toString(36) + Math.random().toString(36).slice(2, 8);
  await kv.put("fx:" + g + ":" + id, JSON.stringify({ steps: ozet.steps, paths: ozet.paths, self: ozet.self, clients: ozet.clients }), { expirationTtl: 120 * 86400 });
  return true;
}

// Testler için: bellekteki tamponu ve öğrenilen yazma sayılarını sıfırlar.
export function huniSifirla() { tampon.gunler = new Map(); tampon.soz = null; tampon.adet = 0; tampon.bilinenYazma = new Map(); odemeSayac.clear(); }

export async function huniOku(kv, gunSayisi = 14, simdiMs = Date.now()) {
  // Günler birlikte okunur; biten günün ödeme olayları bir kez toplanıp "fz:" kaydında saklanır.
  return Promise.all(Array.from({ length: gunSayisi }, async (_, i) => {
    const g = gun(simdiMs - i * 86400000);
    let k = null;
    if (kv) { try { k = JSON.parse((await kv.get("f:" + g)) || "null"); } catch { k = null; } }
    // Merge the per-event payment keys of the day (see odemeOlayiYaz).
    if (kv?.list) {
      try {
        let z = i > 0 ? JSON.parse((await kv.get("fz:" + g)) || "null") : null;
        if (!z) {
          const D = []; z = { ...bosOzet(), n: 0 };
          if (kv.degerler) D.push(...(await kv.degerler("fx:" + g + ":")));
          else { let imlec; do { const l = await kv.list({ prefix: "fx:" + g + ":", cursor: imlec }); for (const a of l.keys) D.push(await kv.get(a.name)); imlec = l.list_complete ? null : l.cursor; } while (imlec); }
          for (const d of D) { try { const o = JSON.parse(d || "null"); if (o) { topla(z, o); z.n++; } } catch {} }
          if (i > 0 && kv.degerler) await kv.put("fz:" + g, JSON.stringify(z), { expirationTtl: 120 * 86400 });
        }
        if (z.n) { if (!k) k = bosOzet(); topla(k, z); k.paymentEvents = z.n; }
      } catch {}
    }
    let m = null; if (kv) { try { m = JSON.parse((await kv.get("fm:" + g)) || "null"); } catch {} }
    if (kv) { try { const c = JSON.parse((await kv.get("fc:" + g)) || "null"); if (c) { m ||= { uses: {}, writes: 0 }; m.uses["mcp connect"] = (m.uses["mcp connect"] || 0) + (c.uses["mcp connect"] || 0); } } catch {} }
    return { date: g, ...(m ? { newServiceUse: m.uses, newServiceUseCapped: m.writes >= KULLANIM_TAVANI } : {}), ...(k ? { steps: k.steps, paths: k.paths, clients: k.clients || {}, quotedUsd: k.quotedUsd || {}, ownLiveCheck: k.self, capped: !!k.capped, sampled: !!k.sampled, kvWrites: k.writes || 0, events: k.events ?? null, paymentEvents: k.paymentEvents || 0 } : { steps: {} }) };
  }));
}

// 1.28.2: yeni ürünlerin gerçek kullanımı (MCP araç çağrıları ve ücretsiz sayımlar) ayrı günlük kayıtta tutulur.
// Ortak kayıt botların 402 istekleriyle dolunca bunlar hiç görünmüyordu (22 Aralık). Yalnız sabit araç adları ve sonuç kelimeleri saklanır.
export const KULLANIM_TAVANI = 2000; // KV sınırı kalktı (src/depo.js)
export async function kullanimSay(kv, ne, ua, simdiMs = Date.now()) {
  if (!kv || /agichainai-live-check/i.test(ua || "")) return false;
  // Bağlantılar (çoğu dizin ve sağlık yoklaması) ayrı kayıtta: araç kullanımının yerini doldurmasınlar.
  const a = (ne === "mcp connect" ? "fc:" : "fm:") + gun(simdiMs); let k = null;
  try { k = JSON.parse((await kv.get(a)) || "null"); } catch {}
  k ||= { uses: {}, writes: 0 }; if (k.writes >= KULLANIM_TAVANI) return false;
  k.uses[ne] = (k.uses[ne] || 0) + 1; k.writes++;
  await kv.put(a, JSON.stringify(k), { expirationTtl: 120 * 86400 }); return true;
}
