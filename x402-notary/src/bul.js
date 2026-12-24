// Bul ve Al (Find & Buy): ajanın ihtiyacına uyan x402 satıcılarını Coinbase Bazaar dizini + ajan sicilinden bulur.
// Sıralama = metin uyumu × kalite (son 30 günde gerçek alıcı sayısı, sicil kararı, canlılık). Para hareketi yok.

const KAYNAK = "https://raw.githubusercontent.com/aslanklc04/agichainai-agent-tools/main/katalog/indeks.json";
const TAZE_MS = 60 * 60 * 1000;
let onbellek = null;

const DUR = new Set("a an the and or of for to in on with by from at as is are be this that it its your my our api get post data via per call calls x402 usdc base agent agents endpoint service pay paid returns return json using use into about".split(" "));
export function kelimeler(s) {
  return String(s || "").toLowerCase().replace(/https?:\/\//g, " ").split(/[^a-z0-9çğıöşü]+/).filter((w) => w.length >= 2 && !DUR.has(w)).map((w) => (w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w));
}

/** Dizini kurar: kaynak listesinden kelime kümeleri ve belge frekansları. */
export function dizinKur(veri) {
  const ogeler = (veri && veri.kaynaklar) || [];
  const df = new Map();
  for (const o of ogeler) {
    let host = ""; try { host = new URL(o.u).host; } catch {}
    o._w = new Set([...kelimeler(o.d), ...kelimeler(o.u.replace(host, "")), ...kelimeler(host.split(".").slice(0, -1).join(" "))]);
    o._h = host;
    for (const w of o._w) df.set(w, (df.get(w) || 0) + 1);
  }
  return { veri, ogeler, df, N: ogeler.length, url: new Map(ogeler.map((o) => [o.m + " " + o.u, o])) };
}

const YEDEK = "https://cdn.jsdelivr.net/gh/aslanklc04/agichainai-agent-tools@main/katalog/indeks.json";
export async function dizinYukle(fetchFn = fetch, simdi = Date.now()) {
  if (onbellek && simdi - onbellek.zaman < TAZE_MS) return onbellek.dizin;
  // GitHub ara sıra reddediyor (24 Aralık): aynı dosyanın ikinci kaynağı jsDelivr.
  for (const u of [KAYNAK, YEDEK]) try {
    const r = await fetchFn(u, { cf: { cacheTtlByStatus: { "200-299": 1800, "300-599": 0 }, cacheEverything: true }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error("indeks " + r.status);
    onbellek = { zaman: simdi, dizin: dizinKur(await r.json()) }; break;
  } catch (e) { console.error("INDEX_SOURCE_FAILED", new URL(u).hostname, String(e.message || e).slice(0, 80)); /* eski dizin varsa onu kullan */ }
  return onbellek ? onbellek.dizin : null;
}
export function _sifirla() { onbellek = null; }

const KARAR_ARTI = { TRUSTED: 0.35, OK: 0.25, WEAK: 0.05, UNPROVEN: 0 };

/**
 * @param {ReturnType<typeof dizinKur>} dz
 * @param {string} sorgu
 * @param {{maxUsd?:number, method?:string, limit?:number}} [f]
 */
export function ara(dz, sorgu, f = {}) {
  const q = [...new Set(kelimeler(sorgu))].slice(0, 12);
  if (!q.length) return [];
  const idf = (w) => Math.log(1 + dz.N / (1 + (dz.df.get(w) || 0)));
  const sonuc = [];
  for (const o of dz.ogeler) {
    if (f.maxUsd != null && o.p / 1e6 > f.maxUsd) continue;
    if (f.method && o.m !== f.method) continue;
    let uyum = 0, eslesen = 0;
    for (const w of q) {
      if (o._w.has(w)) { uyum += idf(w); eslesen++; continue; }
      if (w.length >= 4) { for (const x of o._w) { if (x.length >= 4 && (x.startsWith(w) || w.startsWith(x))) { uyum += idf(w) * 0.5; eslesen++; break; } } }
    }
    if (!eslesen) continue;
    const kapsam = eslesen / q.length;
    const kalite = 1 + 0.25 * Math.log10(1 + (o.u30 || 0)) + (KARAR_ARTI[o.k] ?? 0) + (!o.y ? 0.1 : 0);
    sonuc.push({ o, skor: uyum * (0.5 + kapsam) * kalite });
  }
  sonuc.sort((a, b) => b.skor - a.skor || a.o.p - b.o.p);
  // Çeşitlilik: aynı satıcıdan en çok 2 sonuç
  const say = new Map(), cikti = [];
  for (const s of sonuc) {
    const n = say.get(s.o.t) || 0; if (n >= 2) continue;
    say.set(s.o.t, n + 1); cikti.push(s);
    if (cikti.length >= Math.min(25, Math.max(1, f.limit || 8))) break;
  }
  return cikti;
}

/** Alıcının ödeyeceği fiyat (atomik USDC): satıcı fiyatı + pay, yukarı yuvarlanır. */
export function alimFiyati(saticiAtomik, payBps = 1500) {
  const s = BigInt(saticiAtomik);
  return (s * BigInt(10000 + payBps) + 9999n) / 10000n;
}

/** Alıcının girdisini satıcı isteğine çevirir: GET için sorgu parametreleri, diğerleri için JSON gövde. */
export function istekKur(o, girdi) {
  const u = new URL(o.u);
  const init = { method: o.m, headers: { accept: "application/json", "user-agent": "agichainai-find-buy/1" } };
  if (o.m === "GET" || o.m === "HEAD" || o.m === "DELETE") {
    const q = girdi && typeof girdi === "object" ? (girdi.query && typeof girdi.query === "object" ? girdi.query : girdi) : {};
    if (q && typeof q === "object") for (const [k, v] of Object.entries(q)) if (v != null && typeof v !== "object") u.searchParams.set(k, String(v));
  } else {
    const b = girdi && typeof girdi === "object" && "body" in girdi ? girdi.body : (girdi ?? {});
    init.headers["content-type"] = "application/json";
    init.body = JSON.stringify(b);
  }
  return [u.toString(), init];
}
