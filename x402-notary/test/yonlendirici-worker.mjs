// /route uçtan uca (Worker uygulaması içinde): sahte facilitator, sahte satıcılar, GERÇEK @x402/fetch ile satıcı ödemesi.
// Zincire ve ağa gitmez; para harcamaz.
import assert from "node:assert";
import { base } from "viem/chains";
import { uygulamaKur } from "../src/app.js";
import { BASE_LP } from "../src/lplock.js";
import { TOOL_MANIFESTS } from "../src/manifests.js";
import { GOREVLER } from "../src/yonlendirici-katalog.js";

const KOK = "https://route.test";
const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

const kur = (davranis) => {
  const sayac = { verify: 0, settle: 0, saticiImza: {} };
  const fac = {
    getSupported: async () => ({ kinds: [{ x402Version: 2, scheme: "exact", network: "eip155:8453" }], extensions: [], signers: {} }),
    verify: async () => { sayac.verify++; return { isValid: true, payer: "0x0000000000000000000000000000000000000abc" }; },
    settle: async (p) => { sayac.settle++; sayac.sonSettleExt = p?.extensions; return { success: true, transaction: "0x" + "cd".repeat(32), network: "eip155:8453", payer: "0x0000000000000000000000000000000000000abc" }; },
  };
  const saticilar = Object.values(GOREVLER).flatMap((g) => g.saticilar);
  const saticiFetch = async (istek) => {
    if (/search/.test(istek.url)) sayac.arama = { url: istek.url, govde: istek.method === "POST" ? await istek.clone().json() : null };
    const u = new URL(istek.url);
    const s = saticilar.find((x) => { const [url] = x.istek({ query: "q", url: "https://example.com", symbol: "ETH" }); return new URL(url).origin + new URL(url).pathname === u.origin + u.pathname; });
    if (!s) return json({ error: "unknown" }, 404);
    const d = davranis[s.id] || "ok";
    if (istek.headers.get("PAYMENT-SIGNATURE")) {
      sayac.saticiImza[s.id] = (sayac.saticiImza[s.id] || 0) + 1;
      if (d === "hata") return json({ error: "upstream down" }, 500);
      if (d === "bos") return json({ results: [] });
      return json({ usd: 3120.5, symbol: "ETH", results: [{ title: "t", url: "https://x.org", snippet: "s" }], markdown: "# Example Domain\n\nThis domain is for use in examples." });
    }
    const amount = d === "sisir" ? String(s.fiyat * 10n) : String(s.fiyat);
    const pr = { x402Version: 2, resource: { url: istek.url, description: "", mimeType: "application/json" }, accepts: [{ scheme: "exact", network: "eip155:8453", amount, asset: USDC, payTo: s.payTo, maxTimeoutSeconds: 60, extra: { name: "USD Coin", version: "2" } }] };
    return new Response("{}", { status: 402, headers: { "PAYMENT-REQUIRED": Buffer.from(JSON.stringify(pr)).toString("base64") } });
  };
  const app = uygulamaKur({
    chain: base, network: "eip155:8453", rpcUrl: ["http://127.0.0.1:1"],
    privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
    facilitator: fac, facilitatorName: "test", price: "$0.02",
    adres: { noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc", noterAgi: "0x246a17b76e5F3cdF960683f70D1169677488f514", usdc: USDC, agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a", router02: "0x2626664c2603336E57B271c5C0b26F421741e481" },
    lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001",
    txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: KOK, saticiFetch,
  }).app;
  const m = new Map(); const env = { WATCH_KV: { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } } };
  const al = (yol, govde, odeme) => app.fetch(new Request(KOK + yol, { method: govde ? "POST" : "GET", headers: { "content-type": "application/json", ...(odeme ? { "PAYMENT-SIGNATURE": odeme } : {}) }, body: govde ? JSON.stringify(govde) : undefined }), env);
  return { al, sayac };
};
const ODEME = Buffer.from(JSON.stringify({ x402Version: 2, accepted: { scheme: "exact", network: "eip155:8453" }, payload: { signature: "0x00", authorization: { from: "0x0000000000000000000000000000000000000abc" } } })).toString("base64");

