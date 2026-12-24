// 1.13.6 toplu + örneklemeli huni sayacı: yazma sayısı, nadir basamakların tam sayımı, tahminin yansızlığı.
import assert from "node:assert";
import { huniTopla, huniBosalt, huniSifirla, huniOku, ornekOrani, YAZMA_TAVANI, ODEME_TAVANI } from "../src/huni.js";
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };
const yeniKv = () => { const m = new Map(); const kv = { m, yazma: 0, get: async (k) => m.get(k) ?? null, put: async (k, v) => { kv.yazma++; m.set(k, v); }, list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) }; return kv; };
const T = Date.parse("2026-12-14T08:00:00Z");
const hemen = () => Promise.resolve(); // bekleme yok: söz hemen boşaltır (sırayla çalıştırıldığında pencere = aynı tik)

// 1) Aynı pencerede gelen 30 olay tek yazma olur; toplamlar doğru.
{
  huniSifirla(); const kv = yeniKv();
  let bitir; const kapi = new Promise((r) => (bitir = r));
  const sozler = [];
  for (let i = 0; i < 30; i++) sozler.push(huniTopla(kv, { path: "/tx-check", status: 402, ua: "node" }, T, { bekle: () => kapi }));
  sozler.push(huniTopla(kv, { path: "/tx-check/lite", status: 200, ua: "python-httpx" }, T, { bekle: () => kapi }));
  bitir(); await Promise.all(sozler);
  const k = JSON.parse(kv.m.get("f:2026-12-14"));
  assert.equal(kv.yazma, 1); assert.equal(k.steps.paywall402, 30); assert.equal(k.steps.lite, 1); assert.equal(k.events, 31); assert.ok(!k.sampled);
  ok("bir pencerede 31 olay → 1 KV yazması, sayılar tam");
}
// 2) Eşik: 50 olay beklemeden boşaltır.
{
  huniSifirla(); const kv = yeniKv(); const asla = () => new Promise(() => {});
  for (let i = 0; i < 50; i++) await (i === 49 ? huniTopla(kv, { path: "/tx-check", status: 402 }, T, { bekle: asla }) : (huniTopla(kv, { path: "/tx-check", status: 402 }, T, { bekle: asla }), null));
  assert.equal(kv.yazma, 1); assert.equal(JSON.parse(kv.m.get("f:2026-12-14")).steps.paywall402, 50);
  ok("eşik (50 olay) beklemeden tek yazma");
}
// 3) Nadir basamaklar (ücretli, lite, hata, reddedilen ödeme) örneklenmez; 402 örneklenir ve ağırlıklanır.
{
  huniSifirla(); const kv = yeniKv();
  kv.m.set("f:2026-12-14", JSON.stringify({ writes: 1000, events: 1000, steps: {}, paths: {}, self: {}, clients: {} }));
  await huniTopla(kv, { path: "/base/gas", status: 200, odemeli: true, ua: "x402-fetch" }, T, { bekle: hemen }); // öğrenme yazması (writes=151)
  assert.equal(ornekOrani(1010), 4);
  let r = 0; const sirali = () => [0.9, 0.1][r++ % 2]; // yarısı alınır (0.1 < 1/4), yarısı atlanır
  for (let i = 0; i < 8; i++) await huniTopla(kv, { path: "/lp-lock", status: 402, ua: "Mozilla bot" }, T, { bekle: hemen, rastgele: sirali });
  for (let i = 0; i < 3; i++) await huniTopla(kv, { path: "/token-check", status: 200, odemeli: true }, T, { bekle: hemen, rastgele: () => 0.99 });
  await huniTopla(kv, { path: "/tx-check", status: 402, odemeli: true }, T, { bekle: hemen, rastgele: () => 0.99 });
  await huniTopla(kv, { path: "/tx-check", status: 503, odemeli: true, method: "POST", asama: "facilitator" }, T, { bekle: hemen, rastgele: () => 0.99 });
  const k = (await huniOku(kv, 1, T))[0];
  assert.equal(k.steps.paid, 4); assert.equal(k.steps.paymentRejected, 1); assert.equal(k.steps.paidError, 1);
  assert.equal(k.paymentEvents, 6, "payment steps live in their own keys");
  assert.equal(k.steps.paywall402, 4 * 4); assert.equal(k.sampled, true);
  ok("ücretli/reddedilen/hata tam sayılıyor; 402 örneklenip ağırlıklanıyor (sampled: true)");
}
// 4) Kendi canlı kontrolümüz örneklenmez, müşteri sayılmaz.
{
  huniSifirla(); const kv = yeniKv();
  kv.m.set("f:2026-12-14", JSON.stringify({ writes: 2500, steps: {}, paths: {}, self: {}, clients: {} }));
  await huniTopla(kv, { path: "/lp-lock", status: 200, odemeli: true }, T, { bekle: hemen });
  for (let i = 0; i < 5; i++) await huniTopla(kv, { path: "/tx-check", status: 402, ua: "agichainai-live-check/1" }, T, { bekle: hemen, rastgele: () => 0.99 });
  const k = JSON.parse(kv.m.get("f:2026-12-14"));
  assert.equal(k.self.paywall402, 5); assert.equal(k.steps.paywall402, undefined);
  ok("kendi canlı kontrolümüz ayrı ve tam");
}
// 5) Gün sınırı: iki günün olayları ayrı kayıtlara yazılır.
{
  huniSifirla(); const kv = yeniKv(); let bitir; const kapi = new Promise((r) => (bitir = r));
  const a = huniTopla(kv, { path: "/tx-check", status: 402 }, Date.parse("2026-12-14T23:59:59Z"), { bekle: () => kapi });
  const b = huniTopla(kv, { path: "/tx-check", status: 402 }, Date.parse("2026-12-15T00:00:01Z"), { bekle: () => kapi });
  bitir(); await Promise.all([a, b]);
  assert.equal(JSON.parse(kv.m.get("f:2026-12-14")).steps.paywall402, 1); assert.equal(JSON.parse(kv.m.get("f:2026-12-15")).steps.paywall402, 1);
  ok("gün sınırında iki ayrı kayıt");
}
// 6) Benzetim: 14 Aralık karışımına yakın (%85 402, %8 keşif, %4 ödemesiz paidError yoklaması, %3 ücretli/lite), her olay ayrı pencerede (toplama hiç yardım etmiyor: en kötü durum).
{
  const sonuc = [];
  for (const [tohum, N] of [[1, 1000], [2, 1000], [3, 1000], [4, 2000], [5, 2000]]) {
    huniSifirla(); const kv = yeniKv();
    let s = tohum * 9301; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647); let s2 = tohum * 7919 + 13; const rnd2 = () => { s2 = (s2 * 1103515245 + 12345) % 2147483648; return s2 / 2147483648; };
    const gercek = { paywall402: 0, discovery: 0, paid: 0, lite: 0 };
    for (let i = 0; i < N; i++) {
      const x = rnd(); const ol = x < 0.85 ? { path: "/lp-lock", status: 402 } : x < 0.93 ? { path: "/openapi.json", status: 200 } : x < 0.97 ? { path: "/route/web-search", status: 404, method: "GET" } : x < 0.985 ? { path: "/base/gas", status: 200, odemeli: true } : { path: "/tx-check/lite", status: 200 };
      const sn = x < 0.85 ? "paywall402" : x < 0.93 ? "discovery" : x < 0.97 ? "probe" : x < 0.985 ? "paid" : "lite"; gercek[sn] = (gercek[sn] || 0) + 1;
      await huniTopla(kv, ol, T, { bekle: hemen, rastgele: rnd2 });
    }
    const k = (await huniOku(kv, 1, T))[0];
    assert.equal(k.steps.paid, gercek.paid); assert.equal(k.steps.lite, gercek.lite);
    sonuc.push({ N, yazma: kv.yazma, capped: !!k.capped, gercek402: gercek.paywall402, tahmin402: k.steps.paywall402 });
  }
  const ortHata = sonuc.reduce((a, r) => a + Math.abs(r.tahmin402 - r.gercek402) / r.gercek402, 0) / sonuc.length;
  console.log("    benzetim:", JSON.stringify(sonuc), "ortalama 402 hatası %" + (ortHata * 100).toFixed(1));
  assert.ok(sonuc.every((r) => r.yazma <= YAZMA_TAVANI && !r.capped), "2.000 olaylık gün bile tavana çarpmamalı");
  assert.ok(ortHata < 0.15);
  ok("1.000–2.000 olay/gün en kötü durumda bile tavan altında; nadir basamaklar tam, 402 tahmini %15 içinde");
}
// 7) Her olay YENİ bir isolate'e düşerse (gerçekte olan buydu) da tavan dolmaz ve tahmin doğru kalır.
{
  const sonuc = [];
  for (const tohum of [1, 2, 3, 4, 5]) {
    const kv = yeniKv(); let s = tohum * 7919 + 13; const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
    for (let i = 0; i < 2000; i++) { huniSifirla(); await huniTopla(kv, { path: "/lp-lock", status: 402 }, T, { bekle: hemen, rastgele: rnd }); }
    const k = JSON.parse(kv.m.get("f:2026-12-14")); sonuc.push({ yazma: kv.yazma, capped: !!k.capped, tahmin: k.steps.paywall402 });
  }
  console.log("    her olay yeni isolate, gerçek 2000:", JSON.stringify(sonuc));
  assert.ok(sonuc.every((r) => r.yazma <= YAZMA_TAVANI && !r.capped && Math.abs(r.tahmin - 2000) / 2000 < 0.35));
  ok("yeni isolate'ler günün yazma sayısını öğreniyor; 2.000 olayda tavan dolmuyor");
}
console.log(`huni-toplu: ${n}/7`);
// 1.14.4) Payment steps are written at once to their own keys: no lost update between parallel isolates, not blocked by the day cap.
{
  huniSifirla(); const kv = yeniKv();
  kv.m.set("f:2026-12-14", JSON.stringify({ writes: YAZMA_TAVANI, capped: true, events: 9, steps: { paywall402: 9 }, paths: {}, self: {}, clients: {} }));
  // two "isolates" racing: both read the shared record before either writes — payments must still both count
  await Promise.all([huniTopla(kv, { path: "/lp-lock", status: 200, odemeli: true, ua: "x402-fetch" }, T, { bekle: hemen }), huniTopla(kv, { path: "/token-check", status: 200, odemeli: true, ua: "node" }, T, { bekle: hemen })]);
  const k = (await huniOku(kv, 1, T))[0];
  assert.equal(k.steps.paid, 2); assert.equal(k.steps.paywall402, 9); assert.equal(k.capped, true);
  assert.equal(k.paths["/lp-lock paid"], 1); assert.equal(k.clients["paid x402Client"], 1);
  assert.equal(JSON.parse(kv.m.get("f:2026-12-14")).steps.paid, undefined, "shared record untouched");
  ok("ödemeler ayrı anahtarlara anında yazılıyor; yarışta ve tavan dolduğunda kaybolmuyor");
}
