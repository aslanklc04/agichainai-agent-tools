// Ajan sicili okuyucusu (ağ yok, sahte veri).
import assert from "node:assert";
import { sicilYukle, sicilBak, adresSicili, sorguCoz, canliYokla, _sifirla } from "../src/sicil.js";
import { OFAC_EVM } from "../../src/ofac-evm.js";
let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };
const A = (i) => "0x" + String(i).padStart(40, "b");
const kayit = (karar, puan, ek = {}) => ({ karar, puan, gerekce: [[28, "12 paying customers"], [12, "3 returning"]], odeme: { gun: 14, usd: 41.2, odeme: 900, musteri: 12, geriGelen: 3, tarayici: 4, aktifGun: 9, enBuyukPay: 0.3 }, olcum: { gun: 3, erisilebilir: 1, hizMs: 420, son: "402-sartli", fiyatAyni: true, payToAyni: true }, uzmanlik: ["search"], hostlar: ["api.example.com"], ilan: 3, erc8004: false, risk: [], ...ek });
const sicil = { guncelleme: "2026-12-19T05:30:00Z", satici: 2, katalogIlan: 10, pencereGun: 14, kayitlar: { [A(1)]: kayit("TRUSTED", 82), [A(2)]: kayit("UNPROVEN", 15, { hostlar: ["api.example.com"] }) }, hostIndeks: { "api.example.com": [A(1), A(2)] } };
const hafiza = { ozet: { ceken: { [A(3)]: 2 } }, adresler: new Set([A(4)]) };

assert.deepEqual(sorguCoz(A(1).toUpperCase().replace("0X", "0x")), { tur: "address", deger: A(1) });
assert.equal(sorguCoz("https://api.example.com/x?y=1").deger, "api.example.com");
assert.equal(sorguCoz("api.example.com").tur, "domain");
assert.equal(sorguCoz("merhaba"), null);
ok("sorgu çözümü: adres, URL, alan adı; geçersiz girdi");

{ const r = sicilBak(sicil, A(1), hafiza); assert.equal(r.verdict, "TRUSTED"); assert.equal(r.recommendation, "pay"); assert.equal(r.records[0].dimensions.trust.returningCustomers, 3); assert.equal(r.records[0].dimensions.speed.medianMs, 420); ok("dizindeki satıcı: TRUSTED, boyutlar (güven/performans/hız/uzmanlık)"); }
{ const r = sicilBak(sicil, "api.example.com", hafiza); assert.equal(r.records.length, 2); assert.equal(r.verdict, "UNPROVEN"); ok("alan adı iki adrese çıkarsa en kötü karar belirleyici"); }
{ const r = sicilBak(sicil, A(9), hafiza); assert.equal(r.verdict, "UNPROVEN"); assert.equal(r.records[0].indexed, false); assert.equal(r.recommendation, "pay-small"); ok("dizinde olmayan temiz adres: UNPROVEN (dolandırıcı demek değil)"); }
{ const r = sicilBak(sicil, A(3), hafiza); assert.equal(r.verdict, "AVOID"); assert.equal(r.records[0].dimensions.record.risks[0].code, "RUG_PULLER"); ok("rug çekmiş adres: AVOID"); }
{ const r = sicilBak(sicil, A(4), hafiza); assert.equal(r.verdict, "AVOID"); ok("ScamSniffer kara listesi: AVOID"); }
{ const o = OFAC_EVM.addresses[0].toLowerCase(); const r = sicilBak(sicil, o, null); assert.equal(r.verdict, "AVOID"); assert.equal(r.records[0].dimensions.record.risks[0].code, "OFAC_SANCTIONED"); ok("OFAC listesi: AVOID (hafıza olmadan da)"); }
{ const s2 = { ...sicil, kayitlar: { ...sicil.kayitlar, [A(5)]: kayit("TRUSTED", 80, { risk: ["on the ScamSniffer phishing/drainer blacklist"] }) } }; assert.equal(adresSicili(s2, A(5), null).verdict, "AVOID"); ok("dizin gününde riskli kaydedilen adres bugün de AVOID"); }
{ const r = sicilBak(null, A(1), null); assert.equal(r.verdict, "UNPROVEN"); ok("sicil okunamazsa: UNPROVEN, hata yok"); }
{ const r = sicilBak(sicil, "new.example.org", hafiza, [A(1)]); assert.equal(r.verdict, "TRUSTED"); ok("dizinde olmayan alan adı, canlı 402'deki payTo ile eşleşir"); }
{ assert.throws(() => sicilBak(sicil, "??", hafiza), /add \?q=/); ok("geçersiz sorgu kullanıcı hatası"); }
{
  _sifirla();
  const v = await sicilYukle(async () => ({ ok: true, json: async () => sicil }));
  assert.equal(v.satici, 2);
  const y = await canliYokla("https://x.example/api", async () => ({ status: 402, headers: new Headers(), text: async () => JSON.stringify({ accepts: [{ payTo: A(1).toUpperCase().replace("0X", "0x"), network: "eip155:8453", amount: "10000" }] }) }));
  assert.equal(y.status, 402); assert.deepEqual(y.payTo, [A(1)]);
  ok("sicil yükleme ve canlı 402 yoklaması");
}
console.log(`sicil: ${n}/${n}`);
