# Dolandırıcılık hafızası — 2026-12-26

Hafızada son 60 günün 3516 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 20 şablon; birden fazla rug çekmiş 10 adres.
Bugün işlenen günler: 1735 (havuz 296, çekilen 158, hafızaya +153); 1736 (havuz 442, çekilen 179, hafızaya +179); 1737 (havuz 488, çekilen 173, hafızaya +173).

## Son 30 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 150/170 (%88.2) | 29/544 (%5.3) |
| Hafıza: aynı şablondan ≥3 önceki rug | 159/170 (%93.5) | 318/544 (%58.5) |
| Hafıza: aynı şablondan ≥1 önceki rug | 160/170 (%94.1) | 333/544 (%61.2) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz). Ölçüm hatası nedeniyle dışarıda bırakılan günler: 1639, 1640 (temiz örneklerin yarısından çoğu NO_LIQUIDITY ile DANGER: kontrol havuzu okuyamamış).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 95 saldırı. En büyükler: 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-12-22 Paribu $13600k (?); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-11-16 Lighter user Key Compromise $10393k (API Key Compromised); 2026-12-02 ApeChain Bridge $9870k (Unbacked Mint).

RPC istek 17049, süre 890 sn.
