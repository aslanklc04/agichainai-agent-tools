// MCP hazırlık taraması: resmi kayıt defterindeki, alan adı doğrulanmış (com.firma/…) uzak sunucular.
// Firma başına tek adres; yalnız keşif/listeleme istekleri (mcpDenetle). Araç çağrılmaz.
import { mcpDenetle } from "../x402-notary/src/mcphazir.js";
import { urlGecerli } from "../x402-notary/src/dogrulama.js";
const AZAMI = Number(process.env.AZAMI || 500), B = "https://registry.modelcontextprotocol.io/v0/servers";
const barindirma = /(workers\.dev|vercel\.app|run\.app|onrender\.com|railway\.app|fly\.dev|netlify\.app|herokuapp\.com|azurewebsites\.net|smithery\.ai|run\.tools|github\.io|pages\.dev|ngrok|amazonaws\.com|hf\.space|replit\.|mcp\.run|pipedream|apify)/i;
const M = new Map(); let cursor = "", sayfa = 0, toplam = 0;
const son = Date.now() + 9 * 60e3;
while (sayfa < 1200 && Date.now() < son) {
  const r = await fetch(`${B}?limit=100&version=latest${cursor ? "&cursor=" + encodeURIComponent(cursor) : ""}`, { signal: AbortSignal.timeout(20000) }).catch(() => null);
  if (!r?.ok) { if (r?.status === 429) { await new Promise((s) => setTimeout(s, 5000)); sayfa++; continue; } console.log("registry stop", r?.status); break; }
  const j = await r.json(); sayfa++;
  for (const x of j.servers || []) {
    toplam++; const s = x.server || x, ns = String(s.name || "").split("/")[0];
    if (!ns || /^(io\.github|io\.gitlab|ai\.smithery|dev\.workers|app\.vercel)/.test(ns)) continue;
    const u = (s.remotes || []).filter((q) => q.type === "streamable-http").map((q) => urlGecerli(q.url)).find((q) => q && !q.includes("{") && !barindirma.test(q));
    if (u && !M.has(ns)) M.set(ns, { ns, u, d: String(s.description || "").slice(0, 110), w: s.websiteUrl || "" });
  }
  cursor = j.metadata?.nextCursor || j.metadata?.next_cursor || ""; if (!cursor) break;
}
console.log(`registry pages=${sayfa} entries=${toplam} companyDomains=${M.size} complete=${!cursor}`);
// Bilinen firmalar önce: Tranco ilk 1 milyon sırası (alan adının kendisi ya da üst alanı).
const T = new Map();
try {
  const { execSync } = await import("node:child_process"), { readFileSync } = await import("node:fs");
  execSync("curl -sSfL -o /tmp/t.zip https://tranco-list.eu/top-1m.csv.zip && unzip -oq /tmp/t.zip -d /tmp/tr", { timeout: 90000 });
  for (const l of readFileSync("/tmp/tr/top-1m.csv", "utf8").split(/\r?\n/)) { const [r, d] = l.split(","); if (d) T.set(d, +r); }
} catch (e) { console.log("tranco unavailable: " + e.message.slice(0, 120)); }
const sira = (u) => { const p = new URL(u).hostname.split("."); for (let i = 0; i < p.length - 1; i++) { const r = T.get(p.slice(i).join(".")); if (r) return r; } return null; };
for (const x of M.values()) x.r = sira(x.u);
console.log(`ranked=${[...M.values()].filter((x) => x.r).length} trancoSize=${T.size}`);
// Alfabetik yanlılık olmasın: sabit karma ile karıştır.
const k = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const L = [...M.values()].filter((x) => !T.size || x.r).sort((a, b) => (a.r || 0) - (b.r || 0) || k(a.ns) - k(b.ns)).slice(0, AZAMI), S = {}, out = [];
let i = 0; await Promise.all(Array.from({ length: 25 }, async () => { while (i < L.length) { const x = L[i++]; try { const r = await mcpDenetle({ url: x.u, sureMs: 7000 }); S[r.verdict] = (S[r.verdict] || 0) + 1; if (["LEGACY", "PARTIAL"].includes(r.verdict)) out.push({ ...x, v: r.verdict, n: r.negotiated, s: r.checks.some((c) => c.id === "sessions") ? 1 : 0, l: r.checks.some((c) => c.id === "deprecatedLogging") ? 1 : 0, f: r.checks.filter((c) => c.required && !c.ok).map((c) => c.id).join("+") }); } catch { S.ERR = (S.ERR || 0) + 1; } } }));
console.log("OZET " + JSON.stringify({ scanned: L.length, ...S }));
for (const x of out.sort((a, b) => (a.r || 9e9) - (b.r || 9e9))) console.log("SATIR " + JSON.stringify(x));
