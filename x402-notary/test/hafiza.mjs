// Dolandırıcılık hafızası okuyucusu: yalnız risk ekler, okunamazsa sessizce devre dışı kalır. Ağ yok (sahte fetch).
import assert from "node:assert";
import { keccak256 } from "viem";
import { hafizaYukle, hafizaDegerlendir, adresHafizada, _sifirla } from "../src/hafiza.js";

let n = 0; const ok = (m) => { n++; console.log("  ✔ " + m); };
const KOD = "0x6080604052deadbeef", K = keccak256(KOD);
const T = (i) => "0x" + String(i).padStart(40, "a");
const ozet = { guncelleme: "2026-12-18T00:00:00Z", rugSayisi: 5, karma: { [K]: { n: 4, tokenler: [T(1), T(2), T(3), T(4)], tx: [] } }, ceken: { [T(9)]: 3 } };
const sahte = (durum = 200) => async (u) => ({ ok: durum === 200, status: durum, json: async () => (u.endsWith("ozet.json") ? ozet : { scamsniffer: [T(7)] }) });

_sifirla();
const h = await hafizaYukle(sahte());
assert.ok(h && h.adresler.has(T(7)));
ok("hafıza yüklenir (özet + kara liste)");

{ const r = hafizaDegerlendir(h, KOD, { token: T(5) }); assert.deepEqual(r.risks.map((x) => x.code), ["KNOWN_RUG_TEMPLATE"]); assert.equal(r.memory.sameBytecodeRugs, 4); assert.equal(r.risks[0].level, "caution"); ok("yeni token, şablondan 4 önceki rug → KNOWN_RUG_TEMPLATE (yalnız dikkat: 20 Ara ölçümünde %41 yanlış alarm)"); }
{ const r = hafizaDegerlendir(h, KOD, { token: T(1) }); assert.deepEqual(r.risks.map((x) => x.code), ["LIQUIDITY_PULLED_AFTER_BUYS", "KNOWN_RUG_TEMPLATE"]); assert.equal(r.memory.sameBytecodeRugs, 3); ok("hafızadaki token: kendisi sayılmaz, 3 diğer + kendi rug kaydı"); }
{ const h2 = { ...h, ozet: { ...ozet, karma: { [K]: { n: 2, tokenler: [T(1), T(2)], tx: [] } } } }; const r = hafizaDegerlendir(h2, KOD, { token: T(5) }); assert.deepEqual(r.risks.map((x) => [x.level, x.code]), [["info", "RUG_TEMPLATE_SEEN"]]); ok("1–2 benzer rug yalnız bilgi (yanlış alarm riskine karşı)"); }
{ const r = hafizaDegerlendir(h, "0x1234", { token: T(5), owner: T(9) }); assert.deepEqual(r.risks.map((x) => x.code), ["OWNER_PULLED_LIQUIDITY_BEFORE"]); ok("sahibi daha önce rug çekmiş → danger"); }
{ const r = hafizaDegerlendir(h, "0x1234", { token: T(7) }); assert.deepEqual(r.risks.map((x) => x.code), ["TOKEN_ON_SCAM_LIST"]); ok("kara listedeki sözleşme → danger"); }
{ const r = hafizaDegerlendir(h, "0x1234", { token: T(5), owner: T(6) }); assert.equal(r.risks.length, 0); ok("temiz token: hafıza hiçbir şey eklemez"); }
{ assert.equal(hafizaDegerlendir(null, KOD, { token: T(5) }).risks.length, 0); ok("hafıza yoksa kontrol değişmez"); }
{ assert.equal(adresHafizada(h, T(7)).code, "RECIPIENT_ON_SCAM_LIST"); assert.equal(adresHafizada(h, T(9)).code, "RECIPIENT_PULLED_LIQUIDITY"); assert.equal(adresHafizada(h, T(6)), null); ok("alıcı adres kontrolü"); }
{ _sifirla(); assert.equal(await hafizaYukle(sahte(500)), null); ok("kaynak okunamazsa null (kontrol hafızasız sürer)"); }
console.log(`hafiza: ${n}/${n}`);
// Hook sınıfı (V4)
{
  const { hookSinifi } = await import("../src/yas-v4.js");
  assert.equal(hookSinifi("0x0000000000000000000000000000000000000000").sinif, "NO_HOOK");
  assert.equal(hookSinifi("0xbdf938149ac6a781f94faa0ed45e6a0e984c6544").sinif, "LAUNCHPAD");
  assert.equal(hookSinifi("0xb429d62f8f3bffb98cdb9569533ea23bf0ba28cc").sinif, "UNKNOWN");
  assert.equal(hookSinifi("0xb429d62f8f3bffb98cdb9569533ea23bf0ba28cc", { "0xb429d62f8f3bffb98cdb9569533ea23bf0ba28cc": { havuz: 209, rug: 1 } }).sinif, "LAUNCHPAD");
  assert.equal(hookSinifi("0x1111111111111111111111111111111111111111", { "0x1111111111111111111111111111111111111111": { havuz: 40, rug: 5 } }).sinif, "UNKNOWN");
  assert.equal(hookSinifi("0x2222222222222222222222222222222222222222", { "0x2222222222222222222222222222222222222222": { havuz: 12, rug: 0 } }).sinif, "UNKNOWN");
  console.log("  ✔ hook sınıfı: hooksuz, tohum launchpad, sayımla öğrenilen launchpad, rug oranı yüksek ya da az örnekli hook");
}
{ const r = hafizaDegerlendir({ ozet: { hooklar: {} } }, "0x1234", { token: T(5), owner: T(6) }); assert.equal(r.risks.length, 0); console.log("  ✔ yalnız hook istatistiği olan hafıza (kara liste yok) hata vermez"); }
// Token yaşı: arşiv tutmayan RPC'de "bilinmiyor", arşivde ikili arama
{
  const { tokenYasi } = await import("../src/yas-v4.js");
  const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
  const sahteOkur = (olusturma, arsiv) => ({ getCode: async ({ address, blockNumber }) => (address === USDC ? (arsiv ? "0x60" : "0x") : blockNumber >= olusturma ? "0x60" : "0x") });
  const simdi = 40_000_000n;
  assert.equal(await tokenYasi(sahteOkur(simdi - 86400n, false), T(5), simdi), null);
  const y = await tokenYasi(sahteOkur(simdi - 86400n, true), T(5), simdi);
  assert.ok(!y.eski && y.yasGun > 1.95 && y.yasGun <= 2.01, String(y.yasGun));
  const e = await tokenYasi(sahteOkur(1000n, true), T(5), simdi);
  assert.equal(e.eski, true);
  console.log("  ✔ token yaşı: arşivsiz RPC → bilinmiyor; 2 günlük token ≈2 gün; 30 günden eski → eski");
}
