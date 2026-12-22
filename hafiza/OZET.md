# Dolandırıcılık hafızası — 2026-12-22

Hafızada son 60 günün 3169 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 17 şablon; birden fazla rug çekmiş 6 adres.
Bugün işlenen günler: 1694 (havuz 704, çekilen 279, hafızaya +275); 1695 (havuz 605, çekilen 227, hafızaya +226); 1696 (havuz 513, çekilen 238, hafızaya +234).

## Son 20 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 63/90 (%70) | 47/363 (%12.9) |
| Hafıza: aynı şablondan ≥3 önceki rug | 88/90 (%97.8) | 157/363 (%43.3) |
| Hafıza: aynı şablondan ≥1 önceki rug | 88/90 (%97.8) | 162/363 (%44.6) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 88 saldırı. En büyükler: 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-11-16 Lighter user Key Compromise $10393k (API Key Compromised); 2026-12-02 ApeChain Bridge $9870k (Unbacked Mint); 2026-11-29 POTS Money $5725k (Private Key Compromised).

RPC istek 20022, süre 1223 sn.
