// Verified Seller denetimi: sahte satıcı yanıtları ve sahte test alımıyla (ağ yok, para yok).
import assert from "node:assert/strict";
import { saticiDenetle, urlGecerli, kanonik, rozetSvg, KRITER } from "../src/dogrulama.js";

const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", PAY = "0x1111111111111111111111111111111111111111", TX = "0x" + "ab".repeat(32);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64");
const teklif = (amount = "10000", ek = {}) => ({ x402Version: 2, accepts: [{ scheme: "exact", network: "eip155:8453", asset: USDC, amount, payTo: PAY, ...ek }], extensions: { bazaar: {} } });
const r402 = (o) => new Response(JSON.stringify(o), { status: 402, headers: { "payment-required": b64(o) } });
const teslim = (govde = '{"ok":true,"data":[1]}', tx = TX) => new Response(govde, { status: 200, headers: tx ? { "payment-response": b64({ success: true, transaction: tx }) } : {} });
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };

// URL kuralları
assert.equal(urlGecerli("http://a.com"), null); assert.equal(urlGecerli("https://localhost/x"), null); assert.equal(urlGecerli("https://192.168.1.2/x"), null);
assert.equal(urlGecerli("https://user:pw@a.com"), null); assert.ok(urlGecerli("https://api.example.com/v1/tool"));
ok("only public https URLs are audited");

// Tam geçiş: gerçek alım teslim etti ve zincirde kapandı, müşteri geçmişi var → VERIFIED_PLUS
let odenen = null;
let d = await saticiDenetle({ url: "https://api.example.com/t", fetchFn: async () => r402(teklif()), saticiyaOde: async (s, u, i) => { odenen = s; return { odendi: true, yanit: teslim() }; }, yasakli: () => false, sicil: async () => ({ verdict: "OK", payingCustomers: 5 }) });
assert.equal(d.tier, "VERIFIED_PLUS"); assert.equal(d.purchase.transaction, TX); assert.equal(odenen.fiyat, "10000"); assert.equal(odenen.payTo, PAY.toLowerCase());
ok("real purchase delivered + settled + 5 paying customers → VERIFIED_PLUS, paid exactly the quoted price to the quoted payee");

d = await saticiDenetle({ url: "https://api.example.com/t", fetchFn: async () => r402(teklif()), saticiyaOde: async () => ({ odendi: true, yanit: teslim() }), sicil: async () => ({ verdict: "UNPROVEN", payingCustomers: 0 }) });
assert.equal(d.tier, "VERIFIED_DELIVERY");
ok("delivery proven but no customer history → VERIFIED_DELIVERY");

// Teslim yok → FAILED
d = await saticiDenetle({ url: "https://api.example.com/t", fetchFn: async () => r402(teklif()), saticiyaOde: async () => ({ odendi: true, yanit: new Response('{"error":"boom"}', { status: 500 }) }) });
assert.equal(d.tier, "FAILED"); assert.equal(d.checks.find((c) => c.id === "delivered").ok, false);
d = await saticiDenetle({ url: "https://api.example.com/t", fetchFn: async () => r402(teklif()), saticiyaOde: async () => ({ odendi: true, yanit: new Response('{"error":"x"}', { status: 200 }) }) });
assert.equal(d.tier, "FAILED");
ok("paid but got 500 or a 200 error body → FAILED, failing step named");

// Teslim var ama zincir kanıtı yok → VERIFIED
d = await saticiDenetle({ url: "https://api.example.com/t", fetchFn: async () => r402(teklif()), saticiyaOde: async () => ({ odendi: true, yanit: teslim(undefined, null) }) });
assert.equal(d.tier, "VERIFIED");
ok("delivered without a settlement hash → VERIFIED (delivery not proven on-chain)");

// Fiyat tavanın üstünde → alım yok, VERIFIED
let alim = 0;
d = await saticiDenetle({ url: "https://api.example.com/t", fetchFn: async () => r402(teklif("2000000")), saticiyaOde: async () => { alim++; return { odendi: true, yanit: teslim() }; } });
assert.equal(alim, 0); assert.equal(d.tier, "VERIFIED"); assert.equal(d.purchase.attempted, false);
ok("price above the 0.05 USDC cap → no purchase, VERIFIED");

