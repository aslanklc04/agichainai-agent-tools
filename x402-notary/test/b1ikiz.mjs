// node test/b1ikiz.mjs — BYTECODE_TWIN saf hesaplarının yerel testi (ağ yok)
import assert from "node:assert/strict";
import { kodKarma, maskeliKarma, ikizOzellik, olcutDegerlendir, tokenFiyatOrani } from "../backtest/b1ikiz-ozellik.mjs";

let n = 0;
const t = async (ad, f) => { await f(); n++; console.log("ok", ad); };

await t("ikiz: yalnız b1'den önce görülen çekim sayılır, kendi tokenı sayılmaz", () => {
  const ref = [
    { token: "0xA", karma: "h1", acilis: 10n, rugBlok: 500n },
    { token: "0xB", karma: "h1", acilis: 20n, rugBlok: 2000n }, // çekim test b1'inden sonra görüldü: sayılmaz
    { token: "0xC", karma: "h1", acilis: 30n, rugBlok: null },
    { token: "0xT", karma: "h1", acilis: 900n, rugBlok: 100n }, // testin kendisi
    { token: "0xD", karma: "h2", acilis: 5n, rugBlok: 50n },
  ];
  const m = ikizOzellik([{ id: "p", token: "0xt", karma: "h1", b1: 1000n }, { id: "q", token: "0xQ", karma: "h3", b1: 1000n }], ref);
  assert.deepEqual(m.get("p"), { sinif: 3, oncekiRug: 1 });
  assert.deepEqual(m.get("q"), { sinif: 0, oncekiRug: 0 });
});

await t("ikiz: aynı token iki havuzda referans olsa da bir kez sayılır", () => {
  const ref = [
    { token: "0xA", karma: "h", acilis: 1n, rugBlok: 5n },
    { token: "0xa", karma: "h", acilis: 2n, rugBlok: 6n },
  ];
  assert.deepEqual(ikizOzellik([{ id: "p", token: "0xZ", karma: "h", b1: 100n }], ref).get("p"), { sinif: 1, oncekiRug: 1 });
});

await t("karma: boş kod null; aynı kod aynı karma", () => {
  assert.equal(kodKarma("0x"), null);
  assert.equal(kodKarma("0x6001"), kodKarma("0x6001"));
  assert.notEqual(kodKarma("0x6001"), kodKarma("0x6002"));
});

await t("maskeli karma: PUSH20 adresi farklı olan iki kod eşit, PUSH1 farkı eşit değil", () => {
  const a = "0x6001" + "73" + "11".repeat(20) + "00";
  const b = "0x6001" + "73" + "22".repeat(20) + "00";
  const c = "0x6002" + "73" + "11".repeat(20) + "00";
  assert.equal(maskeliKarma(a), maskeliKarma(b));
  assert.notEqual(kodKarma(a), kodKarma(b));
  assert.notEqual(maskeliKarma(a), maskeliKarma(c));
});

await t("maskeli karma: sondaki Solidity meta verisi atılır", () => {
  const govde = "6001600055";
  const meta = (x) => "a2" + x.repeat(4) + "0005"; // a2 + 4 bayt, uzunluk 5
  assert.equal(maskeliKarma("0x" + govde + meta("aa")), maskeliKarma("0x" + govde + meta("bb")));
});

await t("ölçüt: yakalama ve aktif hayatta kalanlarda yanlış alarm; küçük örnek yetersiz", () => {
  const s = [];
  for (let i = 0; i < 30; i++) s.push({ cokus: true, takas1s: 10, f: i < 18 });   // 18/30 = %60 yakalama
  for (let i = 0; i < 25; i++) s.push({ cokus: false, takas1s: 10, f: i < 4 });  // 4/25 = %16 yanlış alarm
  for (let i = 0; i < 10; i++) s.push({ cokus: false, takas1s: 0, f: true });     // pasifler aktif ölçüte girmez
  const r = olcutDegerlendir(s, (x) => x.f);
  assert.equal(r.yakalamaPct, 60);
  assert.equal(r.yanlisAktifPct, 16);
  assert.equal(r.sonuc, "GEÇTİ");
  assert.equal(olcutDegerlendir(s.slice(0, 40), (x) => x.f).sonuc, "YETERSİZ ÖRNEK");
});

await t("fiyat oranı: ETH tarafına göre yön doğru", () => {
  const Q = 2n ** 96n;
  // ETH currency0, token currency1: P (token1/token0) 4 katına çıktı → token fiyatı 1/4
  assert.ok(Math.abs(tokenFiyatOrani(Q, 2n * Q, true) - 0.25) < 1e-9);
  // ETH currency1, token currency0: P 4 katına çıktı → token fiyatı 4 kat
  assert.ok(Math.abs(tokenFiyatOrani(Q, 2n * Q, false) - 4) < 1e-9);
});

console.log(`${n}/7 test geçti`);
