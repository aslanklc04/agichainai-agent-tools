// Ağır istekler (28 Aralık 2026): sıradan Worker isteği ücretsiz planda 10 ms işlemci süresiyle sınırlı, Durable Object isteği 30 saniyeyle.
// Zincir okuyan ya da büyük dizinde arayan istek aynı uygulamayla burada çalışır. Nesne hiçbir şey saklamaz.
const AGIR = /^\/(token-card\/(sample|view\/.+|image\/.+)|swap(\/guarded)?|sol\/.+|lost-sol|ask|find|quick\/.+|token-check\/lite|agent-check\/lite|exit-check\/lite|tx-check\/lite|verify-seller\/lite|agi\/(join|status\/.+)|hold\/.+|borrow\/(quote|health)|route|route\/.+|registry(\/.+)?|market|sellers|mcp-ready\/check|x402-test\/check|contest\/(check|enter)|duel(\/(do|check|problem|practice|arena))?|help(\/api)?|mcp|a2a|pass\/.+|receipt\/.+|shop\/order\/.+|pay\/(start|confirm))$/;
const ODEME = ["PAYMENT-SIGNATURE", "X-PAYMENT", "AGI-HOLDER", "TRADER-PASS", "AGI-KEY"];
const DIZIN = /^\/(ask|find|market|quick\/find|mcp|a2a|social\/.+)$/;
export function agirMi(r) {
  if (r.method === "OPTIONS" || r.method === "HEAD") return false; const u = new URL(r.url), y = u.pathname.length > 1 ? u.pathname.replace(/\/$/, "") : u.pathname;
  if (ODEME.some((b) => r.headers.get(b)) || u.searchParams.has("trial")) return true; if (!AGIR.test(y)) return false;
  return !(r.method === "GET" && !u.search && /^\/(swap|lost-sol|mcp|ask|find|help|route)$/.test(y)); // yalnız açıklama okunuyor
}
const SINIR = /exceeded allowed duration|durable objects free tier/i;
/** Uyanık kalınan süre (ücretsiz planda günde yaklaşık 101.500 saniye, bütün nesneler toplam). Yalnız yol adı ve toplam tutulur. */
export class Sure {
  constructor(depo) { this.d = depo; this.acik = 0; this.n = 0; this.v = null; }
  async oku() { const g = new Date().toISOString().slice(0, 10); this.v ||= (await this.d.get("sure")) || null; if (this.v?.gun !== g) this.v = { gun: g, uyanik: 0, yol: {}, dun: this.v ? { gun: this.v.gun, uyanik: Math.round(this.v.uyanik), yol: this.v.yol } : null }; return this.v; }
  /** Silinen artıklar: kaç zamanlayıcı, önlenen en uzun boş bekleme (saniye, üst üste binenler ayrı sayılır), kaç okunmamış cevap. */
  async birak({ zamanlayici, saniye, cevap }) { const v = await this.oku(), a = (v.artik ||= { zamanlayici: 0, saniye: 0, cevap: 0 }); a.zamanlayici += zamanlayici; a.saniye = Math.round((a.saniye + saniye) * 10) / 10; a.cevap += cevap; }
  async say(yol, is) { const t = Date.now(); if (this.acik++ === 0) this.bas = t; try { return await is(); } finally { const s = Date.now(), v = await this.oku(); const y = (v.yol[yol] ||= [0, 0]); y[0]++; y[1] = Math.round((y[1] + (s - t) / 1000) * 10) / 10; if (--this.acik === 0) v.uyanik += (s - this.bas) / 1000; if (++this.n % 25 === 1) await this.d.put("sure", v); } }
}
/** Büyük satıcı dizini bellekte bir kez kurulsun diye arama istekleri hep aynı nesneye gider. */
export const parca = (r, sec = Math.random()) => (DIZIN.test(new URL(r.url).pathname) ? "dizin" : "zincir-" + Math.floor(sec * 2));
/** Nesne cevap veremezse istek burada denenir; ödeme taşıyan ya da veri yazabilecek istek iki kez çalıştırılmaz. */
export async function yonlendir(request, env, burada) {
  if (!env.ISLEMCI || !agirMi(request)) return burada(request);
  const tekrar = !ODEME.some((b) => request.headers.get(b)) && (request.method === "GET" || /^\/(swap|lost-sol|ask|agi\/join|tx-check\/lite)$/.test(new URL(request.url).pathname)), odemesiz = !ODEME.some((b) => request.headers.get(b)), yedek = tekrar || odemesiz ? request.clone() : null;
  try { return await env.ISLEMCI.get(env.ISLEMCI.idFromName(parca(request))).fetch(request); }
  catch (e) { console.error("ISLEMCI", String(e?.message || e).slice(0, 160)); if (yedek && (tekrar || SINIR.test(String(e?.message || e)))) return burada(yedek); /* günlük süre sınırı dolduysa nesne hiç çalışmamıştır: istek burada bir kez işlenir */ return Response.json({ error: "The service is busy. Check whether your request went through before you repeat it.", code: "temporarily_unavailable", retryable: true }, { status: 503, headers: { "access-control-allow-origin": "*" } }); }
}
