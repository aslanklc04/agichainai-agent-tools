// AGI hediyesi ara katmanı: sahte zincir okuyucu/yazıcı ile. Ağa gitmez.
import assert from "node:assert";
import { Hono } from "hono";
import { hediyeKur, kabulOku } from "../src/hediye.js";
import { encodePaymentResponseHeader } from "@x402/core/http";
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };
const KURUCU = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426";
const A = "0x1111111111111111111111111111111111111111", P = "0x2222222222222222222222222222222222222222";
function kur({ kalan = 10n, dur = false, aldi = [] } = {}) {
  const gonderilen = []; let cagri = 0;
  const okur = {
    readContract: async ({ functionName, args }) => ({ kalan, miktar: 1000n * 10n ** 18n, durduruldu: dur, aldi: aldi.includes(args?.[0]) })[functionName],
    getBalance: async () => 10n ** 16n,
    simulateContract: async ({ args }) => ({ request: { args } }),
  };
  const yazar = { account: { address: "0x36FBcbB32E384F147919ffbAA918314D9b0C04B6" }, writeContract: async (r) => { gonderilen.push(r.args[0]); return "0x" + "ab".repeat(32); } };
  const app = new Hono();
  app.use("*", hediyeKur({ okur, yazar, adres: "0x3333333333333333333333333333333333333333", haric: [KURUCU], publicUrl: "https://w.test" }));
  app.get("/token-check/lite", (c) => { cagri++; return c.json({ verdict: "SAFE" }); });
  app.get("/token-check", (c) => {
    cagri++;
    if (!c.req.header("PAYMENT-SIGNATURE")) return c.json({ x402Version: 2, accepts: [] }, 402);
    return c.json({ verdict: "SAFE" }, 200, { "PAYMENT-RESPONSE": encodePaymentResponseHeader({ success: true, transaction: "0x" + "cd".repeat(32), network: "eip155:8453", payer: P }) });
  });
  app.get("/route", (c) => c.json({ list: true }));
  const al = (yol, h = {}) => app.fetch(new Request("https://w.test" + yol, { headers: h }));
  return { al, gonderilen, cagri: () => cagri };
}
assert.deepEqual(kabulOku("accept; wallet=" + A), { kabul: true, cuzdan: A });
assert.equal(kabulOku("no").kabul, false); assert.equal(kabulOku(undefined).kabul, false);
ok("başlık ayrıştırma");
{
  const t = kur();
  let r = await t.al("/token-check/lite"); assert.equal(r.status, 200); assert.equal((await r.json()).agiGift, undefined);
  r = await t.al("/token-check/lite", { "AGI-GIFT": "accept" }); const n0 = await r.json();
  assert.equal(r.status, 200); assert.equal(n0.agiGift.status, "need-wallet"); assert.deepEqual(t.gonderilen, []);
  r = await t.al("/token-check/lite", { "AGI-GIFT": "accept; wallet=" + A }); const j = await r.json();
  assert.equal(r.status, 200); assert.equal(j.verdict, "SAFE"); assert.equal(j.agiGift.status, "sent"); assert.deepEqual(t.gonderilen, [A]);
  assert.equal(t.cagri(), 3);
  ok("lite: başlıksız da hizmet verilir (hediye yok); cüzdansız kabulde hizmet + 'need-wallet'; cüzdanlı kabulde hediye");
}
{
  const t = kur();
  let r = await t.al("/token-check"); assert.equal(r.status, 402); const j = await r.json(); assert.ok(j.agiGift && j.agiGift.optional === true && j.x402Version === 2);
  r = await t.al("/token-check", { "PAYMENT-SIGNATURE": "x" }); assert.equal(r.status, 200); assert.equal((await r.json()).agiGift, undefined);
  assert.deepEqual(t.gonderilen, []);
  r = await t.al("/token-check", { "PAYMENT-SIGNATURE": "x", "AGI-GIFT": "accept" }); const k = await r.json();
  assert.equal(r.status, 200); assert.equal(k.agiGift.wallet, P); assert.deepEqual(t.gonderilen, [P]); assert.ok(r.headers.get("PAYMENT-RESPONSE"));
  ok("ücretli: 402 isteğe bağlı teklifi duyurur; başlıksız ödeme normal çalışır (hediye yok); başlıklı ödeme → ödeyene hediye");
}
{
  const t = kur({ aldi: [A] });
  const j = await (await t.al("/token-check/lite", { "AGI-GIFT": "accept; wallet=" + A })).json();
  assert.equal(j.agiGift.status, "already-received"); assert.deepEqual(t.gonderilen, []);
  const k = await (await t.al("/token-check/lite", { "AGI-GIFT": "accept; wallet=" + KURUCU })).json();
  assert.equal(k.agiGift.status, "not-eligible");
  ok("aynı cüzdana ikinci kez yok; proje cüzdanları hediye almaz");
}
{
  const t = kur({ kalan: 0n });
  const r = await t.al("/token-check/lite"); assert.equal(r.status, 200);
  const d = kur({ dur: true }); assert.equal((await d.al("/token-check/lite")).status, 200);
  const x = kur(); assert.equal((await x.al("/route")).status, 200);
  ok("kontenjan dolunca / durdurulunca şart kalkar; liste uçları etkilenmez");
}
console.log(`hediye: ${n}/${n} ok`);
