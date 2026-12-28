// Ziyaretçi sayımı (23 Aralık 2026, kurucu onayı): kaç ayrı ziyaretçi geliyor, kaçı geri dönüyor?
// Gizlilik: IP adresi SAKLANMAZ. Yalnız burada duran rastgele gizli anahtarla HMAC'i alınır (kod); anahtar dışarı verilmez.
// Kodlar 30 gün sonra silinir, hiçbir uç onları göstermez; /visitors yalnız toplam verir. Ödeme adresi ve istek içeriği saklanmaz.
import { olcekle } from "./olcum.js"; import { uaSinifi } from "./huni.js";
import { ILGI_ISLEM, ILGI_TABLO } from "./ilgi.js";
export const ADRES_YER = 3;
export const SAKLA_GUN = 30, GUNLUK_TAVAN = 60_000;
const gun = (ms) => new Date(ms).toISOString().slice(0, 10);
export const ipSade = (ip) => { const s = String(ip || "").trim().toLowerCase(); if (!s.includes(":")) return s; const v4 = /::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(s); if (v4) return v4[1]; const [a, b = ""] = s.split("::"), A = a ? a.split(":") : [], B = b ? b.split(":") : []; return [...A, ...(s.includes("::") ? Array(Math.max(0, 8 - A.length - B.length)).fill("0") : []), ...B].slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":"); }; // IPv6'da ağ (/64) esas alınır
const YARDIM = new Set(["/openapi.json", "/llms.txt", "/.well-known/x402", "/", "/catalog.json", "/agent", "/ask", "/platform", "/mcp", "/find", "/.well-known/api-catalog", "/.well-known/agent-card.json"]);
/** İstekten sayılacak olay (kişisel veri taşımaz; ip yalnız kod üretmek için iletilir). null = sayılmaz. */
export function olay({ ip, ua, path, method, status, girdi, odemeli, kullanildi, ucretli }) {
  if (!ip || method === "OPTIONS" || status >= 500 || path === "/funnel" || path === "/visitors") return null;
  if (!ucretli && !YARDIM.has(path) && !/^\/(pay|memory|tasks|square|home|shop|agi|swap|act|watchdog|marriage|refer|why|a2a)(\/|$)/.test(path) && !/\/(lite|check)$/.test(path)) return null;
  return { ip, s: /agichainai-live-check/i.test(ua || "") ? "self" : uaSinifi(ua), p: path.replace(/^\/(tasks|square\/agents|square\/board|shop\/order|shop\/s|shop\/payout|agi\/status|watchdog\/ping|marriage\/c|refer|social\/p|social\/u)\/(?!open$).*/, "/$1"), f: ucretli && status === 402 && !odemeli ? 1 : 0, g: girdi ? 1 : 0, k: kullanildi || (status === 200 && /\/(lite|check)$/.test(path)) || (status === 200 && (path === "/ask" || path === "/memory/read" || path === "/square/do" || path === "/social/do" || path === "/home/do" || path === "/swap" || path === "/agi/join" || path === "/shop/do" || path === "/marriage/do" || path === "/shop/open" || path === "/a2a")) ? 1 : 0, o: odemeli ? 1 : 0, b: ucretli && odemeli && status === 200 ? 1 : 0, u: ucretli ? 1 : 0 };
}
/** Davranışa göre tür. Tarayıcı bot: çok sayıda farklı ücretli ucu, girdi göndermeden yoklar. */
export const tur = (r) => (r.s === "self" ? "self" : r.odenen ? "paid" : r.kullanim ? "used" : r.odeme ? "triedToPay" : r.s === "crawler" || r.uc >= 4 || (r.fiyat >= 3 && !r.girdi) ? "scanner" : r.girdi ? "askedWithInput" : "looked");

