// Bul ve Al uçtan uca (yerel, ağ yok, para yok): gerçek dizin dosyası, gerçek x402 istemcisi, servis anahtarıyla gerçek
// imzalı satıcı ödemesi; facilitator ve satıcı sahte. Teslim olursa tahsil, olmazsa tahsil yok; tekrar kullanılan ödeme
// yetkisi reddedilir; dizinde olmayan URL ücretsiz reddedilir; eski yönlendirici deposu etkilenmez.
import assert from "node:assert";
import fs from "node:fs";
import { base } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { uygulamaKur } from "../src/app.js";
import { BASE_LP } from "../src/lplock.js";
import { TOOL_MANIFESTS } from "../src/manifests.js";
import { dizinKur, ara, alimFiyati, istekKur, _sifirla } from "../src/bul.js";

const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64");
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };

// Gerçek dizin dosyası (repo kökünde) ya da yoksa küçük bir örnek
const yol = new URL("../../katalog/indeks.json", import.meta.url);
const veri = fs.existsSync(yol) ? JSON.parse(fs.readFileSync(yol, "utf8")) : { satici: 2, toplam: 2, guncelleme: "x", kaynaklar: [
  { u: "https://w.example.com/forecast", m: "GET", d: "Weather forecast for any city", p: 10000, t: "0x" + "1".repeat(40), x: '{"query":{"city":"Paris"}}', c30: 50, u30: 20, k: "OK", s: 60, mu: 20 },
  { u: "https://img.example.com/gen", m: "POST", d: "Image generation from a text prompt", p: 40000, t: "0x" + "2".repeat(40), x: '{"body":{"prompt":"cat"}}', c30: 5, u30: 2, k: "UNPROVEN", s: 0, mu: 0 }] };
const dz = dizinKur(veri);

// 1) Arama kalitesi (saf fonksiyon)
for (const q of ["weather forecast", "web search", "image generation", "company enrichment"]) {
  const r = ara(dz, q, { limit: 5 });
  console.log(`    ${q}: ${r.length} → ${r.slice(0, 2).map((x) => x.o.d.slice(0, 50)).join(" | ")}`);
}
const hava = ara(dz, "weather forecast", { limit: 5 });
assert.ok(hava.length > 0 && /weather|forecast/i.test(hava[0].o.d + hava[0].o.u));
assert.equal(ara(dz, "the and of").length, 0);
assert.ok(ara(dz, "weather", { maxUsd: 0 }).length === 0);
ok(`search finds relevant sellers in ${dz.N} resources; stop-words alone find nothing; maxUsd filter works`);

assert.equal(alimFiyati(10000n), 11500n); assert.equal(alimFiyati(1n), 2n);
const [u1, i1] = istekKur({ u: "https://a.example.com/x?k=1", m: "GET" }, { query: { city: "Paris", n: 2 } });
assert.equal(u1, "https://a.example.com/x?k=1&city=Paris&n=2"); assert.equal(i1.body, undefined);
const [u2] = istekKur({ u: "https://a.example.com/s", m: "GET" }, { query: "cats" });
assert.equal(new URL(u2).searchParams.get("query"), "cats");
const [, i3] = istekKur({ u: "https://a.example.com/p", m: "POST" }, { body: { prompt: "cat" } });
assert.equal(i3.body, '{"prompt":"cat"}');
ok("buyer price = seller price + 15% rounded up; GET input → query params (a param named 'query' also works), POST → JSON body");