{ // 1.54.0 web araması: seçenekler satıcıya gider, sonuçlar üstte, compact, düz gövde, GET, kötü girdi ücretsiz reddedilir
  const { al, sayac } = kur({});
  let r = await al("/route/web-search", { input: { query: "x402", max_results: 10, freshness: "week", include_domains: ["github.com"] } }, ODEME), j = await r.json();
  assert.equal(r.status, 200); assert.equal(j.results[0].url, "https://x.org"); assert.deepEqual(j.result.normalized.results, j.results);
  assert.deepEqual(sayac.arama.govde, { query: "x402", max_results: 10, freshness: "week", include_domains: ["github.com"] });
  j = await (await al("/route/web-search", { q: "x402", numResults: 3, compact: true }, ODEME)).json(); assert.equal(j.result, undefined); assert.equal(j.results.length, 1); assert.equal(j.seller, "mrscraper-search"); assert.equal(j.charged, "2000"); assert.equal(new URL(sayac.arama.url).searchParams.get("query"), "x402");
  j = await (await al("/route/web-search?q=x402&count=7&compact=true", null, ODEME)).json(); assert.equal(j.results.length, 1); { const f = async (g) => JSON.parse(Buffer.from((await al("/route/web-search", g)).headers.get("PAYMENT-REQUIRED"), "base64").toString()).accepts[0].amount; assert.equal(await f({ query: "x" }), "2000"); assert.equal(await f({ query: "x", freshness: "day" }), "3500"); assert.equal(await f({}), "2000"); }
  await al("/route/web-search", { input: { query: "eski" } }, ODEME); assert.equal(new URL(sayac.arama.url).searchParams.get("numResults"), "10");
  const once = sayac.settle; for (const k of [{ max_results: 50 }, { max_results: "abc" }, { freshness: "bugün" }, { include_domains: ["http://a b"] }]) assert.equal((await al("/route/web-search", { input: { query: "x", ...k } }, ODEME)).status, 400); assert.equal(sayac.settle, once);
  const y = kur({ "agentsearchhq-search": "hata" }); j = await (await y.al("/route/web-search", { query: "x", max_results: 9, freshness: "day", include_domains: "a.com,b.org" }, ODEME)).json();
  const u = new URL(y.sayac.arama.url); assert.equal(j.seller, "cyberwarex-search"); assert.equal(u.searchParams.get("max_results"), "9"); assert.equal(u.searchParams.get("published_within"), "day"); assert.equal(u.searchParams.get("include_domains"), "a.com,b.org");
  ok("web araması: sonuç sayısı, tazelik, site süzgeci, compact, düz gövde ve GET; kötü girdi ücretsiz");
}
{ // ilan ettiğimiz örnek "kendi girdisi" sayılmaz
  const { ilgiSinifi, ilanOrnegi } = await import("../src/ilgi.js"), { al } = kur({});
  for (const [y, g] of [["/route/web-search", { input: { query: "Base network gas fees" } }], ["/notarize", { hash: "0x" + "ab".repeat(32) }], ["/tx-check", { from: "0x" + "0".repeat(40), to: "0x" + "0".repeat(40), data: "0x" }]]) assert.equal(ilgiSinifi(y, g, ilanOrnegi((await al(y, g)).headers.get("PAYMENT-REQUIRED"))).tur, "example", y);
  { const o = ilanOrnegi((await al("/compress", {})).headers.get("PAYMENT-REQUIRED")); assert.equal(o.content, "<html>…</html>"); assert.equal(ilgiSinifi("/compress", { content: "<html>…</html>", focus: "pricing", budget: 1500 }, o).tur, "example", "bizim örnek gerçek ilgi sayılmaz"); }
  for (const y of ["/tx-check", "/notarize", "/route/web-search", "/route/web-extract", "/route/token-price", "/verify-seller", "/lp-watch"]) { const o = ilanOrnegi((await al(y, {})).headers.get("PAYMENT-REQUIRED")); assert.ok(Object.keys(o).length, y); assert.equal(ilgiSinifi(y, o, o).tur, "example", y); }
  assert.equal(ilgiSinifi("/route/web-search", { input: { query: "best pizza in Rome" } }, { input: { query: "Base network gas fees" } }).tur, "own");
  ok("ilgi: ilan örneği ve boş kalıp gerçek ilgi sayılmaz");
}

