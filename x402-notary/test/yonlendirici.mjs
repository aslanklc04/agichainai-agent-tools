// Teslim garantili yönlendirici: birim testleri + gerçek x402 istemcisiyle fiyat sabitleme testi (para harcamaz).
import assert from "node:assert";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { yonlendiriciKur, teklif, guvenilirlik } from "../src/yonlendirici.js";
import { pinnedPaymentPolicy } from "../../src/x402guard.js";

let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };
const depo = () => { const m = new Map(); return { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, structuredClone(v)); } }; };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const SAT = (id, fiyat, payTo = "0x" + id.charCodeAt(0).toString(16).padStart(40, "0")) => ({ id, url: `https://${id}.test/x`, fiyat: BigInt(fiyat), payTo });

// Sahte ödeme katmanı: kayıt tutar; satıcı davranışı haritadan.
const kur = (davranis, ek = {}) => {
  const log = { saticiOdeme: [], tahsil: 0, dogrula: 0, sira: [] };
  const r = yonlendiriciKur({
    katalog: { search: [SAT("a", 1000), SAT("b", 2000), SAT("c", 1500)] },
    depo: depo(),
    saticiyaOde: async (s) => {
      const d = davranis[s.id];
      log.sira.push("ode:" + s.id);
      if (d === "fazla-fiyat") return { odendi: false, hata: "price above listing; not signed" };
      log.saticiOdeme.push(s.id);
      if (d === "ok") return { odendi: true, yanit: json({ results: [1, 2] }) };
      if (d === "bos") return { odendi: true, yanit: json({}) };
      return { odendi: true, yanit: json({ error: "upstream" }, 500) };
    },
    ajanDogrula: async () => { log.dogrula++; log.sira.push("dogrula"); return { gecerli: true }; },
    ajanTahsil: async () => { log.tahsil++; log.sira.push("tahsil"); return { basarili: true, tx: "0xabc" }; },
    ...ek,
  });
  return { r, log };
};

{
  const { r } = kur({});
  const t = await r.isle({ kategori: "search", girdi: {} });
  assert.equal(t.durum, 402); assert.equal(t.govde.price, String(teklif([SAT("a", 1000), SAT("b", 2000)]).ajanFiyati));
  assert.equal(teklif([SAT("b", 2000)]).ajanFiyati, 2300n);
  ok("ödemesiz istek: 402, fiyat = en pahalı aday + %15 (2000 → 2300)");
}
{
  const { r, log } = kur({ a: "500", b: "bos", c: "500" });
  const t = await r.isle({ kategori: "search", girdi: {}, odeme: { x: 1 } });
  assert.equal(t.durum, 502); assert.equal(log.tahsil, 0); assert.equal(log.saticiOdeme.length, 3);
  assert.match(t.govde.error, /not charged/);
  ok("hiçbir satıcı teslim edemezse ajan tahsil EDİLMEZ (3 deneme, 0 tahsilat)");
}
{
  const { r, log } = kur({ a: "500", b: "ok", c: "ok" });
  const t = await r.isle({ kategori: "search", girdi: {}, odeme: { x: 1 } });
  assert.equal(t.durum, 200); assert.equal(log.tahsil, 1);
  assert.ok(log.sira.indexOf("tahsil") > log.sira.lastIndexOf(log.sira.find((x) => x.startsWith("ode:"))), "tahsilat teslimden sonra");
  assert.deepEqual(t.govde.attempts.map((a) => a.teslim), [false, true]);
  ok("ilk satıcı başarısızsa sıradakine geçer; ajan yalnız teslimden SONRA bir kez tahsil edilir");
}
{
  const { r, log } = kur({ a: "fazla-fiyat", b: "ok", c: "ok" });
  const t = await r.isle({ kategori: "search", girdi: {}, odeme: { x: 1 } });
  assert.equal(t.durum, 200); assert.ok(!log.saticiOdeme.includes("a"));
  ok("fiyatı şişiren satıcıya ödeme yapılmaz, sıradakine geçilir");
}
{
  const { r, log } = kur({ a: "ok", b: "ok", c: "ok" });
  const t1 = await r.isle({ kategori: "search", girdi: {}, odeme: { x: 1 }, idempotencyKey: "k1" });
  const t2 = await r.isle({ kategori: "search", girdi: {}, odeme: { x: 1 }, idempotencyKey: "k1" });
  assert.equal(t1.durum, 200); assert.equal(t2.durum, 200); assert.ok(t2.tekrar);
  assert.equal(log.tahsil, 1); assert.equal(log.saticiOdeme.length, 1);
  ok("aynı idempotencyKey ile tekrar: ikinci tahsilat ve ikinci satıcı ödemesi yok");
}
{
  const { r } = kur({ a: "500", b: "ok", c: "ok" });
  for (let i = 0; i < 6; i++) await r.isle({ kategori: "search", girdi: {}, odeme: { x: i } });
  const sira = (await r.sirala("search")).map((s) => s.id);
  assert.notEqual(sira[0], "a"); assert.equal(sira[2], "a");
  assert.ok(guvenilirlik({ basari: 0, deneme: 6 }) < guvenilirlik({ basari: 6, deneme: 6 }));
  assert.equal((await r.istatistik("a")).kayipAtomik, String(1000n * BigInt((await r.istatistik("a")).deneme)));
  ok("başarısız satıcı ölçüldükçe sona iner; yönlendiricinin kaybı satıcı başına kaydedilir");
}

// Gerçek x402 v2 istemcisi + fiyat/alıcı sabitleme: sahte satıcı ilanın 10 katını isterse imza ATILMAZ.
{
  const hesap = privateKeyToAccount(generatePrivateKey()); // fonsuz
  const payTo = "0x00000000000000000000000000000000000000a1";
  const satici = (istenen) => {
    let imzaGeldi = 0;
    const f = async (u, init) => {
      const h = u instanceof Request ? u.headers : new Headers(init?.headers);
      if (h.get("PAYMENT-SIGNATURE")) { imzaGeldi++; return json({ results: ["ok"] }); }
      const pr = { x402Version: 2, resource: { url: u instanceof Request ? u.url : String(u), description: "t", mimeType: "application/json" }, accepts: [{ scheme: "exact", network: "eip155:8453", amount: String(istenen), asset: USDC, payTo, maxTimeoutSeconds: 60, extra: { name: "USD Coin", version: "2" } }] };
      return new Response("{}", { status: 402, headers: { "PAYMENT-REQUIRED": Buffer.from(JSON.stringify(pr)).toString("base64") } });
    };
    return { f, imza: () => imzaGeldi };
  };
  const odeyici = (alt, ilan) => wrapFetchWithPaymentFromConfig(alt, { schemes: [{ network: "eip155:*", client: new ExactEvmScheme(hesap) }], policies: [pinnedPaymentPolicy({ network: "eip155:8453", asset: USDC, maxAmount: ilan, payTo })] });
  const durust = satici(1000);
  const r1 = await odeyici(durust.f, 1000n)("https://s.test/x");
  assert.equal(r1.status, 200); assert.equal(durust.imza(), 1);
  const sisiren = satici(10000);
  let hata = null; try { await odeyici(sisiren.f, 1000n)("https://s.test/x"); } catch (e) { hata = e; }
  assert.ok(hata, "şişirilmiş fiyatta istemci hata vermeli"); assert.equal(sisiren.imza(), 0);
  ok("gerçek @x402/fetch: ilan fiyatında öder; 10 kat fiyatta hiç imza göndermez");
}
console.log(`yönlendirici: ${n}/7`);
