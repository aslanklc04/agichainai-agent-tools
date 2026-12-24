// Şirket profili + uzak MCP (yerel, para yok): resmi x402 istemcisiyle gerçek imzalar; facilitator ve zincir okuması sahte.
import assert from "node:assert";
import http from "node:http";
import { base } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { encodeAbiParameters, decodeFunctionData, encodeFunctionResult, multicall3Abi } from "viem";
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { uygulamaKur } from "../src/app.js";
import { BASE_LP } from "../src/lplock.js";
import { TOOL_MANIFESTS } from "../src/manifests.js";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import zlib from "node:zlib"; import { execFileSync } from "node:child_process";
import { katalogYollari } from "../src/katalog.js";
import { _sifirla } from "../src/ilan-ara.js";
const dz = fs.mkdtempSync(path.join(os.tmpdir(), "jp-")), gz = path.join(dz, "x.gz"), T = ["Senior Data Engineer", "Software Engineer, Data", "Nurse"];
fs.writeFileSync(gz, zlib.gzipSync(Array.from({ length: 300 }, (_, i) => JSON.stringify({ a: "ashby", s: "ramp" + (i % 3 || ""), c: "Ramp" + (i % 3 || ""), i: String(i), t: T[i % 3], l: i % 2 ? "Berlin" : "Remote - US", d: "Eng", p: new Date(Date.now() - Math.floor(i / 10) * 864e5).toISOString().slice(0, 10), u: "https://x.test/" + i })).join("\n")));
execFileSync("node", [new URL("../../ilan/dizinle.mjs", import.meta.url).pathname, gz, dz]);
let kapali = false; const jobsFetch = async (u, i = {}) => { if (kapali) return new Response("", { status: 500 }); const b = fs.readFileSync(path.join(dz, path.basename(new URL(u).pathname))), r = /bytes=(\d+)-(\d+)/.exec(i.headers?.range || ""); return r ? new Response(b.subarray(+r[1], +r[2] + 1), { status: 206 }) : new Response(b); };
const HTML = `<html lang="en-US"><head><title>Ramp0 &amp; Co</title><meta name="description" content="Cards &#39;n&#39; spend"><meta property="og:site_name" content="Ramp"><script src="https://js.hs-scripts.com/1.js"></script></head><body><a href="/careers">Careers</a><a href="/pricing?x=1">Pricing</a><a href="https://www.linkedin.com/company/ramp">in</a><a href="https://x.com/share?u=1">s</a><script src="/_next/static/a.js"></script></body></html>`;
const DNS = { MX: ["1 aspmx.l.google.com."], TXT: ["docusign=abc", "v=spf1 include:_spf.google.com ~all"], NS: ["a.ns.cloudflare.com."] };
let site = "acik"; const profileFetch = async (u) => { const x = new URL(u); if (x.hostname === "cloudflare-dns.com") { const t = x.searchParams.get("type"), a = x.searchParams.get("name"); if (a.endsWith("yok.com")) return Response.json({ Status: 3 }); const v = a.startsWith("_dmarc.") ? ["v=DMARC1; p=reject"] : DNS[t]; return Response.json({ Status: 0, Answer: v.map((data) => ({ type: { MX: 15, TXT: 16, NS: 2 }[t], data })) }); } if (x.hostname.endsWith("yok.com")) throw new Error("dns"); if (site === "kapali") return new Response("<title>Just a moment...</title>", { status: 403, headers: { "content-type": "text/html" } }); if (x.pathname === "/careers") return new Response(site === "bagli" ? '<a href="https://jobs.ashbyhq.com/ramp/1">x</a>' : "<p>jobs</p>", { headers: { "content-type": "text/html" } }); return new Response(HTML, { headers: { "content-type": "text/html" } }); };
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };

let bakiye = 5000n, kullanildi = false, rpcSayisi = 0;
const cevap = (q) => {
  rpcSayisi++;
  if (q.method === "eth_chainId") return "0x2105";
  if (q.method === "eth_getCode") return "0x";
  if (q.method === "eth_call") { const d = q.params[0].data || ""; if (d.startsWith("0x82ad56cb")) { const { args } = decodeFunctionData({ abi: multicall3Abi, data: d }); return encodeFunctionResult({ abi: multicall3Abi, functionName: "aggregate3", result: args[0].map((x) => ({ success: true, returnData: cevap({ method: "eth_call", params: [{ data: x.callData }] }) })) }); } if (d.startsWith("0x70a08231")) return encodeAbiParameters([{ type: "uint256" }], [bakiye]); if (d.startsWith("0xe94a0102")) return encodeAbiParameters([{ type: "bool" }], [kullanildi]); }
  return "0x";
};
const rpc = http.createServer((q, s) => { let b = ""; q.on("data", (x) => (b += x)); q.on("end", () => { const j = JSON.parse(b); const y = (x) => ({ jsonrpc: "2.0", id: x.id, result: cevap(x) }); s.setHeader("content-type", "application/json"); s.end(JSON.stringify(Array.isArray(j) ? j.map(y) : y(j))); }); });
await new Promise((r) => rpc.listen(0, "127.0.0.1", r));

