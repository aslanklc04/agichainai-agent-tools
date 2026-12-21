// Verified Seller uçtan uca (yerel, ağ yok, para yok): gerçek x402 istemcisi 1 USDC öder → sunucu satıcıyı yoklar,
// servis anahtarıyla GERÇEK x402 imzasıyla test alımı yapar → imzalı sertifika KV'ye yazılır → sayfa, rozet, sorgu,
// agent-check ve haftalık yeniden test çalışır. Facilitator ve satıcı sahte; imzalar gerçek.
import assert from "node:assert";
import { base } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { verifyMessage } from "viem";
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { uygulamaKur } from "../src/app.js";
import { BASE_LP } from "../src/lplock.js";
import { TOOL_MANIFESTS } from "../src/manifests.js";
import { kanonik, odemeBasligiKur } from "../src/dogrulama.js";

const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const SATICI = "https://seller.example.com/v1/tool", PAY = "0x2222222222222222222222222222222222222222", TX = "0x" + "cd".repeat(32);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64");
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };

// Sahte KV
const kvm = new Map();
const KV = { get: async (k) => kvm.get(k) ?? null, put: async (k, v) => { kvm.set(k, v); }, list: async ({ prefix }) => ({ keys: [...kvm.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };

// Sahte satıcı: ödemesizde 402, ödemelide 200 + PAYMENT-RESPONSE. teslimBozuk → 500.
let teslimBozuk = false, saticiOdeme = 0, saticiImza = null;
const teklif = { x402Version: 2, resource: { url: SATICI }, accepts: [{ scheme: "exact", network: "eip155:8453", asset: USDC, amount: "10000", payTo: PAY, maxTimeoutSeconds: 60, extra: { name: "USD Coin", version: "2" } }] };
const satici = async (req) => {
  const sig = req.headers.get("PAYMENT-SIGNATURE") || req.headers.get("X-PAYMENT");
  if (!sig) return new Response(JSON.stringify(teklif), { status: 402, headers: { "content-type": "application/json", "PAYMENT-REQUIRED": b64(teklif) } });
  saticiOdeme++; saticiImza = JSON.parse(Buffer.from(sig, "base64").toString());
  if (teslimBozuk) return new Response('{"error":"down"}', { status: 500 });
  return new Response(JSON.stringify({ result: [1, 2, 3] }), { status: 200, headers: { "content-type": "application/json", "PAYMENT-RESPONSE": b64({ success: true, transaction: TX, network: "eip155:8453" }) } });
};
const gercekFetch = globalThis.fetch;
globalThis.fetch = async (u, i) => { const r = u instanceof Request ? u : new Request(u, i); if (r.url.startsWith("https://seller.example.com")) return satici(r); throw new Error("network disabled in test: " + r.url); };

// Sahte facilitator: imzayı kabul eder, tahsilatı başarılı sayar.
let tahsil = 0, tahsilBozuk = false;
const fac = {
  getSupported: async () => ({ kinds: [{ x402Version: 2, scheme: "exact", network: "eip155:8453" }], extensions: ["bazaar"], signers: {} }),
  verify: async (p) => ({ isValid: true, payer: p.payload.authorization.from }),
  settle: async (p) => { if (tahsilBozuk) return { success: false, errorReason: "insufficient_funds" }; tahsil++; return { success: true, transaction: "0x" + "ee".repeat(32), network: "eip155:8453", payer: p.payload.authorization.from }; },
};
const SERVIS_KEY = "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d";
const kurulum = uygulamaKur({
  chain: base, network: "eip155:8453", rpcUrl: ["http://127.0.0.1:1"], privateKey: SERVIS_KEY, facilitator: fac, facilitatorName: "test", price: "$0.02",
  adres: { noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc", noterAgi: "0x246a17b76e5F3cdF960683f70D1169677488f514", usdc: USDC, agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a", router02: "0x2626664c2603336E57B271c5C0b26F421741e481" },
  lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001", txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: "https://t.test",
  saticiFetch: (r) => satici(r),
});
const { app, dogYenile } = kurulum;
const servis = privateKeyToAccount(SERVIS_KEY);
const env = { WATCH_KV: KV };
const yerel = async (u, i) => { const r = u instanceof Request ? u : new Request(u, i); return app.request(r.url.replace("https://t.test", ""), { method: r.method, headers: r.headers, body: r.method === "GET" ? undefined : await r.text() }, env); };

// 1) Satıcı (müşteri) gerçek x402 istemcisiyle 1 USDC öder.
const musteri = privateKeyToAccount("0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba");
let istenen = null;
const ode = wrapFetchWithPaymentFromConfig(yerel, { schemes: [{ network: "eip155:8453", client: new ExactEvmScheme(musteri) }], policies: [(_v, reqs) => { istenen = reqs; return reqs; }] });
const r = await ode("https://t.test/verify-seller", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: SATICI }) });
const cert = await r.json();
assert.equal(r.status, 200, JSON.stringify(cert).slice(0, 300));
assert.equal(istenen[0].amount, "1000000");
assert.equal(istenen[0].payTo.toLowerCase(), servis.address.toLowerCase());
assert.equal(tahsil, 1);
ok("seller paid exactly 1 USDC to the service wallet with a real x402 client; payment settled once");

