# 31 Aralık 2026 — Fikir: ön ödemeli kredi paketi (tek imza, çok çağrı) (ELENDİ)

**Ölçüt (baştan):** 60 günde haftada ≥20 $ (30 günde ≈86 $) beklenen gelir, ≥%30 olasılık, ek masraf yok.

**Hipotez:** Her çağrıda ayrı x402 imzası sürtünme yaratıyor; Apify (1 $ alt sınır, 14 gün geçerli ön ödemeli belirteç), Venice (5 $), Mobula (20 $) gibi tek ödemeyle kredi satmak ödeyen ajanı tekrar eden müşteriye çevirir. x402'nin kendi "batch settlement" şeması da aynı yönde (oturum aç, her istekte birikimli makbuz, toplu takas).

**Simülasyon** (`arastirma/on-odeme-kredi.py`, katalog/indeks.json 30 Ara; çıktı `2026-12-31-kredi-cikti.txt`):
- Kredi/paket ucu olan 133 satıcının ortanca 30g cirosu 0,79 $ (diğerleri 0,11 $); 86 $'ı geçen oranı %3,0 (diğerleri %0,8). Yani paket işe yarıyor gibi görünüyor.
- Ama 86 $'ı geçen 4 paketçinin hepsi zaten büyük talebi olan bir ürün satıyor: LLM jetonu (cheaptokens, 40 ödeyen), işlem gücü (Fluence), kazıma platformu (Apify, 41 ödeyen); dtelecom'un 83 bin $'ı 25 ödeyenle aykırı, güvenilmez. Paket talebi yaratmıyor, var olan talebi topluyor.
- Bizim taban: 26–31 Ara'da 6 günde 3 ücretli çağrı; MCP'de günde ~580 bağlantı ama günde ~0,5 ödeme duvarı (bağlananlar ücretli araca neredeyse hiç gelmiyor). 5 $ paketle 86 $ için ayda 17 paket gerekir; iyimser senaryo (ayda 15 ödeyen, %30'u paket) 22,5 $/ay; herkes alsa bile 75 $/ay.

**Sonuç: ELENDİ.** Olasılık <%10. Darboğaz ödeme biçimi değil, ücretli araca gelen ajan sayısı. Paket, ayda ≥40 tekrar eden ödeyen olduğunda yeniden bakılacak bir eşik (kaldıraç), şimdi değil.

**Yan bulgu (iş ilanı verisi, `arastirma/b2b-sinyal.py`):** x402'de iş ilanı/işe alım uçları satan 112 satıcının 30 günlük TOPLAM cirosu 157 $; en büyüğü 84 $ (stableenrich), hiçbiri 86 $'ı geçmiyor. İş ilanı verisi için x402 kanalı küçük; Apify kanalı (23 Ara sayımı) daha anlamlı.

**Sınırlar:** Paket uçları regex ile seçildi; ciro = liste fiyatı × çağrı (paket fiyatı değişkense yanlış); indeks müşterisiz uçları içermez (hayatta kalan yanlılığı); bizim uçlarımız indekste yok.

**Kaynaklar:** https://docs.apify.com/integrations/x402.md · https://docs.venice.ai/api-reference/endpoint/x402/top-up.md · https://docs.mobula.io/guides/x402-subscription-and-topup.md · https://x402.org/writing/x402-batch-settlement (11 May 2026) · katalog/indeks.json
