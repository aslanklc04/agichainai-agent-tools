// Ajan sicili — günlük güncelleme (GitHub Actions; salt okuma: hiçbir şey imzalamaz, ödemez, kimseye yazmaz).
//
// Hangi veri? Yalnız taklidi pahalı olanlar ağır basar:
//  - YERLEŞİK ÖDEME (zincir): Coinbase Bazaar'daki her x402 satıcısının (payTo) son 14 günde Base'de aldığı USDC
//    (yalnız ≤100 $ transferler; büyük transferler hizmet ödemesi sayılmaz):
//    farklı ödeyen, GERİ GELEN müşteri (≥2 farklı günde ödeyen), gelir, yoğunlaşma (en büyük ödeyenin payı).
//    Çok sayıda satıcıya ödeme yapan tarayıcı/endeksleyici cüzdanlar (≥50 satıcı) "müşteri" sayılmaz.
//  - ÖLÇÜM (bizim): her satıcının bir uç noktasını ödemesiz yoklarız: 402 dönüyor mu, ödeme şartları okunuyor mu,
//    fiyat ilandakiyle aynı mı, yanıt süresi. Günler biriktikçe erişilebilirlik ve hız geçmişi oluşur.
//  - SİCİL (risk): OFAC SDN, ScamSniffer kara listesi, dolandırıcılık hafızamızdaki likidite çeken adresler.
//  - BİLGİ (ağırlıksız): ERC-8004 kimliği. Base'deki ERC-8004 yorumlarının %92'si sybil (arXiv 2606.26028); puana
//    girmez.
//  - UZMANLIK: ilanların açıklamalarından alan etiketleri (arama, kazıma, fiyat, cüzdan, güvenlik, YZ, ...).
// Çıktı (depo kökünde sicil/): ozet.json (Worker okur), yoklama.jsonl (günlük ölçüm geçmişi, 14 gün), OZET.md.
// Müşteri/ödeyen adresleri DOSYAYA YAZILMAZ: yalnız satıcı (herkese açık ilan sahibi) adresleri ve toplu sayılar.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";

const DIZIN = "../sicil";
const RPC = (process.env.RPC_URLS || "https://base-rpc.publicnode.com,https://base.llamarpc.com,https://1rpc.io/base,https://mainnet.base.org").split(",");
const CDP = "https://api.cdp.coinbase.com/platform/v2/x402";
const USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const KIMLIK = "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432"; // ERC-8004 Identity Registry (Base)
const GUN_SAY = Number(process.env.GUN || 14);
const TARAYICI_ESIK = 50;
const UA = "agichainai-agent-record/1.0 (read-only, no payment; https://agichainai.com)";
const t0 = Date.now();
const sn = () => Math.round((Date.now() - t0) / 1000);
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const hx = (n) => "0x" + n.toString(16);
let istek = 0, rpcI = 0;

async function ham(method, params) {
  let son;
  for (let k = 0; k < RPC.length * 3; k++) {
    const u = RPC[(rpcI + k) % RPC.length];
    istek++;
    try {
      const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(30000) });
      const j = await r.json().catch(() => null);
      if (j && j.result !== undefined) { rpcI = (rpcI + k) % RPC.length; return j.result; }
      son = new Error(`${u} ${r.status} ${JSON.stringify(j && j.error).slice(0, 160)}`);
    } catch (e) { son = e; }
    await bekle(300 * (k + 1));
  }
  throw son;
}
async function loglar(filtre, bas, son, parca = 9000) {
  const out = []; let hata = 0;
  for (let a = bas; a <= son; ) {
    let b = Math.min(son, a + parca - 1);
    try { out.push(...(await ham("eth_getLogs", [{ ...filtre, fromBlock: hx(a), toBlock: hx(b) }]))); a = b + 1; }
    catch (e) { if (parca > 500) { parca = Math.floor(parca / 2); continue; } hata++; a = b + 1; }
  }
  return { out, hata };
}
async function paralel(dizi, n, f) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < dizi.length) { const k = i++; try { await f(dizi[k], k); } catch (e) { dizi[k].hata = String(e.message).slice(0, 120); } } }));
}
const okuJson = (p, v) => { try { return JSON.parse(readFileSync(p, "utf8")); } catch { return v; } };
const okuJsonl = (p) => (existsSync(p) ? readFileSync(p, "utf8").split("\n").filter(Boolean).map((s) => JSON.parse(s)) : []);
const med = (a) => { const b = a.filter((x) => x != null).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null; };

