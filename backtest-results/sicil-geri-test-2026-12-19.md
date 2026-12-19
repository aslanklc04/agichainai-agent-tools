# Ajan sicili geri testi — 2026-12-19

Bazaar: 53169 ilan, Base USDC ile ödenen 2297 satıcı. Puan ilk 14 günün ödeme verisiyle (yalnız ödeme bileşenleri), sonuç sonraki 14 gün. Log aralık hatası 0. Ödeyen: ilk dönem 3200 (8 tarayıcı), sonraki dönem 3189 (10 tarayıcı).

| ilk dönem kararı | satıcı | sonraki dönemde ≥1 müşteri | ≥3 müşteri | geri gelen müşteri | medyan müşteri | sonraki dönem geliri ($) |
|---|---|---|---|---|---|---|
| TRUSTED | 0 | %null | %null | %null | null | 0 |
| OK | 42 | %100 | %100 | %95.2 | 21 | 74696 |
| WEAK | 244 | %77.9 | %34 | %46.7 | 2 | 73098909 |
| UNPROVEN | 2011 | %16.4 | %1.7 | %3.5 | 0 | 836 |

"TRUSTED veya OK" denenlerin sonraki dönemde ≥3 müşterisi olan oranı: %100 (42 satıcı).

Ölçütler: G1 sıra geçmedi · G2 TRUSTED ≥%80 geçmedi · G3 UNPROVEN ≤%20 geçti · G4 TRUSTED/OK ≥%70 geçti

**Sonuç: GEÇMEDİ**

Sınırlar: katalog bugünkü (arada ilandan çıkanlar yok); performans ve hız bileşenleri geçmişe dönük ölçülemediği için puana girmedi; bu test dolandırıcılığı değil, "gerçek müşteriye hizmet etmeye devam etme"yi ölçer.
