// x402 istemci testi (yerel, para yok): resmi x402 istemcisiyle gerçek imzalar; facilitator ve zincir okuması sahte.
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
  lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001", txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: "https://t.test" });

const alici = privateKeyToAccount("0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba");
let son = null;
const yerel = async (u, i) => { const r = u instanceof Request ? u : new Request(u, i); const h = r.headers.get("PAYMENT-SIGNATURE"); if (h) son = h; return app.request(r.url.replace("https://t.test", ""), { method: r.method, headers: r.headers }); };
const ode = wrapFetchWithPaymentFromConfig(yerel, { schemes: [{ network: "eip155:8453", client: new ExactEvmScheme(alici) }] });

const p = await app.request("/x402-test"); const pj = await p.json();
assert.equal(p.status, 402); assert.equal(pj.accepts[0].amount, "1000"); assert.equal(pj.diagnose, undefined); assert.equal(pj.holderAccess, undefined); assert.ok(pj.resource.description.length <= 500, String(pj.resource.description.length));
ok("unpaid: 402 for exactly $0.001, description within 500 characters");
const r = await ode("https://t.test/x402-test"); const j = await r.json();
assert.equal(r.status, 200, JSON.stringify(j)); assert.equal(tahsil, 1); assert.ok(j.received.checks.length >= 9 && j.received.checks.every((c) => c.ok), JSON.stringify(j.received.checks)); assert.ok(j.payment.transaction);
ok("official client pays; every local check passes; settlement returned");

const bak = async (b, m = "GET") => (await app.request("/x402-test/check", m === "GET" ? { headers: { "PAYMENT-SIGNATURE": b } } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ payment: b }) })).json();
let d = await bak(son); assert.equal(d.verdict, "WOULD_SETTLE", JSON.stringify(d)); assert.equal(d.charged, false); assert.equal((await bak(son, "POST")).verdict, "WOULD_SETTLE"); assert.equal(tahsil, 1);
ok("dry run of a real signed payment: WOULD_SETTLE, and nothing is settled (GET and POST)");

const coz = () => JSON.parse(Buffer.from(son, "base64").toString()), kod = (o) => Buffer.from(JSON.stringify(o)).toString("base64");
const T = { TransferWithAuthorization: [["from", "address"], ["to", "address"], ["value", "uint256"], ["validAfter", "uint256"], ["validBefore", "uint256"], ["nonce", "bytes32"]].map(([name, type]) => ({ name, type })) };
const imzala = async (o, alan = {}) => { const a = o.payload.authorization; o.payload.signature = await alici.signTypedData({ domain: { name: "USD Coin", version: "2", chainId: 8453, verifyingContract: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", ...alan }, types: T, primaryType: "TransferWithAuthorization", message: { ...a, value: BigInt(a.value), validAfter: BigInt(a.validAfter), validBefore: BigInt(a.validBefore) } }); return kod(o); };
d = await bak(await imzala(coz(), { name: "USDC" })); assert.equal(d.cause, "signature"); assert.match(d.detail, /domain name "USDC" instead of "USD Coin"/);
d = await bak(await imzala(coz(), { chainId: 84532 })); assert.match(d.detail, /chainId 84532 instead of 8453/);
ok("wrong EIP-712 domain name or chainId is named exactly");
let o = coz(); o.payload.authorization.validBefore = "1000"; d = await bak(await imzala(o)); assert.equal(d.cause, "validBefore"); assert.match(d.detail, /expired/);
o = coz(); o.payload.authorization.validAfter = String(Date.now()); d = await bak(await imzala(o)); assert.equal(d.cause, "validAfter"); assert.match(d.fix, /seconds, not milliseconds/);
o = coz(); o.accepted.amount = "1"; d = await bak(kod(o)); assert.equal(d.cause, "offerMatches");
bakiye = 10n; d = await bak(son); assert.equal(d.cause, "balance"); bakiye = 5000n;
kullanildi = true; d = await bak(son); assert.equal(d.cause, "nonceUnused"); kullanildi = false;
ok("expired, milliseconds, altered offer, low balance and used nonce each get their own cause");
o = coz(); o.payload.authorization.to = "0x" + "1".repeat(40); const once = rpcSayisi; d = await bak(await imzala(o)); assert.equal(d.cause, "payee"); assert.equal(rpcSayisi, once);
ok("a payment made out to someone else is refused without looking at the chain");
for (const x of ["%%%", "YWJj", kod([1]), kod({}), kod({ x402Version: 2, payload: { authorization: { value: {}, validAfter: null, from: "x" } } }), "A".repeat(20001)]) { d = await bak(x); assert.equal(d.verdict, "WOULD_FAIL"); assert.ok(d.cause); }
ok("garbage headers get a clear answer, never a 500");

gecerli = false; const asil = globalThis.fetch, fs = await import("node:fs");
globalThis.fetch = async (u, i) => String(u?.url || u).includes("indeks.json") ? new Response(fs.readFileSync(new URL("../../katalog/indeks.json", import.meta.url))) : asil(u, i);
const red = await app.request("/quick/find?q=weather", { headers: { "PAYMENT-SIGNATURE": son } }), rj = await red.json(); globalThis.fetch = asil;
assert.equal(red.status, 402); assert.match(rj.diagnose, /x402-test\/check/); assert.equal(tahsil, 1);
const q = await app.request("/quick/find?q=weather"); assert.equal((await q.json()).diagnose, undefined); gecerli = true;
const g = await app.request("/buy"); assert.equal(g.status, 402); assert.equal((await g.json()).howToCall.method, "POST");
ok("refused payments point to the free diagnosis; GET /buy explains itself (402 with the terms)");
assert.equal((await app.request("/x402-test/check")).status, 200);
rpc.close(); console.log(`istemcitest: ${n}/8`); process.exit(0);
