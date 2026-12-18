# Dolandırıcılık hafızası — 2026-12-18

Hafızada son 60 günün 411 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 13 şablon; birden fazla rug çekmiş 1 adres.
Bugün işlenen günler: 1639 (havuz 2609, çekilen 147, hafızaya +137); 1640 (havuz 839, çekilen 164, hafızaya +156); 1641 (havuz 1155, çekilen 129, hafızaya +118).

## Son 3 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 5/5 (%100) | 41/42 (%97.6) |
| Hafıza: aynı şablondan ≥3 önceki rug | 4/5 (%80) | 6/42 (%14.3) |
| Hafıza: aynı şablondan ≥1 önceki rug | 4/5 (%80) | 6/42 (%14.3) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres.
DefiLlama, son 45 gün: 76 saldırı. En büyükler: 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-11-16 Lighter user Key Compromise $10393k (API Key Compromised); 2026-12-02 ApeChain Bridge $9870k (Unbacked Mint); 2026-11-29 POTS Money $5725k (Private Key Compromised).

RPC istek 23097, süre 3166 sn.
