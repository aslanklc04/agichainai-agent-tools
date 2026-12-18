// Unit test for the fixed-rate page view model (borc/sabitGorunum.js). Pure: no chain, no network.
// node test/sabit-gorunum.mjs
import assert from "node:assert";
import { sabitHesap, SABIT_KURAL } from "../borc/sabit.js";
import { WAD, ORACLE_SCALE } from "../borc/borc.js";
import { vadeSecenekleri, sabitOzet, sabitRiskMetni, vadeHatirlatmalari, fiyattanYillik, tasfiyeFiyatiSayi } from "../borc/sabitGorunum.js";

let n = 0;
const k = (ad, f) => { f(); n++; console.log("  ✔ " + ad); };
const GUN = 86400;
const simdi = Date.UTC(2026, 11, 15, 0, 0, 0) / 1000; // 15 Dec 2026, the plan's measurement day
const vade = Date.UTC(2027, 2, 26, 0, 0, 0) / 1000; // 2027-03-26, 101 days later
const fiyat = (apr, gun) => BigInt(Math.round(1e18 / (1 + (apr / 100) * gun / 365)));

k("1% fee: due-date amount and all-in yearly cost match the plan (101 days, 6.40%: owes ~102.81, ~10.1% all-in)", () => {
  // cbBTC at $100,000: oracle price = 1e5 * 1e6 / 1e8 * 1e36
  const oraclePrice = (100000n * 10n ** 6n * ORACLE_SCALE) / 10n ** 8n;
  const p = fiyat(6.40, 101);
  const h = sabitHesap({ net: 100_000000n, ortFiyat: p, enKotuFiyat: p - p / 200n, vade, simdi, teminat: 200000n, oraclePrice, lltv: 86n * 10n ** 16n });
  const o = sabitOzet(h, { net: 100_000000n, vade, simdi });
  assert.equal(o.alacagin, "100.00");
  assert.equal(o.komisyonOrani, "1.00");
  assert.equal(o.komisyon, "1.01");
  assert.equal(o.vadeTarihi, "2027-03-26");
  assert.equal(o.gun, 101);
  assert.equal(o.vadedeOdenecek, "102.80");
  assert.ok(Number(o.vadedeEnFazla) > Number(o.vadedeOdenecek) && Number(o.vadedeEnFazla) < 103.4, "ceiling = worst price, within 0.5%");
  assert.equal(o.faizYillik, "6.40");
  assert.ok(Math.abs(Number(o.toplamYillik) - 10.11) < 0.05, "all-in " + o.toplamYillik);
  assert.equal(o.durum, "OK");
  // 0.002 BTC = $200; max debt ~103.3 → LTV ~51.7%
  assert.ok(Number(o.ltv) > 51 && Number(o.ltv) < 52, "ltv " + o.ltv);
  // liquidation price = debt / (collateral * 0.86) = 103.32 / 0.00172 ≈ $60,070
  const lf = tasfiyeFiyatiSayi(o.tasfiyeFiyati, 8);
  assert.ok(lf > 59000 && lf < 61000, "liq price " + lf);
});

k("over the 70% cap → BLOCK (same cap as the variable-rate page)", () => {
  const oraclePrice = (100000n * 10n ** 6n * ORACLE_SCALE) / 10n ** 8n;
  const p = fiyat(6.4, 101);
  const h = sabitHesap({ net: 100_000000n, ortFiyat: p, enKotuFiyat: p, vade, simdi, teminat: 140000n, oraclePrice, lltv: 86n * 10n ** 16n });
  assert.equal(sabitOzet(h, { net: 100_000000n, vade, simdi }).durum, "BLOCK");
  assert.equal(SABIT_KURAL.azamiLtv, 70n * 10n ** 16n);
});

k("due-date list: date order, too-soon and thin books are listed but not selectable, nothing recommended", () => {
  const pz = [
    { id: "c", vade, likidite: 2_400_000, enIyiFiyat: fiyat(6.45, 101) },
    { id: "a", vade: Date.UTC(2026, 11, 25) / 1000, likidite: 2_400_000, enIyiFiyat: fiyat(5.68, 10) },
    { id: "b", vade: Date.UTC(2027, 0, 29) / 1000, likidite: 455, enIyiFiyat: fiyat(5.29, 45) },
  ];
  const s = vadeSecenekleri(pz, { simdi, net: 1000_000000n });
  assert.deepEqual(s.map((x) => x.id), ["a", "b", "c"]);
  assert.deepEqual(s.map((x) => x.neden), ["too-soon", "not-enough-liquidity", null]);
  assert.deepEqual(s.map((x) => x.secilebilir), [false, false, true]);
  assert.ok(Math.abs(s[2].yaklasikYillik - 6.45) < 0.01);
  assert.ok(s.every((x) => !("onerilen" in x)));
});

k("liquidity check uses the amount raised incl. the 1% fee (1,000 USDC needs 1,010.11 of bids)", () => {
  const pz = [{ id: "x", vade, likidite: 1005, enIyiFiyat: fiyat(6, 101) }];
  assert.equal(vadeSecenekleri(pz, { simdi, net: 1000_000000n })[0].neden, "not-enough-liquidity");
  assert.equal(vadeSecenekleri([{ ...pz[0], likidite: 1011 }], { simdi, net: 1000_000000n })[0].secilebilir, true);
});

k("risk text names the due date and keeps every warning (EN and TR)", () => {
  for (const dil of ["en", "tr"]) {
    const m = sabitRiskMetni(vade, dil).join(" ");
    assert.ok(m.includes("2027-03-26"));
    assert.ok(/0[.,]08/.test(m) && /4[.,]38/.test(m), "measured late cost");
    assert.ok(dil === "en" ? /no grace period/.test(m) && /no interest is refunded/.test(m) && /non-custodial/.test(m) : /ek süre yoktur/.test(m) && /faiz iadesi yoktur/.test(m) && /saklamasızdır/.test(m));
    assert.equal(sabitRiskMetni(vade, dil).length, 5);
  }
});

k("reminders at 7 days and 1 day before the due date; past ones skipped", () => {
  assert.deepEqual(vadeHatirlatmalari(vade, simdi).map((r) => [r.gunKala, r.zaman]), [[7, vade - 7 * GUN], [1, vade - GUN]]);
  assert.deepEqual(vadeHatirlatmalari(vade, vade - 3 * GUN).map((r) => r.gunKala), [1]);
  assert.deepEqual(vadeHatirlatmalari(vade, vade), []);
});

k("rate from a bid price: 0.98260 for 101 days ≈ 6.40%/year", () => {
  assert.ok(Math.abs(fiyattanYillik(fiyat(6.4, 101), vade, simdi) - 6.4) < 0.001);
  assert.ok(fiyattanYillik(WAD, vade, simdi) === 0);
});

console.log(`sabit-gorunum: ${n}/7`);
