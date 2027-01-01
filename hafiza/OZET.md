# Dolandırıcılık hafızası — 2027-01-01

Hafızada son 60 günün 2464 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 32 şablon; birden fazla rug çekmiş 13 adres.
Bugün işlenen günler: 1796 (havuz 217, çekilen 84, hafızaya +84); 1797 (havuz 323, çekilen 111, hafızaya +108); 1798 (havuz 304, çekilen 104, hafızaya +104).

## Son 30 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 185/189 (%97.9) | 54/522 (%10.3) |
| Hafıza: aynı şablondan ≥3 önceki rug | 171/189 (%90.5) | 372/522 (%71.3) |
| Hafıza: aynı şablondan ≥1 önceki rug | 175/189 (%92.6) | 406/522 (%77.8) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz). Ölçüm hatası nedeniyle dışarıda bırakılan günler: 1639, 1640 (temiz örneklerin yarısından çoğu NO_LIQUIDITY ile DANGER: kontrol havuzu okuyamamış).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 117 saldırı. En büyükler: 2026-12-25 Coinbase $86000k (Deposit Logic Flaw); 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-12-22 Paribu $13600k (?); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-12-30 Bittensor $12360k (Signature Verification Flaw).

RPC istek 13989, süre 678 sn.
