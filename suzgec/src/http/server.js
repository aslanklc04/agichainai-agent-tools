// Süzgeç HTTP API for agents that do not speak MCP.
//   POST /v1/observe   {session?, tool?, resourceKey?, output, focus?, budget?} -> {content, handle, engine, rawTokens, deliveredTokens}
//   POST /v1/query     {session?, handle, op}                                 -> {content, deliveredTokens}
//   GET  /v1/ledger?session=…                                                 -> savings for this tenant/session
//   GET  /healthz
// Auth: "Authorization: Bearer <key>". Keys are stored only as SHA-256 hashes; the tenant comes from the key,
// never from the request body, so one customer cannot address another customer's handles or ledger.
import http from "node:http";
import crypto from "node:crypto";

const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");

export function createHttpServer({ suzgec, keys, maxBodyBytes = 25 * 1024 * 1024, log = () => {} }) {
  // keys: { "<sha256 of key>": { tenant, rpm } }
  const buckets = new Map();
  const allow = (tenant, rpm = 600) => {
    const now = Date.now(); const b = buckets.get(tenant) || { tokens: rpm, at: now };
    b.tokens = Math.min(rpm, b.tokens + ((now - b.at) / 60000) * rpm); b.at = now;
    if (b.tokens < 1) { buckets.set(tenant, b); return false; }
    b.tokens -= 1; buckets.set(tenant, b); return true;
  };
  const send = (res, status, body) => { res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" }); res.end(JSON.stringify(body)); };
  const readBody = (req) => new Promise((resolve, reject) => {
    let n = 0; const parts = [];
    req.on("data", (c) => { n += c.length; if (n > maxBodyBytes) { reject(Object.assign(new Error("body too large"), { status: 413 })); req.destroy(); } else parts.push(c); });
    req.on("end", () => { try { resolve(parts.length ? JSON.parse(Buffer.concat(parts).toString("utf8")) : {}); } catch { reject(Object.assign(new Error("invalid JSON"), { status: 400 })); } });
    req.on("error", reject);
  });
  const SESSION_RE = /^[A-Za-z0-9._:-]{1,128}$/;

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    try {
      if (req.method === "GET" && url.pathname === "/healthz") return send(res, 200, { ok: true });
      const m = /^Bearer\s+(\S{16,200})$/.exec(req.headers.authorization || "");
      const who = m ? keys[sha(m[1])] : null;
      if (!who) return send(res, 401, { error: "missing or invalid API key" });
      if (!allow(who.tenant, who.rpm)) return send(res, 429, { error: "rate limit" });
      const tenant = who.tenant;
      if (req.method === "GET" && url.pathname === "/v1/ledger") {
        const s = url.searchParams.get("session") || "_";
        if (!SESSION_RE.test(s)) return send(res, 400, { error: "invalid session" });
        return send(res, 200, (await suzgec.ledger(tenant, s)) || { session: s, observations: 0 });
      }
      if (req.method !== "POST") return send(res, 405, { error: "method not allowed" });
      const b = await readBody(req);
      const session = b.session == null ? "_" : String(b.session);
      if (!SESSION_RE.test(session)) return send(res, 400, { error: "invalid session" });
      if (url.pathname === "/v1/observe") {
        if (b.output === undefined) return send(res, 400, { error: "output is required" });
        const r = await suzgec.observe({ tenant, session, tool: String(b.tool || "").slice(0, 200), resourceKey: b.resourceKey ? String(b.resourceKey).slice(0, 2000) : undefined, output: b.output, focus: b.focus ? String(b.focus).slice(0, 500) : undefined, budget: b.budget });
        log({ t: tenant, path: "observe", engine: r.engine, raw: r.rawTokens, out: r.deliveredTokens });
        return send(res, 200, r);
      }
      if (url.pathname === "/v1/query") {
        const r = await suzgec.query({ tenant, session, handle: b.handle, op: b.op || {} });
        return send(res, 200, r);
      }
      return send(res, 404, { error: "not found" });
    } catch (e) {
      const status = e.status || 500;
      if (status >= 500) log({ error: String(e.stack || e).slice(0, 500) });
      return send(res, status, { error: status >= 500 ? "internal error" : e.message });
    }
  });
}

export const hashKey = sha;