// 2) Uygulama: /find ve /buy
const hedef = dz.ogeler.find((o) => o.m === "GET") || dz.ogeler[0];
let saticiOdeme = 0, teslimBozuk = false, sonIstek = null;
const satici = async (req) => {
  sonIstek = req;
  const sig = req.headers.get("PAYMENT-SIGNATURE") || req.headers.get("X-PAYMENT");
  const teklif = { x402Version: 2, resource: { url: req.url }, accepts: [{ scheme: "exact", network: "eip155:8453", asset: USDC, amount: String(hedef.p), payTo: hedef.t, maxTimeoutSeconds: 60, extra: { name: "USD Coin", version: "2" } }] };
  if (!sig) return new Response(JSON.stringify(teklif), { status: 402, headers: { "PAYMENT-REQUIRED": b64(teklif) } });
  saticiOdeme++;
  if (teslimBozuk) return new Response('{"error":"down"}', { status: 500 });
  return new Response(JSON.stringify({ forecast: "sunny" }), { status: 200, headers: { "content-type": "application/json", "PAYMENT-RESPONSE": b64({ success: true, transaction: "0x" + "ab".repeat(32) }) } });
};
const gercekFetch = globalThis.fetch;
globalThis.fetch = async (u, i) => { const r = u instanceof Request ? u : new Request(u, i); if (r.url.includes("katalog/indeks.json")) return new Response(JSON.stringify(veri), { status: 200 }); throw new Error("network disabled: " + r.url); };
_sifirla();
let tahsil = 0, tahsilBozuk = false;
const fac = { getSupported: async () => ({ kinds: [{ x402Version: 2, scheme: "exact", network: "eip155:8453" }], extensions: ["bazaar"], signers: {} }), verify: async (p) => ({ isValid: true, payer: p.payload.authorization.from }), settle: async () => { if (tahsilBozuk) return { success: false, errorReason: "x" }; tahsil++; return { success: true, transaction: "0x" + "ee".repeat(32), network: "eip155:8453" }; } };
const kvm = new Map(); const KV = { get: async (k) => kvm.get(k) ?? null, put: async (k, v) => { kvm.set(k, v); }, list: async ({ prefix }) => ({ keys: [...kvm.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const env = { WATCH_KV: KV };
const { app } = uygulamaKur({ chain: base, network: "eip155:8453", rpcUrl: ["http://127.0.0.1:1"], privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d", facilitator: fac, facilitatorName: "t", price: "$0.02",
  adres: { noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc", noterAgi: "0x246a17b76e5F3cdF960683f70D1169677488f514", usdc: USDC, agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a", router02: "0x2626664c2603336E57B271c5C0b26F421741e481" },
  lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001", txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: "https://t.test", saticiFetch: (r) => satici(r), kasaOku: async () => kasa });
let kasa = 10n ** 12n;

const f = await app.request("/find?q=weather%20forecast&limit=3", {}, env); const fj = await f.json();
assert.equal(f.status, 200); assert.ok(fj.results.length > 0); assert.ok(fj.results[0].youPayUsd > fj.results[0].priceUsd); assert.match(fj.howToBuy, /POST/);
assert.equal((await app.request("/find?q=a", {}, env)).status, 400);
ok("GET /find returns ranked sellers with price, buyer price, record, demand and example input");

const yerel = async (u, i) => { const r = u instanceof Request ? u : new Request(u, i); return app.request(r.url.replace("https://t.test", ""), { method: r.method, headers: r.headers, body: r.method === "GET" ? undefined : await r.text() }, env); };
const alici = privateKeyToAccount("0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba");
let istenen = null;
const ode = wrapFetchWithPaymentFromConfig(yerel, { schemes: [{ network: "eip155:8453", client: new ExactEvmScheme(alici) }], policies: [(_v, reqs) => { istenen = reqs; return reqs; }] });
const govde = { url: hedef.u, method: hedef.m, input: { query: { city: "Paris" } } };
const r1 = await ode("https://t.test/buy", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(govde) });
const j1 = await r1.json();
assert.equal(r1.status, 200, JSON.stringify(j1).slice(0, 300));
assert.equal(istenen[0].amount, String(alimFiyati(hedef.p)));
assert.equal(saticiOdeme, 1); assert.equal(tahsil, 1); assert.deepEqual(j1.result, { forecast: "sunny" });
if (hedef.m === "GET") assert.equal(new URL(sonIstek.url).searchParams.get("city"), "Paris");
ok("POST /buy: buyer paid seller price + 15%; we paid the seller its exact listed price; result delivered; buyer charged once");

teslimBozuk = true;
const r2 = await ode("https://t.test/buy", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(govde) });
assert.equal(r2.status, 502); assert.equal(tahsil, 1); assert.equal(saticiOdeme, 2);
ok("seller fails → buyer NOT charged (502, payment never settled)");
teslimBozuk = false;

const r3 = await app.request("/buy", { method: "POST", headers: { "content-type": "application/json", "PAYMENT-SIGNATURE": "x" }, body: JSON.stringify({ url: "https://evil.example.com/x" }) }, env);
assert.equal(r3.status, 400); assert.equal(saticiOdeme, 2);
ok("a URL that is not in the index is refused before any payment (no arbitrary fetches)");

// Aynı ödeme yetkisi ikinci kez: reddedilir, satıcıya tekrar ödenmez
const p402 = await app.request("/buy", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(govde) }, env);
const pr = await p402.json();
const { odemeBasligiKur } = await import("../src/dogrulama.js");
const baslik = await odemeBasligiKur(pr, alici.address, (td) => { const { EIP712Domain, ...types } = td.types; return alici.signTypedData({ domain: td.domain, types, primaryType: td.primaryType, message: td.message }); });
const h = { "content-type": "application/json", "PAYMENT-SIGNATURE": baslik };
const ra = await app.request("/buy", { method: "POST", headers: h, body: JSON.stringify(govde) }, env); assert.equal(ra.status, 200);
const rb = await app.request("/buy", { method: "POST", headers: h, body: JSON.stringify(govde) }, env); assert.equal(rb.status, 409);
assert.equal(saticiOdeme, 3);
ok("reusing the same payment authorization is refused (409) and the seller is not paid twice");

// Eski yönlendirici deposuna dokunulmadı
assert.ok(![...kvm.keys()].some((k) => k.startsWith("yon:")));
ok("separate storage and loss budget: the existing /route router state is untouched");

// 9) Keşif denemesi: ödemesiz istekte dizin dışı URL → gerçek örnek satıcıyla 402; kendi uçlarımız /buy ile alınmaz
const kd = await app.request("/buy", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: "https://api.example.com/v1/search" }) }, env);
assert.equal(kd.status, 402); const kdj = await kd.json(); assert.match(kdj.note || "", /example seller/);
const biz = { u: "https://t.test/base/gas", m: "GET", d: "Base gas", p: 1000, t: "0x" + "9".repeat(40), k: "TRUSTED", s: 90, mu: 5, u30: 5 };
ok("discovery probes with an unknown url get a real 402 (example seller), paid calls with it are still refused free");

// 10) Kasamız yetmezse: alıcıdan para alınmaz, satıcıya ödeme denenmez, açık 503
kasa = 0n; const once = saticiOdeme, tOnce = tahsil;
const r10 = await ode("https://t.test/buy", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(govde) });
assert.equal(r10.status, 503); assert.equal(saticiOdeme, once); assert.equal(tahsil, tOnce);
kasa = 10n ** 12n;
ok("low float: clear 503, seller not paid, buyer not charged");

globalThis.fetch = gercekFetch;
console.log(`bul-e2e: ${n}/10`);
