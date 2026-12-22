// AGI yakma payı: Base'de tahsil edilen her ödemenin %10'u (22 Aralık 2026, kurucu onayı; önceden birikmiş bakiyenin yarısıydı).
// Küçük ödemeleri tek tek yakmak ağ ücretine değmez. Bu yüzden pay, 0,10 USDC'lik parçalar hâlinde ve ödeme işleminin
// hash'inden hesaplanan olasılıkla yakılır: 0,005 USDC'lik ödeme 200'de 1 olasılıkla 0,10 yakar, ortalama tam %10 eder.
// Durum tutulmaz: eşzamanlı isteklerde çift yakma olmaz ve herkes tx hash'inden sonucu yeniden hesaplayabilir.
export const PAY_BPS = 1000n, PARCA = 100_000n;
export function yakilacak(tutar, tx) {
  const t = BigInt(tutar || 0), h = /^0x[0-9a-fA-F]{64}$/.test(String(tx)) ? BigInt("0x" + String(tx).slice(-12)) : null;
  if (t <= 0n || h === null) return 0n;
  const pay = t * PAY_BPS / 10000n;
  if (pay >= PARCA) return pay;
  return h * (PARCA * 10000n) < t * PAY_BPS * (1n << 48n) ? PARCA : 0n;
}
