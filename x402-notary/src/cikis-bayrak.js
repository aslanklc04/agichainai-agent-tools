// Exit-check pozisyon bayrakları (saf işlev; ağ yok).
// Neden (19 Ara): Token Check v2 ölçümünde (B2) V2/V3/Aerodrome'da havuzu olmayan tokenların likiditesi çoğunlukla
// Uniswap V4'teydi; "NO_LIQUIDITY"yi "likidite çekilebilir" saymak temiz tokenlarda yanlış alarmdı. Exit-check aynı
// hatayı yapıyordu: NO_LIQUIDITY → LIQUIDITY_REMOVABLE (token riski). Artık:
//  - HIGH (kilitsiz V2 likiditesi)  → LIQUIDITY_REMOVABLE (token riski, değişmedi)
//  - NO_LIQUIDITY (V2/V3/Aero havuzu yok) → NO_V2_POOL (token riski DEĞİL; çıkış bu yoldan ölçülemedi)
// Satılamazlık, aşırı vergi ve sığ likidite kuralları değişmedi.
export const TOKEN_RISKI_DISI = new Set(["LOW_EXIT_LIQUIDITY", "NO_V2_POOL"]);

export function pozisyonBayraklari(p) {
  const flags = [];
  if (p.sellable === false) flags.push("SELL_BLOCKED");
  if ((p.sellTaxPct ?? 0) > 10) flags.push("HIGH_SELL_TAX");
  if (p.rugRisk === "HIGH") flags.push("LIQUIDITY_REMOVABLE");
  else if (p.rugRisk === "NO_LIQUIDITY") flags.push("NO_V2_POOL");
  if (p.sellable && (p.exitLossPct ?? 0) > 20) flags.push("LOW_EXIT_LIQUIDITY");
  return flags;
}

export const tokenRiskiVar = (flags) => flags.some((f) => !TOKEN_RISKI_DISI.has(f));
