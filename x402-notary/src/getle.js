// GET ile POST hizmeti (25 Aralık 2026): dizinler ve bazı ödeme yazılımları önce GET atıyor; 405 alınca fiyatı hiç görmüyordu. Alanlar adres satırından okunur, aynı POST işlenir.
// Deneme ve ücretsiz üyelik GET ile AÇILMAZ (bağlantı önizlemesi kayıt oluşturmasın); HEAD hiçbir zaman ödeme taşımaz.
const ATLA = new Set(["trial", "free", "ref"]);
const cevir = (v, sema) => {
  const t = [].concat(sema?.type || []);
  if ((t.includes("number") || t.includes("integer")) && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  if (t.includes("boolean") && /^(true|false)$/.test(v)) return v === "true";
  if (!t.includes("string") || /^\s*[[{]/.test(v)) { if (/^\s*[[{]/.test(v)) try { return JSON.parse(v); } catch {} }
  return v;
};
export function sorguGovde(sorgu, alanlar = {}) { const g = {}; for (const [k, v] of Object.entries(sorgu)) if (!ATLA.has(k) && !["__proto__", "constructor", "prototype"].includes(k)) g[k] = cevir(String(v), Object.hasOwn(alanlar, k) ? alanlar[k] : null); return g; }
/** GET/HEAD → aynı adrese içeriden POST. Cevap aynen döner; ödenmemişse nasıl çağrılacağı eklenir. */
export async function getle(c, { alanlar, ornek, kok, gonder }) {
  const bas = c.req.method === "HEAD", g = sorguGovde(c.req.query(), alanlar), h = new Headers(c.req.raw.headers); for (const k of ["content-length", "transfer-encoding", ...(bas ? ["payment-signature", "x-payment", "agi-key", "agi-holder"] : [])]) h.delete(k);
  h.set("content-type", "application/json"); h.set("x-getle", "1"); const u = new URL(kok + c.req.path), ref = c.req.query("ref"); if (ref) u.searchParams.set("ref", ref);
  const r = await gonder(new Request(u, { method: "POST", headers: h, body: JSON.stringify(g) })), y = new Headers(r.headers); y.delete("content-length"); y.set("cache-control", "no-store"); if (bas) return new Response(null, { status: r.status, headers: y }); if (r.status !== 402) return new Response(r.body, { status: r.status, headers: y });
  const j = await r.json(); return new Response(JSON.stringify({ ...j, howToCall: { method: "POST", url: kok + c.req.path, body: ornek, orGet: "the same fields in the query string" } }), { status: 402, headers: y });
}
/** POST → aynı adrese içeriden GET (26 Aralık 2026): bazı ajanlar okuma hizmetlerine de POST atıyor, 404 alıp gidiyordu. Gövdedeki alanlar adres satırına çevrilir; ödeme başlığı aynen geçer. */
export async function postla(c, { kok, gonder }) {
  let g = {}; try { const t = await c.req.text(); if (t.length > 8000) return new Response(JSON.stringify({ error: "body too large; this service reads a few short fields", code: "too_large", charged: false }), { status: 413, headers: { "content-type": "application/json" } }); g = t ? JSON.parse(t) : {}; } catch { return new Response(JSON.stringify({ error: "the body is not valid JSON", code: "bad_input", charged: false }), { status: 400, headers: { "content-type": "application/json" } }); }
  if (g && typeof g === "object" && g.input && typeof g.input === "object" && !Array.isArray(g.input)) g = g.input; const u = new URL(c.req.url), y = new URL(kok + c.req.path); for (const [k, v] of u.searchParams) y.searchParams.set(k, v);
  if (g && typeof g === "object" && !Array.isArray(g)) for (const [k, v] of Object.entries(g).slice(0, 30)) if (v !== null && v !== undefined) y.searchParams.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
  const h = new Headers(c.req.raw.headers); for (const k of ["content-length", "content-type", "transfer-encoding"]) h.delete(k); h.set("x-getle", "1");
  const r = await gonder(new Request(y, { method: "GET", headers: h })), b = new Headers(r.headers); b.delete("content-length"); b.set("cache-control", "no-store"); return new Response(r.body, { status: r.status, headers: b });
}