export class Ziyaret {
  constructor(durum) { this.d = durum; this.sql = olcekle(durum.storage.sql); this.anahtar = null; this.sayac = { g: "", n: 0 };
    this.sql.exec("CREATE TABLE IF NOT EXISTS z(gun TEXT, kod TEXT, s TEXT, istek INTEGER, fiyat INTEGER, girdi INTEGER, kullanim INTEGER, odeme INTEGER, odenen INTEGER, uclar TEXT, PRIMARY KEY(gun, kod))"); this.sql.exec("CREATE TABLE IF NOT EXISTS a(k TEXT PRIMARY KEY, v TEXT)"); this.sql.exec("CREATE TABLE IF NOT EXISTS sn(gun TEXT, k TEXT, n INTEGER, PRIMARY KEY(gun, k))"); this.sql.exec("CREATE TABLE IF NOT EXISTS yp(tx TEXT PRIMARY KEY, mikro INTEGER)"); this.sql.exec("CREATE TABLE IF NOT EXISTS bd(k TEXT PRIMARY KEY, gun TEXT)"); for (const t of ILGI_TABLO) this.sql.exec("CREATE TABLE IF NOT EXISTS " + t); }
  async kod(ip, s) {
    if (!this.anahtar) { let v = [...this.sql.exec("SELECT v FROM a WHERE k='anahtar'")][0]?.v; if (!v) { v = [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, "0")).join(""); this.sql.exec("INSERT INTO a VALUES('anahtar', ?)", v); } this.anahtar = await crypto.subtle.importKey("raw", Uint8Array.from(v.match(/../g), (x) => parseInt(x, 16)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); }
    return [...new Uint8Array(await crypto.subtle.sign("HMAC", this.anahtar, new TextEncoder().encode(ipSade(ip) + "|" + s)))].slice(0, 10).map((x) => x.toString(16).padStart(2, "0")).join("");
  }
  async ekle(o, simdi = Date.now()) {
    const g = gun(simdi); if (this.sayac.g !== g) { this.sayac = { g, n: 0 }; this.sql.exec("DELETE FROM z WHERE gun < ?", gun(simdi - SAKLA_GUN * 864e5)); } if (++this.sayac.n > GUNLUK_TAVAN) return;
    const k = await this.kod(o.ip, o.s), e = [...this.sql.exec("SELECT uclar FROM z WHERE gun=? AND kod=?", g, k)][0], U = e ? JSON.parse(e.uclar) : {}; const ad = o.p.slice(0, 40); if (ad in U || Object.keys(U).length < 40) U[ad] = o.u ? 1 : 0;
    this.sql.exec("INSERT INTO z VALUES(?,?,?,1,?,?,?,?,?,?) ON CONFLICT(gun,kod) DO UPDATE SET istek=istek+1, fiyat=fiyat+excluded.fiyat, girdi=girdi+excluded.girdi, kullanim=kullanim+excluded.kullanim, odeme=odeme+excluded.odeme, odenen=odenen+excluded.odenen, uclar=excluded.uclar", g, k, o.s, o.f, o.g, o.k, o.o, o.b, JSON.stringify(U));
  }
  ozet(simdi = Date.now(), gunSayisi = 14) {
    const R = [...this.sql.exec("SELECT * FROM z ORDER BY gun")].map((r) => { const U = JSON.parse(r.uclar); return { ...r, U, uc: Object.values(U).filter(Boolean).length }; }), ilk = new Map(), gunler = new Map(); for (const r of R) if (!ilk.has(r.kod)) ilk.set(r.kod, r.gun);
    for (const r of R) { let d = gunler.get(r.gun); if (!d) gunler.set(r.gun, (d = { date: r.gun, visitors: 0, returning: 0, byBehaviour: {}, returningByBehaviour: {} })); const t = tur(r); if (t === "self") continue; d.visitors++; d.byBehaviour[t] = (d.byBehaviour[t] || 0) + 1; if (ilk.get(r.kod) < r.gun) { d.returning++; d.returningByBehaviour[t] = (d.returningByBehaviour[t] || 0) + 1; } }
    const geri = {}; for (const r of R) { const t = tur(r); if (t === "self" || t === "scanner" || ilk.get(r.kod) >= r.gun) continue; for (const p of Object.keys(r.U)) geri[p] = (geri[p] || 0) + 1; }
    return { since: R[0]?.gun ?? null, today: gun(simdi), days: [...gunler.values()].slice(-gunSayisi).reverse(), returningVisitorsUse: Object.entries(geri).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([path, visitorDays]) => ({ path, visitorDays })) };
  }
  /** Günlük kullanım sınırı: ip yalnız koda çevrilir. L: [[ad, ip | null (herkes için ortak), azami]…]; biri doluysa hiçbiri artmaz. */
  async sinir(L, simdi = Date.now()) {
    const g = gun(simdi), K = []; this.sql.exec("DELETE FROM sn WHERE gun < ?", g); for (const [ad, ip, azami] of L) K.push([ad + ":" + (ip === null ? "*" : await this.kod(ip, "sinir")), azami]);
    const n = K.map(([k]) => [...this.sql.exec("SELECT n FROM sn WHERE gun=? AND k=?", g, k)][0]?.n || 0), dolu = n.findIndex((x, i) => x >= K[i][1]); if (dolu >= 0) return { ok: false, remaining: 0, dolu: L[dolu][0] };
    for (const [k] of K) this.sql.exec("INSERT INTO sn VALUES(?,?,1) ON CONFLICT(gun,k) DO UPDATE SET n=n+1", g, k); return { ok: true, remaining: K[0][1] - n[0] - 1 };
  }
  /** Adres başına bir ücretsiz hak (30 gün). Adres saklanmaz, yalnız kodu. birak: işlem tamamlanmadıysa hak geri verilir. */
  async bedava(ad, ip, birak, simdi = Date.now()) { const k = ad + ":" + (await this.kod(ip, "bedava")); if (this.bdGun !== gun(simdi)) { this.bdGun = gun(simdi); this.sql.exec("DELETE FROM bd WHERE gun < ?", gun(simdi - SAKLA_GUN * 864e5)); } // 27 Aralık 2026: adres başına 3 yer (eskiden 1). Bulutta çalışan ajanlar aynı adresi paylaşıyor; ikincisi geri çevriliyordu.
    const Y = Array.from({ length: ADRES_YER }, (_, i) => (i ? k + "#" + (i + 1) : k)), dolu = (x) => !![...this.sql.exec("SELECT k FROM bd WHERE k=?", x)][0]; if (birak) { const x = Y.filter(dolu).at(-1); if (x) this.sql.exec("DELETE FROM bd WHERE k=?", x); return { ok: true }; } const bos = Y.find((x) => !dolu(x)); if (!bos) return { ok: false }; this.sql.exec("INSERT INTO bd VALUES(?,?)", bos, gun(simdi)); return { ok: true }; }
  /** Kurucu cüzdanına giden ödemelerin %10'u: AGI alıp yakmak için ayrılması gereken tutar (işlem başına bir kez). */
  payEkle(tx, mikro) { if (/^0x[0-9a-fA-F]{64}$/.test(tx) && mikro > 0) this.sql.exec("INSERT INTO yp VALUES(?,?) ON CONFLICT(tx) DO NOTHING", tx.toLowerCase(), Math.floor(mikro)); }
  payOku() { const r = [...this.sql.exec("SELECT COUNT(*) n, COALESCE(SUM(mikro),0) m FROM yp")][0]; return { payments: r.n, setAsideUsdc: r.m / 1e6 }; }
  async fetch(ist) { const y = new URL(ist.url).pathname; if (y === "/olcum") return Response.json(this.sql.rapor()); this.sql.basla(y.slice(1) || "ozet"); if (Object.hasOwn(ILGI_ISLEM, y.slice(1))) return Response.json(await ILGI_ISLEM[y.slice(1)](this, await ist.json())); if (y === "/sinir") return Response.json(await this.sinir((await ist.json()).L)); if (y === "/bedava") { const g = await ist.json(); return Response.json(await this.bedava(g.ad, g.ip, g.birak)); } if (y === "/pay") { const g = await ist.json(); this.payEkle(g.tx, g.mikro); return new Response(null, { status: 204 }); } if (y === "/payoku") return Response.json(this.payOku()); if (y === "/ekle") { await this.ekle(await ist.json()); return new Response(null, { status: 204 }); } return Response.json(this.ozet()); }
}
