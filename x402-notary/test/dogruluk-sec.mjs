// Hafıza özet tablosu: tekrar ölçülen gün bir kez sayılır; NO_LIQUIDITY ölçüm hatası günleri dışarıda kalır.
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { dogrulukSec } from "../hafiza/dogruluk-sec.mjs";
const g = (gun, temiz, yan, kod = []) => ({ gun, temiz, dolandiricilik: 2, kontrol: { yakalamaDanger: 1, yanlisAlarmDanger: yan }, temizdeDangerKod: kod });
let n = 0;
const r = dogrulukSec([g(1, 20, 19, [["NO_LIQUIDITY", 19]]), g(2, 20, 1, [["LIQUIDITY_REMOVABLE", 1]]), g(2, 20, 0), g(3, 20, 3, [["NO_LIQUIDITY", 3]])]);
assert.deepEqual(r.dislanan, [1]); n++;
assert.deepEqual(r.tum.map((x) => x.gun), [2, 3]); n++;
assert.equal(r.tum[0].kontrol.yanlisAlarmDanger, 0, "aynı günün son ölçümü"); n++;
// gerçek veri (varsa): 18 Aralık'taki iki hatalı gün dışarıda
try {
  const L = readFileSync(process.argv[2] || "", "utf8").trim().split("\n").map(JSON.parse);
  const s = dogrulukSec(L);
  console.log("gerçek veri: dışlanan", s.dislanan.join(","), "· gün", s.tum.length, "· yanlış DANGER", s.tum.reduce((t, x) => t + x.kontrol.yanlisAlarmDanger, 0) + "/" + s.tum.reduce((t, x) => t + x.temiz, 0), "· yakalama", s.tum.reduce((t, x) => t + x.kontrol.yakalamaDanger, 0) + "/" + s.tum.reduce((t, x) => t + x.dolandiricilik, 0));
} catch {}
console.log(`dogruluk-sec: ${n}/3`);
