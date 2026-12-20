# Dolandırıcılık hafızası — 2026-12-20

Hafızada son 60 günün 1736 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 15 şablon; birden fazla rug çekmiş 4 adres.
Bugün işlenen günler: 1677 (havuz 481, çekilen 148, hafızaya +148).

## Son 13 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 30/52 (%57.7) | 43/235 (%18.3) |
| Hafıza: aynı şablondan ≥3 önceki rug | 51/52 (%98.1) | 79/235 (%33.6) |
| Hafıza: aynı şablondan ≥1 önceki rug | 51/52 (%98.1) | 81/235 (%34.5) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 82 saldırı. En büyükler: 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-11-16 Lighter user Key Compromise $10393k (API Key Compromised); 2026-12-02 ApeChain Bridge $9870k (Unbacked Mint); 2026-11-29 POTS Money $5725k (Private Key Compromised).

RPC istek 4970, süre 214 sn.
