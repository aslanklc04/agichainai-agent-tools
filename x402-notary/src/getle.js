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