assert.equal(cert.tier, "VERIFIED_DELIVERY");
assert.equal(cert.purchase.transaction, TX);
assert.equal(saticiOdeme, 1);
assert.equal(saticiImza.accepted.amount, "10000");
assert.equal(saticiImza.accepted.payTo.toLowerCase(), PAY);
assert.equal(saticiImza.payload.authorization.from.toLowerCase(), servis.address.toLowerCase());
assert.equal(saticiImza.payload.authorization.value, "10000");
ok("the service made ONE real signed test purchase: exactly the seller's 0.01 USDC to the seller's payTo, from the service wallet");

assert.ok(await verifyMessage({ address: cert.issuer, message: kanonik(cert), signature: cert.signature }));
assert.equal(cert.issuer, servis.address);
assert.ok(Date.parse(cert.validUntil) - Date.parse(cert.issuedAt) >= 29 * 86400000);
assert.equal(cert.paidAudit, true);
ok("certificate signature verifies offline against the service address; valid 30 days; marked as a paid audit");

// 2) Herkese açık sayfa, rozet, sorgu, agent-check
const s = await app.request(`/verified/${cert.id}`, {}, env); const sj = await s.json();
assert.equal(sj.statusNow, "VERIFIED_DELIVERY"); assert.equal(sj.live.passing, true);
const h = await app.request(`/verified/${cert.id}`, { headers: { accept: "text/html" } }, env); const ht = await h.text();
assert.match(ht, /Verified Seller/); assert.match(ht, new RegExp(TX)); assert.match(ht, /paid audit/);
const b = await (await app.request(`/verified/${cert.id}/badge.svg`, {}, env)).text(); assert.match(b, /verified delivery/);
const q = await (await app.request(`/verified?url=${encodeURIComponent(SATICI)}`, {}, env)).json(); assert.equal(q.verified, true); assert.equal(q.lastPurchaseTx, TX);
const q2 = await (await app.request(`/verified?payTo=${PAY}`, {}, env)).json(); assert.equal(q2.id, cert.id);
assert.equal(saticiOdeme, 1);
ok("page (JSON + HTML with Basescan proof), badge and lookup by URL and payTo work; viewing never buys");

// 3) Haftalık yeniden test: 7 gün geçmiş say → yeniden alım; satıcı bozulursa sertifika düşer
const k = "dog:" + cert.id; const c0 = JSON.parse(kvm.get(k)); c0.lastTestedAt = new Date(Date.now() - 8 * 86400000).toISOString(); kvm.set(k, JSON.stringify(c0));
teslimBozuk = true;
const y = await dogYenile(KV);
assert.equal(y.retested.length, 1); assert.equal(y.retested[0].tier, "FAILED"); assert.equal(saticiOdeme, 2);
const c1 = JSON.parse(kvm.get(k)); assert.equal(c1.id, cert.id); assert.equal(c1.tier, "FAILED"); assert.equal(c1.issuedAt, cert.issuedAt);
assert.ok(await verifyMessage({ address: c1.issuer, message: kanonik(c1), signature: c1.signature }));
const b2 = await (await app.request(`/verified/${cert.id}/badge.svg`, {}, env)).text(); assert.match(b2, /failed/);
ok("weekly re-test buys again; a seller that stops delivering drops to FAILED at once, same id, re-signed; badge shows it");

