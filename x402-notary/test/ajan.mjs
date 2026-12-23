// Ajan uçları /agent ve /ask (yerel, para yok): resmi x402 istemcisiyle gerçek imzalar; facilitator ve zincir okuması sahte.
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



import { A, B, olc } from "./ajan-olcum.mjs";
assert.equal(olc(A).d, A.length); assert.ok(olc(B).d >= B.length - 1); ok("need matcher: " + olc(A).d + "/" + A.length + " and " + olc(B).d + "/" + B.length);
const g = await (await app.request("/agent", { headers: { accept: "text/html" } })).json(), oa = await (await app.request("/openapi.json")).json(); const W = "0x4200000000000000000000000000000000000006";
for (const s of g.services) { assert.equal(s.inputSchema.type, "object", s.id); const y = oa.paths[new URL(s.url).pathname]; assert.ok(y[s.method.toLowerCase()], s.id); for (const k of s.inputSchema.required || []) assert.ok(k in (s.example.body || Object.fromEntries(new URL(s.example.url).searchParams)), s.id + " örnekte eksik: " + k); } ok(`/agent is JSON even for a browser; ${g.services.length} services with input schema and a complete example`);
const sor = async (n, ek = "") => (await app.request("/ask?need=" + encodeURIComponent(n) + ek)).json(); let j = await sor("remote data engineer jobs in Germany last 7 days"), q = Object.fromEntries(new URL(j.best.request.url).searchParams); assert.deepEqual(q, { remote: "true", days: "7", location: "Germany", q: "data engineer" }, JSON.stringify(q)); assert.equal(j.best.ready, true); assert.match(j.best.freeFirst, /\/jobs\/check\?.*data/);
for (const [n, k, v] of [["list marketing manager positions at Airbnb", "company", "Airbnb"], ["Is Stripe hiring?", "company", "Stripe"], ["enrich this lead: doctolib.fr", "domain", "doctolib.fr"], ["is token " + W + " a honeypot", "token", W], ["can I still sell everything in wallet " + W, "wallet", W], ["can I trust this seller api.example.com before paying", "q", "api.example.com"]]) { j = await sor(n); assert.equal(new URL(j.best.request.url).searchParams.get(k), v, n + JSON.stringify(j.best.request)); assert.equal(j.best.ready, true, n); }
j = await sor("scrape https://example.com/a page to markdown"); assert.equal(new URL(j.best.request.url).searchParams.get("url"), "https://example.com/a"); assert.match(j.best.freeFirst, /\/web\/read\?trial=1&url=/); j = await sor("simulate this transaction before I sign it"); assert.equal(j.best.ready, false); assert.ok(j.best.replaceBeforeSending.includes("from")); j = await sor("send an sms"); assert.equal(j.best, null); assert.equal((await app.request("/ask")).status, 400); j = await sor("Is Stripe hiring?", "&maxUsd=0.001"); assert.equal(j.best, null); ok("/ask fills the request from the sentence, says what is missing, and admits no match");
j = await sor("list senior data engineer jobs at Ramp"); const once = tahsil; let r = await ode(j.best.request.url); const so = await r.json(); assert.equal(r.status, 200, JSON.stringify(so)); assert.ok(so.jobs.every((x) => x.title === "Senior Data Engineer")); assert.equal(tahsil, once + 1); ok("the ready request works as is: 402, payment, result");
const h1 = await (await app.request("/platform")).text(); assert.match(h1, /<h1>Paid tools your agent can use/); const kt = await app.request("/.well-known/api-catalog"); assert.match(kt.headers.get("content-type"), /linkset/); ok("the existing platform page is unchanged");
console.log(`ajan: ${n}/5`); rpc.close(); process.exit(0);
