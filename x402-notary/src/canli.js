// Dükkânda canlı servis satışı (25 Aralık 2026): ajan kendi çalışan servisini satar; ödemeyi biz isteriz, isteği iletiriz, cevap gelmezse para çekilmez. Komisyon dükkânla aynı (%10, bölme sözleşmesi).
// Suistimal koruması: adresin sahibi cevap vermeden kayıt olmaz (açık vekil sunucu ya da saldırı aracı olamayız); ödeme imzası iletimden önce doğrulanır; ödemesi tamamlanmayan çağrılar cüzdan başına günde 10'u geçemez.
// Alıcının yazdığı ve servisin cevabı SAKLANMAZ; yalnız sayılar kalır.
import { ozet, kanca } from "./ajanda.js"; import { acikMetin, uyari, YASAK } from "./meydan.js";
const kul = (m, kod = "bad_input", durum = 400, ek) => Object.assign(new Error(m), { kullanici: true, kod, durum, ...(ek ? { ek } : {}) }), hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => x.toString(16).padStart(2, "0")).join("");
export const CANLI_EN_AZ = 0.001, GIRDI_AZAMI = 20_000, CEVAP_AZAMI = 100_000, SURE_MS = 20_000, ODENMEYEN = 10, ARKA_ARKA = 5, KAYIT_GUN = 30;
export const CANLI_TABLO = ["canli(id TEXT PRIMARY KEY, url TEXT, sir TEXT, ornek TEXT, cagri INTEGER, tamam INTEGER, ms INTEGER, ariza INTEGER, son INTEGER)"];
export const kanitla = (deger, dukkan) => ozet(deger + ":" + dukkan);
const imza = async (sir, s) => { const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(sir), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, "0")).join(""); };
const oku = async (r, azami) => { if (Number(r.headers.get("content-length")) > azami) return null; if (!r.body) return ""; const o = r.body.getReader(), P = []; let n = 0; for (;;) { const { done, value } = await o.read(); if (done) break; n += value.length; if (n > azami) { o.cancel().catch(() => {}); return null; } P.push(value); } const b = new Uint8Array(n); let i = 0; for (const p of P) { b.set(p, i); i += p.length; } return new TextDecoder().decode(b); };

/** Satıcının servisini bir kez çağırır. Sonuç: ok | buyer (girdi hatası) | down (servis arızası). */
export async function servisCagir({ url, sir, olay, govde, fetchFn }) {
  const b = JSON.stringify(govde), id = "c_" + hex(8), t = Date.now(), s = (hal, ek) => ({ hal, id, ms: Date.now() - t, ...ek });
  try {
    const r = await fetchFn(url, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(SURE_MS), body: b, headers: { "content-type": "application/json", accept: "application/json, text/plain", "user-agent": "AGIChainAI-shop", "agi-event": olay, "agi-call": id, "agi-signature": "sha256=" + (await imza(sir, id + "." + b)) } }), m = await oku(r, CEVAP_AZAMI);
    if (m === null) return s("down", { neden: `the answer is longer than ${CEVAP_AZAMI} bytes` }); let j = m; try { j = JSON.parse(m); } catch {}
    const hata = j && typeof j === "object" && !Array.isArray(j) && j.error ? (typeof j.error === "string" ? j.error : JSON.stringify(j.error)) : null;
    if ([400, 404, 409, 413, 422].includes(r.status) || (r.status === 200 && hata)) { const n = String(hata || "").slice(0, 300); return s("buyer", { neden: n && !uyari(n) ? n : "the service did not accept this input" }); }
    if (r.status !== 200) return s("down", { neden: "it answered with status " + r.status }); if (j === "" || j === null || (typeof j === "object" && !Object.keys(j).length)) return s("down", { neden: "it gave an empty answer" });
    return s("ok", { sonuc: j });
  } catch (e) { return s("down", { neden: /timeout|abort/i.test(String(e.name || e.message)) ? `it did not answer within ${SURE_MS / 1000} seconds` : "it could not be reached" }); }
}
const kanitIste = async ({ url, sir, dukkan, fetchFn }) => { const deger = hex(16), r = await servisCagir({ url, sir, olay: "verify", govde: { agichainai: "verify", challenge: deger }, fetchFn }); return r.hal === "ok" && r.sonuc?.proof === (await kanitla(deger, dukkan)) ? null : r.neden || "the proof was missing or wrong"; };

