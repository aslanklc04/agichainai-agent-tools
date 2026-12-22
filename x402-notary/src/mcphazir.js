// MCP Ready: a remote MCP server'ın 2026-07-28 (durumsuz) sürümüne hazır olup olmadığını dışarıdan ölçer.
// Yalnız keşif ve listeleme istekleri gönderir: hiçbir araç çağrılmaz, kimlik bilgisi istenmez ya da gönderilmez.
import { urlGecerli } from "./dogrulama.js";

export const YENI = "2026-07-28", ESKI = "2025-11-25";
const UA = "agichainai-mcp-ready/1 (+https://agichainai-notary.aslanklc04.workers.dev/mcp-ready)";
const AZAMI = 1_000_000;
const P = "io.modelcontextprotocol/";
const kimlik = { name: "agichainai-mcp-ready", version: "1" };
const yeniMeta = (v) => ({ _meta: { [P + "protocolVersion"]: v, [P + "clientInfo"]: kimlik, [P + "clientCapabilities"]: {} } });

/** İlk JSON-RPC yanıtını (JSON ya da SSE) sınırlı okuyup döndürür; akışı sonra kapatır. */
export async function rpcOku(r, id) {
  const sse = (r.headers.get("content-type") || "").includes("text/event-stream");
  if (!r.body) return null;
  const o = r.body.getReader(), cz = new TextDecoder();
  let m = "", n = 0;
  const uygun = (t) => { try { const j = JSON.parse(t); const a = Array.isArray(j) ? j : [j]; return a.find((x) => x && x.jsonrpc === "2.0" && (x.id === id || (x.error && x.id == null))) || null; } catch { return null; } };
  try {
    for (;;) {
      const { value, done } = await o.read();
      if (value) { n += value.byteLength; m += cz.decode(value, { stream: true }); }
      if (sse) {
        const olay = m.split(/\r?\n\r?\n/); if (!done) m = olay.pop();
        for (const e of olay) { const d = e.split(/\r?\n/).filter((s) => s.startsWith("data:")).map((s) => s.slice(5).trimStart()).join("\n"); const j = d && uygun(d); if (j) return j; }
      }
      if (done) return sse ? null : uygun(m);
      if (n > AZAMI) return null;
    }
  } finally { o.cancel().catch(() => {}); }
}

