# Dolandırıcılık hafızası — 2026-12-22

Hafızada son 60 günün 3378 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 19 şablon; birden fazla rug çekmiş 6 adres.
Bugün işlenen günler: 1697 (havuz 435, çekilen 214, hafızaya +209).

## Son 19 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 65/92 (%70.7) | 8/337 (%2.4) |
| Hafıza: aynı şablondan ≥3 önceki rug | 90/92 (%97.8) | 163/337 (%48.4) |
| Hafıza: aynı şablondan ≥1 önceki rug | 91/92 (%98.9) | 168/337 (%49.9) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz). Ölçüm hatası nedeniyle dışarıda bırakılan günler: 1639, 1640 (temiz örneklerin yarısından çoğu NO_LIQUIDITY ile DANGER: kontrol havuzu okuyamamış).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 88 saldırı. En büyükler: 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-11-16 Lighter user Key Compromise $10393k (API Key Compromised); 2026-12-02 ApeChain Bridge $9870k (Unbacked Mint); 2026-11-29 POTS Money $5725k (Private Key Compromised).

RPC istek 6095, süre 362 sn.
