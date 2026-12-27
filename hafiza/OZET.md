# Dolandırıcılık hafızası — 2026-12-27

Hafızada son 60 günün 3392 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 24 şablon; birden fazla rug çekmiş 10 adres.
Bugün işlenen günler: 1745 (havuz 385, çekilen 195, hafızaya +195); 1746 (havuz 336, çekilen 173, hafızaya +173); 1747 (havuz 469, çekilen 207, hafızaya +206).

## Son 30 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 165/179 (%92.2) | 34/535 (%6.4) |
| Hafıza: aynı şablondan ≥3 önceki rug | 166/179 (%92.7) | 344/535 (%64.3) |
| Hafıza: aynı şablondan ≥1 önceki rug | 169/179 (%94.4) | 359/535 (%67.1) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz). Ölçüm hatası nedeniyle dışarıda bırakılan günler: 1639, 1640 (temiz örneklerin yarısından çoğu NO_LIQUIDITY ile DANGER: kontrol havuzu okuyamamış).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 97 saldırı. En büyükler: 2026-12-25 Coinbase $86000k (Deposit Logic Flaw); 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-12-22 Paribu $13600k (?); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-11-16 Lighter user Key Compromise $10393k (API Key Compromised).

RPC istek 20834, süre 919 sn.
