# Dolandırıcılık hafızası — 2026-12-23

Hafızada son 60 günün 3326 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 18 şablon; birden fazla rug çekmiş 4 adres.
Bugün işlenen günler: 1704 (havuz 236, çekilen 123, hafızaya +123); 1705 (havuz 265, çekilen 118, hafızaya +118); 1706 (havuz 271, çekilen 118, hafızaya +118).

## Son 22 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 89/116 (%76.7) | 11/385 (%2.9) |
| Hafıza: aynı şablondan ≥3 önceki rug | 114/116 (%98.3) | 196/385 (%50.9) |
| Hafıza: aynı şablondan ≥1 önceki rug | 115/116 (%99.1) | 204/385 (%53) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz). Ölçüm hatası nedeniyle dışarıda bırakılan günler: 1639, 1640 (temiz örneklerin yarısından çoğu NO_LIQUIDITY ile DANGER: kontrol havuzu okuyamamış).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 90 saldırı. En büyükler: 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-11-16 Lighter user Key Compromise $10393k (API Key Compromised); 2026-12-02 ApeChain Bridge $9870k (Unbacked Mint); 2026-11-29 POTS Money $5725k (Private Key Compromised).

RPC istek 15922, süre 795 sn.