// Uzmanlık alanları (ilan açıklaması + URL)
const ALAN = {
  search: /search|serp|lookup/i, scrape: /scrap|extract|crawl|markdown|fetch page|read url/i, prices: /price|quote|ohlc|ticker|fx|exchange rate/i,
  wallet: /wallet|balance|portfolio|holder|on-?chain data/i, security: /rug|honeypot|risk|audit|security|scam|sanction|trust|verify/i, gas: /\bgas\b|fee estimat/i,
  news: /news|headline/i, weather: /weather|forecast/i, ai: /llm|chat|completion|image|generat|inference|summar|embed|transcri|translat/i,
  social: /twitter|tweet|tiktok|farcaster|reddit|social|instagram|youtube/i, data: /company|registry|filing|\blaw\b|holiday|postcode|geocod|dataset/i,
  trading: /swap|trade|signal|dex|perp|arbitrage/i, defi: /lend|borrow|yield|vault|morpho|aave/i, media: /video|audio|music|voice/i,
};
const alanlar = (metinler) => { const s = {}; for (const m of metinler) for (const [k, re] of Object.entries(ALAN)) if (re.test(m)) s[k] = (s[k] || 0) + 1; return Object.entries(s).sort((a, b) => b[1] - a[1]).map(([k]) => k).slice(0, 4); };

// ---------- 1) Bazaar kataloğu ----------
export async function katalog() {
  const saticilar = new Map(); let toplam = 0;
  for (let off = 0; off < 80000; off += 100) {
    let j = null;
    for (let d = 0; d < 3 && !j; d++) { try { const r = await fetch(`${CDP}/discovery/resources?type=http&limit=100&offset=${off}`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(20000) }); j = r.ok ? await r.json() : null; } catch {} if (!j) await bekle(1500); }
    const it = (j && (j.items || j.resources)) || []; if (!it.length) break; toplam += it.length;
    for (const r of it) {
      const url = typeof r.resource === "string" ? r.resource : r.resource?.url;
      for (const a of r.accepts || []) {
        const net = String(a.network || "");
        if (!/base|8453/i.test(net) || /sepolia|84532/i.test(net)) continue;
        if (String(a.asset || "").toLowerCase() !== USDC) continue;
        const p = String(a.payTo || "").toLowerCase(); if (!/^0x[0-9a-f]{40}$/.test(p)) continue;
        const s = saticilar.get(p) || { payTo: p, kaynaklar: [], hostlar: new Set() };
        const fiyat = Number(a.maxAmountRequired ?? a.amount) / 1e6;
        if (url && s.kaynaklar.length < 40) s.kaynaklar.push({ url, fiyat, metin: `${a.description || r.metadata?.description || ""} ${url}`, method: (r.metadata?.method || r.method || "GET").toUpperCase() });
        try { if (url) s.hostlar.add(new URL(url).host); } catch {}
        saticilar.set(p, s);
      }
    }
    if (it.length < 100) break;
    if (off % 5000 === 0) await bekle(500);
  }
  console.log(`katalog: ${toplam} ilan, Base USDC ile ödenen ${saticilar.size} satıcı (${sn()} sn)`);
  return { saticilar, toplam };
}

