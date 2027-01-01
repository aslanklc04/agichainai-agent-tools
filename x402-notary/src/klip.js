// Versus Video (30 Aralık 2026, kurucu onayı): sitede dövüş videosu yapılır. Ücretsiz sürümde adresimiz görünür; ücretli sürüm yazısızdır.
// Ödeme mevcut ön ödemeli bakiyeden düşer (USDC, USDT, ETH, BTC, SOL; para doğrudan kurucunun cüzdanına). Lisans, bakiye anahtarının özetine bağlıdır; ad ya da e-posta alınmaz. Kendiliğinden yenilenmez.
import { ozetAl, anahtarMi } from "./kasa.js"; import { KOD_OZET } from "./klip-kod.js";
export const KLIP_PLAN = { creator: { usd: 4.99, days: 30, gets: ["Videos without our address", "Your own line at the bottom"] }, business: { usd: 29, days: 30, gets: ["Everything in Creator", "A QR code for tables, till and window", "The fight on your website, with your names, colors, link and a discount code for every visitor", "Up to 10 website fights"] } };
const GUN = 86400e3, kul = (m, kod = "bad_input", durum = 400) => Object.assign(new Error(m), { kullanici: true, kod, durum }), sira = { creator: 1, business: 2 };
const metin = (x, n, ad, bos = true) => { const t = String(x ?? "").normalize("NFC").replace(/[\p{C}<>]/gu, "").replace(/\s+/g, " ").trim(); if (!t && !bos) throw kul(ad + " is missing"); if ([...t].length > n) throw kul(`${ad}: at most ${n} characters`); return t; };
const renk = (x, y) => (/^#[0-9a-f]{6}$/i.test(String(x)) ? String(x).toLowerCase() : y);
export function klipKur({ kv, harca, kok, simdi = () => Date.now() }) {
  const sahibi = async (k) => { if (!anahtarMi(k)) throw kul("send your key in the AGI-KEY header", "bad_key", 401); return ozetAl(k); }, oku = async (s) => { const l = await kv.get("klip:" + s, "json"); return l && l.until > simdi() ? l : null; };
  const goster = (l) => (l ? { active: true, plan: l.plan, until: new Date(l.until).toISOString() } : { active: false });
  return {
    planlar: () => ({ what: "Versus Video: type two names, get a fight video for TikTok, Reels and Shorts. The fight is really computed, nobody picks the winner. Free with our address on it.", page: "https://agichainai.com/pages/versus.html", plans: KLIP_PLAN, buy: { method: "POST", url: kok + "/clip/buy", header: "AGI-KEY", body: { plan: "creator" }, balance: kok + "/pay" }, renews: "never by itself" }),
    durum: async (k) => goster(await oku(await sahibi(k))),
    /** Aynı isteğin iki kez gelmesi iki kez para kesmez: açık lisans varsa extend istenmedikçe geri verilir. */
    async al(k, g) {
      const s = await sahibi(k), p = Object.hasOwn(KLIP_PLAN, String(g.plan)) ? g.plan : null; if (!p) throw kul("plan: creator or business"); const l = await oku(s); if (l && sira[l.plan] >= sira[p] && g.extend !== true) return { ...goster(l), charged: 0, note: "Already active. Send extend: true to add 30 days." };
      if (l && sira[l.plan] > sira[p]) throw kul("you have the business plan; extend that one", "has_business", 409); const P = KLIP_PLAN[p], kilit = await kv.get("klipk:" + s); if (kilit && simdi() - Number(kilit) < 20e3) throw kul("your last order is still being booked; ask /clip/status in a few seconds", "busy", 409); await kv.put("klipk:" + s, String(simdi()), { expirationTtl: 120 });
      const h = await harca({ sahip: s, mikro: Math.round(P.usd * 1e6) }); if (h.hata) { await kv.delete("klipk:" + s); throw kul(`your balance is too low; this plan costs $${P.usd}. Add to it with POST /pay/start and the same AGI-KEY`, "low_balance", 402); }
      const y = { plan: p, until: (l && l.plan === p ? l.until : simdi()) + P.days * GUN, no: h.no }; for (let i = 0; ; i++) try { await kv.put("klip:" + s, JSON.stringify(y), { expirationTtl: Math.ceil((y.until - simdi()) / 1000) + 30 * 86400 }); break; } catch (e) { if (i >= 4) { console.error("KLIP_PAID_NOT_SAVED", h.no); throw e; } await new Promise((r) => setTimeout(r, 200 * (i + 1))); }
      return { ...goster(y), charged: P.usd, order: h.no };
    },
    /** Kartla alanın kodu (1 Ocak 2027): bir kez, 30 gün İşletme paketi. Açık İşletme paketi varsa süresine eklenir. */
    async kod(k, g, kodlar = KOD_OZET) {
      const s = await sahibi(k), t = String(g.code || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); if (!/^VERSUS[A-Z2-9]{16}$/.test(t)) throw kul("this does not look like one of our codes"); const o = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("versus-kod:" + t)))].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40); if (!kodlar.has(o)) throw kul("this code is not known; check every character", "not_found", 404);
      const e = await kv.get("klipkod:" + o), l = await oku(s); if (e) { if (e === s && l) return { ...goster(l), note: "This code is already active on your key." }; throw kul("this code was used already", "used", 409); } await kv.put("klipkod:" + o, s);
      const y = { plan: "business", until: (l?.plan === "business" ? l.until : simdi()) + 30 * GUN, no: "kod" }; try { await kv.put("klip:" + s, JSON.stringify(y), { expirationTtl: Math.ceil((y.until - simdi()) / 1000) + 30 * 86400 }); } catch (h) { await kv.delete("klipkod:" + o).catch(() => {}); throw h; } return goster(y);
    },
    async gom(k, g) {
      const s = await sahibi(k), l = await oku(s); if (l?.plan !== "business") throw kul("fights on your website are part of the business plan", "needs_business", 402); const L = (await kv.get("klipl:" + s, "json")) || []; let id = g.id === undefined ? null : String(g.id); if (id && !L.includes(id)) throw kul("no such website fight", "not_found", 404); if (!id && L.length >= 10) throw kul("at most 10 website fights; change one with its id", "limit", 409);
      let link = ""; if (g.link) { try { const u = new URL(String(g.link)); if (u.protocol !== "https:" || u.username || u.href.length > 300) throw 0; link = u.href; } catch { throw kul("link: an https address"); } }
      const c = { title: metin(g.title, 40, "title"), names: [metin(g.names?.[0], 14, "first name", false), metin(g.names?.[1], 14, "second name", false)], colors: [renk(g.colors?.[0], "#e8452c"), renk(g.colors?.[1], "#2f7de1")], styles: [0, 1].map((i) => (Array.isArray(g.styles?.[i]) ? g.styles[i].filter((x) => /^[a-z]{3,8}$/.test(x)).slice(0, 3) : [])), message: metin(g.message, 80, "message"), code: metin(g.code, 24, "code"), link, button: metin(g.button, 24, "button"), lang: g.lang === "tr" ? "tr" : "en" };
      if (!id) { id = [...crypto.getRandomValues(new Uint8Array(10))].map((b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join(""); L.push(id); await kv.put("klipl:" + s, JSON.stringify(L)); } await kv.put("klipe:" + id, JSON.stringify({ s, c }));
      const src = "https://agichainai.com/pages/robot-arena.html?vs=" + id + (c.lang === "tr" ? "&l=tr" : "&l=en"); return { id, link: src, html: `<iframe src="${src}" title="${c.names[0].replace(/["&]/g, "")} vs ${c.names[1].replace(/["&]/g, "")}" style="width:100%;max-width:420px;aspect-ratio:9/16;border:0" loading="lazy" allow="web-share"></iframe>`, until: goster(l).until };
    },
    async gomOku(id) { const x = /^[a-z0-9]{10}$/.test(String(id)) ? await kv.get("klipe:" + id, "json") : null; if (!x) throw kul("no such fight", "not_found", 404); const l = await oku(x.s); if (l?.plan !== "business") throw kul("this fight is paused by its owner", "paused", 410); return x.c; },
  };
}
