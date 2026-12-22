// İş ilanı uçları + platform (yerel, para yok): resmi x402 istemcisiyle gerçek imzalar; facilitator ve zincir okuması sahte.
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
  lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001", txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: "https://t.test", jobsFetch });

const alici = privateKeyToAccount("0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba");
let son = null;
const yerel = async (u, i) => { const r = u instanceof Request ? u : new Request(u, i); const h = r.headers.get("PAYMENT-SIGNATURE"); if (h) son = h; return app.request(r.url.replace("https://t.test", ""), { method: r.method, headers: r.headers, ...(r.method === "POST" ? { body: await r.text() } : {}) }); };
const ode = wrapFetchWithPaymentFromConfig(yerel, { schemes: [{ network: "eip155:8453", client: new ExactEvmScheme(alici) }] });


for (const [y, m] of [["/jobs/search", "GET"], ["/jobs/search?q=nurse", "GET"], ["/jobs/search", "POST"], ["/jobs/company", "GET"]]) { const p = await app.request(y, { method: m }), j = await p.json(); assert.equal(p.status, 402, y); assert.equal(j.accepts[0].amount, y.includes("company") ? "10000" : "5000"); assert.ok(j.resource.description.length <= 500, y + j.resource.description.length); assert.ok(j.extensions?.bazaar); }
ok("unpaid calls show the price with catalog metadata");
let r = await ode("https://t.test/jobs/search?q=data%20engineer&limit=5"), j = await r.json();
assert.equal(r.status, 200, JSON.stringify(j)); assert.equal(tahsil, 1); assert.equal(j.count, 5); assert.equal(j.matches, 100); assert.ok(j.jobs.every((x) => x.title === "Senior Data Engineer" && x.url)); assert.ok(j.nextCursor);
r = await ode("https://t.test/jobs/search?q=data%20engineer&limit=5&cursor=" + j.nextCursor); const j2 = await r.json(); assert.ok(!j2.jobs.some((x) => j.jobs.some((z) => z.jobId === x.jobId)));
ok("paid search returns jobs; next page has no repeats");
r = await ode("https://t.test/jobs/search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q: ["nurse", "data engineer"], location: ["Berlin"], days: 7 }) }); j = await r.json(); assert.equal(r.status, 200, JSON.stringify(j)); assert.ok(j.jobs.every((x) => x.location === "Berlin")); assert.equal(tahsil, 3);
r = await ode("https://t.test/jobs/company?company=ramp.com"); j = await r.json(); assert.equal(r.status, 200, JSON.stringify(j)); assert.equal(j.openJobs, 100); assert.equal(tahsil, 4);
ok("POST search and company summary");
for (const [u, s, k] of [["/jobs/search?q=astronaut", 404, "no_match"], ["/jobs/search", 400, "missing_filter"], ["/jobs/search?q=a&cursor=zz", 400, "bad_cursor"], ["/jobs/company?company=nosuchco", 404, "no_match"], ["/jobs/company", 400, "missing_company"]]) { r = await ode("https://t.test" + u); j = await r.json(); assert.equal(r.status, s, u + JSON.stringify(j)); assert.equal(j.code, k); assert.equal(j.retryable, false); assert.match(j.error, /nothing was charged/); }
assert.equal(tahsil, 4); ok("no match, bad input and unknown company are never charged");
kapali = true; _sifirla(); r = await ode("https://t.test/jobs/search?q=nurse"); j = await r.json(); assert.equal(r.status, 503); assert.equal(j.retryable, true); assert.equal(tahsil, 4); kapali = false; ok("index down: 503, retryable, not charged");
r = await app.request("/jobs/check?q=nurse&location=Berlin"); j = await r.json(); assert.equal(r.status, 200); assert.equal(j.matches, 50); assert.equal((await app.request("/jobs/check")).status, 400); ok("free count matches");
j = await (await app.request("/catalog.json")).json(); const oa = await (await app.request("/openapi.json")).json();
const ucretli = Object.entries(oa.paths).filter(([, m]) => Object.values(m).some((o) => o["x-payment-info"])).map(([y]) => y);
assert.deepEqual(ucretli.filter((y) => !katalogYollari.includes(y)), [], "katalogda olmayan ücretli uç"); assert.equal(j.services.length, ucretli.length); assert.ok(j.services.every((s) => (s.price.fixed ?? s.price.min) >= 0 && s.example.url)); ok(`catalog lists all ${ucretli.length} paid services`);
let h = await app.request("/", { headers: { accept: "text/html,*/*" } }); const t = await h.text(); assert.match(h.headers.get("content-type"), /html/); for (const s of j.services) assert.ok(t.includes(s.name.replace("&", "&amp;")), s.name); assert.ok(!/undefined|NaN|\[object/.test(t));
for (const a of ["*/*", "application/json", undefined]) assert.match((await app.request("/", { headers: a ? { accept: a } : {} })).headers.get("content-type"), /json/); ok("browser gets the page, agents still get JSON at /");
fs.writeFileSync("/tmp/platform.html", t);
console.log(`jobs: ${n}/8`); rpc.close(); process.exit(0);
