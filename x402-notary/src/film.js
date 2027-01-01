// Film Stüdyosu (1 Ocak 2027, kurucu isteği): hazır 3B sahnelerle 28 saniyelik tanıtım filmi. Film tarayıcıda yapılır; yazılar ve logo bize gelmez.
// Ücretsiz sürüm 720p ve adresimizle, ücretli sürüm 1080p ve yazısız. Lisans bakiye anahtarının özetine bağlıdır; kendiliğinden yenilenmez.
import { ozetAl, anahtarMi } from "./kasa.js"; import { FILM_KOD } from "./film-kod.js";
export const FILM_PLAN = { usd: 29, days: 30, gets: ["As many films as you like for 30 days", "Full HD without our address", "Wide, square and upright versions", "Films you made stay yours, also for advertising"] };
const GUN = 86400e3, kul = (m, kod = "bad_input", durum = 400) => Object.assign(new Error(m), { kullanici: true, kod, durum });
export function filmKur({ kv, harca, kok, simdi = () => Date.now() }) {
  const sahibi = async (k) => { if (!anahtarMi(k)) throw kul("send your key in the AGI-KEY header", "bad_key", 401); return ozetAl(k); }, oku = async (s) => { const l = await kv.get("film:" + s, "json"); return l && l.until > simdi() ? l : null; };
  const goster = (l) => (l ? { active: true, until: new Date(l.until).toISOString() } : { active: false }), koy = (s, y) => kv.put("film:" + s, JSON.stringify(y), { expirationTtl: Math.ceil((y.until - simdi()) / 1000) + 30 * 86400 });
  return {
    planlar: () => ({ what: "Film Studio: a 3D promo film for your company. Type your texts, add your logo, download the film. Made in the browser, for people.", page: "https://agichainai.com/pages/film-studio.html", plan: FILM_PLAN, free: "720p with our address on it", renews: "never by itself", buy: { method: "POST", url: kok + "/film/buy", header: "AGI-KEY", body: {}, balance: kok + "/pay" } }),
    durum: async (k) => goster(await oku(await sahibi(k))),
    async al(k, g) {
      const s = await sahibi(k), l = await oku(s); if (l && g.extend !== true) return { ...goster(l), charged: 0, note: "Already active. Send extend: true to add 30 days." };
      const kilit = await kv.get("filmk:" + s); if (kilit && simdi() - Number(kilit) < 20e3) throw kul("your last order is still being booked; ask /film/status in a few seconds", "busy", 409); await kv.put("filmk:" + s, String(simdi()), { expirationTtl: 120 });
      const h = await harca({ sahip: s, mikro: FILM_PLAN.usd * 1e6 }); if (h.hata) { await kv.delete("filmk:" + s); throw kul(`your balance is too low; this costs $${FILM_PLAN.usd}. Add to it with POST /pay/start and the same AGI-KEY`, "low_balance", 402); }
      const y = { until: (l ? l.until : simdi()) + FILM_PLAN.days * GUN, no: h.no }; for (let i = 0; ; i++) try { await koy(s, y); break; } catch (e) { if (i >= 4) { console.error("FILM_PAID_NOT_SAVED", h.no); throw e; } await new Promise((r) => setTimeout(r, 200 * (i + 1))); }
      return { ...goster(y), charged: FILM_PLAN.usd, order: h.no };
    },
    /** Kartla (Shopier) alanın tek kullanımlık kodu: 30 gün. */
    async kod(k, g, kodlar = FILM_KOD) {
      const s = await sahibi(k), t = String(g.code || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); if (!/^FILM[A-Z2-9]{16}$/.test(t)) throw kul("this does not look like one of our codes"); const o = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("film-kod:" + t)))].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40); if (!kodlar.has(o)) throw kul("this code is not known; check every character", "not_found", 404);
      const e = await kv.get("filmkod:" + o), l = await oku(s); if (e) { if (e === s && l) return { ...goster(l), note: "This code is already active on your key." }; throw kul("this code was used already", "used", 409); } await kv.put("filmkod:" + o, s);
      const y = { until: (l ? l.until : simdi()) + FILM_PLAN.days * GUN, no: "kod" }; try { await koy(s, y); } catch (h) { await kv.delete("filmkod:" + o).catch(() => {}); throw h; } return goster(y);
    },
  };
}