// ---------- 2) Yerleşik ödeme (14 gün) ----------
// Ham kayıt: satıcı → ödeyen → gün → usd (yalnız bellekte; ödeyen adresi dosyaya yazılmaz)
export async function odemeHam(saticilar, { gun = GUN_SAY, sureDk = 32 } = {}) {
  const N = parseInt(await ham("eth_blockNumber", []), 16);
  const bas = N - gun * 43200;
  const adresler = [...saticilar.keys()];
  const kayit = new Map(adresler.map((a) => [a, new Map()]));
  let hataToplam = 0, logSay = 0;
  const pad = (a) => "0x" + a.slice(2).padStart(64, "0");
  for (let i = 0; i < adresler.length; i += 40) {
    const grup = adresler.slice(i, i + 40);
    const { out, hata } = await loglar({ address: USDC, topics: [TRANSFER, null, grup.map(pad)] }, bas, N);
    hataToplam += hata; logSay += out.length;
    for (const l of out) {
      const kime = "0x" + l.topics[2].slice(26), kimden = "0x" + l.topics[1].slice(26);
      if (kimden === kime) continue;
      const m = kayit.get(kime); if (!m) continue;
      // x402 hizmet ödemeleri küçüktür; 100 $ üstü transferler (borsa, hazine, maaş vb.) hizmet geliri sayılmaz
      if (parseInt(l.data, 16) > 100e6) continue;
      const g = Math.floor((parseInt(l.blockNumber, 16) - bas) / 43200);
      const o = m.get(kimden) || new Map(); o.set(g, (o.get(g) || 0) + parseInt(l.data, 16) / 1e6); m.set(kimden, o);
    }
    if ((i / 40) % 5 === 0) console.log(`ödeme grupları ${i + grup.length}/${adresler.length}, log ${logSay}, hata ${hataToplam}, ${sn()} sn, istek ${istek}`);
    if (Date.now() - t0 > sureDk * 60 * 1000) { console.log("ödeme taraması süre sınırı"); break; }
  }
  return { kayit, hataToplam, logSay, gun };
}

/** Bir gün aralığının ([g0, g1)) istatistikleri; tarayıcı sınıflaması yalnız o aralığın verisiyle. */
export function odemeIstatistik(ham_, g0, g1) {
  const odeyenSatici = new Map();
  for (const [satici, m] of ham_.kayit) for (const [odeyen, gunler] of m) { if ([...gunler.keys()].some((g) => g >= g0 && g < g1)) { const s = odeyenSatici.get(odeyen) || new Set(); s.add(satici); odeyenSatici.set(odeyen, s); } }
  const sonuc = new Map();
  for (const [satici, m] of ham_.kayit) {
    let usd = 0, musteri = 0, geriGelen = 0, tarayici = 0, enBuyuk = 0, musteriUsd = 0, n = 0;
    const aktifGun = new Set();
    for (const [odeyen, gunler] of m) {
      const g = [...gunler.entries()].filter(([d]) => d >= g0 && d < g1);
      if (!g.length) continue;
      const u = g.reduce((t, [, v]) => t + v, 0); usd += u; n += g.length; for (const [d] of g) aktifGun.add(d);
      if ((odeyenSatici.get(odeyen)?.size || 0) >= TARAYICI_ESIK) { tarayici++; continue; }
      musteri++; musteriUsd += u; if (g.length >= 2) geriGelen++; if (u > enBuyuk) enBuyuk = u;
    }
    sonuc.set(satici, { odeme: n, usd: +usd.toFixed(2), musteri, geriGelen, tarayici, aktifGun: aktifGun.size, enBuyukPay: musteriUsd > 0 ? +(enBuyuk / musteriUsd).toFixed(2) : null });
  }
  return { sonuc, odeyenSayisi: odeyenSatici.size, tarayiciSayisi: [...odeyenSatici.values()].filter((s) => s.size >= TARAYICI_ESIK).length };
}