// 4) Başarısız sertifikadan sonra 7 gün içinde ücretsiz yeniden denetim (ödeme istemez)
teslimBozuk = false;
const t0 = tahsil;
const fr = await app.request("/verify-seller", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: SATICI }) }, env);
const fj = await fr.json();
assert.equal(fr.status, 200); assert.equal(fj.tier, "VERIFIED_DELIVERY"); assert.match(fj.note, /Free re-audit/); assert.equal(tahsil, t0);
const fr2 = await app.request("/verify-seller", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: SATICI }) }, env);
assert.equal(fr2.status, 402);
// Ücretsiz yeniden denetim yalnız bir kez: yeniden denetim de başarısız olursa yeni bir ücretsiz hak açılmaz
const cR = JSON.parse(kvm.get(k)); assert.equal(cR.freeReauditUsed, true);
cR.lastTestedAt = new Date(Date.now() - 8 * 86400000).toISOString(); kvm.set(k, JSON.stringify(cR));
teslimBozuk = true; const alimOnce = saticiOdeme;
await dogYenile(KV);
const cF = JSON.parse(kvm.get(k)); assert.equal(cF.tier, "FAILED"); assert.equal(cF.freeReauditUntil, null);
const fr3 = await app.request("/verify-seller", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: SATICI }) }, env);
assert.equal(fr3.status, 402); assert.equal(saticiOdeme, alimOnce + 1);
teslimBozuk = false;
ok("after a fix, ONE free re-audit within 7 days (no charge); never a second free one, so a failing endpoint cannot make us buy from it repeatedly");

// 5) agent-check lite sertifikayı gösterir
const ac = await app.request(`/agent-check/lite?q=${PAY}`, {}, env);
if (ac.status === 200) { const aj = await ac.json(); assert.equal(aj.verification.id, cert.id); ok("agent-check lite shows the certificate to buyers"); }
else ok(`agent-check lite skipped offline (HTTP ${ac.status}: agent record not reachable without network)`);

// 6) Tahsilat başarısızsa sertifika KAYDEDİLMEZ (ödemeyen satıcı sertifika alamaz)
tahsilBozuk = true;
const S2 = "https://seller.example.com/v2/other";
const r6 = await ode("https://t.test/verify-seller", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: S2 }) });
assert.notEqual(r6.status, 200);
const q6 = await (await app.request(`/verified?url=${encodeURIComponent(S2)}`, {}, env)).json();
assert.equal(q6.status, "UNKNOWN");
tahsilBozuk = false;
ok("if the seller's 1 USDC fails to settle, no certificate is stored");

// 7) Tarayıcı cüzdanı yolu: satıcı sayfasının ödeme başlığı (eth_signTypedData_v4 ile) sunucuda kabul edilir
const S3 = "https://seller.example.com/v3/browser";
const govde = JSON.stringify({ url: S3 });
const p402 = await app.request("/verify-seller", { method: "POST", headers: { "content-type": "application/json" }, body: govde }, env);
assert.equal(p402.status, 402);
const prj = await p402.json();
const baslik = await odemeBasligiKur(prj, musteri.address, (td) => { const { EIP712Domain, ...types } = td.types; return musteri.signTypedData({ domain: td.domain, types, primaryType: td.primaryType, message: td.message }); });
const t1 = tahsil;
const p200 = await app.request("/verify-seller", { method: "POST", headers: { "content-type": "application/json", "PAYMENT-SIGNATURE": baslik }, body: govde }, env);
const pj = await p200.json();
assert.equal(p200.status, 200, JSON.stringify(pj).slice(0, 200)); assert.equal(pj.tier, "VERIFIED_DELIVERY"); assert.equal(tahsil, t1 + 1);
const sayfa = await app.request("/sellers", {}, env); assert.equal(sayfa.status, 200); assert.match(await sayfa.text(), /Get verified/);
const sayfa2 = await app.request("/verify-seller", { headers: { accept: "text/html" } }, env); assert.match(await sayfa2.text(), /odemeBasligiKur/);
ok("browser-wallet payment header from the seller page is accepted and settles; /sellers page serves");

globalThis.fetch = gercekFetch;
console.log(`dogrulama-e2e: ${n}/9`);
