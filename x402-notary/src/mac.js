import { macKur, tut, hamle, adim, durum, HAMLE } from "./mac-kural.js";
// Robot Arena canlı maç odası (29 Aralık 2026, kurucu onayı). Ücretsiz; para, ödül ve sıralama yok.
// Her maç ayrı bir nesne. Bütün dövüşü sunucu hesaplar; istemci yalnız hangi düğmeye bastığını söyler.
// Saklanan: takma adlar ve koltuk anahtarlarının özeti. Oda kapanınca (en geç 30 dakika) hepsi silinir.
const BEKLE = 30 * 60e3, SON = 10 * 60e3, KOPUK = 10e3, IZLEYEN = 20, ADIM = 1 / 60, H = { "access-control-allow-origin": "*", "cache-control": "no-store" };
export const macKimlik = (n = 12) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
const ozet = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
export const adTemiz = (s) => String(s || "").normalize("NFC").replace(/[^\p{L}\p{N} _.-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 16);
export class Mac {
  constructor(state) { this.state = state; this.M = null; this.saat = null; this.kopuk = [0, 0]; state.blockConcurrencyWhile(async () => { this.o = (await state.storage.get("oda")) || null; if (this.o?.d === "play") { this.o.d = "wait"; this.o.tekrar = [false, false]; } }); }
  yaz() { return this.state.storage.put("oda", this.o); }
  hepsi(m) { const s = JSON.stringify(m); for (const w of this.state.getWebSockets()) if (w.deserializeAttachment()?.k !== undefined) try { w.send(s); } catch {} }
  bagli(k) { return this.state.getWebSockets().some((w) => w.readyState === 1 && w.deserializeAttachment()?.k === k); }
  oda() { return { t: "room", state: this.o.d, names: this.o.ad, here: [this.bagli(0), this.bagli(1)], again: this.o.tekrar, last: this.o.son || null, watching: this.state.getWebSockets().filter((w) => w.readyState === 1 && w.deserializeAttachment()?.k === 2).length }; }
  async fetch(request) {
    const u = new URL(request.url);
    if (u.pathname === "/kur") { if (this.o) return Response.json({ error: "exists" }, { status: 409 }); const g = await request.json(), key = macKimlik(24); this.o = { d: "wait", ad: [adTemiz(g.name) || "Player 1", null], ozet: [await ozet(key), null], tekrar: [false, false] }; await this.yaz(); await this.state.storage.setAlarm(Date.now() + BEKLE); return Response.json({ key }); }
    if (!this.o) return Response.json({ error: "this fight does not exist or is over", code: "not_found" }, { status: 404, headers: H });
    if (this.state.getWebSockets().length >= IZLEYEN + 4) return Response.json({ error: "too many viewers", code: "full" }, { status: 429, headers: H });
    const [a, b] = Object.values(new WebSocketPair()); this.state.acceptWebSocket(b); b.serializeAttachment({}); return new Response(null, { status: 101, webSocket: a });
  }
  async webSocketMessage(w, s) {
    if (typeof s !== "string" || s.length > 300) return w.close(1009, "too long"); let g; try { g = JSON.parse(s); } catch { return w.close(1007, "not json"); } if (!g || typeof g !== "object" || !this.o) return;
    const e = w.deserializeAttachment() || {}, n = Date.now(); if (n - (w.pt || 0) > 1000) { w.pt = n; w.pn = 0; } if (++w.pn > 40) return w.close(1008, "too many messages");
    if (g.t === "join") {
      if (e.k !== undefined) return; let k = 2, key; const yeni = macKimlik(24), yeniOzet = await ozet(yeni), /* özet önce: koltuk bekleme araya girmeden verilir */ o = g.key ? await ozet(String(g.key).slice(0, 60)) : null; if (o && o === this.o.ozet[0]) k = 0; else if (o && o === this.o.ozet[1]) k = 1; else if (!this.o.ozet[1] && g.watch !== true) { k = 1; key = yeni; this.o.ozet[1] = yeniOzet; this.o.ad[1] = adTemiz(g.name) || "Player 2"; await this.yaz(); }
      if (k < 2) for (const x of this.state.getWebSockets()) if (x !== w && x.deserializeAttachment()?.k === k) { x.serializeAttachment({}); x.close(4001, "opened somewhere else"); }
      w.serializeAttachment({ k }); if (k < 2) this.kopuk[k] = 0; w.send(JSON.stringify({ t: "you", k, ...(key ? { key } : {}) })); this.hepsi(this.oda()); if (this.M && !this.M.bitti) w.send(JSON.stringify(durum(this.M))); return this.dene();
    }
    if (e.k !== 0 && e.k !== 1) return; const M = this.M;
    if (g.t === "hold" && ["left", "right", "block"].includes(g.a)) { if (M && this.o.d === "play") tut(M, e.k, g.a, g.on === true); }
    else if (g.t === "act" && Object.hasOwn(HAMLE, String(g.a))) { if (M && this.o.d === "play" && !this.geri) hamle(M, e.k, g.a, (x) => this.hepsi(x)); }
    else if (g.t === "again" && this.o.d === "over") { this.o.tekrar[e.k] = true; await this.yaz(); this.hepsi(this.oda()); return this.dene(); }
  }
  async dene() { if (this.o.d === "play" || !this.bagli(0) || !this.bagli(1)) return; if (this.o.d === "over" && !(this.o.tekrar[0] && this.o.tekrar[1])) return; await this.basla(); }
  async basla() {
    this.o.d = "play"; this.o.tekrar = [false, false]; this.M = macKur(); this.kopuk = [0, 0]; await this.yaz(); await this.state.storage.setAlarm(Date.now() + BEKLE); this.hepsi(this.oda()); this.hepsi({ t: "start", in: 3 }); this.geri = Date.now() + 3000; this.son = 0; this.artik = 0; this.n = 0;
    clearInterval(this.saat); this.saat = setInterval(() => this.tik(), 33);
  }
  tik() {
    const n = Date.now(), M = this.M; if (!M || this.o.d !== "play") return clearInterval(this.saat);
    for (const k of [0, 1]) { if (this.bagli(k)) this.kopuk[k] = 0; else if (!this.kopuk[k]) { this.kopuk[k] = n; for (const a of ["left", "right", "block"]) tut(M, k, a, false); } else if (n - this.kopuk[k] > KOPUK) { M.bitti = { k: this.bagli(1 - k) ? 1 - k : -1, how: "left" }; this.hepsi({ t: "end", ...M.bitti }); return this.bitir(); } }
    if (this.geri) { if (n < this.geri) return; this.geri = 0; this.son = n; this.hepsi({ t: "go" }); }
    this.artik += Math.min(0.25, (n - this.son) / 1000); this.son = n; while (this.artik >= ADIM && !M.bitti) { adim(M, ADIM, (x) => this.hepsi(x)); this.artik -= ADIM; }
    if (M.bitti) { this.hepsi(durum(M)); return this.bitir(); } if (++this.n % 2 === 0) this.hepsi(durum(M));
  }
  bitir() { clearInterval(this.saat); this.o.d = "over"; this.o.son = this.M.bitti; this.o.tekrar = [false, false]; this.geri = 0; this.state.waitUntil(this.yaz().then(() => this.state.storage.setAlarm(Date.now() + SON))); this.hepsi(this.oda()); }
  async webSocketClose(w) { w.serializeAttachment({}); try { w.close(); } catch {} if (this.o) this.hepsi(this.oda()); }
  async webSocketError(w) { return this.webSocketClose(w); }
  async alarm() { if (this.o?.d === "play" && this.saat) return this.state.storage.setAlarm(Date.now() + 120e3); for (const w of this.state.getWebSockets()) try { w.close(4000, "closed"); } catch {} this.o = null; this.M = null; await this.state.storage.deleteAll(); }
}
/** /fight yolları uygulamadan önce karşılanır: canlı bağlantı Hono katmanından geçmez. Bu yollar değilse null. */
export async function macYol(request, env) {
  const u = new URL(request.url), y = u.pathname; if (!/^\/fight(\/|$)/.test(y)) return null; const J = (x, s = 200) => Response.json(x, { status: s, headers: H });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...H, "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" } });
  if (!env.MAC) return J({ error: "fights are not open right now", code: "temporarily_unavailable" }, 503);
  if (y === "/fight") return J({ what: "Robot Arena: two people fight live in the browser. Free, no prize.", page: "https://agichainai.com/pages/robot-arena.html", start: { method: "POST", url: u.origin + "/fight/new", body: { name: "Ada" } }, live: u.origin.replace(/^http/, "ws") + "/fight/ws/<id>", stored: "Nicknames only, for at most 30 minutes after the last fight in the room starts." });
  if (y === "/fight/new") {
    if (request.method !== "POST") return J({ error: "use POST", code: "method_not_allowed" }, 405); let g = {}; try { g = JSON.parse((await request.text()).slice(0, 500) || "{}") || {}; } catch { return J({ error: "send JSON", code: "bad_input" }, 400); }
    const ip = request.headers.get("CF-Connecting-IP") || ""; if (env.ZIYARET && ip) { const l = await (await env.ZIYARET.get(env.ZIYARET.idFromName("hepsi")).fetch("https://z/sinir", { method: "POST", body: JSON.stringify({ L: [["mac", ip, 60], ["mac-genel", null, 1500]] }) })).json(); if (!l.ok) return J({ error: "too many fights today; try again tomorrow", code: "rate_limited" }, 429); }
    const id = macKimlik(), r = await env.MAC.get(env.MAC.idFromName(id)).fetch("https://m/kur", { method: "POST", body: JSON.stringify({ name: g.name }) }); if (r.status !== 200) return J({ error: "try again", code: "temporarily_unavailable" }, 503); return J({ id, key: (await r.json()).key, link: "https://agichainai.com/pages/robot-arena.html#" + id, minutes: 30 });
  }
  const m = y.match(/^\/fight\/ws\/([a-z0-9]{12})$/); if (!m) return J({ error: "no such address", code: "not_found" }, 404); if ((request.headers.get("upgrade") || "").toLowerCase() !== "websocket") return J({ error: "connect with a WebSocket", code: "bad_input" }, 426);
  return env.MAC.get(env.MAC.idFromName(m[1])).fetch(request);
}
