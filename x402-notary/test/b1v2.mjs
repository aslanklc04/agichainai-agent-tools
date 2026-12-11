// node test/b1v2.mjs — B1 v2 saf hesapların yerel testi (ağ yok)
import assert from "node:assert/strict";
import { seriOzellik, kuralOlc, yuzdelik, yogunlasma, ilkBlok } from "../backtest/b1v2-ozellik.mjs";

let n = 0;
const t = async (ad, f) => { await f(); n++; console.log("ok", ad); };

await t("seri: yalnız b1'den önceki çekim sayılır (geleceğe bakış yok)", () => {
  const A = [
    { id: "a", from: "0xD", blok: 100n, b1: 1900n, rugBlok: 2500n },
    { id: "b", from: "0xd", blok: 3000n, b1: 4800n, rugBlok: 6000n }, // a'nın çekimi (2500) b'nin b1'inden (4800) önce
    { id: "c", from: "0xD", blok: 2000n, b1: 2400n, rugBlok: null },  // a'nın çekimi 2500 > 2400: sayılmaz
    { id: "d", from: "0xE", blok: 50n, b1: 1850n, rugBlok: 1000n },
  ];
  const m = seriOzellik(A);
  assert.deepEqual(m.get("a"), { oncekiHavuz: 0, oncekiRug: 0 });
  assert.deepEqual(m.get("b"), { oncekiHavuz: 2, oncekiRug: 1 });
  assert.deepEqual(m.get("c"), { oncekiHavuz: 1, oncekiRug: 0 });
  assert.deepEqual(m.get("d"), { oncekiHavuz: 0, oncekiRug: 0 }); // kendi çekimi sayılmaz
});

await t("kuralOlc oranları", () => {
  const S = [{ k: 1, i: 1 }, { k: 1, i: 0 }, { k: 0, i: 1 }, { k: 0, i: 0 }, { k: 0, i: 0 }];
  const r = kuralOlc(S, (s) => s.k, (s) => s.i);
  assert.equal(r.yakalamaPct, 50); assert.equal(r.yanlisAlarmPct, 33.3); assert.equal(r.yanlisAlarmSayi, 1);
  assert.equal(kuralOlc([], () => 1, () => 1).yakalamaPct, null);
});

await t("yüzdelik ve yoğunlaşma", () => {
  assert.equal(yuzdelik([5, 1, 3, 2, 4]).p50, 3);
  const y = yogunlasma([{ from: "a" }, { from: "A" }, { from: "b" }, { from: "c" }], 1);
  assert.equal(y.dagitici, 3); assert.equal(y.ustPayPct, 50); assert.equal(y.tekHavuzluDagitici, 2);
});

await t("ilkBlok ikili arama", async () => {
  let cagri = 0;
  const k = async (b) => { cagri++; return b >= 123456n; };
  const r = await ilkBlok(1000n, 302400n, k, 300n);
  assert.ok(r >= 123456n && r - 123456n <= 300n, String(r));
  assert.ok(cagri <= 12, "çağrı " + cagri);
  assert.equal(await ilkBlok(0n, 10n, async () => false), null);
});

console.log(`${n} test geçti`);