async function odemeler(saticilar) {
  const h = await odemeHam(saticilar);
  const ist = odemeIstatistik(h, 0, h.gun);
  return { ...ist, hataToplam: h.hataToplam, logSay: h.logSay };
}

// ---------- 3) Ölçüm: ödemesiz yoklama ----------
async function yokla(s) {
  const k = s.kaynaklar.find((x) => x.method === "GET") || s.kaynaklar[0];
  if (!k) return { durum: "ilan-yok" };
  const ilk = await yoklaYontem(s, k, k.method === "POST" ? "POST" : "GET");
  // İlanda yöntem çoğu zaman yazmıyor: 405 (yanlış yöntem) gelirse diğer yöntemle bir kez daha dene
  if (ilk.durum === "405") { const ikinci = await yoklaYontem(s, k, k.method === "POST" ? "GET" : "POST"); if (ikinci.durum !== "405") return ikinci; }
  return ilk;
}
async function yoklaYontem(s, k, yontem) {
  const t = Date.now();
  try {
    const r = await fetch(k.url, { method: yontem, headers: { "user-agent": UA, accept: "application/json", ...(yontem === "POST" ? { "content-type": "application/json" } : {}) }, body: yontem === "POST" ? "{}" : undefined, redirect: "follow", signal: AbortSignal.timeout(12000) });
    const ms = Date.now() - t;
    const govde = (await r.text()).slice(0, 200000);
    let sartlar = null;
    const bas = r.headers.get("payment-required") || r.headers.get("x-payment-required");
    if (bas) { try { sartlar = JSON.parse(Buffer.from(bas, "base64").toString("utf8")); } catch {} }
    if (!sartlar) { try { sartlar = JSON.parse(govde); } catch {} }
    const acc = sartlar && Array.isArray(sartlar.accepts) ? sartlar.accepts : [];
    const bizim = acc.find((a) => String(a.payTo || "").toLowerCase() === s.payTo);
    const fiyat = bizim ? Number(bizim.maxAmountRequired ?? bizim.amount) / 1e6 : null;
    return { durum: r.status === 402 ? (acc.length ? "402-sartli" : "402-sartsiz") : String(r.status), ms, payToAyni: acc.length ? !!bizim : null, fiyatAyni: fiyat != null && k.fiyat ? Math.abs(fiyat - k.fiyat) <= k.fiyat * 0.01 : null };
  } catch (e) { return { durum: e.name === "TimeoutError" ? "zaman-asimi" : "baglanti-hatasi", ms: Date.now() - t }; }
}

// ---------- 4) Sicil listeleri ----------
async function riskListeleri() {
  const adr = okuJson("../hafiza/adresler.json", { scamsniffer: [] });
  const hz = okuJson("../hafiza/ozet.json", { ceken: {} });
  let ofac = new Set();
  try { const m = await import("../../src/ofac-evm.js"); ofac = new Set(m.OFAC_EVM.addresses.map((a) => a.toLowerCase())); } catch (e) { console.log("OFAC listesi okunamadı:", e.message); }
  return { ss: new Set(adr.scamsniffer || []), ceken: hz.ceken || {}, ofac };
}

