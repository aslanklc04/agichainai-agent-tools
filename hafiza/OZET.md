# Dolandırıcılık hafızası — 2026-12-30

Hafızada son 60 günün 2878 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 33 şablon; birden fazla rug çekmiş 12 adres.
Bugün işlenen günler: 1775 (havuz 449, çekilen 205, hafızaya +203); 1776 (havuz 384, çekilen 170, hafızaya +169); 1777 (havuz 670, çekilen 318, hafızaya +316).

## Son 30 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 194/199 (%97.5) | 51/513 (%9.9) |
| Hafıza: aynı şablondan ≥3 önceki rug | 183/199 (%92) | 364/513 (%71) |
| Hafıza: aynı şablondan ≥1 önceki rug | 186/199 (%93.5) | 397/513 (%77.4) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz). Ölçüm hatası nedeniyle dışarıda bırakılan günler: 1639, 1640 (temiz örneklerin yarısından çoğu NO_LIQUIDITY ile DANGER: kontrol havuzu okuyamamış).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 113 saldırı. En büyükler: 2026-12-25 Coinbase $86000k (Deposit Logic Flaw); 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-12-22 Paribu $13600k (?); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-11-16 Lighter user Key Compromise $10393k (API Key Compromised).

RPC istek 19762, süre 1103 sn.
