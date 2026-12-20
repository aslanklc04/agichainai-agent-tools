# Dolandırıcılık hafızası — 2026-12-20

Hafızada son 60 günün 1588 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 14 şablon; birden fazla rug çekmiş 3 adres.
Bugün işlenen günler: 1674 (havuz 429, çekilen 130, hafızaya +130); 1675 (havuz 391, çekilen 141, hafızaya +141); 1676 (havuz 433, çekilen 129, hafızaya +129).

## Son 12 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 26/46 (%56.5) | 43/217 (%19.8) |
| Hafıza: aynı şablondan ≥3 önceki rug | 45/46 (%97.8) | 69/217 (%31.8) |
| Hafıza: aynı şablondan ≥1 önceki rug | 45/46 (%97.8) | 71/217 (%32.7) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 82 saldırı. En büyükler: 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-11-16 Lighter user Key Compromise $10393k (API Key Compromised); 2026-12-02 ApeChain Bridge $9870k (Unbacked Mint); 2026-11-29 POTS Money $5725k (Private Key Compromised).

RPC istek 16790, süre 838 sn.
