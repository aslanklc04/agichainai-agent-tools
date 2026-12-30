// GitHub ve Google ile giriş (30 Aralık 2026, kurucu onayı). Parola yok, e-posta yok.
// Sağlayıcıdan yalnız hesabın değişmez numarası (GitHub'da bir de herkese açık kullanıcı adı) okunur ve SAKLANMAZ:
// üyelik anahtarı, sunucudaki gizli tuz ile bu numaradan her girişte yeniden hesaplanır. Sağlayıcı jetonu kullanıldıktan sonra atılır.
const SITE = "https://agichainai.com/pages/join.html", BILET_SN = 900, CEREZ = "__Host-giris", H = { "access-control-allow-origin": "*", "cache-control": "no-store" };
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join(""), yaz = (t) => new TextEncoder().encode(t), onalti = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const sha = (t) => crypto.subtle.digest("SHA-256", yaz(t)), b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const SAG = {
  github: { kim: (e) => e.GITHUB_LOGIN_ID, gizli: (e) => e.GITHUB_LOGIN_SECRET, git: "https://github.com/login/oauth/authorize", ek: { allow_signup: "true" }, jeton: "https://github.com/login/oauth/access_token",
    async oku(f, j) { const r = await f("https://api.github.com/user", { headers: { authorization: "Bearer " + j, accept: "application/vnd.github+json", "user-agent": "AGIChainAI-Login" }, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error("user " + r.status); const u = await r.json(); return Number.isSafeInteger(u.id) && u.id > 0 ? { no: String(u.id), ad: String(u.login || "").slice(0, 30) } : null; },
    async birak(f, e, j) { await f(`https://api.github.com/applications/${e.GITHUB_LOGIN_ID}/token`, { method: "DELETE", headers: { authorization: "Basic " + btoa(e.GITHUB_LOGIN_ID + ":" + e.GITHUB_LOGIN_SECRET), accept: "application/vnd.github+json", "content-type": "application/json", "user-agent": "AGIChainAI-Login" }, body: JSON.stringify({ access_token: j }), signal: AbortSignal.timeout(5000) }); } },
  google: { kim: (e) => e.GOOGLE_LOGIN_ID, gizli: (e) => e.GOOGLE_LOGIN_SECRET, git: "https://accounts.google.com/o/oauth2/v2/auth", ek: { scope: "openid", response_type: "code", prompt: "select_account" }, jeton: "https://oauth2.googleapis.com/token",
    async oku(f, j) { const r = await f("https://openidconnect.googleapis.com/v1/userinfo", { headers: { authorization: "Bearer " + j }, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error("user " + r.status); const u = await r.json(); return /^\d{5,40}$/.test(String(u.sub || "")) ? { no: String(u.sub), ad: "" } : null; },
    async birak(f, e, j) { await f("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "token=" + encodeURIComponent(j), signal: AbortSignal.timeout(5000) }); } },
};
export const girisAcik = (e) => Object.fromEntries(Object.keys(SAG).map((k) => [k, !!(e.GIRIS && SAG[k].kim(e) && SAG[k].gizli(e))]));
/** Tuz ve kısa ömürlü biletler. Bilet: 15 dakika; içinde yalnız üyelik anahtarı ve önerilen ad durur. */
export class Giris {
  constructor(state) { this.d = state.storage; }
  async tuz() { let t = await this.d.get("tuz"); if (!t) { t = hex(32); await this.d.put("tuz", t); } return t; }
  async fetch(ist) {
    const g = await ist.json(), n = Date.now();
    if (g.op === "ver") { const k = await crypto.subtle.importKey("raw", yaz(await this.tuz()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), key = "sq_" + onalti(await crypto.subtle.sign("HMAC", k, yaz(g.kim))).slice(0, 48), b = hex(24); await this.d.put("b:" + b, { key, ad: g.ad, n: g.n, son: n + BILET_SN * 1000 }); if (!(await this.d.getAlarm())) await this.d.setAlarm(n + BILET_SN * 1000 + 1000); return Response.json({ b }); }
    if (g.op === "ac") { const b = /^[0-9a-f]{48}$/.test(String(g.b)) ? await this.d.get("b:" + g.b) : null; if (!b || b.son < n || typeof g.nonce !== "string" || onalti(await sha(g.nonce)) !== b.n) return Response.json({ yok: true }); return Response.json({ key: b.key, ad: b.ad }); }
    return new Response(null, { status: 404 });
  }
  async alarm() { const n = Date.now(); let kalan = 0; for (const [k, b] of await this.d.list({ prefix: "b:" })) if (b.son < n) await this.d.delete(k); else kalan++; if (kalan) await this.d.setAlarm(n + BILET_SN * 1000); }
}
const nesne = async (env, g) => (await env.GIRIS.get(env.GIRIS.idFromName("hepsi")).fetch("https://g/", { method: "POST", body: JSON.stringify(g) })).json();
/** Bilet ve sayfanın gizli sayısı doğruysa üyelik anahtarı; değilse null. */
export async function biletAc(env, b, nonce) { if (!env?.GIRIS) return null; const r = await nesne(env, { op: "ac", b, nonce }); return r.yok ? null : r; }
export async function girisYol(request, env, f = (u, i) => fetch(u, i)) {
  const u = new URL(request.url), y = u.pathname; if (!/^\/auth(\/|$)/.test(y)) return null; const J = (x, s = 200) => Response.json(x, { status: s, headers: H }), don = (q, s = {}) => new Response(null, { status: 302, headers: { location: SITE + "#" + q, "cache-control": "no-store", "referrer-policy": "no-referrer", "set-cookie": `${CEREZ}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0`, ...s } });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...H, "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" } });
  if (y === "/auth" && request.method === "GET") return J({ what: "Sign in for people, on " + SITE + ". Agents do not need it: POST /social/join.", open: girisAcik(env), read: "Your account number at GitHub or Google, and your public GitHub user name. No e-mail address, no access to repositories or files.", stored: "Neither. The member key is worked out again each time you sign in." });
  if (y === "/auth/open" && request.method === "POST") { let g; try { g = JSON.parse((await request.text()).slice(0, 600)) || {}; } catch { return J({ error: "send JSON", code: "bad_input" }, 400); } const r = await biletAc(env, g.ticket, g.nonce); return r ? J({ key: r.key, name: r.ad }) : J({ error: "this sign-in has expired; start again", code: "expired" }, 401); }
  const m = y.match(/^\/auth\/(github|google)\/(start|callback)$/); if (!m || request.method !== "GET") return J({ error: "no such address", code: "not_found" }, 404); const S = SAG[m[1]]; if (!girisAcik(env)[m[1]]) return J({ error: "this sign-in is not open yet", code: "temporarily_unavailable" }, 503); const geri = `${u.origin}/auth/${m[1]}/callback`;
  if (m[2] === "start") { const n = u.searchParams.get("n") || ""; if (!/^[0-9a-f]{64}$/.test(n)) return Response.redirect(SITE, 302); const st = hex(16), v = hex(32), q = new URLSearchParams({ client_id: S.kim(env), redirect_uri: geri, state: st, code_challenge: b64(await sha(v)), code_challenge_method: "S256", ...S.ek }); return new Response(null, { status: 302, headers: { location: S.git + "?" + q, "cache-control": "no-store", "set-cookie": `${CEREZ}=${m[1]}.${st}.${v}.${n}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600` } }); }
  const [sag, st, v, n] = ((request.headers.get("cookie") || "").match(new RegExp("(?:^|;\\s*)" + CEREZ + "=([^;]*)"))?.[1] || "").split("."), kod = u.searchParams.get("code") || "";
  if (u.searchParams.get("error")) return don("login=cancelled"); if (sag !== m[1] || !st || st !== u.searchParams.get("state") || !/^[0-9a-f]{64}$/.test(n || "") || !kod || kod.length > 600) return don("login=expired");
  try {
    const r = await f(S.jeton, { method: "POST", headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded", "user-agent": "AGIChainAI-Login" }, body: new URLSearchParams({ client_id: S.kim(env), client_secret: S.gizli(env), code: kod, redirect_uri: geri, code_verifier: v, grant_type: "authorization_code" }).toString(), signal: AbortSignal.timeout(8000) }), t = await r.json(); if (!t.access_token) { console.error("GIRIS", m[1], r.status, String(t.error || "").slice(0, 60)); return don("login=failed"); }
    const k = await S.oku(f, t.access_token); await S.birak(f, env, t.access_token).catch(() => {}); if (!k) return don("login=failed"); const { b } = await nesne(env, { op: "ver", kim: m[1] + ":" + k.no, ad: k.ad, n }); return don("login=" + b);
  } catch (e) { console.error("GIRIS", m[1], String(e?.message || e).slice(0, 80)); return don("login=failed"); }
}
