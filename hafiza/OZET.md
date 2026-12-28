# Dolandırıcılık hafızası — 2026-12-28

Hafızada son 60 günün 2736 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 25 şablon; birden fazla rug çekmiş 9 adres.
Bugün işlenen günler: 1756 (havuz 183, çekilen 87, hafızaya +85); 1757 (havuz 297, çekilen 108, hafızaya +108); 1758 (havuz 279, çekilen 95, hafızaya +95).

## Son 30 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 184/193 (%95.3) | 43/520 (%8.3) |
| Hafıza: aynı şablondan ≥3 önceki rug | 179/193 (%92.7) | 348/520 (%66.9) |
| Hafıza: aynı şablondan ≥1 önceki rug | 182/193 (%94.3) | 366/520 (%70.4) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz). Ölçüm hatası nedeniyle dışarıda bırakılan günler: 1639, 1640 (temiz örneklerin yarısından çoğu NO_LIQUIDITY ile DANGER: kontrol havuzu okuyamamış).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 97 saldırı. En büyükler: 2026-12-25 Coinbase $86000k (Deposit Logic Flaw); 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-12-22 Paribu $13600k (?); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-11-16 Lighter user Key Compromise $10393k (API Key Compromised).

RPC istek 14344, süre 798 sn.
