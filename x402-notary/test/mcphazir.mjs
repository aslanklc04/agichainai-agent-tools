// Resmi yeni SDK (v2) ve eski SDK (v1) ile yazılmış gerçek sunuculara karşı tarama.
import assert from "node:assert";
import { mcpDenetle } from "../src/mcphazir.js";
const { McpServer: S2, createMcpHandler } = await import(process.env.SDK2 + "/node_modules/@modelcontextprotocol/server/dist/index.mjs");
const { McpServer: S1 } = await import("@modelcontextprotocol/sdk/server/mcp.js");
const { WebStandardStreamableHTTPServerTransport: T1 } = await import("@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js");
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };
const u = "https://mcp.example.com/mcp"; let cagri = [];
const f = (h) => async (a, i) => { cagri.push(i.method + " " + (i.body ? JSON.parse(i.body).method : "")); assert.equal(i.redirect, "manual"); return h(new Request(a, { ...i, signal: undefined })); };
const id = (r, x) => r.checks.find((c) => c.id === x);

const h2 = createMcpHandler(() => { const s = new S2({ name: "t", version: "1" }, { capabilities: { tools: {} } }); s.registerTool("e", { description: "e" }, async () => { throw new Error("tool must not be called"); }); return s; });
let r = await mcpDenetle({ url: u, fetchFn: f((q) => h2.fetch(q)) });
assert.equal(r.verdict, "READY", JSON.stringify(r.checks)); assert.ok(id(r, "legacyClients").ok); ok("official v2 server → READY, older clients still work");

const eskiSunucu = (oturum) => { let t; return async (q) => { if (!t || !oturum) { t = new T1({ sessionIdGenerator: oturum ? () => "s1" : undefined }); const s = new S1({ name: "o", version: "1" }, { capabilities: { logging: {} } }); s.tool("e", async () => ({ content: [] })); await s.connect(t); } return t.handleRequest(q); }; };
r = await mcpDenetle({ url: u, fetchFn: f(eskiSunucu(true)) });
assert.equal(r.verdict, "LEGACY", JSON.stringify(r)); assert.ok(id(r, "sessions")); assert.ok(id(r, "deprecatedLogging")); ok("official v1 server with sessions → LEGACY, session and logging noted");
r = await mcpDenetle({ url: u, fetchFn: f(eskiSunucu(false)) }); assert.equal(r.verdict, "LEGACY"); assert.ok(!id(r, "sessions")); ok("v1 stateless server → LEGACY");
assert.ok(!cagri.some((x) => /tools\/call/.test(x))); ok("no tool was ever called");

const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
r = await mcpDenetle({ url: u, fetchFn: async (a, i) => { const b = i.body ? JSON.parse(i.body) : {}; return J({ jsonrpc: "2.0", id: b.id, result: { supportedVersions: ["2026-07-28"], capabilities: { tools: {} }, tools: [] } }); } });
assert.equal(r.verdict, "PARTIAL"); assert.match(id(r, "resultFields").detail, /resultType, ttlMs, cacheScope/); assert.equal(id(r, "versionError").ok, false); ok("blind echo server → PARTIAL, not READY");
for (const [ad, y, b] of [["401", () => J({}, 401), "AUTH_REQUIRED"], ["html", () => new Response("<html>"), "NOT_MCP"], ["redirect", () => new Response(null, { status: 302, headers: { location: "http://169.254.169.254/" } }), "UNREACHABLE"], ["network error", () => { throw new TypeError("x"); }, "UNREACHABLE"], ["null/array json", () => J([null]), "NOT_MCP"], ["endless body", () => new Response(new ReadableStream({ pull(c) { c.enqueue(new Uint8Array(200000)); } }), { headers: { "content-type": "application/json" } }), "NOT_MCP"]]) { const x = await mcpDenetle({ url: u, fetchFn: async () => y() }); assert.equal(x.verdict, b, ad); }
ok("auth, HTML, redirect, network error, odd JSON and endless body handled");
for (const k of ["http://a.com", "https://localhost/x", "https://10.0.0.1/", "", null]) await assert.rejects(() => mcpDenetle({ url: k, fetchFn: async () => assert.fail("fetched") }), (e) => e.kullanici);
ok("private and non-https URLs refused before any request");
console.log(`mcphazir: ${n}/7`);
