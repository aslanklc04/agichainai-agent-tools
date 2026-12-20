// Huni sayacı: sınıflama, kendi kontrolümüzün ayrılması, kişisel veri yokluğu, yazma tavanı, okuma.
import assert from "node:assert";
import { huniSinifi, huniSay, huniOku, YAZMA_TAVANI } from "../src/huni.js";
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };
const kvm = new Map(); const kv = { get: async (k) => kvm.get(k) ?? null, put: async (k, v) => kvm.set(k, v) };
const T = Date.parse("2026-12-12T08:00:00Z");

assert.equal(huniSinifi({ path: "/tx-check/lite", status: 200 }), "lite");
assert.equal(huniSinifi({ path: "/token-check/lite", status: 429 }), "liteLimited");
assert.equal(huniSinifi({ path: "/tx-check", status: 402, odemeli: false }), "paywall402");
assert.equal(huniSinifi({ path: "/tx-check", status: 402, odemeli: true }), "paymentRejected");
assert.equal(huniSinifi({ path: "/token-check", status: 200, odemeli: true }), "paid");
assert.equal(huniSinifi({ path: "/token-check", status: 400 }), "invalidInput");
assert.equal(huniSinifi({ path: "/llms.txt", status: 200 }), "discovery");
assert.equal(huniSinifi({ path: "/status", status: 200 }), null);
assert.equal(huniSinifi({ path: "/funnel", status: 200 }), null);
assert.equal(huniSinifi({ path: "/receipt/0xabc", status: 200 }), null);
ok("sınıflama: lite / 402 / ücretli / keşif / sayılmayan");

await huniSay(kv, { path: "/tx-check/lite", status: 200, ua: "python-httpx/0.27" }, T);
await huniSay(kv, { path: "/tx-check/lite", status: 200, ua: "python-httpx/0.27" }, T);
await huniSay(kv, { path: "/tx-check", status: 402, odemeli: false, ua: "node" }, T);
await huniSay(kv, { path: "/tx-check", status: 402, odemeli: false, ua: "agichainai-live-check/1" }, T);
assert.equal(await huniSay(kv, { path: "/status", status: 200 }, T), false);
const k = JSON.parse(kvm.get("f:2026-12-12"));
assert.deepEqual(k.steps, { lite: 2, paywall402: 1 });
assert.deepEqual(k.self, { paywall402: 1 });
assert.equal(k.paths["/tx-check/lite lite"], 2);
ok("sayım + kendi canlı kontrolümüz müşteri sayılmıyor");

const metin = kvm.get("f:2026-12-12");
assert.ok(!/0x[0-9a-f]{40}/i.test(metin) && !/httpx|node/.test(metin) && !/\d+\.\d+\.\d+\.\d+/.test(metin));
ok("kayıtta IP, adres ya da User-Agent yok");

const kvm2 = new Map(); const kv2 = { get: async (x) => kvm2.get(x) ?? null, put: async (x, v) => kvm2.set(x, v) };
let yazma = 0; const kv2s = { get: kv2.get, put: async (x, v) => { yazma++; return kv2.put(x, v); } };
for (let i = 0; i < YAZMA_TAVANI + 50; i++) await huniSay(kv2s, { path: "/tx-check/lite", status: 200 }, T);
assert.equal(yazma, YAZMA_TAVANI + 1); assert.equal(JSON.parse(kvm2.get("f:2026-12-12")).capped, true);
ok(`yazma tavanı: ${YAZMA_TAVANI} + 1 işaret yazması, sonra durur`);

const g = await huniOku(kv, 3, T);
assert.equal(g.length, 3); assert.equal(g[0].date, "2026-12-12"); assert.equal(g[0].steps.lite, 2); assert.deepEqual(g[1].steps, {});
assert.equal((await huniOku(null, 2, T))[0].steps && true, true);
ok("okuma: son günler, KV yoksa boş");

