# Ajan sicili geri testi — 2027-01-02

Bazaar: 59871 ilan, Base USDC ile ödenen 2289 satıcı. Puan ilk 14 günün ödeme verisiyle (yalnız ödeme bileşenleri), sonuç sonraki 14 gün. Log aralık hatası 0. Ödeyen: ilk dönem 3453 (6 tarayıcı), sonraki dönem 3252 (10 tarayıcı).

| ilk dönem kararı | satıcı | sonraki dönemde ≥1 müşteri | ≥3 müşteri | geri gelen müşteri | medyan müşteri | sonraki dönem geliri ($) |
|---|---|---|---|---|---|---|
| TRUSTED | 0 | %null | %null | %null | null | 0 |
| OK | 40 | %100 | %95 | %90 | 26 | 8964 |
| WEAK | 329 | %82.7 | %31.9 | %46.8 | 2 | 63333 |
| UNPROVEN | 1920 | %17.5 | %2.4 | %4.5 | 0 | 484 |

"TRUSTED veya OK" denenlerin sonraki dönemde ≥3 müşterisi olan oranı: %95 (40 satıcı).

Ölçütler: G1 sıra geçmedi · G2 TRUSTED ≥%80 geçmedi · G3 UNPROVEN ≤%20 geçti · G4 TRUSTED/OK ≥%70 geçti

**Sonuç: GEÇMEDİ**

Sınırlar: katalog bugünkü (arada ilandan çıkanlar yok); performans ve hız bileşenleri geçmişe dönük ölçülemediği için puana girmedi; bu test dolandırıcılığı değil, "gerçek müşteriye hizmet etmeye devam etme"yi ölçer.
