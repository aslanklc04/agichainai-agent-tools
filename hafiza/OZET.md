# Dolandırıcılık hafızası — 2027-01-02

Hafızada son 60 günün 2869 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 29 şablon; birden fazla rug çekmiş 42 adres.
Bugün işlenen günler: 1805 (havuz 948, çekilen 471, hafızaya +471); 1806 (havuz 724, çekilen 310, hafızaya +308); 1807 (havuz 520, çekilen 200, hafızaya +200).

## Son 30 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 169/173 (%97.7) | 51/538 (%9.5) |
| Hafıza: aynı şablondan ≥3 önceki rug | 152/173 (%87.9) | 397/538 (%73.8) |
| Hafıza: aynı şablondan ≥1 önceki rug | 156/173 (%90.2) | 429/538 (%79.7) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz). Ölçüm hatası nedeniyle dışarıda bırakılan günler: 1639, 1640 (temiz örneklerin yarısından çoğu NO_LIQUIDITY ile DANGER: kontrol havuzu okuyamamış).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 114 saldırı. En büyükler: 2026-12-25 Coinbase $86000k (Deposit Logic Flaw); 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-12-22 Paribu $13600k (?); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-12-30 Bittensor $12360k (Signature Verification Flaw).

RPC istek 24009, süre 1264 sn.
