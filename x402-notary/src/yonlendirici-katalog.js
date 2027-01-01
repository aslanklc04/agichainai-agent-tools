// Teslim garantili yönlendirici kataloğu. Satıcılar Coinbase Bazaar'dan, 13 Aralık 2026 ödemesiz yoklamasında
// 3/3 geçerli 402, ilanla aynı fiyat ve alıcı veren, en çok tekil ödeyicisi olanlar arasından seçildi
// (checks/yonlendirici-2026-12-13.json, rd/2026-12-13-pazar). Fiyat atomik USDC (6 ondalık); payTo satıcının
// herkese açık ödeme adresi (müşteri adresi değil). Her görev tek bir girdi biçimi alır ve tek bir "normalized"
// çıktı biçimi döndürür: ajan satıcıya göre kod yazmaz.

const sayi = (v) => (typeof v === "string" && v.trim() !== "" ? Number(v) : v);
const pozitif = (v) => typeof sayi(v) === "number" && Number.isFinite(sayi(v)) && sayi(v) > 0;
const jsonAl = async (r) => { if (!r || r.status < 200 || r.status >= 300) return [null, "http " + (r ? r.status : "yok")]; try { return [await r.json(), null]; } catch { return [null, "json değil"]; } };

const GET = (url, q) => { const u = new URL(url); for (const [k, v] of Object.entries(q)) if (v !== undefined) u.searchParams.set(k, String(v)); return [u.toString(), { method: "GET", headers: { accept: "application/json" } }]; };
const POST = (url, b) => [url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(b) }];

