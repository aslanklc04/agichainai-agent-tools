// B1 geri test v2 — saf hesap fonksiyonları (RPC yok; test/b1v2.mjs bunları yerelde sınar).
//
// Özellik: "seri çekici dağıtıcı" (SERIAL_RUGGER). Bir havuzun açılış işlemini gönderen adres (tx.from),
// bu havuzun kontrol anından (b1) ÖNCE açtığı başka bir havuzun likiditesini çekmişse işaretlenir.
// Yalnız b1'den önceki olaylar kullanılır: geleceğe bakış yok.

/**
 * @param {Array<{id:string, from:string, blok:bigint, b1:bigint, rugBlok:bigint|null}>} adaylar
 * @returns {Map<string,{oncekiHavuz:number, oncekiRug:number}>}
 */
export function seriOzellik(adaylar) {
  const gruplar = new Map();
  for (const a of adaylar) {
    const k = (a.from || "").toLowerCase();
    if (!k) continue;
    if (!gruplar.has(k)) gruplar.set(k, []);
    gruplar.get(k).push(a);
  }
  const out = new Map();
  for (const a of adaylar) {
    const kardes = gruplar.get((a.from || "").toLowerCase()) || [];
    let oncekiHavuz = 0, oncekiRug = 0;
    for (const b of kardes) {
      if (b.id === a.id) continue;
      if (b.blok < a.blok) oncekiHavuz++;
      if (b.rugBlok !== null && b.rugBlok !== undefined && b.rugBlok < a.b1) oncekiRug++;
    }
    out.set(a.id, { oncekiHavuz, oncekiRug });
  }
  return out;
}

const oran = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);

/** Bir kuralın kötüler/iyiler üzerindeki yakalama ve yanlış alarm oranı. */
export function kuralOlc(satirlar, kotuMu, isaretliMi) {
  const kotu = satirlar.filter(kotuMu), iyi = satirlar.filter((s) => !kotuMu(s));
  return {
    kotu: kotu.length, iyi: iyi.length,
    yakalamaPct: oran(kotu.filter(isaretliMi).length, kotu.length),
    yanlisAlarmPct: oran(iyi.filter(isaretliMi).length, iyi.length),
    yanlisAlarmSayi: iyi.filter(isaretliMi).length,
  };
}

/** Sıralı sayı dizisinin yüzdelikleri. */
export function yuzdelik(dizi, qs = [0.1, 0.25, 0.5, 0.75, 0.9]) {
  const s = [...dizi].sort((a, b) => a - b);
  if (!s.length) return {};
  return Object.fromEntries(qs.map((q) => [`p${Math.round(q * 100)}`, s[Math.min(s.length - 1, Math.floor(q * s.length))]]));
}

/** En çok havuz açan dağıtıcıların payı (yoğunlaşma). */
export function yogunlasma(adaylar, ust = 10) {
  const say = new Map();
  for (const a of adaylar) { const k = (a.from || "?").toLowerCase(); say.set(k, (say.get(k) || 0) + 1); }
  const sirali = [...say.values()].sort((a, b) => b - a);
  const top = sirali.slice(0, ust).reduce((x, y) => x + y, 0);
  return { dagitici: say.size, havuz: adaylar.length, ustPayPct: oran(top, adaylar.length), tekHavuzluDagitici: sirali.filter((v) => v === 1).length, enBuyuk: sirali.slice(0, 5) };
}

/**
 * İkili arama: (alt, ust] aralığında koşulun ilk doğru olduğu blok; koşul tekdüze varsayılır.
 * hassasiyet bloğa kadar daraltır. Koşul ust'te yanlışsa null.
 */
export async function ilkBlok(alt, ust, kosul, hassasiyet = 300n) {
  if (!(await kosul(ust))) return null;
  while (ust - alt > hassasiyet) {
    const orta = (alt + ust) / 2n;
    if (await kosul(orta)) ust = orta; else alt = orta;
  }
  return ust;
}
