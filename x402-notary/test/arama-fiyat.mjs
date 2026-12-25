// Web araması: elle konan fiyat; zararına satıcı yalnız yedek; fark günlük kayıp tavanına yazılır.
import assert from "node:assert"; import { yonlendiriciKur } from "../src/yonlendirici.js"; import { KATALOG } from "../src/yonlendirici-katalog.js";
const kur = (kotu) => { const m = new Map(), sira = []; const y = yonlendiriciKur({ katalog: KATALOG, depo: { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } }, ajanDogrula: async () => ({ gecerli: true }), ajanTahsil: async () => ({ basarili: true, tx: "0x" }), saticiyaOde: async (s) => { sira.push(s.id); return { odendi: true, yanit: s.id === kotu ? new Response("{}", { status: 500 }) : new Response(JSON.stringify({ results: [{ title: "t", url: "https://x.org" }] })) }; } }); return { y, m, sira }; };
const G = { kategori: "web-search", girdi: { query: "q" }, odeme: {} }, gun = "kayip:" + new Date().toISOString().slice(0, 10);
let k = kur(); assert.equal(k.y.teklif("web-search").ajanFiyati, 3500n); let r = await k.y.isle(G); assert.equal(r.govde.charged, "3500"); assert.deepEqual(k.sira, ["agentsearchhq-search"]); assert.equal(k.m.get(gun), undefined);
k = kur("agentsearchhq-search"); r = await k.y.isle(G); assert.equal(r.govde.seller, "cyberwarex-search"); assert.equal(k.m.get(gun), String(3000 + 850)); // başarısız satıcı + fiyat farkı
await k.y.isle(G); assert.deepEqual(k.sira.slice(2), ["agentsearchhq-search", "cyberwarex-search"]); // sicili bozulsa da ucuz satıcı önce denenir
k.m.set(gun, "200000"); assert.equal((await k.y.isle(G)).durum, 503);
assert.equal(kur().y.teklif("token-price").ajanFiyati, 2300n); assert.equal((await kur().y.isle({ ...G, girdi: { query: "a".repeat(401) } })).durum, 200);
console.log("  ✔ web araması fiyatı 0.0035; yedek yalnız sırası gelince; fark tavana sayılır");
