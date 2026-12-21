# Dolandırıcılık hafızası — 2026-12-21

Hafızada son 60 günün 2434 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 17 şablon; birden fazla rug çekmiş 5 adres.
Bugün işlenen günler: 1687 (havuz 433, çekilen 180, hafızaya +176).

## Son 17 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 46/72 (%63.9) | 46/310 (%14.8) |
| Hafıza: aynı şablondan ≥3 önceki rug | 70/72 (%97.2) | 116/310 (%37.4) |
| Hafıza: aynı şablondan ≥1 önceki rug | 70/72 (%97.2) | 120/310 (%38.7) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 81 saldırı. En büyükler: 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-11-16 Lighter user Key Compromise $10393k (API Key Compromised); 2026-12-02 ApeChain Bridge $9870k (Unbacked Mint); 2026-11-29 POTS Money $5725k (Private Key Compromised).

RPC istek 4955, süre 283 sn.