// ---------- Puan: açık, yeniden hesaplanabilir ----------
export function puanla(x) {
  const g = []; let p = 0;
  const ek = (v, neden) => { p += v; g.push([v, neden]); };
  if (x.risk.length) return { puan: 0, karar: "AVOID", gerekce: x.risk.map((r) => [0, r]) };
  const m = x.musteri ?? 0, gg = x.geriGelen ?? 0;
  ek(m >= 50 ? 35 : m >= 10 ? 28 : m >= 3 ? 18 : m >= 1 ? 8 : 0, `${m} paying customers in ${GUN_SAY} days (indexers excluded)`);
  ek(gg >= 10 ? 20 : gg >= 2 ? 12 : gg >= 1 ? 6 : 0, `${gg} returning customers (paid on 2+ days)`);
  ek(x.aktifGun >= 7 ? 10 : x.aktifGun >= 3 ? 5 : 0, `income on ${x.aktifGun ?? 0} of ${GUN_SAY} days`);
  if (x.enBuyukPay != null && x.enBuyukPay > 0.8 && m < 10) ek(-10, `one payer is ${Math.round(x.enBuyukPay * 100)}% of customer revenue`);
  if (x.erisilebilir != null) ek(Math.round(15 * x.erisilebilir), `answered with payment terms in ${Math.round(x.erisilebilir * 100)}% of our checks`);
  if (x.fiyatAyni === true) ek(5, "price matches its listing");
  if (x.fiyatAyni === false) ek(-5, "price differs from its listing");
  if (x.payToAyni === false) ek(-15, "the live endpoint asks payment to a different address than the listing");
  if (x.hizMs != null) ek(x.hizMs <= 800 ? 10 : x.hizMs <= 2500 ? 5 : 0, `median response ${x.hizMs} ms`);
  p = Math.max(0, Math.min(100, p));
  const kanitli = m >= 3 || gg >= 1;
  const karar = !kanitli ? "UNPROVEN" : p >= 70 ? "TRUSTED" : p >= 45 ? "OK" : "WEAK";
  return { puan: p, karar, gerekce: g };
}

