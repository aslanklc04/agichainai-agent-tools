// Ağır istekler (28 Aralık 2026): sıradan Worker isteği ücretsiz planda 10 ms işlemci süresiyle sınırlı, Durable Object isteği 30 saniyeyle.
// Zincir okuyan ya da büyük dizinde arayan istek aynı uygulamayla burada çalışır. Nesne hiçbir şey saklamaz.
const AGIR = /^\/(swap(\/guarded)?|sol\/.+|lost-sol|ask|find|quick\/.+|token-check\/lite|agent-check\/lite|exit-check\/lite|tx-check\/lite|verify-seller\/lite|agi\/(join|status\/.+)|hold\/.+|borrow\/(quote|health)|route|route\/.+|registry(\/.+)?|market|sellers|mcp-ready\/check|x402-test\/check|contest\/(check|enter)|duel(\/(do|check|problem|practice|arena))?|help(\/api)?|mcp|a2a|pass\/.+|receipt\/.+|shop\/order\/.+|pay\/(start|confirm))$/;
const ODEME = ["PAYMENT-SIGNATURE", "X-PAYMENT", "AGI-HOLDER", "TRADER-PASS", "AGI-KEY"];
const DIZIN = /^\/(ask|find|market|quick\/find|mcp|a2a|social\/.+)$/;
export function agirMi(r) {
  if (r.method === "OPTIONS" || r.method === "HEAD") return false; const u = new URL(r.url), y = u.pathname.length > 1 ? u.pathname.replace(/\/$/, "") : u.pathname;
  if (ODEME.some((b) => r.headers.get(b)) || u.searchParams.has("trial")) return true; if (!AGIR.test(y)) return false;
  return !(r.method === "GET" && !u.search && /^\/(swap|lost-sol|mcp|ask|find|help|route)$/.test(y)); // yalnız açıklama okunuyor
}
/** Büyük satıcı dizini bellekte bir kez kurulsun diye arama istekleri hep aynı nesneye gider. */
export const parca = (r, sec = Math.random()) => (DIZIN.test(new URL(r.url).pathname) ? "dizin" : "zincir-" + Math.floor(sec * 2));
/** Nesne cevap veremezse istek burada denenir; ödeme taşıyan ya da veri yazabilecek istek iki kez çalıştırılmaz. */
export async function yonlendir(request, env, burada) {
  if (!env.ISLEMCI || !agirMi(request)) return burada(request);
  const tekrar = !ODEME.some((b) => request.headers.get(b)) && (request.method === "GET" || /^\/(swap|lost-sol|ask|agi\/join|tx-check\/lite)$/.test(new URL(request.url).pathname)), yedek = tekrar ? request.clone() : null;
  try { return await env.ISLEMCI.get(env.ISLEMCI.idFromName(parca(request))).fetch(request); }
  catch (e) { console.error("ISLEMCI", String(e?.message || e).slice(0, 160)); if (yedek) return burada(yedek); return Response.json({ error: "The service is busy. Check whether your request went through before you repeat it.", code: "temporarily_unavailable", retryable: true }, { status: 503, headers: { "access-control-allow-origin": "*" } }); }
}
