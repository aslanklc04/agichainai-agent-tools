// Teslim garantili yönlendirici, aşama 4 testi (para harcamaz): Bazaar'da en çok ödeyicisi olan satıcıları
// ödemesiz yoklar. Her satıcıya 3 tur, turlar arası 20 sn: geçerli 402 mi, fiyat ilanla aynı mı, alıcı (payTo)
// aynı mı, gecikme ne, çıktı örneği/şeması ilan edilmiş mi. Ödeme başlığı GÖNDERİLMEZ; imza atılmaz.
// Sonuç: checks/yonlendirici-<tarih>.json
import fs from "node:fs";
const CDP = "https://api.cdp.coinbase.com/platform/v2/x402/discovery";
const UA = { "user-agent": "market-research/1" };
const bekle = (ms) => new Promise((s) => setTimeout(s, ms));
const KATEGORI = {
  "web-search": ["web search", "search the web", "scrape markdown"],
  "gas": ["base gas price", "gas price"],
  "crypto-price": ["token price", "crypto price usd"],
};
const tl = (a) => { const v = a?.amount ?? a?.maxAmountRequired; return v == null ? null : Number(v); };
const adaylar = {};
for (const [kat, sorgular] of Object.entries(KATEGORI)) {
  const gorulen = new Map();
  for (const q of sorgular) {
    const yr = await fetch(`${CDP}/search?query=${encodeURIComponent(q)}&limit=20`, { headers: UA }).catch(() => null);
    const r = yr ? await yr.json().catch(() => null) : null;
    console.log("search", q, yr?.status, Array.isArray(r?.items) ? r.items.length : JSON.stringify(r).slice(0, 160));
    for (const it of r?.items || r?.resources || []) {
      const url = String(it.resource?.url || it.resource || "");
      if (!url || gorulen.has(url)) continue;
      const a = (it.accepts || []).find((x) => x.network === "eip155:8453") || (it.accepts || [])[0];
      if (!a) continue;
      const info = it.extensions?.bazaar?.info || {};
      gorulen.set(url, { url, payers: it.quality?.l30DaysUniquePayers ?? 0, calls: it.quality?.l30DaysTotalCalls ?? 0, price: tl(a), payTo: a.payTo, asset: a.asset, network: a.network,
        method: (info.input?.method || "GET").toUpperCase(), query: info.input?.queryParams || null, body: info.input?.body ?? info.input?.bodyFields ?? null,
        hasOutput: !!(info.output?.example || it.extensions?.bazaar?.schema?.properties?.output), inputSchema: it.extensions?.bazaar?.schema?.properties?.input || null, outputExample: info.output?.example ?? null, desc: String(it.description || it.resource?.description || a.description || "").slice(0, 120) });
    }
  }
  // en çok ödeyicisi olan 10, aynı alan adından en çok 2
  const say = {}; adaylar[kat] = [...gorulen.values()].sort((x, y) => y.payers - x.payers).filter((x) => { const h = new URL(x.url).host; say[h] = (say[h] || 0) + 1; return say[h] <= 2; }).slice(0, 10);
}

const ornekDeger = (k, v) => (v && typeof v === "object" && "example" in v ? v.example : typeof v === "string" || typeof v === "number" ? v : /token|address|contract/i.test(k) ? "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" : /query|q$|search|prompt/i.test(k) ? "base network" : /url/i.test(k) ? "https://example.com" : /chain|network/i.test(k) ? "base" : /symbol|coin|id/i.test(k) ? "ethereum" : "1");
const istek = (s) => {
  const u = new URL(s.url);
  if (s.query && typeof s.query === "object") for (const [k, v] of Object.entries(s.query)) if (!u.searchParams.has(k)) u.searchParams.set(k, String(ornekDeger(k, v)));
  const init = { method: s.method, headers: { ...UA, accept: "application/json" } };
  if (s.method !== "GET" && s.method !== "HEAD") {
    let b = s.body;
    if (b && typeof b === "object" && !Array.isArray(b)) b = Object.fromEntries(Object.entries(b).map(([k, v]) => [k, ornekDeger(k, v)]));
    init.body = JSON.stringify(b || { query: "base network" }); init.headers["content-type"] = "application/json";
  }
  return [u.toString(), init];
};
const coz = (h) => { try { return JSON.parse(Buffer.from(h, "base64").toString("utf8")); } catch { return null; } };
const yokla = async (s) => {
  const [u, init] = istek(s);
  const t0 = Date.now();
  try {
    const r = await fetch(u, { ...init, signal: AbortSignal.timeout(15000) });
    const ms = Date.now() - t0;
    let pr = r.headers.get("payment-required") ? coz(r.headers.get("payment-required")) : null;
    if (!pr && r.status === 402) { const j = await r.json().catch(() => null); if (j && Array.isArray(j.accepts)) pr = j; }
    const a = pr ? (pr.accepts || []).find((x) => x.network === "eip155:8453" || x.network === "base") : null;
    return { status: r.status, ms, v: pr?.x402Version ?? null, gecerli402: r.status === 402 && !!a, fiyat: tl(a), payTo: a?.payTo || null };
  } catch (e) { return { status: 0, ms: Date.now() - t0, hata: String(e.name || e).slice(0, 40) }; }
};
const sonuc = {};
for (let tur = 0; tur < 3; tur++) {
  for (const [kat, liste] of Object.entries(adaylar)) for (const s of liste) {
    const y = await yokla(s);
    (sonuc[s.url] ||= { kat, ...s, turlar: [] }).turlar.push(y);
  }
  if (tur < 2) await bekle(20000);
}
const ozet = Object.values(sonuc).map((s) => {
  const g = s.turlar.filter((t) => t.gecerli402);
  return { kat: s.kat, url: s.url, query: s.query, body: s.body, payers: s.payers, calls: s.calls, inputSchema: s.inputSchema, outputExample: JSON.stringify(s.outputExample ?? null).slice(0, 400), sonYanit: s.turlar.at(-1), ilanFiyat: s.price, method: s.method, hasOutput: s.hasOutput,
    gecerli: `${g.length}/3`, fiyatAyni: g.length ? g.every((t) => t.fiyat === s.price) : null, payToAyni: g.length ? g.every((t) => String(t.payTo).toLowerCase() === String(s.payTo).toLowerCase()) : null,
    medyanMs: s.turlar.map((t) => t.ms).sort((a, b) => a - b)[1], durumlar: s.turlar.map((t) => t.status).join(","), fiyatlar: [...new Set(g.map((t) => t.fiyat))].join(","), desc: s.desc };
});
const kategoriOzet = Object.fromEntries(Object.keys(KATEGORI).map((k) => {
  const l = ozet.filter((x) => x.kat === k);
  return [k, { aday: l.length, ucteUc: l.filter((x) => x.gecerli === "3/3").length, ucteUcVeFiyatAyni: l.filter((x) => x.gecerli === "3/3" && x.fiyatAyni && x.payToAyni).length }];
}));
const gun = new Date().toISOString().slice(0, 10);
fs.mkdirSync("checks", { recursive: true });
fs.writeFileSync(`checks/yonlendirici-${gun}.json`, JSON.stringify({ at: new Date().toISOString(), olcut: "kategori basina en az 3 satici 3/3 gecerli 402 + fiyat ve payTo ilanla ayni", kategoriOzet, ozet }, null, 1));
console.log(JSON.stringify(kategoriOzet));