{
  const { al } = kur({});
  const l = await (await al("/route")).json();
  assert.deepEqual(Object.keys(l.tasks), ["web-search", "web-extract", "token-price"]);
  assert.equal(l.tasks["token-price"].price, "$0.002300"); assert.equal(l.tasks["web-search"].price, "$0.002000");
  const r = await al("/route/token-price", { input: { symbol: "ETH" } });
  assert.equal(r.status, 402);
  const pr = JSON.parse(Buffer.from(r.headers.get("PAYMENT-REQUIRED"), "base64").toString());
  assert.equal(pr.accepts[0].amount, "2300"); assert.equal(pr.accepts[0].maxTimeoutSeconds, 300);
  assert.ok(pr.extensions?.bazaar?.info?.input, "402 Bazaar bilgisi taşımalı"); assert.equal(pr.resource.serviceName ?? "Token price", "Token price");
  ok("GET /route görevleri ve fiyatları listeler; ödemesiz POST 402 (token-price 2300 = 0,0023 $, 300 sn)");
}
{
  const { al, sayac } = kur({ "anchor-price": "hata" });
  const r = await al("/route/token-price", { input: { symbol: "eth" } }, ODEME);
  const g = await r.json();
  assert.equal(r.status, 200, JSON.stringify(g)); assert.equal(g.result.normalized.usd, 3120.5); assert.equal(g.seller, "agentsvc-prices");
  assert.equal(sayac.verify, 1); assert.equal(sayac.settle, 1);
  assert.equal(sayac.saticiImza["anchor-price"], 1); assert.equal(sayac.saticiImza["agentsvc-prices"], 1);
  assert.ok(sayac.sonSettleExt?.bazaar, "tahsilat isteği Bazaar uzantısını taşımalı");
  ok("ilk satıcı ödemeden sonra 500 verdi → ikinciye geçti; gerçek x402 istemcisi iki satıcıya da imzalı ödedi; ajan 1 kez tahsil edildi");
}
{
  const { al, sayac } = kur({ "anchor-price": "hata", "agentsvc-prices": "bos" });
  const r = await al("/route/token-price", { input: { symbol: "ETH" } }, ODEME);
  assert.equal(r.status, 502); assert.equal(sayac.settle, 0); assert.match((await r.json()).error, /not charged/);
  ok("hiçbir satıcı teslim edemezse 502 ve ajanın ödemesi tahsil EDİLMEZ (settle 0)");
}
{
  const { al, sayac } = kur({ "halowerk-extract": "sisir" });
  const r = await al("/route/web-extract", { input: { url: "https://example.com" } }, ODEME);
  const g = await r.json();
  assert.equal(r.status, 200); assert.ok(!sayac.saticiImza["halowerk-extract"], "şişiren satıcıya imza gitmemeli");
  assert.match(g.result.normalized.markdown, /Example Domain/);
  ok("ilanın 10 katını isteyen satıcıya imza gönderilmez; sıradaki satıcıdan teslim alınır");
}
{
  const { al, sayac } = kur({});
  const a = await al("/route/web-search", { input: { query: "base gas" }, idempotencyKey: "is-1" }, ODEME);
  const b = await al("/route/web-search", { input: { query: "base gas" }, idempotencyKey: "is-1" }, ODEME);
  assert.equal(a.status, 200); assert.equal(b.status, 200); assert.equal((await b.json()).replay, true);
  assert.equal(sayac.settle, 1); assert.equal(Object.values(sayac.saticiImza).reduce((x, y) => x + y, 0), 1);
  ok("aynı idempotencyKey: ikinci çağrı tekrar oynatılır, ikinci tahsilat ve ikinci satıcı ödemesi yok");
}
{
  const { al, sayac } = kur({});
  const r = await al("/route/token-price", { input: { symbol: "not a symbol!" } }, ODEME);
  assert.equal(r.status, 400); assert.equal(sayac.verify, 0); assert.equal(sayac.settle, 0);
  const u = await al("/route/yok", { input: {} });
  assert.equal(u.status, 404);
  ok("geçersiz girdi 400 (doğrulama/tahsilat yok); bilinmeyen görev 404");
}
console.log(`yönlendirici worker: ${n}/6`);