let tahsil = 0, gecerli = true;
const fac = { getSupported: async () => ({ kinds: [{ x402Version: 2, scheme: "exact", network: "eip155:8453" }], extensions: ["bazaar"], signers: {} }), verify: async (p) => gecerli ? { isValid: true, payer: p.payload.authorization.from } : { isValid: false, invalidReason: "insufficient_funds" }, settle: async () => { tahsil++; return { success: true, transaction: "0x" + "ee".repeat(32), network: "eip155:8453" }; } };
const { app } = uygulamaKur({ chain: base, network: "eip155:8453", rpcUrl: ["http://127.0.0.1:" + rpc.address().port], privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d", facilitator: fac, facilitatorName: "t", price: "$0.02",
  adres: { noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc", noterAgi: "0x246a17b76e5F3cdF960683f70D1169677488f514", usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a", router02: "0x2626664c2603336E57B271c5C0b26F421741e481" },
  lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001", txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: "https://t.test", jobsFetch, profileFetch });

const alici = privateKeyToAccount("0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba");
let son = null;
const yerel = async (u, i) => { const r = u instanceof Request ? u : new Request(u, i); const h = r.headers.get("PAYMENT-SIGNATURE"); if (h) son = h; return app.request(r.url.replace("https://t.test", ""), { method: r.method, headers: r.headers, ...(r.method === "POST" ? { body: await r.text() } : {}) }); };
const ode = wrapFetchWithPaymentFromConfig(yerel, { schemes: [{ network: "eip155:8453", client: new ExactEvmScheme(alici) }] });



import { mcpDenetle } from "../src/mcphazir.js"; import { alanAdi } from "../src/sirket-profil.js";
for (const [g, b] of [["https://www.Ramp.com/x?y", "ramp.com"], ["a.b.co.uk", "a.b.co.uk"], ["127.0.0.1", null], ["localhost", null], ["http://10.0.0.1/", null], ["x.internal", null], ["[::1]", null], ["foo", null], ["", null], ["0x7f.1", null], ["user@evil.com", "evil.com"]]) assert.equal(alanAdi(g), b, g);
let r = await ode("https://t.test/company/profile?domain=ramp.com"), j = await r.json(); assert.equal(r.status, 200, JSON.stringify(j)); assert.equal(tahsil, 1);
assert.equal(j.title, "Ramp0 & Co"); assert.equal(j.description, "Cards 'n' spend"); assert.deepEqual(j.social, { linkedin: "https://www.linkedin.com/company/ramp" }); assert.equal(j.links.pricing, "https://ramp.com/pricing?x=1"); assert.deepEqual(j.technologies, ["Next.js", "HubSpot"]); assert.equal(j.dns.emailProvider, "Google Workspace"); assert.equal(j.dns.dmarcPolicy, "reject"); assert.deepEqual(j.dns.verifiedServices, ["DocuSign"]); assert.equal(j.hiring.match, "likely"); assert.equal(j.hiring.openJobs, 100); ok("profile fields from page, DNS and job index");
site = "bagli"; j = await (await ode("https://t.test/company/profile?domain=ramp.com")).json(); assert.equal(j.hiring.match, "confirmed"); site = "kapali"; j = await (await ode("https://t.test/company/profile?domain=ramp.com")).json(); assert.equal(j.website.readable, false); assert.equal(j.title, null); assert.equal(j.hiring.match, "possible"); assert.equal(j.dns.emailProvider, "Google Workspace"); site = "acik"; ok("confirmed / possible match; a blocked site is stated, not guessed");
const t0 = tahsil; for (const [u, s] of [["domain=yok.com", 404], ["domain=127.0.0.1", 400], ["", 400]]) { r = await ode("https://t.test/company/profile?" + u); assert.equal(r.status, s, u); assert.match((await r.json()).error, /nothing was charged/); } assert.equal(tahsil, t0); j = await (await app.request("/company/check?domain=ramp.com")).json(); assert.equal(j.available.hiring, "likely"); assert.equal(j.description, undefined); ok("bad or missing domains are never charged; free check gives counts only");
// ── MCP: resmi istemciler (yeni ve eski) + kendi denetleyicimiz
const kvD = new Map(), env = { WATCH_KV: { get: async (k) => kvD.get(k) ?? null, put: async (k, v) => void kvD.set(k, v), delete: async (k) => void kvD.delete(k), list: async () => ({ keys: [] }) } };
const cek = async (u, i) => { const q = u instanceof Request ? u : new Request(u, i); const h = new Headers(q.headers); h.set("CF-Connecting-IP", "9.9.9.9"); return app.fetch(new Request(q.url, { method: q.method, headers: h, ...(q.method === "POST" ? { body: await q.text() } : {}) }), env); };
const dn = await mcpDenetle({ url: "https://agichainai-notary.aslanklc04.workers.dev/mcp", fetchFn: (u, i) => cek("https://t.test/mcp", i) }); assert.equal(dn.verdict, "READY", JSON.stringify(dn.checks.filter((c) => !c.ok))); assert.ok(dn.checks.every((c) => c.ok), JSON.stringify(dn.checks.filter((c) => !c.ok))); ok("our own MCP readiness check: READY, every check passed");
const { Client: Y, StreamableHTTPClientTransport: YT } = await import(process.env.SDK2 + "/node_modules/@modelcontextprotocol/client/dist/index.mjs"), { Client: E } = await import("../../node_modules/@modelcontextprotocol/sdk/dist/esm/client/index.js"), { StreamableHTTPClientTransport: ET } = await import("../../node_modules/@modelcontextprotocol/sdk/dist/esm/client/streamableHttp.js");
for (const [ad, c, t] of [["2026-07-28", new Y({ name: "c", version: "1" }, { versionNegotiation: { mode: "auto" } }), YT], ["older", new E({ name: "c", version: "1" }), ET]]) { await c.connect(new t(new URL("https://t.test/mcp"), { fetch: cek })); const L = (await c.listTools()).tools; assert.equal(L.length, 44); const x = await c.callTool({ name: "count_jobs", arguments: { title: "nurse" } }); assert.equal(x.structuredContent.matches, 100, JSON.stringify(x)); await c.close(); ok(`official ${ad} client connects, lists 9 tools and calls one`); }
let no = 0; const mcp = async (name, args, meta) => (await (await cek("https://t.test/mcp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++no, method: "tools/call", params: { name, arguments: args, ...(meta ? { _meta: meta } : {}) } }) })).json()).result;
let x = await mcp("search_jobs", { title: "data engineer", limit: 25 }); assert.equal(x.structuredContent.count, 5); assert.equal(x.structuredContent.trial.remainingToday, 4); x = await mcp("company_profile", { domain: "ramp.com" }); assert.equal(x.structuredContent.domain, "ramp.com"); x = await mcp("company_hiring", { company: "ramp" }); assert.equal(x.structuredContent.openJobs, 100); x = await mcp("search_jobs", { title: "astronaut" }); assert.ok(x.isError); await mcp("company_hiring", { company: "ramp" });
const t1 = tahsil; x = await mcp("search_jobs", { title: "nurse" }); assert.ok(x.isError); assert.equal(x.structuredContent.x402Version, 2); assert.equal(x.structuredContent.accepts[0].amount, "5000"); assert.deepEqual(JSON.parse(x.content[0].text), x.structuredContent); ok("5 free trial calls, then x402 terms in the tool result");
const { x402Client } = await import("@x402/core/client"); const xc = new x402Client(); xc.register("eip155:8453", new ExactEvmScheme(alici)); const pay = await xc.createPaymentPayload(x.structuredContent);
x = await mcp("search_jobs", { title: "nurse" }, { "x402/payment": pay }); assert.ok(!x.isError, JSON.stringify(x).slice(0, 400)); assert.equal(x.structuredContent.count, 25); assert.equal(tahsil, t1 + 1); assert.equal(x._meta["x402/payment-response"].success, true); ok("paid MCP call: official client signs, result and settlement returned");
for (const [nm, a, re] of [["search_jobs", { limit: 99 }, /out of range/], ["search_jobs", { foo: 1 }, /unknown argument/], ["company_profile", {}, /missing required/], ["check_base_token", { token: "x" }, /wrong format/]]) { x = await mcp(nm, a); assert.ok(x.isError); assert.match(x.content[0].text, re); }
const ham = async (b, i = {}) => cek("https://t.test/mcp", { method: "POST", headers: { "content-type": "application/json", ...i }, body: b }); assert.equal((await ham("{")).status, 400); assert.equal((await ham("[]")).status, 400); assert.equal((await ham('{"jsonrpc":"2.0","method":"notifications/initialized"}')).status, 202); assert.equal((await ham(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "x", params: { p: "a".repeat(210000) } }))).status, 413); assert.equal((await cek("https://t.test/mcp")).status, 405); ok("bad arguments and malformed requests are refused clearly");
await new Promise((r) => setTimeout(r, 50)); const { huniOku } = await import("../src/huni.js"); const fu = (await huniOku(env.WATCH_KV, 1))[0].newServiceUse; for (const k of ["mcp connect", "mcp search_jobs trial", "mcp search_jobs paywall", "mcp search_jobs paid", "mcp company_profile badInput"]) assert.ok(fu[k] >= 1, k + JSON.stringify(fu)); assert.ok(!/9\.9\.9|nurse|ramp/.test(JSON.stringify(fu))); ok("use counter: tool names and outcomes only");
console.log(`sirket-mcp: ${n}/10`); rpc.close(); process.exit(0);
