# Dolandırıcılık hafızası — 2026-12-31

Hafızada son 60 günün 2673 kanıtlı rug olayı var (likidite, dış alımlardan sonra ≥%80 çekildi). Aynı bayt kodu şablonundan ≥3 rug çıkmış 33 şablon; birden fazla rug çekmiş 11 adres.
Bugün işlenen günler: 1786 (havuz 291, çekilen 110, hafızaya +102); 1787 (havuz 222, çekilen 92, hafızaya +82); 1788 (havuz 285, çekilen 100, hafızaya +90).

## Son 30 günün doğruluğu (açılıştan 1 saat sonra kontrol, 8 gün sonra sonuç)

| kural | dolandırıcılıkta yakalama | temizde yanlış alarm |
|---|---|---|
| Token Check DANGER | 193/196 (%98.5) | 53/514 (%10.3) |
| Hafıza: aynı şablondan ≥3 önceki rug | 178/196 (%90.8) | 367/514 (%71.4) |
| Hafıza: aynı şablondan ≥1 önceki rug | 183/196 (%93.4) | 403/514 (%78.4) |

"Temiz" = likiditesi çekilmemiş tokenlar (fiyatı düşenler dahil: başarısız proje dolandırıcılık sayılmaz). Ölçüm hatası nedeniyle dışarıda bırakılan günler: 1639, 1640 (temiz örneklerin yarısından çoğu NO_LIQUIDITY ile DANGER: kontrol havuzu okuyamamış).

## Dış kaynaklar

ScamSniffer kara listesi: 2530 adres (dünden bu yana yeni 0).
DefiLlama, son 45 gün: 115 saldırı. En büyükler: 2026-12-25 Coinbase $86000k (Deposit Logic Flaw); 2026-12-12 Bitpanda $37000k (Weak Key Generation); 2026-12-22 Paribu $13600k (?); 2026-11-20 Wagyu (XMR1) $13510k (Key Leaked via Infrastructure); 2026-11-21 Chainflip AMM $12600k (Key Leaked via Infrastructure); 2026-12-30 Bittensor $12360k (Signature Verification Flaw).

RPC istek 12751, süre 675 sn.