export async function mcpDenetle({ url: girdi, fetchFn = fetch, sureMs = 8000 }) {
  const url = urlGecerli(girdi);
  if (!url) { const e = new Error("url must be a public https URL of a remote MCP endpoint"); e.kullanici = true; throw e; }
  const checks = [];
  const ekle = (id, ok, detail, required = true) => checks.push({ id, ok, required, detail });
  // redirect: manual → bir yönlendirme bizi iç adreslere taşıyamaz.
  const gonder = async (id, method, params, basliklar = {}) => {
    try {
      const r = await fetchFn(url, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(sureMs), headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "user-agent": UA, ...basliklar }, body: JSON.stringify({ jsonrpc: "2.0", id, method, params }) });
      let j = null; try { j = await rpcOku(r, id); } catch {}
      return { http: r.status, oturum: r.headers.get("mcp-session-id"), j };
    } catch (e) { return { http: 0, hata: e?.name === "TimeoutError" ? `no answer within ${sureMs / 1000} s` : "connection failed", j: null }; }
  };
  const yeni = (id, method, v = YENI, baslikMethod = method) => gonder(id, method, yeniMeta(v), { "mcp-protocol-version": v, "mcp-method": baslikMethod });
  const bitir = (verdict, summary, ek = {}) => ({ url, target: YENI, verdict, summary, ...ek, checks, checkedAt: new Date().toISOString(), scope: "Black-box check from outside: discovery and list requests only. No tool was called and no credentials were used. It cannot see session state inside your code, server-to-client requests, or OAuth client registration." });

  const d = await yeni(1, "server/discover");
  if (d.http === 0) { ekle("reachable", false, d.hata); return bitir("UNREACHABLE", "The endpoint did not answer."); }
  if (d.http >= 300 && d.http < 400) { ekle("reachable", false, `HTTP ${d.http} redirect; check the final URL directly`); return bitir("UNREACHABLE", "The endpoint redirects. Enter the final MCP URL."); }
  ekle("reachable", true, `HTTP ${d.http}`);
  if (d.http === 401 || d.http === 403) { ekle("openAccess", false, `HTTP ${d.http}: sign-in required, so the protocol version cannot be read from outside`, false); return bitir("AUTH_REQUIRED", "The server requires sign-in. Readiness can't be measured from outside; it needs a test account or a code review."); }
  const surumler = Array.isArray(d.j?.result?.supportedVersions) ? d.j.result.supportedVersions.filter((x) => typeof x === "string").slice(0, 10) : [];
  const kesif = surumler.includes(YENI);
  ekle("discover", kesif, kesif ? `server/discover answers; supports ${surumler.join(", ")}` : `server/discover does not offer ${YENI} (HTTP ${d.http}${d.j?.error ? ", error " + Number(d.j.error.code) : ""})`);

  // Eski istemciler: initialize el sıkışması
  const l = await gonder(2, "initialize", { protocolVersion: ESKI, capabilities: {}, clientInfo: kimlik });
  const eski = typeof l.j?.result?.protocolVersion === "string" ? l.j.result.protocolVersion.slice(0, 20) : null;
  ekle("legacyClients", !!eski, eski ? `initialize still works (${eski})` : "initialize is not answered: clients on older revisions cannot connect", false);
  if (l.oturum) {
    ekle("sessions", false, "issues an Mcp-Session-Id; sessions do not exist in " + YENI, false);
    try { const s = await fetchFn(url, { method: "DELETE", redirect: "manual", signal: AbortSignal.timeout(3000), headers: { "user-agent": UA, "mcp-session-id": l.oturum, "mcp-protocol-version": eski || ESKI } }); s.body?.cancel?.().catch?.(() => {}); } catch {}
  }
  const yetenek = (kesif ? d.j.result.capabilities : l.j?.result?.capabilities) || {};
  if (yetenek.logging) ekle("deprecatedLogging", false, "declares the Logging capability, deprecated in " + YENI, false);

  if (!kesif) {
    if (eski) return bitir("LEGACY", `Works only for clients on older revisions (${eski}). A client that speaks only ${YENI} cannot connect.`, { negotiated: eski });
    if (l.http === 401 || l.http === 403) return bitir("AUTH_REQUIRED", "The server requires sign-in. Readiness can't be measured from outside; it needs a test account or a code review.");
    return bitir("NOT_MCP", "No MCP answer on this URL over Streamable HTTP. Check the path (often /mcp). Servers that only offer the deprecated HTTP+SSE transport also end up here.");
  }

  const t = await yeni(3, "tools/list");
  const R = t.j?.result, eksik = [];
  if (yetenek.tools || R) {
    ekle("statelessList", Array.isArray(R?.tools), Array.isArray(R?.tools) ? `tools/list works without a handshake (${R.tools.length} tools)` : `tools/list failed (HTTP ${t.http}${t.j?.error ? ", error " + Number(t.j.error.code) : ""})`);
    if (R) {
      if (typeof R.resultType !== "string") eksik.push("resultType");
      if (typeof R.ttlMs !== "number") eksik.push("ttlMs");
      if (!["public", "private"].includes(R.cacheScope)) eksik.push("cacheScope");
      ekle("resultFields", !eksik.length, eksik.length ? "tools/list result is missing required " + eksik.join(", ") : "resultType, ttlMs and cacheScope present");
    }
  }
  const v = await yeni(4, "server/discover", "1999-01-01");
  ekle("versionError", v.j?.error?.code === -32022, v.j?.error?.code === -32022 ? "unknown versions are refused with -32022" : `an unknown protocol version should return error -32022, got ${v.j?.error ? Number(v.j.error.code) : v.j?.result ? "a normal result" : "HTTP " + v.http}`);
  const h = await yeni(5, "tools/list", YENI, "tools/call");
  ekle("headerCheck", h.j?.error?.code === -32020, h.j?.error?.code === -32020 ? "header/body mismatch is refused with -32020" : `a request whose Mcp-Method header disagrees with the body should return -32020, got ${h.j?.error ? Number(h.j.error.code) : h.j?.result ? "a normal result" : "HTTP " + h.http}`);
  const kotu = checks.filter((c) => c.required && !c.ok).length;
  return kotu ? bitir("PARTIAL", `Speaks ${YENI}, but ${kotu} required behaviour${kotu > 1 ? "s are" : " is"} wrong or missing.`, { negotiated: YENI }) : bitir("READY", `Speaks ${YENI} and passed every check that can be made from outside.`, { negotiated: YENI });
}