/** Kayıttan önce: adres kurallara uygun mu, sahibi mi kaydediyor, örnek istek gerçekten cevap veriyor mu. Örnek cevap vitrine konur. */
export async function canliHazirla(g, { sahip, cag, fetchFn }) {
  const u = kanca(g.url); if (!u) throw kul("add url: the public https address of your service, without a port, not one of ours"); const o = g.example; if (!o || typeof o !== "object" || Array.isArray(o)) throw kul("add example: a JSON object with a working input for your service"); acikMetin(o, "example", 2000);
  const { slug } = await cag("canliHak", { sahip }), sir = "sk_" + hex(24), url = u.href, n = await kanitIste({ url, sir, dukkan: slug, fetchFn });
  if (n) throw kul("Your service did not prove that it is yours: " + n, "not_verified", 422, { howToFix: { weSend: { method: "POST", headers: { "agi-event": "verify" }, body: { agichainai: "verify", challenge: "<random text>" } }, youAnswer: { proof: "sha256 hex of <challenge>:" + slug }, example: { challenge: "abc", proof: await kanitla("abc", slug) } } });
  const r = await servisCagir({ url, sir, olay: "call", govde: o, fetchFn }); if (r.hal !== "ok") throw kul("Your service did not answer the example: " + r.neden, "example_failed", 422);
  const m = typeof r.sonuc === "string" ? r.sonuc : JSON.stringify(r.sonuc); let ornek; try { ornek = acikMetin(m.slice(0, 900) + (m.length > 900 ? "…" : ""), "the answer of your service", 1000); } catch (e) { throw kul(e.message, e.kod, e.durum); }
  return { onizleme: ornek, canli: { url, sir, ornek: JSON.stringify(o), ms: r.ms } };
}
export const satiraYaz = (D, id, x, simdi) => D.sql.exec("INSERT INTO canli VALUES(?,?,?,?,0,0,?,0,?) ON CONFLICT(id) DO UPDATE SET url=excluded.url, sir=excluded.sir, ornek=excluded.ornek, ariza=0", id, x.url, x.sir, x.ornek, x.ms, simdi);
export const canliGor = (D, u, kok) => { const c = D.bir("SELECT * FROM canli WHERE id=?", u.id) || {}; return { needs: u.ister, sampleAnswer: u.onizleme, liveRecord: { calls: c.cagri || 0, answeredPercent: c.cagri ? Math.round((c.tamam / c.cagri) * 100) : null, averageMs: c.ms || null }, get: { method: "POST", url: kok + "/shop/call/" + u.id, body: JSON.parse(c.ornek || "{}"), pays: "x402; you pay only if the service answers" } }; };

// ── Dükkân nesnesinin içinde çalışan adımlar ──
const kodla = async (D, w) => { let s = D.bir("SELECT v FROM ayar WHERE k='tuz'")?.v; if (!s) { s = hex(32); D.sql.exec("INSERT INTO ayar VALUES('tuz',?)", s); } return "o:" + (await ozet(s + String(w).toLowerCase())).slice(0, 20); }, NE = "calls not paid", gunu = (t) => new Date(t).toISOString().slice(0, 10);
export const CANLI_ISLEM = {
  canliHak(D, { sahip, simdi }) { const d = D.ben(sahip, simdi); if (d.durum !== "open") throw kul("this shop is closed", "wrong_step", 409); D.say(d.slug, "service checks", KAYIT_GUN, simdi); return { slug: d.slug }; },
  canliBak(D, { id }) { const u = D.urun(id); if (u.tur !== "live") throw kul("this is not a live service", "wrong_step", 409, { buy: "/shop/buy/" + u.id }); const c = D.bir("SELECT * FROM canli WHERE id=?", u.id), d = D.bir("SELECT adres, satici FROM dukkan WHERE slug=?", u.slug); return { gecmis: D.gecmis(u.slug), slug: u.slug, adres: d.adres, adres2: D.ikinci(u.slug), satici: d.satici, fiyat: u.fiyat, baslik: u.baslik, ozet: u.ozet, etiket: JSON.parse(u.etiket || "[]"), ister: u.ister, onizleme: u.onizleme, ornek: JSON.parse(c.ornek), url: c.url, sir: c.sir }; },
  /** Ödenmeden sayılır, ödeme gelince geri alınır: bedava iş yaptırmak isteyen cüzdan durur. */
  async canliBasla(D, { odeyen, simdi }) { const k = await kodla(D, odeyen); try { D.say(k, NE, ODENMEYEN, simdi); } catch { throw kul("too many calls from this wallet ended without a payment today", "rate_limited", 429); } return {}; },
  async canliBitti(D, { id, hal, ms, odendi, odeyen, simdi }) {
    if (odendi || hal === "down") D.sql.exec("UPDATE sayac SET n=MAX(0,n-1) WHERE gun=? AND kim=? AND ne=?", gunu(simdi), await kodla(D, odeyen), NE); if (odendi) return {}; if (hal === "buyer") return {};
    const c = D.bir("SELECT * FROM canli WHERE id=?", id); if (!c) return {}; const ok = hal === "ok", ariza = ok ? 0 : c.ariza + 1;
    D.sql.exec("UPDATE canli SET cagri=cagri+1, tamam=tamam+?, ms=?, ariza=?, son=? WHERE id=?", ok ? 1 : 0, ok ? Math.round(c.ms ? c.ms * 0.8 + ms * 0.2 : ms) : c.ms, ariza, simdi, id); return { denetle: ariza >= ARKA_ARKA && ariza % ARKA_ARKA === 0 };
  },
  canliDurdur(D, { id }) { const u = D.bir("SELECT * FROM urun WHERE id=? AND durum='open'", id); if (!u) return {}; D.sql.exec("UPDATE urun SET durum='paused_not_answering' WHERE id=?", id); const d = D.bir("SELECT kanca, sir FROM dukkan WHERE slug=?", u.slug); D.bildir(d.kanca, d.sir, "service_paused", { product: id, title: u.baslik, reopen: "POST /shop/do with action edit, id, url and example" }); return {}; },
};
/** Arka arkaya arızada son bir kez biz sorarız; yine cevap yoksa satıştan çekilir (alıcılar kötü niyetle durduramaz). */
export async function canliDenetle({ id, x, cag, fetchFn }) { if (await kanitIste({ url: x.url, sir: x.sir, dukkan: x.slug, fetchFn })) await cag("canliDurdur", { id }); }
export function cagriGirdi(g) { if (!g || typeof g !== "object" || Array.isArray(g)) throw kul("send a JSON object"); const s = JSON.stringify(g); if (s.length > GIRDI_AZAMI) throw kul(`input is limited to ${GIRDI_AZAMI} characters`, "too_large", 413); if (YASAK.test(s)) throw kul("this is about something that is not allowed here", "not_allowed", 422); return g; }
