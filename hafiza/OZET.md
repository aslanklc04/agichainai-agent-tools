# Dolandırıcılık hafızası — 2026-12-24

Hafızada son 60 günün 3857 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 19 şablon; birden fazla rug çekmiş 8 adres.
Bugün işlenen günler: 1715 (havuz 250, çekilen 128, hafızaya +126); 1716 (havuz 324, çekilen 139, hafızaya +130); 1717 (havuz 342, çekilen 171, hafızaya +164).

## Son 26 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 122/149 (%81.9) | 16/447 (%3.6) |
| Hafıza: aynı şablondan ≥3 önceki rug | 138/149 (%92.6) | 234/447 (%52.3) |
| Hafıza: aynı şablondan ≥1 önceki rug | 139/149 (%93.3) | 246/447 (%55) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz). Ölçüm hatası nedeniyle dışarıda bırakılan günler: 1639, 1640 (temiz örneklerin yarısından çoğu NO_LIQUIDITY ile DANGER: kontrol havuzu okuyamamış).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 92 saldırı. En büyükler: 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-12-22 Paribu $13600k (?); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-11-16 Lighter user Key Compromise $10393k (API Key Compromised); 2026-12-02 ApeChain Bridge $9870k (Unbacked Mint).

RPC istek 15792, süre 931 sn.
