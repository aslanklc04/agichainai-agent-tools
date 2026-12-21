// Doğruluk tablosu için kayıt seçimi: aynı gün birden çok kez ölçüldüyse son ölçüm; temiz örneklerin yarısından
// çoğunu NO_LIQUIDITY ile DANGER sayan günler ölçüm hatasıdır (18 Aralık'taki iki gün) ve tabloya girmez.
export function dogrulukSec(kayitlar, adet = 30) {
  const son = new Map();
  for (const x of kayitlar) if (x && x.gun != null) son.set(x.gun, x);
  const sirali = [...son.values()].sort((a, b) => a.gun - b.gun);
  const hatali = (x) => { const n = (x.temizdeDangerKod || []).filter(([k]) => k === "NO_LIQUIDITY").reduce((t, [, m]) => t + m, 0); return x.temiz > 0 && n * 2 > x.temiz; };
  const dislanan = sirali.filter(hatali).map((x) => x.gun);
  return { tum: sirali.filter((x) => !hatali(x) && x.kontrol).slice(-adet), dislanan };
}
