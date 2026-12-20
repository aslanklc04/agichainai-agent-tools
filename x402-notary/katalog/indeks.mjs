// Bul ve Al (Find & Buy) dizini: Coinbase Bazaar'daki tüm HTTP kaynaklarını tarar, Base'de USDC ile ödenenleri
// ajan sicili ile birleştirir ve Worker'ın aradığı sıkıştırılmış dizini katalog/indeks.json'a yazar.
// Salt okuma: hiçbir şey imzalamaz, ödemez, satıcı uç noktalarına istek atmaz (yalnız Coinbase listesi ve kendi sicilimiz).
import fs from "node:fs";

const CDP = "https://api.cdp.coinbase.com/platform/v2/x402";
const USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const UA = "agichainai-find-index/1 (read-only)";
const KOK = new URL("../../", import.meta.url);
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const kis = (s, n) => { s = String(s ?? "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const t0 = Date.now();

// Sicil: payTo → karar, puan, müşteri, son yoklama
let sicil = { kayitlar: {} };
try { sicil = JSON.parse(fs.readFileSync(new URL("sicil/ozet.json", KOK), "utf8")); } catch (e) { console.log("sicil okunamadı:", e.message); }

const ogeler = [];
let toplam = 0, off = 0;
while (true) {
  let j = null;
  for (let d = 0; d < 3 && !j; d++) {
    try { const r = await fetch(`${CDP}/discovery/resources?type=http&limit=100&offset=${off}`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(20000) }); j = r.ok ? await r.json() : null; } catch {}
    if (!j) await bekle(1500);
  }
  const it = (j && (j.items || j.resources)) || [];
  if (!it.length) break;
  toplam += it.length;
  for (const r of it) {
    const url = typeof r.resource === "string" ? r.resource : r.resource?.url;
    if (!url || !/^https:\/\//.test(url)) continue;
    const a = (r.accepts || []).find((x) => x.scheme === "exact" && /^(eip155:8453|base)$/.test(String(x.network)) && String(x.asset || "").toLowerCase() === USDC);
    if (!a) continue;
    const fiyat = Number(a.amount ?? a.maxAmountRequired);
    if (!(fiyat > 0) || fiyat > 10_000_000) continue;
    const payTo = String(a.payTo || "").toLowerCase();
    if (!/^0x[0-9a-f]{40}$/.test(payTo)) continue;
    const bilgi = r.extensions?.bazaar?.info || {};
    const girdi = bilgi.input || r.metadata?.input || {};
    const method = String(girdi.method || r.metadata?.method || "GET").toUpperCase();
    const ornek = girdi.queryParams && Object.keys(girdi.queryParams).length ? { query: girdi.queryParams } : girdi.body ? { body: girdi.body } : null;
    const k = sicil.kayitlar?.[payTo];
    if (k?.karar === "AVOID") continue;
    ogeler.push({
      u: url, m: ["GET", "POST", "PUT", "DELETE", "HEAD"].includes(method) ? method : "GET",
      d: kis(r.description || a.description || r.metadata?.description || "", 150),
      p: fiyat, t: payTo,
      x: ornek ? kis(JSON.stringify(ornek), 160) : null,
      c30: r.quality?.l30DaysTotalCalls ?? null, u30: r.quality?.l30DaysUniquePayers ?? null,
      k: k?.karar || "UNPROVEN", s: k?.puan ?? 0, mu: k?.odeme?.musteri ?? 0, y: k?.olcum?.son || null,
    });
  }
  if (it.length < 100) break;
  off += 100;
  if (off % 5000 === 0) await bekle(500);
}

// Tekilleştir (aynı URL+yöntem ya da aynı satıcıda aynı açıklama), ölü satıcıları ele (son yoklama 402 değil ve hiç
// müşterisi yok), satıcı başına en çok 15 kaynak (en çok alıcısı olanlar). Worker her soğuk başlangıçta okur: küçük kalmalı.
const gorulen = new Set(), saticiSay = new Map(), cikti = [];
const canli = (o) => !o.y || o.y === "402-sartli" || o.mu > 0 || (o.u30 ?? 0) > 0;
ogeler.sort((a, b) => (b.u30 ?? 0) - (a.u30 ?? 0) || b.s - a.s);
for (const o of ogeler) {
  const anahtar = o.m + " " + o.u, aciklama = o.t + "|" + o.d.slice(0, 80);
  if (gorulen.has(anahtar) || (o.d && gorulen.has(aciklama)) || !canli(o)) continue;
  const n = saticiSay.get(o.t) || 0;
  if (n >= 15) continue;
  gorulen.add(anahtar); if (o.d) gorulen.add(aciklama); saticiSay.set(o.t, n + 1);
  if (o.y === "402-sartli") delete o.y;
  cikti.push(o);
}

const veri = { surum: 1, guncelleme: new Date().toISOString(), kaynak: "Coinbase x402 Bazaar discovery + AGIChainAI agent record", taranan: toplam, toplam: cikti.length, satici: saticiSay.size, kaynaklar: cikti };
fs.mkdirSync(new URL("katalog/", KOK), { recursive: true });
fs.writeFileSync(new URL("katalog/indeks.json", KOK), JSON.stringify(veri));
const boyut = fs.statSync(new URL("katalog/indeks.json", KOK)).size;
console.log(`indeks: ${toplam} taranan, ${ogeler.length} Base-USDC, ${cikti.length} dizinde, ${saticiSay.size} satıcı, ${(boyut / 1e6).toFixed(2)} MB, ${((Date.now() - t0) / 1000).toFixed(0)} sn`);
fs.writeFileSync(new URL("katalog/OZET.md", KOK), `# Find & Buy index\n\nUpdated ${veri.guncelleme}. Scanned ${toplam} Bazaar resources; ${cikti.length} Base-USDC resources from ${saticiSay.size} sellers are searchable (AVOID sellers and dead endpoints without customers removed). ${(boyut / 1e6).toFixed(2)} MB.\n`);