// web-search: girdi {query}; çıktı { results: [{title, url, snippet}] } en az 1 sonuç.
// 25 Aralık 2026: sonuç sayısı, tazelik ve site süzgeci. İki satıcı da bunları aynı fiyata veriyor (ödemesiz ölçüldü); verilmezse eski davranış (5 sonuç).
export const TAZELIK = ["day", "week", "month", "year"];
const alanAdi = (x) => typeof x === "string" && /^(?=.{3,253}$)([a-z0-9-]+\.)+[a-z]{2,}$/i.test(x);
const adet = (g) => (g.max_results === undefined ? 5 : Number(g.max_results));
const secenekGecerli = (g) => Number.isInteger(adet(g)) && adet(g) >= 1 && adet(g) <= 10 && (g.freshness === undefined || TAZELIK.includes(g.freshness)) && (g.include_domains === undefined || (Array.isArray(g.include_domains) && g.include_domains.length > 0 && g.include_domains.length <= 5 && g.include_domains.every(alanAdi)));
/** Ajanların kullandığı başka adları ("q", "numResults", "count", "limit") bizimkine çevirir; düz gövde de kabul edilir. */
export function aramaGirdisi(g) {
  if (!g || typeof g !== "object" || Array.isArray(g)) return g;
  const c = { query: g.query ?? g.q }, n = g.max_results ?? g.maxResults ?? g.numResults ?? g.num_results ?? g.count ?? g.limit, a = g.include_domains ?? g.includeDomains;
  if (n !== undefined && n !== "") c.max_results = Number(n);
  if (g.freshness !== undefined && g.freshness !== "") c.freshness = g.freshness;
  if (a !== undefined && a !== "") c.include_domains = typeof a === "string" ? a.split(",").map((x) => x.trim()).filter(Boolean) : a;
  return c;
}
const aramaSonuclari = (j) => (Array.isArray(j?.organic) ? j.organic : Array.isArray(j?.data?.organic) ? j.data.organic : Array.isArray(j?.results) ? j.results : Array.isArray(j?.data?.results) ? j.data.results : Array.isArray(j?.data) ? j.data : [])
  .map((x) => ({ title: String(x.title || ""), url: String(x.url || x.link || ""), snippet: String(x.snippet || x.content || x.description || "").slice(0, 500), ...((x.published_date || x.published || x.published_at || x.date) ? { published: String(x.published_date || x.published || x.published_at || x.date).slice(0, 30) } : {}) }))
  .filter((x) => /^https?:\/\//.test(x.url));
const aramaDogrula = async (r, g) => { const [j, e] = await jsonAl(r); if (e) return { ok: false, neden: e }; const s = aramaSonuclari(j).slice(0, g ? adet(g) : 10); return s.length ? { ok: true, veri: { normalized: { results: s }, raw: j } } : { ok: false, neden: "sonuç yok" }; };

// web-extract: girdi {url}; çıktı { markdown } en az 20 karakter.
const metin = (j) => [j?.markdown, j?.content, j?.data?.markdown, j?.data?.content, j?.text, j?.items?.[0]?.markdown].find((x) => typeof x === "string" && x.trim().length >= 20);
const cikarDogrula = async (r) => { const [j, e] = await jsonAl(r); if (e) return { ok: false, neden: e }; const m = metin(j); return m ? { ok: true, veri: { normalized: { markdown: m }, raw: j } } : { ok: false, neden: "metin yok" }; };

// token-price: girdi {symbol}; çıktı { symbol, usd } pozitif.
const fiyatBul = (j, sym) => {
  const s = String(sym || "").toUpperCase();
  for (const v of [j?.usd, j?.price_usd, j?.priceUsd, j?.price]) if (pozitif(v)) return sayi(v);
  const p = j?.data?.prices;
  if (p && typeof p === "object") for (const [k, v] of Object.entries(p)) if ((k.toUpperCase() === s || String(v?.symbol || "").toUpperCase() === s) && pozitif(v?.usd)) return sayi(v.usd);
  return null;
};
const fiyatDogrula = (girdi) => async (r) => { const [j, e] = await jsonAl(r); if (e) return { ok: false, neden: e }; const usd = fiyatBul(j, girdi.symbol); return usd ? { ok: true, veri: { normalized: { symbol: String(girdi.symbol).toUpperCase(), usd }, raw: j } } : { ok: false, neden: "fiyat yok" }; };

export const GOREVLER = {
  "web-search": {
    aciklama: "Web search, 1-10 results. Input {\"query\"}, optional max_results, freshness, include_domains. $0.002; with freshness or include_domains $0.0035.",
    girdiGecerli: (g) => typeof g?.query === "string" && g.query.trim().length > 0 && g.query.length <= 400 && secenekGecerli(g),
    saticilar: [
      { id: "oneshot-search", fiyat: 1000n, payTo: "0x9fb365E4E9385E2a39FeBAd70368267e6f571d9A", istek: (g) => POST("https://win.oneshotagent.com/v1/tools/search", { query: g.query, max_results: adet(g), ...(g.freshness ? { published_within: g.freshness } : {}) }), dogrula: (r, g) => aramaDogrula(r, g) },
      { id: "orthogonal-serper", fiyat: 1000n, payTo: "0x1563CdE0042d17F53b23d91Fd9B73ACE9Da26a09", istek: (g) => POST("https://x402.orthogonal.com/serper/search", { q: g.query, num: 10 }), dogrula: (r, g) => aramaDogrula(r, g) },
      { id: "agentsearchhq-search", fiyat: 3000n, payTo: "0xC49B157887e51c21CB655f39CF65D6a4c2a4C337", istek: (g) => POST("https://api.agentsearchhq.com/x402/v1/search", { query: g.query, max_results: adet(g), ...(g.freshness ? { freshness: g.freshness } : {}), ...(g.include_domains ? { include_domains: g.include_domains } : {}) }), dogrula: (r) => aramaDogrula(r) },
      { id: "cyberwarex-search", fiyat: 4350n, payTo: "0x058D0Cc5CC97e61e8A9f38D6d6365bce525921B2", istek: (g) => GET("https://search.cyberwarex.com/search", { q: g.query, max_results: adet(g), category: "general", published_within: g.freshness, include_domains: g.include_domains?.join(",") }), dogrula: (r) => aramaDogrula(r) },
    ],
  },
  "web-extract": {
    aciklama: "Fetch a public web page as clean Markdown. Input {\"url\": \"https://...\"}. Output normalized.markdown.",
    girdiGecerli: (g) => { try { const u = new URL(g?.url); return /^https?:$/.test(u.protocol); } catch { return false; } },
    saticilar: [
      { id: "halowerk-extract", fiyat: 1000n, payTo: "0x2880EdfFF13100677Bf97A3CBdF3Bc34771C4E5E", istek: (g) => POST("https://fetch.halowerk.com/extract", { url: g.url, format: "markdown", max_chars: 20000 }), dogrula: (r) => cikarDogrula(r) },
      { id: "agentsvc-scrape", fiyat: 2000n, payTo: "0x622efA6Ceb83a5b6EdBC931332f4db68B7f74F27", istek: (g) => POST("https://agentsvc.io/api/v1/proxy/web-scrape", { url: g.url, max_chars: 20000 }), dogrula: (r) => cikarDogrula(r) },
      { id: "plainapi-markdown", fiyat: 2000n, payTo: "0x5DE750238415A72d060922AaEC48870Bed4Ed389", istek: (g) => GET("https://markdown.plainapi.workers.dev/markdown", { url: g.url }), dogrula: (r) => cikarDogrula(r) },
      { id: "agentsearchhq-extract", fiyat: 2000n, payTo: "0xC49B157887e51c21CB655f39CF65D6a4c2a4C337", istek: (g) => POST("https://api.agentsearchhq.com/x402/v1/extract", { url: g.url, include_links: false, max_chars: 20000 }), dogrula: (r) => cikarDogrula(r) },
    ],
  },
  "token-price": {
    aciklama: "USD price of a crypto token by symbol. Input {\"symbol\": \"ETH\"}. Output normalized {symbol, usd}.",
    girdiGecerli: (g) => typeof g?.symbol === "string" && /^[A-Za-z0-9]{1,15}$/.test(g.symbol),
    saticilar: [
      { id: "anchor-price", fiyat: 1000n, payTo: "0x127462e296fAc1A7F5cF33bA57bB2f0FFf5cD0B6", istek: (g) => POST("https://api.anchor-x402.com/v1/price/token", { symbol: g.symbol.toUpperCase() }), dogrula: (r, g) => fiyatDogrula(g)(r) },
      { id: "agentsvc-prices", fiyat: 2000n, payTo: "0x622efA6Ceb83a5b6EdBC931332f4db68B7f74F27", istek: (g) => POST("https://agentsvc.io/api/v1/proxy/crypto-prices", { coins: [g.symbol.toUpperCase()], currencies: ["usd"] }), dogrula: (r, g) => fiyatDogrula(g)(r) },
    ],
  },
};

// Yönlendirici çekirdeğinin beklediği biçim: { görev: [satıcılar] } ve görev başına girdi doğrulayıcısı.
// 25 Aralık 2026, kurucu kararı: web araması 0.005003 yerine 0.0035 USDC. İlk satıcı 0.003 ister; pahalı yedek yalnız o düşerse ve günlük kayıp tavanı içinde.
// 27 Aralık 2026, kurucu kararı: düz arama 0.002. 1 Ocak 2027: eski ucuz satıcı (mrscraper) fiyatını 0.001'den 0.003'e çıkardı ve her arama zararına yedeğe düştü; yerine 0.001'lik iki satıcı geldi.
// Satıcı fiyatları her gün scripts/satici-fiyat.mjs ile ödemesiz denetlenir. Süzgeçli aramada fiyat 0.0035 kalır: tarih süzgecini oneshot da bilir, site süzgecini yalnız eski iki satıcı.
const ARAMA = GOREVLER["web-search"].saticilar, sec = (...ad) => Object.assign(ARAMA.filter((s) => ad.includes(s.id)), { sabit: 3500n });
ARAMA.sabit = 2000n;
/** Hangi satıcı listesi ve fiyat: ajan bunu seçmez, girdisinden çıkar. */
export const listeSec = (gorev, g) => (gorev !== "web-search" || !g ? gorev : g.include_domains !== undefined ? "web-search-filtered" : g.freshness !== undefined ? "web-search-fresh" : gorev);
export const KATALOG = { ...Object.fromEntries(Object.entries(GOREVLER).map(([k, g]) => [k, g.saticilar])), "web-search-filtered": sec("agentsearchhq-search", "cyberwarex-search"), "web-search-fresh": sec("oneshot-search", "agentsearchhq-search", "cyberwarex-search") };
export const GIRDI_GECERLI = { ...Object.fromEntries(Object.entries(GOREVLER).map(([k, g]) => [k, g.girdiGecerli])), "web-search-filtered": GOREVLER["web-search"].girdiGecerli, "web-search-fresh": GOREVLER["web-search"].girdiGecerli };
