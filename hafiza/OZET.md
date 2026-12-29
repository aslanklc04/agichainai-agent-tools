# Dolandırıcılık hafızası — 2026-12-29

Hafızada son 60 günün 2610 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 29 şablon; birden fazla rug çekmiş 13 adres.
Bugün işlenen günler: 1766 (havuz 231, çekilen 117, hafızaya +117); 1767 (havuz 276, çekilen 118, hafızaya +113); 1768 (havuz 331, çekilen 114, hafızaya +114).

## Son 30 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 193/199 (%97) | 51/512 (%10) |
| Hafıza: aynı şablondan ≥3 önceki rug | 183/199 (%92) | 347/512 (%67.8) |
| Hafıza: aynı şablondan ≥1 önceki rug | 186/199 (%93.5) | 376/512 (%73.4) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz). Ölçüm hatası nedeniyle dışarıda bırakılan günler: 1639, 1640 (temiz örneklerin yarısından çoğu NO_LIQUIDITY ile DANGER: kontrol havuzu okuyamamış).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 110 saldırı. En büyükler: 2026-12-25 Coinbase $86000k (Deposit Logic Flaw); 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-12-22 Paribu $13600k (?); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-11-16 Lighter user Key Compromise $10393k (API Key Compromised).

RPC istek 14005, süre 765 sn.
