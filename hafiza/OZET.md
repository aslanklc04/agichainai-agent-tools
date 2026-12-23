# Dolandırıcılık hafızası — 2026-12-23

Hafızada son 60 günün 3437 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 18 şablon; birden fazla rug çekmiş 4 adres.
Bugün işlenen günler: 1707 (havuz 327, çekilen 111, hafızaya +111).

## Son 23 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 97/124 (%78.2) | 15/401 (%3.7) |
| Hafıza: aynı şablondan ≥3 önceki rug | 122/124 (%98.4) | 203/401 (%50.6) |
| Hafıza: aynı şablondan ≥1 önceki rug | 123/124 (%99.2) | 211/401 (%52.6) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz). Ölçüm hatası nedeniyle dışarıda bırakılan günler: 1639, 1640 (temiz örneklerin yarısından çoğu NO_LIQUIDITY ile DANGER: kontrol havuzu okuyamamış).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 90 saldırı. En büyükler: 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-11-16 Lighter user Key Compromise $10393k (API Key Compromised); 2026-12-02 ApeChain Bridge $9870k (Unbacked Mint); 2026-11-29 POTS Money $5725k (Private Key Compromised).

RPC istek 5011, süre 224 sn.
