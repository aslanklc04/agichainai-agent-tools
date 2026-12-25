# Dolandırıcılık hafızası — 2026-12-25

Hafızada son 60 günün 3559 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 19 şablon; birden fazla rug çekmiş 10 adres.
Bugün işlenen günler: 1725 (havuz 298, çekilen 159, hafızaya +156); 1726 (havuz 365, çekilen 159, hafızaya +149); 1727 (havuz 400, çekilen 183, hafızaya +174).

## Son 29 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 140/167 (%83.8) | 18/500 (%3.6) |
| Hafıza: aynı şablondan ≥3 önceki rug | 156/167 (%93.4) | 282/500 (%56.4) |
| Hafıza: aynı şablondan ≥1 önceki rug | 157/167 (%94) | 295/500 (%59) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz). Ölçüm hatası nedeniyle dışarıda bırakılan günler: 1639, 1640 (temiz örneklerin yarısından çoğu NO_LIQUIDITY ile DANGER: kontrol havuzu okuyamamış).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 88 saldırı. En büyükler: 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-12-22 Paribu $13600k (?); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-11-16 Lighter user Key Compromise $10393k (API Key Compromised); 2026-12-02 ApeChain Bridge $9870k (Unbacked Mint).

RPC istek 15697, süre 871 sn.
