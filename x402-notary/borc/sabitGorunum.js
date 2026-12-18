// What the borrow page shows for a fixed-rate (Morpho Midnight) loan, before anything is signed. Pure functions: no wallet,
// no network. Inputs come from sabitPiyasalar() (live books, checked on-chain) and sabitHesap() (amounts for one quote).
// Rule from the plan: read the books live and never promise a due date; show the due date, the total owed, the all-in
// yearly cost including our one-time fee, and the risk text in full.
import { SABIT_KURAL, brutHesapla } from "./sabit.js";
import { WAD, ORACLE_SCALE } from "./borc.js";

const GUN = 86400;
const tarih = (sn) => new Date(sn * 1000).toISOString().slice(0, 10);
const usdc = (x) => (Number(x) / 1e6).toFixed(2);
const yuzde = (wad) => (Number((wad * 10000n + WAD / 2n) / WAD) / 100).toFixed(2); // rounded to 0.01 pt

/** Market yearly rate implied by a lender bid price (WAD, USDC per unit owed at maturity). */
export const fiyattanYillik = (fiyat, vade, simdi) => (Number(WAD) / Number(fiyat) - 1) * (365 * GUN) / (vade - simdi) * 100;

/**
 * Due dates the borrower may pick for `net` USDC. Every live, verified book is listed in date order; a date is selectable
 * only when its resting bids cover the amount (gross of the fee) and at least SABIT_KURAL.enAzGun days are left. Nothing
 * is marked as recommended: liquidity changes from day to day.
 */
export function vadeSecenekleri(piyasalar, { simdi, net, komisyonPct = SABIT_KURAL.komisyonPct }) {
  const gerekli = Number(brutHesapla(net, komisyonPct)) / 1e6;
  return piyasalar
    .map((p) => {
      const gun = Math.floor((p.vade - simdi) / GUN);
      const neden = gun < SABIT_KURAL.enAzGun ? "too-soon" : p.likidite < gerekli ? "not-enough-liquidity" : null;
      return { id: p.id, vade: p.vade, tarih: tarih(p.vade), gun, likidite: p.likidite, yaklasikYillik: +fiyattanYillik(p.enIyiFiyat, p.vade, simdi).toFixed(2), secilebilir: !neden, neden };
    })
    .sort((a, b) => a.vade - b.vade);
}

/** Summary lines for one quote. `h` = sabitHesap(...) output. Amounts are USDC strings with 2 decimals. */
export function sabitOzet(h, { net, vade, simdi }) {
  return {
    alacagin: usdc(net),
    komisyon: usdc(h.komisyon),
    komisyonOrani: yuzde((h.komisyon * WAD) / h.brut),
    vadeTarihi: tarih(vade),
    gun: Math.floor((vade - simdi) / GUN),
    vadedeOdenecek: usdc(h.birim), // expected
    vadedeEnFazla: usdc(h.azamiBirim), // on-chain ceiling: the transaction reverts above it
    faizYillik: yuzde(h.faizYillik),
    toplamYillik: yuzde(h.toplamYillik), // market rate + our one-time fee, yearly
    ltv: h.ltv >= 2n ** 255n ? null : yuzde(h.ltv),
    tasfiyeFiyati: h.tasfiyeFiyati, // raw oracle-scaled price per collateral unit; the page formats it per asset
    durum: h.durum,
  };
}

/** The risk text. Shown in full next to the sign button; not shortened on small screens. */
export function sabitRiskMetni(vade, dil = "en") {
  const t = tarih(vade);
  return dil === "tr"
    ? [
        `Bu borç ${t} tarihine kadar ödenmelidir. Vadeden sonra ek süre yoktur: borcun sağlıklı olsa bile tasfiye edilebilir (ölçtük: 1 dakika gecikme borcun %0,08'ine, 60 dakika %4,38'ine mal oldu).`,
        "Erken ödeyebilirsin, ama faiz iadesi yoktur: vadedeki tutarın tamamını ödersin.",
        "Teminatının değeri düşerse vadeden önce de tasfiye edilebilirsin.",
        "Sabit faiz likiditesi her gün değişir; bugün görünen vade yarın sunulmayabilir.",
        "Bu sayfa saklamasızdır: her işlemi kendi cüzdanında sen imzalarsın. Yatırım tavsiyesi değildir.",
      ]
    : [
        `This loan must be repaid by ${t}. There is no grace period after the due date: even a healthy loan can be liquidated (we measured: 1 minute late cost 0.08% of the debt, 60 minutes late 4.38%).`,
        "You can repay early, but no interest is refunded: you repay the full amount owed on the due date.",
        "If your collateral loses value you can also be liquidated before the due date.",
        "Fixed-rate liquidity changes every day; a due date shown today may not be offered tomorrow.",
        "This page is non-custodial: you sign every transaction in your own wallet. Not investment advice.",
      ];
}

/** Reminder times for /borrow/alerts (step c): 7 days and 1 day before the due date, skipping any already past. */
export function vadeHatirlatmalari(vade, simdi) {
  return [7, 1].map((g) => ({ gunKala: g, zaman: vade - g * GUN })).filter((r) => r.zaman > simdi);
}

/** Collateral price at which the loan reaches the market's liquidation threshold, as a plain number in USDC per whole coin. */
// Oracle price = USDC base units per collateral base unit, scaled by 1e36. Kept to cents.
export const tasfiyeFiyatiSayi = (tasfiyeFiyati, teminatOndalik) => Number((tasfiyeFiyati * 10n ** BigInt(teminatOndalik) * 100n) / (ORACLE_SCALE * 10n ** 6n)) / 100;