// Ödeme koşulları yanlış → alım yapılmaz
alim = 0;
for (const [f, adi] of [[async () => new Response("{}", { status: 200 }), "no 402"], [async () => r402(teklif("10000", { network: "eip155:1" })), "wrong network"], [async () => r402(teklif("10000", { asset: "0x0000000000000000000000000000000000000001" })), "not USDC"], [async () => r402(teklif("0")), "zero price"], [async () => r402(teklif("20000000")), "over 10 USDC"]]) {
  const x = await saticiDenetle({ url: "https://api.example.com/t", fetchFn: f, saticiyaOde: async () => { alim++; return {}; } });
  assert.equal(x.tier, "FAILED", adi);
}
assert.equal(alim, 0);
ok("no 402, wrong network, non-USDC, zero or >10 USDC price → FAILED and nothing is bought");

// Yaptırım listesindeki alıcı / AVOID kaydı → FAILED, alım yok
alim = 0;
d = await saticiDenetle({ url: "https://api.example.com/t", fetchFn: async () => r402(teklif()), saticiyaOde: async () => { alim++; return {}; }, yasakli: (a) => a === PAY.toLowerCase() });
assert.equal(d.tier, "FAILED"); assert.equal(alim, 0);
d = await saticiDenetle({ url: "https://api.example.com/t", fetchFn: async () => r402(teklif()), saticiyaOde: async () => ({ odendi: true, yanit: teslim() }), sicil: async () => ({ verdict: "AVOID", payingCustomers: 50 }) });
assert.equal(d.tier, "FAILED");
ok("sanctioned payee → FAILED with no purchase; AVOID record → FAILED even with customers");

// Ulaşılamaz / zaman aşımı
d = await saticiDenetle({ url: "https://api.example.com/t", fetchFn: async () => { throw Object.assign(new Error("t"), { name: "TimeoutError" }); } });
assert.equal(d.tier, "FAILED"); assert.match(d.checks[0].detail, /8 s/);
ok("timeout → FAILED");

// lite: alım yapılmaz
alim = 0;
d = await saticiDenetle({ url: "https://api.example.com/t", alimYap: false, fetchFn: async () => r402(teklif()), saticiyaOde: async () => { alim++; return {}; } });
assert.equal(alim, 0); assert.equal(d.purchase, null);
ok("lite self-check never buys");

// v1 gövdesi (başlık yok) de okunur; POST gövdesi iletilir
let gelen = null;
d = await saticiDenetle({ url: "https://api.example.com/t", method: "POST", body: { q: 1 }, fetchFn: async (u, i) => { gelen = i; return new Response(JSON.stringify({ x402Version: 1, accepts: [{ scheme: "exact", network: "base", asset: USDC, maxAmountRequired: "5000", payTo: PAY }] }), { status: 402 }); } });
assert.equal(d.checks.find((c) => c.id === "usdcOnBase").ok, true); assert.equal(gelen.method, "POST"); assert.equal(gelen.body, '{"q":1}');
ok("x402 v1 body offers and POST bodies are supported");

// Bizim kasamız yetmezse alım "yapılmadı" sayılır: satıcı FAILED almaz
d = await saticiDenetle({ url: "https://api.example.com/t", fetchFn: async () => r402(teklif()), saticiyaOde: async () => ({ atlandi: true, neden: "our float is low" }) });
assert.equal(d.tier, "VERIFIED"); assert.equal(d.purchase.attempted, false); assert.ok(!d.checks.some((c) => c.id === "delivered"));
ok("our low float or daily budget never fails the seller: no purchase, VERIFIED, reason given");

// Kanonik imza metni sıralı ve imza alanını dışarıda bırakır
assert.equal(kanonik({ b: 1, a: { d: 2, c: 3 }, signature: "x" }), '{"a":{"c":3,"d":2},"b":1}');
assert.match(rozetSvg("VERIFIED_PLUS"), /verified\+ delivery/); assert.match(rozetSvg("FAILING"), /failing now/);
assert.equal(KRITER.testPurchaseCapUsdc, "0.05");
ok("canonical signing text is key-sorted without the signature; badges render");
console.log(`dogrulama: ${n}/13`);