// 1.12.1: one-time operator self-test pays sellers, never settles an agent payment, runs once.
{
  const { uygulamaKur: kur2 } = await import("../src/app.js");
  let settle = 0, imza = 0;
  const fac = { getSupported: async () => ({ kinds: [{ x402Version: 2, scheme: "exact", network: "eip155:8453" }], extensions: [], signers: {} }), verify: async () => ({ isValid: true }), settle: async () => { settle++; return { success: true }; } };
  const saticiFetch = async (istek) => {
    const s = Object.values(GOREVLER).flatMap((g) => g.saticilar).find((x) => { const [u] = x.istek({ query: "q", url: "https://example.com", symbol: "ETH" }); return new URL(u).origin + new URL(u).pathname === new URL(istek.url).origin + new URL(istek.url).pathname; });
    if (istek.headers.get("PAYMENT-SIGNATURE")) { imza++; return json({ usd: 1, results: [{ title: "t", url: "https://x.org" }], markdown: "# Example Domain\n\nlong enough text here." }); }
    const pr = { x402Version: 2, resource: { url: istek.url }, accepts: [{ scheme: "exact", network: "eip155:8453", amount: String(s.fiyat), asset: USDC, payTo: s.payTo, maxTimeoutSeconds: 60, extra: { name: "USD Coin", version: "2" } }] };
    return new Response("{}", { status: 402, headers: { "PAYMENT-REQUIRED": Buffer.from(JSON.stringify(pr)).toString("base64") } });
  };
  const k = kur2({ chain: base, network: "eip155:8453", rpcUrl: ["http://127.0.0.1:1"], privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d", facilitator: fac, facilitatorName: "t", price: "$0.02",
    adres: { noterUsdc: "0x722CC9E982008e55612fB86E184B1730ec9a26Cc", noterAgi: "0x246a17b76e5F3cdF960683f70D1169677488f514", usdc: USDC, agi: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80", quoter: "0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a", router02: "0x2626664c2603336E57B271c5C0b26F421741e481" },
    lp: BASE_LP, lpPrice: "$0.01", watchPrice: "$0.05", tokenCheckPrice: "$0.01", dataPrice: "$0.001", txCheckPrice: "$0.01", exitCheckPrice: "$0.02", exitGuardPrice: "$3", toolManifests: TOOL_MANIFESTS, publicUrl: KOK, saticiFetch });
  const m = new Map(); const kv = { get: async (x) => m.get(x) ?? null, put: async (x, v) => { m.set(x, v); } };
  const r1 = await k.rotaOzTest(kv); const r2 = await k.rotaOzTest(kv);
  assert.equal(r1.durum, "done"); assert.equal(r2.skipped, "done");
  assert.deepEqual(Object.values(r1.sonuc).map((x) => x.status), [200]);
  assert.equal(imza, 1); assert.equal(settle, 0);
  const g = await (await k.app.fetch(new Request(KOK + "/route/selftest"), { WATCH_KV: kv })).json();
  assert.equal(g.durum, "done");
  console.log("  ✔ öz-test: yalnız arama, 1 satıcı ödemesi, 0 ajan tahsilatı, yalnız bir kez çalışır; GET /route/selftest sonucu verir");
}
