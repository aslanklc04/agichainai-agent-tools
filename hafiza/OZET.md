# Dolandırıcılık hafızası — 2026-12-18

Hafızada son 60 günün 546 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 14 şablon; birden fazla rug çekmiş 2 adres.
Bugün işlenen günler: 1660 (havuz 610, çekilen 153, hafızaya +135).

## Son 4 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 5/12 (%41.7) | 41/59 (%69.5) |
| Hafıza: aynı şablondan ≥3 önceki rug | 11/12 (%91.7) | 11/59 (%18.6) |
| Hafıza: aynı şablondan ≥1 önceki rug | 11/12 (%91.7) | 12/59 (%20.3) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 76 saldırı. En büyükler: 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-11-16 Lighter user Key Compromise $10393k (API Key Compromised); 2026-12-02 ApeChain Bridge $9870k (Unbacked Mint); 2026-11-29 POTS Money $5725k (Private Key Compromised).

RPC istek 2766, süre 182 sn.