// KV okuma hatası isteği bozmaz: sayaç sıfırdan başlar; yazma hatası middleware'de .catch ile yutulur.
const bozuk = { get: async () => { throw new Error("kv down"); }, put: async () => {} };
assert.equal(await huniSay(bozuk, { path: "/tx-check/lite", status: 200 }, T), true);
ok("KV okuma hatası fırlatmaz");
// 1.20.1: korumalı takas karar sınıfları ve teklif hacmi (yalnız ALLOW, kendi kontrolümüz hariç).
assert.equal(huniSinifi({ path: "/swap/guarded", status: 200, karar: "BLOCK" }), "swapBlock");
assert.equal(huniSinifi({ path: "/swap/guarded", status: 200, karar: "ALLOW_WITH_WARNING" }), "swapAllow");
assert.equal(huniSinifi({ path: "/sol/swap/guarded", status: 200, karar: "FLAG" }), "swapFlag");
assert.equal(huniSinifi({ path: "/sol/swap/guarded", status: 400 }), "swapInvalid");
assert.equal(huniSinifi({ path: "/swap/guarded", status: 502 }), "swapError");
assert.equal(huniSinifi({ path: "/swap/guarded", status: 429 }), "swapLimited");
const kvm3 = new Map(); const kv3 = { get: async (x) => kvm3.get(x) ?? null, put: async (x, v) => kvm3.set(x, v) };
await huniSay(kv3, { path: "/swap/guarded", status: 200, karar: "ALLOW", usd: "25.50", ua: "node" }, T);
await huniSay(kv3, { path: "/swap/guarded", status: 200, karar: "ALLOW", usd: "4.5", ua: "node" }, T);
await huniSay(kv3, { path: "/swap/guarded", status: 200, karar: "BLOCK", usd: "100", ua: "node" }, T);
await huniSay(kv3, { path: "/swap/guarded", status: 200, karar: "ALLOW", usd: "999", ua: "agichainai-live-check/1" }, T);
const g3 = (await huniOku(kv3, 1, T))[0];
assert.deepEqual(g3.steps, { swapAllow: 2, swapBlock: 1 });
assert.deepEqual(g3.quotedUsd, { "/swap/guarded": 30 });
assert.deepEqual(g3.ownLiveCheck, { swapAllow: 1 });
ok("korumalı takas: karar sınıfları, teklif hacmi yalnız ALLOW ve müşteri");
console.log(`huni: ${n}/7`);

// 1.11.1: method/status on error steps, client classes, 405 on GET for POST-only tools
{
  const { uaSinifi } = await import("../src/huni.js");
  assert.equal(uaSinifi(""), "none");
  assert.equal(uaSinifi("x402-fetch/1.0"), "x402Client");
  assert.equal(uaSinifi("Mozilla/5.0 (compatible; Googlebot/2.1)"), "crawler");
  assert.equal(uaSinifi("python-httpx/0.27"), "script");
  assert.equal(uaSinifi("Mozilla/5.0 (Windows NT 10.0) Chrome/130"), "browser");
  const m = new Map(); const kv = { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } };
  const T = Date.parse("2026-12-12T12:00:00Z");
  await huniSay(kv, { path: "/tx-check", status: 404, method: "GET", ua: "curl/8" }, T);
  await huniSay(kv, { path: "/tx-check", status: 402, method: "POST", ua: "Mozilla/5.0 bot" }, T);
  const k = JSON.parse(m.get("f:2026-12-12"));
  assert.equal(k.paths["/tx-check paidError GET 404"], 1);
  assert.equal(k.paths["/tx-check paywall402"], 1);
  assert.equal(k.clients["paidError script"], 1);
  assert.equal(k.clients["paywall402 crawler"], 1);
  assert.ok(!JSON.stringify(k).includes("curl"), "UA must not be stored");
  console.log("  ✔ hata adımlarında yöntem/durum, istemci sınıfları, UA saklanmıyor");
}
assert.equal((await import("../src/huni.js")).huniSinifi({ path: "/tx-check", status: 405 }), "wrongMethod"); console.log("  ✔ 405 = wrongMethod");

// 1.11.2: error stage and payment-header flag on error paths (fixed words only)
{
  const m = new Map(); const kv = { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } };
  const T = Date.parse("2026-12-13T12:00:00Z");
  await huniSay(kv, { path: "/lp-lock", status: 503, method: "GET", odemeli: true, asama: "chain", ua: "x402-fetch/2" }, T);
  await huniSay(kv, { path: "/base/gas", status: 503, method: "GET", odemeli: false, asama: "facilitator" }, T);
  await huniSay(kv, { path: "/tx-check", status: 500, method: "POST", odemeli: true, asama: "<script>" }, T);
  const k = JSON.parse(m.get("f:2026-12-13"));
  assert.equal(k.paths["/lp-lock paidError GET 503 chain pay"], 1);
  assert.equal(k.paths["/base/gas paidError GET 503 facilitator"], 1);
  assert.equal(k.paths["/tx-check paidError POST 500 pay"], 1, "unknown stage words are dropped");
  assert.equal(k.clients["paidError x402Client"], 1);
  console.log("  ✔ hata aşaması ve ödeme başlığı işareti (yalnızca sabit kelimeler)");
}
