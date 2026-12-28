// Anahtar-değer deposu (24 Aralık 2026). Workers KV'nin ücretsiz planı günde yalnız 1.000 yazma verir; dolunca hizmetler 500 döndü.
import { olcekle } from "./olcum.js";
// Aynı KV arayüzü burada bir Durable Object (SQLite) üzerinde durur. Eski kayıtlar KV'den OKUNMAYA devam eder, yeni yazmalar buraya gelir.
const AZAMI = 1_900_000, UZUN = 400 * 86400, TEMIZ = "\u0001temizlik";
export class Depo {
  constructor(durum) { this.sql = olcekle(durum.storage.sql); this.temiz = 0;
    this.sql.exec("CREATE TABLE IF NOT EXISTS d(k TEXT PRIMARY KEY, v TEXT, b INTEGER)"); }
  /** v = null: silindi işareti (KV'deki eski kopya yeniden görünmesin). */
  islem({ op, k, v, b }, simdi = Math.floor(Date.now() / 1000)) {
    // Son temizlik zamanı depoda durur: nesne uyuyup uyandığında tablo baştan taranmasın (28 Aralık 2026; her uyanış ~1.200 satır okuyordu).
    if (!this.temiz) this.temiz = Number([...this.sql.exec("SELECT v FROM d WHERE k=?", TEMIZ)][0]?.v) || 0;
    if (simdi - this.temiz > 6 * 3600) { this.temiz = simdi; this.sql.exec("DELETE FROM d WHERE b IS NOT NULL AND b <= ?", simdi); this.sql.exec("INSERT INTO d VALUES(?,?,NULL) ON CONFLICT(k) DO UPDATE SET v=excluded.v", TEMIZ, String(simdi)); }
    if (op === "get") { const r = [...this.sql.exec("SELECT v, b FROM d WHERE k=?", k)][0]; if (!r) return { var: false }; return { var: true, v: r.b !== null && r.b <= simdi ? null : r.v }; }
    if (op === "put") { this.sql.exec("INSERT INTO d VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v, b=excluded.b", k, v ?? null, b ?? null); return { ok: true }; }
    if (op === "list") return { L: [...this.sql.exec("SELECT k, v IS NULL s, b FROM d WHERE k >= ? AND k < ? ORDER BY k", k, k + "\uffff")].map((r) => [r.k, r.s || (r.b !== null && r.b <= simdi) ? 1 : 0, r.b]) };
    if (op === "degerler") return { L: [...this.sql.exec("SELECT k, CASE WHEN b IS NOT NULL AND b <= ? THEN NULL ELSE v END v FROM d WHERE k >= ? AND k < ? ORDER BY k", simdi, k, k + "\uffff")].map((r) => [r.k, r.v]) };
    throw new Error("bilinmeyen işlem");
  }
  async fetch(ist) { const g = await ist.json(); if (g.op === "olcum") return Response.json(this.sql.rapor()); this.sql.basla(g.op + " " + String(g.k).split(":")[0].slice(0, 12)); return Response.json(this.islem(g)); }
}
/** KV ile aynı arayüz: get, put, delete, list. */
export function depoKv(ns, eski) {
  const cagir = async (g) => { const r = await ns.get(ns.idFromName("depo")).fetch("https://depo/", { method: "POST", body: JSON.stringify(g) }); if (!r.ok) throw new Error("store " + r.status); return r.json(); };
  const an = () => Math.floor(Date.now() / 1000);
  return {
    async get(k, tip) { const r = await cagir({ op: "get", k }), v = r.var ? r.v : await eski.get(k); return v !== null && v !== undefined && (tip === "json" || tip?.type === "json") ? JSON.parse(v) : v ?? null; },
    async put(k, v, s = {}) { v = String(v); if (v.length * 3 > AZAMI && new TextEncoder().encode(v).length > AZAMI) throw new Error("value too large"); await cagir({ op: "put", k, v, b: s.expiration ? Math.floor(s.expiration) : s.expirationTtl ? an() + Math.floor(s.expirationTtl) : null }); },
    async delete(k) { await cagir({ op: "put", k, v: null, b: an() + UZUN }); try { await eski.delete(k); } catch {} },
    /** Önekli bütün değerler: buradakiler tek çağrıda, KV'de kalan eskiler toplu okunur (tek tek get çok yavaştı). */
    async degerler(prefix) {
      const { L } = await cagir({ op: "degerler", k: prefix }), bizde = new Set(L.map((x) => x[0])), ad = []; let cursor;
      do { const e = await eski.list({ prefix, ...(cursor ? { cursor } : {}) }); ad.push(...e.keys.map((x) => x.name).filter((x) => !bizde.has(x))); cursor = e.list_complete ? null : e.cursor; } while (cursor);
      return [...L.map((x) => x[1]), ...(await Promise.all(ad.map((x) => eski.get(x))))].filter((x) => x !== null && x !== undefined);
    },
    async list({ prefix = "", cursor, limit } = {}) {
      const { L } = await cagir({ op: "list", k: prefix }), bizde = new Set(L.map((x) => x[0])), e = await eski.list({ prefix, ...(cursor ? { cursor } : {}), ...(limit ? { limit } : {}) });
      return { ...e, keys: [...(cursor ? [] : L.filter((x) => !x[1]).map(([name, , b]) => ({ name, ...(b ? { expiration: b } : {}) }))), ...e.keys.filter((x) => !bizde.has(x.name))] };
    },
  };
}