async function main() {
  mkdirSync(DIZIN, { recursive: true });
  const { saticilar, toplam } = await katalog();
  const od = await odemeler(saticilar);
  console.log(`ödeme: ${od.logSay} transfer, ${od.odeyenSayisi} ödeyen (${od.tarayiciSayisi} tarayıcı), aralık hatası ${od.hataToplam}, ${sn()} sn`);

  const liste = [...saticilar.values()];
  await paralel(liste, 16, async (s) => { s.yoklama = await yokla(s); });
  const bugun = new Date().toISOString().slice(0, 10);
  let gecmis = okuJsonl(`${DIZIN}/yoklama.jsonl`).filter((x) => x.gun !== bugun);
  gecmis.push({ gun: bugun, y: Object.fromEntries(liste.map((s) => [s.payTo, [s.yoklama.durum, s.yoklama.ms ?? null]])) });
  gecmis = gecmis.sort((a, b) => (a.gun < b.gun ? -1 : 1)).slice(-14);
  writeFileSync(`${DIZIN}/yoklama.jsonl`, gecmis.map((x) => JSON.stringify(x)).join("\n") + "\n");
  console.log(`yoklama bitti (${sn()} sn)`);

  const risk = await riskListeleri();
  let kimlikHata = 0;
  await paralel(liste, 8, async (s) => {
    try { const r = await ham("eth_call", [{ to: KIMLIK, data: "0x70a08231" + s.payTo.slice(2).padStart(64, "0") }, "latest"]); s.erc8004 = BigInt(r) > 0n; } catch { kimlikHata++; s.erc8004 = null; }
  });

  const kayitlar = {};
  const say = {};
  for (const s of liste) {
    const o = od.sonuc.get(s.payTo) || {};
    const ylar = gecmis.map((g) => g.y[s.payTo]).filter(Boolean);
    const sartli = ylar.filter(([d]) => d === "402-sartli").length;
    const r = [];
    if (risk.ofac.has(s.payTo)) r.push("on the OFAC SDN sanctions list");
    if (risk.ss.has(s.payTo)) r.push("on the ScamSniffer phishing/drainer blacklist");
    if (risk.ceken[s.payTo]) r.push(`pulled liquidity from ${risk.ceken[s.payTo]} Base token pool(s) after outside buys`);
    const x = {
      ...o, risk: r, erisilebilir: ylar.length ? sartli / ylar.length : null, olcumGun: ylar.length,
      hizMs: med(ylar.filter(([d]) => d === "402-sartli").map(([, ms]) => ms)), fiyatAyni: s.yoklama.fiyatAyni ?? null, payToAyni: s.yoklama.payToAyni ?? null,
    };
    const p = puanla(x);
    say[p.karar] = (say[p.karar] || 0) + 1;
    kayitlar[s.payTo] = {
      karar: p.karar, puan: p.puan, gerekce: p.gerekce,
      odeme: { gun: GUN_SAY, usd: o.usd ?? 0, odeme: o.odeme ?? 0, musteri: o.musteri ?? 0, geriGelen: o.geriGelen ?? 0, tarayici: o.tarayici ?? 0, aktifGun: o.aktifGun ?? 0, enBuyukPay: o.enBuyukPay ?? null },
      olcum: { gun: ylar.length, erisilebilir: x.erisilebilir, hizMs: x.hizMs, son: s.yoklama.durum, fiyatAyni: x.fiyatAyni, payToAyni: x.payToAyni },
      uzmanlik: alanlar(s.kaynaklar.map((k) => k.metin)), hostlar: [...s.hostlar].slice(0, 5), ilan: s.kaynaklar.length, erc8004: s.erc8004, risk: r,
    };
  }
  const hostIndeks = {};
  for (const [a, k] of Object.entries(kayitlar)) for (const h of k.hostlar) (hostIndeks[h] = hostIndeks[h] || []).push(a);
  const ozet = { surum: 1, guncelleme: new Date().toISOString(), pencereGun: GUN_SAY, katalogIlan: toplam, satici: liste.length, kararlar: say, odeyen: od.odeyenSayisi, tarayiciOdeyen: od.tarayiciSayisi, kayitlar, hostIndeks };
  writeFileSync(`${DIZIN}/ozet.json`, JSON.stringify(ozet));

  const dag = (f) => { const d = {}; for (const k of Object.values(kayitlar)) { const v = f(k); d[v] = (d[v] || 0) + 1; } return d; };
  const kova = (n) => (n === 0 ? "0" : n < 3 ? "1-2" : n < 10 ? "3-9" : n < 50 ? "10-49" : "50+");
  const md = [
    `# Ajan sicili — ${bugun}`, "",
    `Coinbase Bazaar: ${toplam} ilan; Base USDC ile ödenen ${liste.length} satıcı. Son ${GUN_SAY} günde bu satıcılara ${od.odeyenSayisi} farklı cüzdan ödedi; ${od.tarayiciSayisi} tanesi ≥${TARAYICI_ESIK} satıcıya ödeyen tarayıcı/endeksleyici (müşteri sayılmadı). Log aralık hatası: ${od.hataToplam}.`, "",
    `| karar | satıcı |`, `|---|---|`, ...["TRUSTED", "OK", "WEAK", "UNPROVEN", "AVOID"].map((k) => `| ${k} | ${say[k] || 0} |`), "",
    `Müşteri sayısı dağılımı: ${JSON.stringify(dag((k) => kova(k.odeme.musteri)))}.`,
    `Geri gelen müşterisi olan satıcı: ${Object.values(kayitlar).filter((k) => k.odeme.geriGelen > 0).length}.`,
    `Bugünkü yoklama: ${JSON.stringify(dag((k) => k.olcum.son))}.`,
    `ERC-8004 kimliği olan satıcı: ${Object.values(kayitlar).filter((k) => k.erc8004).length} (kimlik okuma hatası ${kimlikHata}).`,
    `Riskli (OFAC/ScamSniffer/rug): ${Object.values(kayitlar).filter((k) => k.risk.length).length}.`, "",
    `RPC istek ${istek}, süre ${sn()} sn.`, "",
  ].join("\n");
  writeFileSync(`${DIZIN}/OZET.md`, md);
  console.log(md);
}
if (process.argv[1] && process.argv[1].endsWith("gunluk.mjs")) main().catch((e) => { console.error(e); process.exit(1); });
